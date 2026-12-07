import { describe, expect, it } from "vitest";
import { isEligible } from "@/domain/eligibility";
import { splitEqual } from "@/domain/splitting";
import { as, createDatabase, createUser } from "./harness";

describe("the database agrees with the domain code", () => {
  it("accepts domain splits and flags the same people as outside their window", async () => {
    const db = await createDatabase();
    const admin = await createUser(db, "aman");
    const [{ create_trip: tripId }] = await as<{ create_trip: string }>(
      db,
      admin,
      "select create_trip('t', '2026-12-01', '2026-12-09', 'a', 'b')",
    );
    const joinedAt = "2026-12-03T03:30:00.000Z";
    const leftAt = "2026-12-05T12:30:00.000Z";
    await db.query("update trip_members set joined_at = $1 where trip_id = $2", [
      "2026-12-01T00:00:00Z",
      tripId,
    ]);
    const { rows } = await db.query<{ id: string }>(
      `insert into trip_members (trip_id, display_name, joined_at, left_at)
       values ($1, 'x', $2, $3), ($1, 'y', $2, $3) returning id`,
      [tripId, joinedAt, leftAt],
    );
    const [me] = await as<{ id: string }>(db, admin, "select id from trip_members where user_id = $1", [
      admin.id,
    ]);
    const ids = [me.id, ...rows.map((r) => r.id)];

    const instants = [
      "2026-12-03T03:29:59.999Z",
      joinedAt,
      "2026-12-05T12:29:59.999Z",
      leftAt,
    ];
    for (const at of instants) {
      const expenseId = crypto.randomUUID();
      const shares = splitEqual(1000, ids).map((s) => ({
        member_id: s.memberId,
        share_minor: s.amount,
      }));
      await as(db, admin, "select save_expense($1,$2,null,'t',1000,'food',$3,$4,'equal',$5)", [
        tripId,
        expenseId,
        at,
        me.id,
        JSON.stringify(shares),
      ]);
      const [{ is_override }] = await as<{ is_override: boolean }>(
        db,
        admin,
        "select is_override from expense_participants where expense_id = $1 and member_id = $2",
        [expenseId, rows[0].id],
      );
      expect(is_override, at).toBe(!isEligible({ joinedAt, leftAt }, at));
    }
    await db.close();
  });
});
