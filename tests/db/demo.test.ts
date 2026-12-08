/**
 * The sample trip a judge sees: create_demo_trip plus the same enrichment
 * calls startDemo() makes (src/features/demo/enrich.ts), as the demo user.
 */
import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { calculateBalances, settle } from "@/domain";
import { as, createDatabase, createUser, type User } from "./harness";

let db: PGlite;
let demo: User;
let tripId: string;
const q = <T>(sql: string, p: unknown[] = []) => as<T>(db, demo, sql, p);

beforeAll(async () => {
  db = await createDatabase();
  demo = await createUser(db, "demo", { anonymous: true });
  [{ create_demo_trip: tripId }] = await q<{ create_demo_trip: string }>("select create_demo_trip()");
  const [{ start_date }] = await q<{ start_date: string }>("select start_date::text from trips where id=$1", [tripId]);
  const day = (n: number, t: string) => {
    const d = new Date(`${start_date}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return `${d.toISOString().slice(0, 10)} ${t}`;
  };
  const stops = await q<{ id: string; name: string }>("select id, name from route_stops where trip_id=$1 order by position", [tripId]);
  const times: Record<string, [string | null, string | null]> = {
    Delhi: [null, day(0, "06:00")], Jaipur: [day(0, "10:30"), day(2, "08:00")],
    Ajmer: [day(2, "10:30"), day(2, "15:00")], Pushkar: [day(2, "15:45"), day(4, "07:00")],
    Udaipur: [day(4, "13:00"), null],
  };
  for (const s of stops) {
    const [{ route_version }] = await q<{ route_version: number }>("select route_version from trips where id=$1", [tripId]);
    await q("select update_stop($1,$2,$3,$4,$5,null,$6)", [s.id, route_version, s.name, ...times[s.name], `notes for ${s.name}`]);
  }
  const m = Object.fromEntries((await q<{ id: string; display_name: string; version: number; joined: string }>(
    "select id, display_name, version, to_char(joined_at at time zone 'Asia/Kolkata','YYYY-MM-DD HH24:MI') joined from trip_members where trip_id=$1", [tripId],
  )).map((r) => [r.display_name.split(" ")[0], r]));
  await q("select correct_membership_times($1,$2,$3,$4,$5)", [m.Riya.id, m.Riya.version, m.Riya.joined, "Sample trip", day(3, "18:00")]);
  await q("select save_expense($1,$2,null,'Camel safari',150000,'activities',$3,$4,'exact',$5,false,null)", [
    tripId, crypto.randomUUID(), `${day(3, "19:00")}+05:30`, m.Neha.id,
    JSON.stringify([[m.Aman.id, 60000], [m.Karan.id, 40000], [m.Neha.id, 50000]].map(([member_id, share_minor]) => ({ member_id, share_minor }))),
  ]);
});

describe("demo trip", () => {
  it("has times and notes on every stop", async () => {
    const r = await q<{ n: number }>("select count(*)::int n from route_stops where trip_id=$1 and notes is not null and (arrival_at is not null or departure_at is not null)", [tripId]);
    expect(r[0].n).toBe(5);
  });

  it("charges Neha nothing before she joined and Riya nothing after she left", async () => {
    const shares = await q<{ who: string; title: string; share: number }>(
      "select split_part(m.display_name,' ',1) who, e.title, s.share_minor::int share from expense_shares s join expenses e on e.id=s.expense_id join trip_members m on m.id=s.member_id where e.trip_id=$1",
      [tripId],
    );
    expect(shares.filter((s) => s.who === "Neha").map((s) => s.title).sort()).toEqual(["Camel safari", "Scooter rental"].sort());
    expect(shares.some((s) => s.who === "Riya" && s.title === "Camel safari")).toBe(false);
  });

  it("balances sum to zero and settle", async () => {
    const ex = await q<{ id: string; paid_by: string; amount_minor: string }>("select id, paid_by, amount_minor from expenses where trip_id=$1", [tripId]);
    const sh = await q<{ expense_id: string; member_id: string; share_minor: string }>("select expense_id, member_id, share_minor from expense_shares where trip_id=$1", [tripId]);
    const ids = (await q<{ id: string }>("select id from trip_members where trip_id=$1", [tripId])).map((r) => r.id);
    const sheet = calculateBalances(ids, ex.map((e) => ({ paidBy: e.paid_by, amount: Number(e.amount_minor),
      shares: sh.filter((s) => s.expense_id === e.id).map((s) => ({ memberId: s.member_id, amount: Number(s.share_minor) })) })), []);
    if (!sheet.ok) throw new Error(sheet.error.message);
    expect(sheet.balances.reduce((a, b) => a + b.outstanding, 0)).toBe(0);
    const plan = settle(sheet.balances.map((b) => ({ memberId: b.memberId, amount: b.outstanding })));
    expect(plan.ok).toBe(true);
    console.log(JSON.stringify(sheet.balances.map((b) => b.outstanding)));
  });
});
