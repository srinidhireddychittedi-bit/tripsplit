import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { as, createDatabase, createUser, type User } from "./harness";

let db: PGlite;
let aman: User;
let riya: User;
let neha: User;

/** A date this many days from today in the trip's zone. */
const day = (offset: number) =>
  new Date(Date.now() + 330 * 60_000 + offset * 864e5).toISOString().slice(0, 10);

type MemberRow = { id: string; user_id: string; version: number; joined_at: Date };

async function trip(start: number) {
  const [{ id }] = await as<{ id: string }>(
    db,
    aman,
    "select create_trip('Rajasthan', $1, $2, 'Delhi', 'Udaipur') as id",
    [day(start), day(start + 5)],
  );
  const [{ token }] = await as<{ token: string }>(db, aman, "select * from create_invitation($1)", [
    id,
  ]);
  for (const user of [riya, neha]) await as(db, user, "select join_trip($1)", [token]);
  return id;
}

const member = async (tripId: string, user: User) =>
  (
    await db.query<MemberRow>("select * from trip_members where trip_id = $1 and user_id = $2", [
      tripId,
      user.id,
    ])
  ).rows[0];

async function setTimes(tripId: string, user: User, joined: string, left: string | null = null) {
  const m = await member(tripId, user);
  return as(db, aman, "select correct_membership_times($1, $2, $3, 'Arrives later', $4)", [
    m.id,
    m.version,
    joined,
    left,
  ]);
}

async function spend(tripId: string, by: User, on: string, people: User[]) {
  const ids = await Promise.all(people.map(async (u) => (await member(tripId, u)).id));
  return as(
    db,
    by,
    "select save_expense($1, $2, null, 'Hotel', $3, 'stay', now(), $4, 'equal', $5, true, null, $6)",
    [
      tripId,
      crypto.randomUUID(),
      1000 * ids.length,
      (await member(tripId, by)).id,
      JSON.stringify(ids.map((member_id) => ({ member_id, share_minor: 1000 }))),
      on,
    ],
  );
}

const updateTrip = (user: User, id: string, version: number, name: string, a: string, b: string) =>
  as(db, user, "select update_trip($1, $2, $3, $4, $5)", [id, version, name, a, b]);

beforeEach(async () => {
  db = await createDatabase();
  aman = await createUser(db, "aman");
  riya = await createUser(db, "riya");
  neha = await createUser(db, "neha");
});

describe("membership dates", () => {
  it("lets an admin set a day-4 joining date on a trip that has not started", async () => {
    const id = await trip(10);
    await setTimes(id, neha, `${day(13)}T09:00`);
    await expect(spend(id, riya, day(10), [aman, riya, neha])).rejects.toThrow("ineligible_member");
    await spend(id, riya, day(10), [aman, riya]);
    await spend(id, riya, day(13), [aman, riya, neha]);
  });

  it("refuses times after the trip ends", async () => {
    const id = await trip(10);
    await expect(setTimes(id, neha, `${day(16)}T09:00`)).rejects.toThrow("future_time");
  });

  it("explains why someone who has not joined yet cannot be marked as left", async () => {
    const id = await trip(10);
    await setTimes(id, neha, `${day(13)}T09:00`);
    await expect(as(db, neha, "select leave_trip($1)", [id])).rejects.toThrow("not_joined_yet");
  });

  it("counts the creator from the start of a trip that has already begun", async () => {
    const id = await trip(-3);
    await spend(id, aman, day(-3), [aman]);
    // Others still count from when they actually joined.
    await expect(spend(id, riya, day(-3), [riya])).rejects.toThrow("ineligible_member");
  });

  it("counts the creator of a future trip from now", async () => {
    const id = await trip(10);
    expect(Math.abs((await member(id, aman)).joined_at.getTime() - Date.now())).toBeLessThan(60_000);
  });
});

describe("trip settings", () => {
  it("lets only an admin change the name and dates, once per version", async () => {
    const id = await trip(10);
    await expect(updateTrip(riya, id, 1, "Mine", day(10), day(12))).rejects.toThrow("forbidden");
    await expect(updateTrip(aman, id, 1, "Goa", day(12), day(10))).rejects.toThrow("invalid_dates");
    await updateTrip(aman, id, 1, " Goa ", day(11), day(14));
    await expect(updateTrip(aman, id, 1, "Old", day(11), day(14))).rejects.toThrow(
      "version_conflict",
    );
    const [row] = (
      await db.query<{ name: string; version: number }>(
        "select name, version from trips where id = $1",
        [id],
      )
    ).rows;
    expect(row).toEqual({ name: "Goa", version: 2 });
  });
});
