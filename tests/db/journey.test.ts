/**
 * End-to-end journey across independent accounts, on the real migrations:
 * create, invite, join, share expenses, late joiner, early leaver, settle,
 * close and look back. Each step runs as the user who would do it.
 * Membership times are moved back with the database owner only to stand in
 * for days passing; every action itself goes through the public functions.
 */
import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import {
  calculateBalances,
  settle,
  type LedgerExpense,
  type Payment,
} from "@/domain";
import { as, createDatabase, createUser, type User } from "./harness";

let db: PGlite;
let aman: User; // creates the trip, admin
let riya: User; // joins by invitation
let karan: User; // joins, leaves early
let neha: User; // joins on day 4
let mallory: User; // never invited

let tripId: string;
const member: Record<string, string> = {};
const DAY = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();

const rows = async <T>(user: User, sql: string, params: unknown[] = []) =>
  as<T>(db, user, sql, params);

const save = (
  user: User,
  expense: {
    id?: string;
    version?: number | null;
    title: string;
    amount: number;
    at: string;
    paidBy: string;
    split?: "equal" | "exact";
    shares: [string, number][];
  },
) =>
  as<{ save_expense: number }>(
    db,
    user,
    "select save_expense($1,$2,$3,$4,$5,'other',$6,$7,$8,$9)",
    [
      tripId,
      expense.id ?? crypto.randomUUID(),
      expense.version ?? null,
      expense.title,
      expense.amount,
      expense.at,
      expense.paidBy,
      expense.split ?? "equal",
      JSON.stringify(
        expense.shares.map(([member_id, share_minor]) => ({
          member_id,
          share_minor,
        })),
      ),
    ],
  );

/** The same balances and plan the app computes, from what this user can read. */
async function balancesFor(user: User) {
  const expenses = await rows<{
    id: string;
    paid_by: string;
    amount_minor: string;
  }>(
    user,
    "select id, paid_by, amount_minor from expenses where trip_id = $1 and deleted_at is null",
    [tripId],
  );
  const shares = await rows<{
    expense_id: string;
    member_id: string;
    share_minor: string;
  }>(
    user,
    "select s.expense_id, s.member_id, s.share_minor from expense_shares s join expenses e on e.id = s.expense_id where e.trip_id = $1 and e.deleted_at is null",
    [tripId],
  );
  const paid = await rows<{
    from_member_id: string;
    to_member_id: string;
    amount_minor: string;
  }>(
    user,
    "select from_member_id, to_member_id, amount_minor from settlements where trip_id = $1 and status = 'paid'",
    [tripId],
  );
  const sheet = calculateBalances(
    Object.values(member),
    expenses.map((e): LedgerExpense => ({
      paidBy: e.paid_by,
      amount: Number(e.amount_minor),
      shares: shares
        .filter((s) => s.expense_id === e.id)
        .map((s) => ({ memberId: s.member_id, amount: Number(s.share_minor) })),
    })),
    paid.map((p): Payment => ({
      from: p.from_member_id,
      to: p.to_member_id,
      amount: Number(p.amount_minor),
    })),
  );
  if (!sheet.ok) throw new Error(sheet.error.message);
  const byName = Object.fromEntries(
    Object.entries(member).map(([name, id]) => [
      name,
      sheet.balances.find((b) => b.memberId === id)!.outstanding,
    ]),
  );
  return { sheet, byName };
}

async function plan(user: User) {
  const { sheet } = await balancesFor(user);
  const result = settle(
    sheet.balances.map((b) => ({
      memberId: b.memberId,
      amount: b.outstanding,
    })),
  );
  if (!result.ok) throw new Error(result.error.message);
  return result.transfers.map((t) => ({
    from_member_id: t.from,
    to_member_id: t.to,
    amount_minor: t.amount,
  }));
}

const trip = async (user: User) =>
  (
    await rows<{
      status: string;
      ledger_version: string;
      route_version: number;
    }>(user, "select * from trips where id = $1", [tripId])
  )[0];

const route = async (user: User) =>
  (
    await rows<{ name: string }>(
      user,
      "select name from route_stops where trip_id = $1 order by position",
      [tripId],
    )
  ).map((s) => s.name);

beforeAll(async () => {
  db = await createDatabase();
  [aman, riya, karan, neha, mallory] = await Promise.all(
    ["aman", "riya", "karan", "neha", "mallory"].map((name) =>
      createUser(db, name),
    ),
  );
});

describe("a trip from creation to settlement, across five accounts", () => {
  it("1. Aman creates a trip and is its admin", async () => {
    [{ create_trip: tripId }] = await rows<{ create_trip: string }>(
      aman,
      "select create_trip('Rajasthan', current_date - 6, current_date + 2, 'Delhi', 'Udaipur')",
    );
    const [me] = await rows<{ id: string; role: string }>(
      aman,
      "select id, role from trip_members where trip_id = $1",
      [tripId],
    );
    expect(me.role).toBe("admin");
    member.aman = me.id;
  });

  let invite: { code: string; token: string };
  it("2–3. Aman invites; Riya and Karan preview and join; joining twice is harmless", async () => {
    [invite] = await rows<{ code: string; token: string }>(
      aman,
      "select * from create_invitation($1)",
      [tripId],
    );
    const [preview] = await rows<{
      trip_name: string;
      already_member: boolean;
    }>(riya, "select * from get_invitation_preview($1)", [invite.token]);
    expect(preview).toMatchObject({
      trip_name: "Rajasthan",
      already_member: false,
    });
    await rows(riya, "select join_trip($1)", [invite.token]);
    await rows(riya, "select join_trip($1)", [invite.token]);
    await rows(karan, "select join_trip($1)", [invite.code]);
    const people = await rows<{ id: string; user_id: string; role: string }>(
      aman,
      "select id, user_id, role from trip_members where trip_id = $1",
      [tripId],
    );
    expect(people).toHaveLength(3);
    member.riya = people.find((p) => p.user_id === riya.id)!.id;
    member.karan = people.find((p) => p.user_id === karan.id)!.id;
    expect(people.find((p) => p.user_id === riya.id)!.role).toBe("member");
    // Day 1 for the three of them (standing in for time passing).
    await db.query(
      "update trip_members set joined_at = $1 where trip_id = $2",
      [ago(5), tripId],
    );
  });

  it("4. Riya sees the same trip and route as Aman; Mallory sees nothing", async () => {
    expect(await route(riya)).toEqual(await route(aman));
    expect(await route(riya)).toEqual(["Delhi", "Udaipur"]);
    expect(
      await rows(mallory, "select * from trips where id = $1", [tripId]),
    ).toEqual([]);
    expect(
      await rows(mallory, "select * from trip_members where trip_id = $1", [
        tripId,
      ]),
    ).toEqual([]);
    expect(await route(mallory)).toEqual([]);
  });

  it("4b. Route edits by one member show up for the other, and stale edits are refused", async () => {
    const { route_version } = await trip(riya);
    await rows(riya, "select add_stop($1, $2, 1, 'Jaipur')", [
      tripId,
      route_version,
    ]);
    expect(await route(aman)).toEqual(["Delhi", "Jaipur", "Udaipur"]);
    await expect(
      rows(aman, "select add_stop($1, $2, 1, 'Ajmer')", [
        tripId,
        route_version,
      ]),
    ).rejects.toThrow("version_conflict");
  });

  const hotel = crypto.randomUUID();
  const dinner = crypto.randomUUID();
  it("5–6. Riya adds an expense; Aman sees it and the balances it makes", async () => {
    await save(aman, {
      id: hotel,
      title: "Hotel",
      amount: 900000,
      at: ago(4),
      paidBy: member.aman,
      shares: [
        [member.aman, 300000],
        [member.riya, 300000],
        [member.karan, 300000],
      ],
    });
    await save(riya, {
      id: dinner,
      title: "Dinner",
      amount: 240000,
      at: ago(3),
      paidBy: member.riya,
      shares: [
        [member.aman, 80000],
        [member.riya, 80000],
        [member.karan, 80000],
      ],
    });
    const seen = await rows<{ title: string }>(
      aman,
      "select title from expenses where trip_id = $1 order by amount_minor",
      [tripId],
    );
    expect(seen.map((e) => e.title)).toEqual(["Dinner", "Hotel"]);
    const { byName } = await balancesFor(aman);
    expect(byName).toEqual({ aman: 520000, riya: -140000, karan: -380000 });
    expect((await balancesFor(riya)).byName).toEqual(byName);
  });

  it("7–8. Aman edits and deletes Riya's expense; both see it; Riya cannot touch Aman's", async () => {
    await save(aman, {
      id: dinner,
      version: 1,
      title: "Dinner at Chokhi Dhani",
      amount: 240000,
      at: ago(3),
      paidBy: member.riya,
      shares: [
        [member.aman, 80000],
        [member.riya, 80000],
        [member.karan, 80000],
      ],
    });
    expect(
      (
        await rows<{ title: string }>(
          riya,
          "select title from expenses where id = $1",
          [dinner],
        )
      )[0].title,
    ).toBe("Dinner at Chokhi Dhani");
    await expect(
      rows(riya, "select delete_expense($1, 1)", [hotel]),
    ).rejects.toThrow("forbidden");
    const extra = crypto.randomUUID();
    await save(riya, {
      id: extra,
      title: "Typo",
      amount: 300,
      at: ago(3),
      paidBy: member.riya,
      shares: [
        [member.aman, 100],
        [member.riya, 100],
        [member.karan, 100],
      ],
    });
    await rows(aman, "select delete_expense($1, 1)", [extra]);
    expect(
      await rows(
        riya,
        "select id from expenses where id = $1 and deleted_at is null",
        [extra],
      ),
    ).toEqual([]);
    expect((await balancesFor(riya)).byName).toEqual({
      aman: 520000,
      riya: -140000,
      karan: -380000,
    });
  });

  it("9a. Neha joins on day 4 and cannot be charged for what came before", async () => {
    await rows(neha, "select join_trip($1)", [invite.token]);
    member.neha = (
      await rows<{ id: string }>(
        aman,
        "select id from trip_members where trip_id = $1 and user_id = $2",
        [tripId, neha.id],
      )
    )[0].id;
    await db.query("update trip_members set joined_at = $1 where id = $2", [
      ago(2),
      member.neha,
    ]);
    // A member cannot put her on the hotel night before she arrived.
    await expect(
      save(riya, {
        title: "Breakfast",
        amount: 4000,
        at: ago(4),
        paidBy: member.riya,
        shares: [
          [member.aman, 1000],
          [member.riya, 1000],
          [member.karan, 1000],
          [member.neha, 1000],
        ],
      }),
    ).rejects.toThrow("ineligible_member");
    // The scooter on day 5 is shared by all four.
    await save(karan, {
      title: "Scooter",
      amount: 120000,
      at: ago(1),
      paidBy: member.karan,
      shares: [
        [member.aman, 30000],
        [member.riya, 30000],
        [member.karan, 30000],
        [member.neha, 30000],
      ],
    });
    const { byName } = await balancesFor(neha);
    expect(byName.neha).toBe(-30000);
    expect(Object.values(byName).reduce((a, b) => a + b, 0)).toBe(0);
  });

  it("9b. Karan leaves early and is not charged for what comes after", async () => {
    await rows(karan, "select leave_trip($1)", [tripId]);
    await expect(
      save(riya, {
        title: "Camel safari",
        amount: 90000,
        at: new Date(Date.now() + 60_000).toISOString(),
        paidBy: member.riya,
        shares: [
          [member.aman, 22500],
          [member.riya, 22500],
          [member.karan, 22500],
          [member.neha, 22500],
        ],
      }),
    ).rejects.toThrow("ineligible_member");
    // Having left, he can no longer add costs himself.
    await expect(
      save(karan, {
        title: "Souvenir",
        amount: 1000,
        at: new Date().toISOString(),
        paidBy: member.karan,
        shares: [[member.karan, 1000]],
      }),
    ).rejects.toThrow();
  });

  it("10. Equal splits are exact to the paisa; exact splits must add up", async () => {
    const id = crypto.randomUUID();
    await save(riya, {
      id,
      title: "Chai",
      amount: 10000,
      at: new Date(Date.now() + 60_000).toISOString(),
      paidBy: member.riya,
      shares: [
        [member.aman, 3334],
        [member.riya, 3333],
        [member.neha, 3333],
      ],
    });
    const shares = await rows<{ share_minor: string }>(
      aman,
      "select share_minor from expense_shares where expense_id = $1",
      [id],
    );
    expect(
      shares.map((s) => Number(s.share_minor)).reduce((a, b) => a + b, 0),
    ).toBe(10000);
    await expect(
      save(riya, {
        title: "Uneven 'equal'",
        amount: 10000,
        at: new Date(Date.now() + 60_000).toISOString(),
        paidBy: member.riya,
        shares: [
          [member.aman, 5000],
          [member.riya, 2500],
          [member.neha, 2500],
        ],
      }),
    ).rejects.toThrow("not_an_equal_split");
    await save(riya, {
      title: "Tickets",
      amount: 7000,
      at: new Date(Date.now() + 60_000).toISOString(),
      paidBy: member.riya,
      split: "exact",
      shares: [
        [member.aman, 5000],
        [member.neha, 2000],
      ],
    });
    await expect(
      save(riya, {
        title: "Wrong total",
        amount: 7000,
        at: new Date(Date.now() + 60_000).toISOString(),
        paidBy: member.riya,
        split: "exact",
        shares: [
          [member.aman, 5000],
          [member.neha, 1999],
        ],
      }),
    ).rejects.toThrow("allocation_mismatch");
  });

  it("11. Invalid input is refused", async () => {
    const base = {
      title: "x",
      at: new Date(Date.now() + 60_000).toISOString(),
      paidBy: member.riya,
      shares: [[member.riya, 0]] as [string, number][],
    };
    await expect(save(riya, { ...base, amount: 0 })).rejects.toThrow();
    await expect(
      save(riya, { ...base, amount: -500, shares: [[member.riya, -500]] }),
    ).rejects.toThrow();
    await expect(
      save(riya, {
        ...base,
        title: "",
        amount: 100,
        shares: [[member.riya, 100]],
      }),
    ).rejects.toThrow();
    await expect(
      save(riya, {
        ...base,
        amount: 100,
        paidBy: crypto.randomUUID(),
        shares: [[member.riya, 100]],
      }),
    ).rejects.toThrow();
  });

  it("12. Members cannot do admin things", async () => {
    await expect(
      rows(riya, "select * from create_invitation($1)", [tripId]),
    ).rejects.toThrow("forbidden");
    await expect(
      rows(riya, "select set_member_role($1, 1, 'admin')", [member.riya]),
    ).rejects.toThrow();
    await expect(
      rows(riya, "select mark_member_left($1, 1)", [member.neha]),
    ).rejects.toThrow();
    await expect(
      rows(riya, "select close_trip($1, 0, '[]'::jsonb)", [tripId]),
    ).rejects.toThrow("forbidden");
    await expect(
      rows(mallory, "select join_trip($1)", ["not-a-real-key"]),
    ).rejects.toThrow();
  });

  it("13a. Aman closes with the engine's plan; nothing can change afterwards", async () => {
    const transfers = await plan(aman);
    expect(transfers.length).toBeGreaterThan(0);
    await rows(aman, "select close_trip($1, $2, $3)", [
      tripId,
      Number((await trip(aman)).ledger_version),
      JSON.stringify(transfers),
    ]);
    expect((await trip(riya)).status).toBe("closed");
    await expect(
      save(riya, {
        title: "Late",
        amount: 100,
        at: new Date().toISOString(),
        paidBy: member.riya,
        shares: [[member.riya, 100]],
      }),
    ).rejects.toThrow("trip_closed");
    await expect(
      rows(aman, "select add_stop($1, $2, 1, 'Ajmer')", [
        tripId,
        (await trip(aman)).route_version,
      ]),
    ).rejects.toThrow("trip_closed");
    await expect(
      rows(aman, "select delete_expense($1, 2)", [dinner]),
    ).rejects.toThrow("trip_closed");
  });

  it("11b. Payments are confirmed once, by the right people, and settle everyone", async () => {
    const owed = await rows<{
      id: string;
      from_member_id: string;
      to_member_id: string;
      version: number;
    }>(
      aman,
      "select id, from_member_id, to_member_id, version from settlements where trip_id = $1",
      [tripId],
    );
    const userOf = Object.fromEntries(
      Object.entries(member).map(([name, id]) => [
        id,
        { aman, riya, karan, neha }[name as "aman"],
      ]),
    );
    for (const s of owed) {
      await expect(
        rows(mallory, "select set_settlement_paid($1, $2, true)", [
          s.id,
          s.version,
        ]),
      ).rejects.toThrow("forbidden");
      await rows(
        userOf[s.from_member_id],
        "select set_settlement_paid($1, $2, true)",
        [s.id, s.version],
      );
      await expect(
        rows(
          userOf[s.from_member_id],
          "select set_settlement_paid($1, $2, true)",
          [s.id, s.version],
        ),
      ).rejects.toThrow();
    }
    const { byName } = await balancesFor(aman);
    expect(Object.values(byName).every((v) => v === 0)).toBe(true);
  });

  it("14. History stays readable for members, including the one who left", async () => {
    for (const user of [aman, riya, karan, neha]) {
      const expenses = await rows(
        user,
        "select id from expenses where trip_id = $1",
        [tripId],
      );
      expect(expenses.length).toBeGreaterThan(3);
    }
    const log = await rows<{ action: string }>(
      aman,
      "select action from activity_logs where trip_id = $1",
      [tripId],
    );
    expect(log.map((l) => l.action)).toEqual(
      expect.arrayContaining(["trip.closed", "settlement.paid"]),
    );
    expect(
      await rows(mallory, "select id from expenses where trip_id = $1", [
        tripId,
      ]),
    ).toEqual([]);
  });
});

describe("invitations that should not work", () => {
  it("refuses an expired, a revoked and a replaced invitation", async () => {
    const owner = await createUser(db, "owner");
    const guest = await createUser(db, "guest");
    const [{ create_trip: id }] = await rows<{ create_trip: string }>(
      owner,
      "select create_trip('Goa', current_date, current_date + 3, 'Mumbai', 'Goa')",
    );
    const [expired] = await rows<{ token: string }>(
      owner,
      "select * from create_invitation($1, now() + interval '1 hour')",
      [id],
    );
    await db.query(
      "update trip_invitations set expires_at = now() - interval '1 minute' where token = $1",
      [expired.token],
    );
    await expect(
      rows(guest, "select join_trip($1)", [expired.token]),
    ).rejects.toThrow();

    const [revoked] = await rows<{ token: string }>(
      owner,
      "select * from create_invitation($1)",
      [id],
    );
    await rows(owner, "select revoke_invitation($1)", [id]);
    await expect(
      rows(guest, "select join_trip($1)", [revoked.token]),
    ).rejects.toThrow();

    const [first] = await rows<{ token: string }>(
      owner,
      "select * from create_invitation($1)",
      [id],
    );
    await rows(owner, "select * from create_invitation($1)", [id]);
    await expect(
      rows(guest, "select join_trip($1)", [first.token]),
    ).rejects.toThrow();
  });

  it("FINDING: accepts an expiry date that has already passed", async () => {
    const owner = await createUser(db, "owner2");
    const [{ create_trip: id }] = await rows<{ create_trip: string }>(
      owner,
      "select create_trip('Kerala', current_date, current_date + 3, 'Kochi', 'Munnar')",
    );
    // Documents current behaviour for the QA report: no error is raised.
    const made = await rows(
      owner,
      "select * from create_invitation($1, now() - interval '1 day')",
      [id],
    );
    expect(made).toHaveLength(1);
  });
});

describe("concurrent and repeated submissions", () => {
  it("lets one of two edits from the same version win and refuses the other", async () => {
    const owner = await createUser(db, "o3");
    const friend = await createUser(db, "f3");
    const [{ create_trip: id }] = await rows<{ create_trip: string }>(
      owner,
      "select create_trip('Hampi', current_date, current_date + 3, 'Bengaluru', 'Hampi')",
    );
    const [inv] = await rows<{ token: string }>(
      owner,
      "select * from create_invitation($1)",
      [id],
    );
    await rows(friend, "select join_trip($1)", [inv.token]);
    const { route_version } = (
      await rows<{ route_version: number }>(
        owner,
        "select route_version from trips where id = $1",
        [id],
      )
    )[0];
    const results = await Promise.allSettled([
      rows(owner, "select add_stop($1, $2, 1, 'Mysuru')", [id, route_version]),
      rows(friend, "select add_stop($1, $2, 1, 'Chitradurga')", [
        id,
        route_version,
      ]),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
  });
});
