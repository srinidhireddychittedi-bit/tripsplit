import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { as, createDatabase, createUser, type User } from "./harness";

const TABLES = [
  "trips",
  "trip_members",
  "trip_invitations",
  "route_stops",
  "route_segments",
  "expenses",
  "expense_participants",
  "expense_shares",
  "settlements",
  "activity_logs",
];

let db: PGlite;
let admin: User;
let member: User;
let outsider: User;
let demo: User;
let tripId: string;
let token: string;
let code: string;
let adminMember: string;
let plainMember: string;

const count = async (user: User, table: string, where = "true") =>
  Number(
    (await as<{ n: string }>(db, user, `select count(*) as n from ${table} where ${where}`))[0].n,
  );

function saveExpense(
  user: User,
  shares: [string, number | string][],
  options: Partial<{
    id: string;
    version: number | null;
    amount: number;
    at: string;
    split: string;
  }> = {},
) {
  const {
    id = crypto.randomUUID(),
    version = null,
    amount = 1000,
    at = new Date(Date.now() + 60_000).toISOString(),
    split = "equal",
  } = options;
  return as<{ save_expense: number }>(
    db,
    user,
    "select save_expense($1,$2,$3,'Lunch',$4,'food',$5,$6,$7,$8)",
    [
      tripId,
      id,
      version,
      amount,
      at,
      adminMember,
      split,
      JSON.stringify(shares.map(([member_id, share_minor]) => ({ member_id, share_minor }))),
    ],
  );
}

beforeAll(async () => {
  db = await createDatabase();
  admin = await createUser(db, "aman");
  member = await createUser(db, "riya");
  outsider = await createUser(db, "mallory");
  demo = await createUser(db, "demo", { anonymous: true });

  [{ create_trip: tripId }] = await as<{ create_trip: string }>(
    db,
    admin,
    "select create_trip('Rajasthan', '2026-12-10', '2026-12-15', 'Delhi', 'Udaipur')",
  );
  [{ code, token }] = await as<{ code: string; token: string }>(
    db,
    admin,
    "select * from create_invitation($1)",
    [tripId],
  );
  await as(db, member, "select join_trip($1)", [token]);

  const rows = await as<{ id: string; user_id: string }>(
    db,
    admin,
    "select id, user_id from trip_members where trip_id = $1",
    [tripId],
  );
  adminMember = rows.find((r) => r.user_id === admin.id)!.id;
  plainMember = rows.find((r) => r.user_id === member.id)!.id;
  await saveExpense(admin, [
    [adminMember, 500],
    [plainMember, 500],
  ]);
});

describe("isolation", () => {
  it("shows a member the trip", async () => {
    expect(await count(member, "trips")).toBe(1);
    expect(await count(member, "trip_members")).toBe(2);
    expect(await count(member, "expense_shares")).toBe(2);
  });

  it.each(TABLES)("hides %s from an unrelated user", async (table) => {
    expect(await count(outsider, table)).toBe(0);
  });

  it("hides trip members' profiles from an unrelated user", async () => {
    expect(await count(outsider, "profiles")).toBe(1);
    expect(await count(member, "profiles")).toBe(2);
  });

  it.each([...TABLES, "profiles"])("denies signed-out access to %s", async (table) => {
    await expect(as(db, null, `select * from ${table}`)).rejects.toThrow(/permission denied/);
  });

  it("denies signed-out calls to functions", async () => {
    await expect(as(db, null, "select join_trip($1)", [token])).rejects.toThrow(
      /permission denied/,
    );
  });

  it.each(TABLES)("denies direct writes to %s, even for the admin", async (table) => {
    await expect(as(db, admin, `delete from ${table}`)).rejects.toThrow(/permission denied/);
    await expect(as(db, admin, `insert into ${table} default values`)).rejects.toThrow(
      /permission denied/,
    );
  });

  it("lets users rename only themselves", async () => {
    await as(db, outsider, "update profiles set display_name = 'x'");
    expect(await count(member, "profiles", "display_name = 'x'")).toBe(0);
  });

  it("does not expose internal helpers", async () => {
    await expect(as(db, admin, "select private.require_user()")).rejects.toThrow(
      /permission denied/,
    );
  });
});

describe("invitations and roles", () => {
  it("shows invitations to admins only", async () => {
    expect(await count(admin, "trip_invitations")).toBe(1);
    expect(await count(member, "trip_invitations")).toBe(0);
  });

  it("lets only an admin create one", async () => {
    for (const user of [member, outsider]) {
      await expect(as(db, user, "select * from create_invitation($1)", [tripId])).rejects.toThrow(
        "forbidden",
      );
    }
  });

  it("previews by code and returns nothing for a wrong key", async () => {
    const rows = await as(db, outsider, "select * from get_invitation_preview($1)", [
      code.toLowerCase(),
    ]);
    expect(rows).toHaveLength(1);
    expect(await as(db, outsider, "select * from get_invitation_preview('nope')")).toHaveLength(0);
  });

  it("joins idempotently", async () => {
    await as(db, member, "select join_trip($1)", [code]);
    expect(await count(admin, "trip_members")).toBe(2);
  });

  it("rejects a replaced invitation", async () => {
    const other = await createUser(db, "late");
    await as(db, admin, "select * from create_invitation($1)", [tripId]);
    await expect(as(db, other, "select join_trip($1)", [token])).rejects.toThrow(
      "invalid_invitation",
    );
  });
});

describe("expense mutations", () => {
  it("rejects outsiders", async () => {
    await expect(saveExpense(outsider, [[adminMember, 1000]])).rejects.toThrow("forbidden");
  });

  it("rejects shares that do not add up, and fractions", async () => {
    await expect(saveExpense(admin, [[adminMember, 999]])).rejects.toThrow("allocation_mismatch");
    await expect(saveExpense(admin, [[adminMember, "1000.4"]])).rejects.toThrow("invalid_shares");
  });

  it("rejects an uneven 'equal' split and a repeated participant", async () => {
    await expect(
      saveExpense(admin, [
        [adminMember, 600],
        [plainMember, 400],
      ]),
    ).rejects.toThrow("not_an_equal_split");
    await expect(
      saveExpense(admin, [
        [adminMember, 500],
        [adminMember, 500],
      ]),
    ).rejects.toThrow("invalid_shares");
  });

  it("lets only an admin include someone before they joined, and records it", async () => {
    const shares: [string, number][] = [[plainMember, 1000]];
    const at = "2020-01-01T00:00:00Z";
    await expect(saveExpense(member, shares, { at })).rejects.toThrow("ineligible_member");
    const id = crypto.randomUUID();
    await saveExpense(admin, shares, { at, id });
    expect(await count(admin, "expense_participants", `expense_id = '${id}' and is_override`)).toBe(
      1,
    );
    expect(await count(admin, "activity_logs", "action = 'expense.override'")).toBe(1);
  });

  it("rejects stale versions and other people's expenses", async () => {
    const id = crypto.randomUUID();
    const shares: [string, number][] = [[adminMember, 1000]];
    await saveExpense(admin, shares, { id });
    await expect(saveExpense(member, shares, { id, version: 1 })).rejects.toThrow("forbidden");
    await saveExpense(admin, shares, { id, version: 1 });
    await expect(saveExpense(admin, shares, { id, version: 1 })).rejects.toThrow(
      "version_conflict",
    );
    await expect(as(db, member, "select delete_expense($1, 2)", [id])).rejects.toThrow(
      "forbidden",
    );
    await as(db, admin, "select delete_expense($1, 2)", [id]);
  });

  it("does not duplicate a retried create", async () => {
    const id = crypto.randomUUID();
    await saveExpense(admin, [[adminMember, 1000]], { id });
    await saveExpense(admin, [[adminMember, 1000]], { id });
    expect(await count(admin, "expenses", `id = '${id}'`)).toBe(1);
  });

  it("refuses to commit an unbalanced allocation even for the database owner", async () => {
    await expect(db.exec("update expense_shares set share_minor = share_minor + 1")).rejects.toThrow(
      "allocation_mismatch",
    );
  });

  it("keeps at least one admin", async () => {
    await expect(
      db.query("update trip_members set role = 'member' where id = $1", [adminMember]),
    ).rejects.toThrow("last_admin");
  });
});

describe("demo visitors", () => {
  it("get a private sample trip once", async () => {
    const first = await as<{ create_demo_trip: string }>(db, demo, "select create_demo_trip()");
    const second = await as<{ create_demo_trip: string }>(db, demo, "select create_demo_trip()");
    expect(second[0]).toEqual(first[0]);
    expect(await count(demo, "trips")).toBe(1);
    expect(await count(demo, "trip_members")).toBe(4);
    expect(await count(demo, "route_segments")).toBe(4);
    const [{ total }] = await as<{ total: string }>(
      db,
      demo,
      "select sum(share_minor) as total from expense_shares",
    );
    expect(Number(total)).toBe(900000 + 240000 + 120000);
  });

  it("charges the late joiner only for the scooter", async () => {
    const rows = await as<{ title: string }>(
      db,
      demo,
      `select e.title from expense_shares s
       join expenses e on e.id = s.expense_id
       join trip_members m on m.id = s.member_id
       where m.display_name = 'Neha'`,
    );
    expect(rows.map((r) => r.title)).toEqual(["Scooter rental"]);
  });

  it("cannot reach real trips or create their own", async () => {
    const [invite] = await as<{ token: string }>(
      db,
      admin,
      "select * from create_invitation($1)",
      [tripId],
    );
    await expect(as(db, demo, "select join_trip($1)", [invite.token])).rejects.toThrow(
      "demo_not_allowed",
    );
    await expect(
      as(db, demo, "select create_trip('x', '2026-12-10', '2026-12-11', 'a', 'b')"),
    ).rejects.toThrow("demo_not_allowed");
    expect(await count(demo, "trips", `id = '${tripId}'`)).toBe(0);
  });

  it("are not visible to real users", async () => {
    expect(await count(admin, "trips", "is_demo")).toBe(0);
  });

  it("cannot be created by a registered user", async () => {
    await expect(as(db, admin, "select create_demo_trip()")).rejects.toThrow("demo_only");
  });
});
