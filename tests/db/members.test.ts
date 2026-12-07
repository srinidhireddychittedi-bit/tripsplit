import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { evaluateEligibility } from "@/domain";
import { as, createDatabase, createUser, type User } from "./harness";

const TZ = "Asia/Kolkata";

let db: PGlite;
let admin: User;
let member: User;
let outsider: User;
let tripId: string;
let adminId: string;
let memberId: string;

type Row = {
  id: string;
  role: string;
  joined_at: Date;
  left_at: Date | null;
  version: number;
};

const row = async (id: string) =>
  (await db.query<Row>("select * from trip_members where id = $1", [id])).rows[0];

const logs = async (action: string) =>
  (
    await db.query<{ actor_member_id: string; entity_id: string; details: Record<string, unknown> }>(
      "select * from activity_logs where action = $1",
      [action],
    )
  ).rows;

const ledgerVersion = async () =>
  Number(
    (await db.query<{ v: string }>("select ledger_version as v from trips where id = $1", [tripId]))
      .rows[0].v,
  );

const call = (user: User | null, sql: string, params: unknown[]) => as(db, user, sql, params);

const leave = (user: User) => call(user, "select leave_trip($1)", [tripId]);
const markLeft = (user: User, id: string, version: number) =>
  call(user, "select mark_member_left($1, $2)", [id, version]);
const setRole = (user: User, id: string, version: number, role: string) =>
  call(user, "select set_member_role($1, $2, $3)", [id, version, role]);
const correct = (
  user: User,
  id: string,
  version: number,
  joined: string,
  left: string | null = null,
  reason = "Arrived earlier",
) =>
  call(user, "select correct_membership_times($1, $2, $3, $4, $5) as outside", [
    id,
    version,
    joined,
    reason,
    left,
  ]);

beforeEach(async () => {
  db = await createDatabase();
  admin = await createUser(db, "aman");
  member = await createUser(db, "riya");
  outsider = await createUser(db, "mallory");
  [{ create_trip: tripId }] = await as<{ create_trip: string }>(
    db,
    admin,
    "select create_trip('Goa', '2026-12-10', '2026-12-15', 'Mumbai', 'Goa')",
  );
  const [{ token }] = await as<{ token: string }>(db, admin, "select * from create_invitation($1)", [
    tripId,
  ]);
  await as(db, member, "select join_trip($1)", [token]);
  const members = (
    await db.query<{ id: string; user_id: string }>("select id, user_id from trip_members")
  ).rows;
  adminId = members.find((m) => m.user_id === admin.id)!.id;
  memberId = members.find((m) => m.user_id === member.id)!.id;
});

describe("who may manage members", () => {
  it.each([
    ["a plain member", () => member],
    ["an outsider", () => outsider],
  ])("refuses %s", async (_, who) => {
    await expect(setRole(who(), memberId, 1, "admin")).rejects.toThrow("forbidden");
    await expect(markLeft(who(), adminId, 1)).rejects.toThrow("forbidden");
    await expect(correct(who(), memberId, 1, "2026-01-01T10:00")).rejects.toThrow("forbidden");
    await expect(call(who(), "select revoke_invitation($1)", [tripId])).rejects.toThrow("forbidden");
  });

  it("refuses signed-out callers", async () => {
    await expect(call(null, "select leave_trip($1)", [tripId])).rejects.toThrow(
      "permission denied",
    );
  });

  it("gives no direct write path or private helper to a member", async () => {
    for (const sql of [
      "update trip_members set role = 'admin'",
      "update trip_members set joined_at = '2000-01-01'",
      "delete from activity_logs",
      "update activity_logs set details = '{}'",
      "insert into trip_members (trip_id, display_name) select trip_id, 'x' from trip_members limit 1",
    ]) {
      await expect(call(member, sql, [])).rejects.toThrow("permission denied");
    }
    await expect(
      call(member, "select private.lock_member_as_admin($1, 1)", [memberId]),
    ).rejects.toThrow("permission denied");
  });
});

describe("roles", () => {
  it("promotes, audits and then allows demotion", async () => {
    await setRole(admin, memberId, 1, "admin");
    expect(await row(memberId)).toMatchObject({ role: "admin", version: 2 });
    expect((await logs("member.role_changed"))[0]).toMatchObject({
      actor_member_id: adminId,
      entity_id: memberId,
      details: { before: "member", after: "admin" },
    });
    await setRole(member, adminId, 1, "member");
    expect((await row(adminId)).role).toBe("member");
  });

  it("keeps one admin and rejects stale or bad input", async () => {
    await expect(setRole(admin, adminId, 1, "member")).rejects.toThrow("last_admin");
    await expect(setRole(admin, memberId, 9, "admin")).rejects.toThrow("version_conflict");
    await expect(setRole(admin, memberId, 1, "owner")).rejects.toThrow("invalid_role");
  });
});

describe("leaving", () => {
  it("records the server time, audits it and bumps the ledger", async () => {
    const before = await ledgerVersion();
    const started = Date.now();
    await leave(member);
    const left = (await row(memberId)).left_at!.getTime();
    expect(Math.abs(left - started)).toBeLessThan(5000);
    expect(await logs("member.left")).toHaveLength(1);
    expect(await ledgerVersion()).toBe(before + 1);
    // Still able to read, no longer able to act.
    expect(await call(member, "select id from trips", [])).toHaveLength(1);
    await expect(leave(member)).rejects.toThrow("forbidden");
  });

  it("will not let the only admin leave", async () => {
    await expect(leave(admin)).rejects.toThrow("last_admin");
    await expect(markLeft(admin, adminId, 1)).rejects.toThrow("last_admin");
    await setRole(admin, memberId, 1, "admin");
    await leave(admin);
    await expect(setRole(admin, memberId, 2, "member")).rejects.toThrow("forbidden");
  });

  it("lets an admin mark someone left, once", async () => {
    await markLeft(admin, memberId, 1);
    expect((await row(memberId)).left_at).not.toBeNull();
    expect((await logs("member.marked_left"))[0].actor_member_id).toBe(adminId);
    await expect(markLeft(admin, memberId, 2)).rejects.toThrow("already_left");
    await expect(setRole(admin, memberId, 2, "admin")).rejects.toThrow("cannot_promote");
  });
});

describe("correcting times", () => {
  it("reads wall-clock time in the trip's zone and audits before and after", async () => {
    const original = await row(memberId);
    await correct(admin, memberId, 1, "2026-03-01T09:30", "2026-03-04T18:00");
    const updated = await row(memberId);
    expect(updated.joined_at.toISOString()).toBe("2026-03-01T04:00:00.000Z");
    expect(updated.left_at!.toISOString()).toBe("2026-03-04T12:30:00.000Z");
    const [log] = await logs("member.times_corrected");
    expect(log).toMatchObject({ actor_member_id: adminId, entity_id: memberId });
    expect(log.details.reason).toBe("Arrived earlier");
    expect(new Date((log.details.before as { joined_at: string }).joined_at).getTime()).toBe(
      original.joined_at.getTime(),
    );

    // A null departure puts the person back, and is audited as well.
    await correct(admin, memberId, 2, "2026-03-01T09:30", null, "Left by mistake");
    expect((await row(memberId)).left_at).toBeNull();
    expect(await logs("member.times_corrected")).toHaveLength(2);
  });

  it("rejects missing reasons, impossible or future times and no-ops", async () => {
    await expect(correct(admin, memberId, 1, "2026-03-01T09:00", null, "  ")).rejects.toThrow(
      "reason_required",
    );
    await expect(
      correct(admin, memberId, 1, "2026-03-02T09:00", "2026-03-01T09:00"),
    ).rejects.toThrow("invalid_times");
    await expect(correct(admin, memberId, 1, "2099-01-01T00:00")).rejects.toThrow("future_time");
    const [{ local }] = (
      await db.query<{ local: string }>(
        `select to_char(joined_at at time zone '${TZ}', 'YYYY-MM-DD"T"HH24:MI') as local
         from trip_members where id = $1`,
        [memberId],
      )
    ).rows;
    await expect(correct(admin, memberId, 1, local)).rejects.toThrow("nothing_changed");
    await expect(correct(admin, adminId, 1, "2026-03-01T09:00", "2026-03-02T09:00")).rejects.toThrow(
      "last_admin",
    );
    expect(await logs("member.times_corrected")).toHaveLength(0);
  });

  it("never rewrites shares, but counts those now outside the window", async () => {
    await correct(admin, adminId, 1, "2026-03-01T00:00");
    await correct(admin, memberId, 1, "2026-03-01T00:00");
    await call(
      admin,
      "select save_expense($1,$2,null,'Cab',1000,'transport',$3,$4,'equal',$5)",
      [
        tripId,
        crypto.randomUUID(),
        "2026-03-02T10:00:00+05:30",
        adminId,
        JSON.stringify([
          { member_id: adminId, share_minor: 500 },
          { member_id: memberId, share_minor: 500 },
        ]),
      ],
    );
    expect(await correct(admin, memberId, 2, "2026-03-05T00:00")).toEqual([{ outside: 1 }]);
    const shares = await db.query<{ share_minor: number }>("select share_minor from expense_shares");
    expect(shares.rows.map((s) => Number(s.share_minor))).toEqual([500, 500]);
  });
});

describe("invitations", () => {
  it("stops working once revoked or replaced", async () => {
    const stranger = await createUser(db, "karan");
    const create = () =>
      as<{ token: string; code: string }>(db, admin, "select * from create_invitation($1)", [
        tripId,
      ]);
    const [first] = await create();
    const [second] = await create();
    await expect(call(stranger, "select join_trip($1)", [first.token])).rejects.toThrow(
      "invalid_invitation",
    );
    await call(admin, "select revoke_invitation($1)", [tripId]);
    await expect(call(stranger, "select join_trip($1)", [second.code])).rejects.toThrow(
      "invalid_invitation",
    );
  });
});

describe("demo trips", () => {
  it("lets the demo admin manage sample people but not make them admins", async () => {
    const demo = await createUser(db, "demo", { anonymous: true });
    const [{ create_demo_trip: demoTrip }] = await as<{ create_demo_trip: string }>(
      db,
      demo,
      "select create_demo_trip()",
    );
    const [guest] = await as<Row>(
      db,
      demo,
      "select * from trip_members where trip_id = $1 and display_name = 'Riya'",
      [demoTrip],
    );
    await expect(setRole(demo, guest.id, guest.version, "admin")).rejects.toThrow("cannot_promote");
    await markLeft(demo, guest.id, guest.version);
    // Nothing about the demo account reaches a real trip.
    await expect(setRole(demo, memberId, 1, "admin")).rejects.toThrow("forbidden");
  });
});

describe("date-only costs match the financial engine", () => {
  it("gives the same answer on and around the joining and departure days", async () => {
    // Joins 23:30 and leaves 00:15 local, which are different dates in UTC.
    await correct(admin, adminId, 1, "2026-03-01T00:00");
    await correct(admin, memberId, 1, "2026-03-03T23:30", "2026-03-06T00:15");
    const { joined_at, left_at } = await row(memberId);
    const engineMember = { id: memberId, periods: [{ joinedAt: joined_at, leftAt: left_at }] };

    for (const date of ["2026-03-02", "2026-03-03", "2026-03-05", "2026-03-06", "2026-03-07"]) {
      const id = crypto.randomUUID();
      await call(
        admin,
        "select save_expense($1,$2,null,'Day pass',100,'activities',null,$3,'exact',$4,false,null,$5)",
        [
          tripId,
          id,
          adminId,
          JSON.stringify([
            { member_id: adminId, share_minor: 100 },
            // Zero is a valid exact share.
            { member_id: memberId, share_minor: 0, override_reason: "Booked ahead" },
          ]),
          date,
        ],
      );
      const [participant] = (
        await db.query<{ is_override: boolean; override_reason: string | null }>(
          "select * from expense_participants where expense_id = $1 and member_id = $2",
          [id, memberId],
        )
      ).rows;
      const engine = evaluateEligibility({
        member: engineMember,
        when: { precision: "date", date },
        timeZone: TZ,
      });
      expect([date, participant.is_override]).toEqual([date, !engine.included]);
      expect(participant.override_reason).toBe(engine.included ? null : "Booked ahead");
    }
  });
});
