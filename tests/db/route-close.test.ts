import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import {
  insertStop,
  moveStop,
  reconcileSegments,
  removeStop,
  type Segment,
} from "@/domain/route";
import { calculateBalances, settle, type LedgerExpense, type Payment } from "@/domain";
import { as, createDatabase, createUser, type User } from "./harness";

let db: PGlite;
let admin: User;
let member: User;
let third: User;
let outsider: User;
let tripId: string;
let ids: { admin: string; member: string; third: string };

const rows = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows;
const trip = async () =>
  (
    await rows<{ status: string; route_version: number; ledger_version: string }>(
      "select * from trips where id = $1",
      [tripId],
    )
  )[0];
const stops = () =>
  rows<{ id: string; name: string; position: number }>(
    "select * from route_stops where trip_id = $1 order by position",
    [tripId],
  );
const segments = () =>
  rows<{ id: string; from_stop_id: string; to_stop_id: string; mode: string | null }>(
    "select * from route_segments where trip_id = $1",
    [tripId],
  );
const legs = async () => {
  const names = new Map((await stops()).map((s) => [s.id, s.name]));
  return (await segments())
    .map((g) => `${names.get(g.from_stop_id)}>${names.get(g.to_stop_id)}:${g.mode ?? "?"}`)
    .sort();
};

const add = async (user: User, position: number, name: string) =>
  as(db, user, "select add_stop($1, $2, $3, $4)", [
    tripId,
    (await trip()).route_version,
    position,
    name,
  ]);
const remove = async (user: User, stopId: string) =>
  as(db, user, "select remove_stop($1, $2)", [stopId, (await trip()).route_version]);
const reorder = async (user: User, order: string[]) =>
  as(db, user, "select reorder_stops($1, $2, $3)", [tripId, (await trip()).route_version, order]);
const setMode = async (user: User, segmentId: string, mode: string | null) =>
  as(db, user, "select set_segment_mode($1, $2, $3)", [
    segmentId,
    (await trip()).route_version,
    mode,
  ]);

beforeEach(async () => {
  db = await createDatabase();
  [admin, member, third, outsider] = await Promise.all(
    ["aman", "riya", "karan", "mallory"].map((name) => createUser(db, name)),
  );
  [{ create_trip: tripId }] = await as<{ create_trip: string }>(
    db,
    admin,
    "select create_trip('Rajasthan', '2026-12-10', '2026-12-15', 'Delhi', 'Udaipur')",
  );
  const [{ token }] = await as<{ token: string }>(db, admin, "select * from create_invitation($1)", [
    tripId,
  ]);
  await as(db, member, "select join_trip($1)", [token]);
  await as(db, third, "select join_trip($1)", [token]);
  const people = await rows<{ id: string; user_id: string }>("select * from trip_members");
  const of = (user: User) => people.find((p) => p.user_id === user.id)!.id;
  ids = { admin: of(admin), member: of(member), third: of(third) };
});

describe("route editing", () => {
  it("keeps modes for legs that survive and leaves new legs unchosen", async () => {
    await add(member, 1, "Jaipur");
    await add(member, 2, "Pushkar");
    for (const segment of await segments()) await setMode(member, segment.id, "train");
    await add(member, 2, "Ajmer");
    expect(await legs()).toEqual([
      "Ajmer>Pushkar:?",
      "Delhi>Jaipur:train",
      "Jaipur>Ajmer:?",
      "Pushkar>Udaipur:train",
    ]);
  });

  it("agrees with the domain code through a run of changes", async () => {
    let order = (await stops()).map((s) => s.id);
    let model: (Segment & { mode: string | null })[] = (await segments()).map((g) => ({
      fromStopId: g.from_stop_id,
      toStopId: g.to_stop_id,
      mode: g.mode,
    }));
    const apply = (next: string[]) => {
      order = next;
      const plan = reconcileSegments(order, model);
      model = [...plan.keep, ...plan.add.map((s) => ({ ...s, mode: null }))];
    };
    const key = (s: Segment & { mode: string | null }) => `${s.fromStopId}>${s.toStopId}:${s.mode}`;
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;

    for (let step = 0; step < 25; step++) {
      const action = order.length <= 2 ? 0 : random(3);
      if (action === 0) {
        const at = random(order.length + 1);
        await add(admin, at, `Stop ${step}`);
        const added = (await stops()).find((s) => !order.includes(s.id))!.id;
        apply(insertStop(order, added, at));
      } else if (action === 1) {
        const id = order[random(order.length)];
        await remove(admin, id);
        model = model.filter((s) => s.fromStopId !== id && s.toStopId !== id);
        apply(removeStop(order, id));
      } else {
        const next = moveStop(order, order[random(order.length)], random(order.length));
        await reorder(admin, next);
        apply(next);
      }
      const current = await segments();
      const target = current[random(current.length)];
      await setMode(admin, target.id, "bus");
      model.find(
        (s) => s.fromStopId === target.from_stop_id && s.toStopId === target.to_stop_id,
      )!.mode = "bus";

      expect((await stops()).map((s) => [s.id, s.position])).toEqual(order.map((id, i) => [id, i]));
      expect(
        (await segments())
          .map((g) => key({ fromStopId: g.from_stop_id, toStopId: g.to_stop_id, mode: g.mode }))
          .sort(),
      ).toEqual(model.map(key).sort());
    }
  });

  it("stores times as wall-clock time in the trip's zone", async () => {
    const [stop] = await stops();
    await as(db, member, "select update_stop($1, $2, 'New Delhi', $3, $4, 90, ' Gate 2 ')", [
      stop.id,
      (await trip()).route_version,
      "2026-12-10T08:00",
      "2026-12-10T09:30",
    ]);
    const [saved] = await rows<{ name: string; arrival_at: Date; notes: string }>(
      "select * from route_stops where id = $1",
      [stop.id],
    );
    expect(saved).toMatchObject({ name: "New Delhi", notes: "Gate 2" });
    expect(saved.arrival_at.toISOString()).toBe("2026-12-10T02:30:00.000Z");
  });

  it("rejects bad input and stale versions", async () => {
    const [first, last] = await stops();
    const version = (await trip()).route_version;
    await expect(remove(admin, first.id)).rejects.toThrow("too_few_stops");
    await expect(add(admin, 5, "Far")).rejects.toThrow("invalid_position");
    await expect(add(admin, 1, "  ")).rejects.toThrow();
    await expect(reorder(admin, [first.id, first.id])).rejects.toThrow("invalid_order");
    await expect(reorder(admin, [last.id])).rejects.toThrow("invalid_order");
    await expect(setMode(admin, (await segments())[0].id, "rocket")).rejects.toThrow(
      "invalid_mode",
    );
    await expect(
      as(db, admin, "select add_stop($1, $2, 1, 'X', '2026-12-11T10:00', '2026-12-11T09:00')", [
        tripId,
        version,
      ]),
    ).rejects.toThrow("invalid_times");
    await expect(
      as(db, admin, "select add_stop($1, $2, 1, 'X')", [tripId, version + 1]),
    ).rejects.toThrow("version_conflict");
    expect(await stops()).toHaveLength(2);
  });

  it("is limited to active members of an open trip", async () => {
    const [first] = await stops();
    await expect(add(outsider, 1, "X")).rejects.toThrow("forbidden");
    await expect(remove(outsider, first.id)).rejects.toThrow("forbidden");
    await expect(add(null as unknown as User, 1, "X")).rejects.toThrow("permission denied");
    await as(db, member, "select leave_trip($1)", [tripId]);
    await expect(add(member, 1, "X")).rejects.toThrow("forbidden");
    await db.exec("update trips set status = 'closed', closed_at = now()");
    await expect(add(admin, 1, "X")).rejects.toThrow("trip_closed");
  });
});

type Transfer = { from_member_id: string; to_member_id: string; amount_minor: number | string };

const addExpense = (payer: string, shares: [string, number][]) =>
  as(db, admin, "select save_expense($1,$2,null,'Hotel',$3,'stay',now(),$4,'exact',$5)", [
    tripId,
    crypto.randomUUID(),
    shares.reduce((sum, [, amount]) => sum + amount, 0),
    payer,
    JSON.stringify(shares.map(([member_id, share_minor]) => ({ member_id, share_minor }))),
  ]);

/** What the app will send: the domain engine's plan for the stored ledger. */
async function plan(): Promise<Transfer[]> {
  const expenses = await rows<{ id: string; paid_by: string; amount_minor: string }>(
    "select * from expenses where deleted_at is null",
  );
  const shares = await rows<{ expense_id: string; member_id: string; share_minor: string }>(
    "select * from expense_shares",
  );
  const paid = await rows<{ from_member_id: string; to_member_id: string; amount_minor: string }>(
    "select * from settlements where status = 'paid'",
  );
  const sheet = calculateBalances(
    Object.values(ids),
    expenses.map(
      (e): LedgerExpense => ({
        paidBy: e.paid_by,
        amount: Number(e.amount_minor),
        shares: shares
          .filter((s) => s.expense_id === e.id)
          .map((s) => ({ memberId: s.member_id, amount: Number(s.share_minor) })),
      }),
    ),
    paid.map(
      (p): Payment => ({
        from: p.from_member_id,
        to: p.to_member_id,
        amount: Number(p.amount_minor),
      }),
    ),
  );
  if (!sheet.ok) throw new Error(sheet.error.message);
  const result = settle(
    sheet.balances.map((b) => ({ memberId: b.memberId, amount: b.outstanding })),
  );
  if (!result.ok) throw new Error(result.error.message);
  return result.transfers.map((t) => ({
    from_member_id: t.from,
    to_member_id: t.to,
    amount_minor: t.amount,
  }));
}

const close = async (user: User, transfers: Transfer[], version?: number) =>
  as(db, user, "select close_trip($1, $2, $3)", [
    tripId,
    version ?? Number((await trip()).ledger_version),
    JSON.stringify(transfers),
  ]);

const settlements = () =>
  rows<{ id: string; from_member_id: string; status: string; version: number }>(
    "select * from settlements order by amount_minor",
  );

const mark = (user: User, id: string, version: number, paid = true) =>
  as(db, user, "select set_settlement_paid($1, $2, $3)", [id, version, paid]);

describe("closing and settling", () => {
  beforeEach(async () => {
    await addExpense(ids.admin, [
      [ids.admin, 300],
      [ids.member, 300],
      [ids.third, 300],
    ]);
  });

  it("accepts the engine's plan, stores it and freezes the trip", async () => {
    await close(admin, await plan());
    expect((await trip()).status).toBe("closed");
    expect((await settlements()).map((s) => s.status)).toEqual(["pending", "pending"]);
    await expect(addExpense(ids.admin, [[ids.admin, 1]])).rejects.toThrow("trip_closed");
    await expect(close(admin, [])).rejects.toThrow("trip_closed");
  });

  it("rejects anything that does not clear the balances exactly", async () => {
    const good = await plan();
    const t = (from: string, to: string, amount: number | string): Transfer => ({
      from_member_id: from,
      to_member_id: to,
      amount_minor: amount,
    });
    const wrong: Transfer[][] = [
      [],
      good.slice(1),
      [...good, good[0]],
      // Same net effect, but money goes round in a circle.
      [...good, t(ids.member, ids.third, 5), t(ids.third, ids.member, 5)],
      [t(ids.member, ids.third, 300), t(ids.third, ids.admin, 600)],
    ];
    for (const transfers of wrong) {
      await expect(close(admin, transfers)).rejects.toThrow("transfers_do_not_settle");
    }
    for (const bad of [
      t(ids.member, ids.member, 300),
      t(crypto.randomUUID(), ids.admin, 300),
      t(ids.member, ids.admin, "300.5"),
      t(ids.member, ids.admin, -300),
    ]) {
      await expect(close(admin, [bad])).rejects.toThrow("invalid_transfers");
    }
    expect((await trip()).status).toBe("active");
    expect(await settlements()).toHaveLength(0);
  });

  it("needs an admin who saw the latest figures", async () => {
    const stale = Number((await trip()).ledger_version) - 1;
    await expect(close(member, await plan())).rejects.toThrow("forbidden");
    await expect(close(outsider, await plan())).rejects.toThrow("forbidden");
    await expect(close(admin, await plan(), stale)).rejects.toThrow("version_conflict");
  });

  it("lets the right people mark and unmark payments", async () => {
    await close(admin, await plan());
    const [one] = await settlements();
    const sender = one.from_member_id === ids.member ? member : third;
    const bystander = sender === member ? third : member;

    await expect(mark(bystander, one.id, 1)).rejects.toThrow("forbidden");
    await expect(mark(outsider, one.id, 1)).rejects.toThrow("forbidden");
    await mark(sender, one.id, 1);
    await expect(mark(sender, one.id, 2, false)).rejects.toThrow("forbidden");
    await expect(mark(admin, one.id, 1, false)).rejects.toThrow("version_conflict");
    await mark(admin, one.id, 2, false);
    expect((await settlements())[0].status).toBe("pending");
  });

  it("keeps payments made when reopened and counts them next time", async () => {
    await close(admin, await plan());
    const [one] = await settlements();
    await mark(admin, one.id, 1);
    await expect(as(db, member, "select reopen_trip($1)", [tripId])).rejects.toThrow("forbidden");
    await as(db, admin, "select reopen_trip($1)", [tripId]);
    expect((await settlements()).map((s) => s.status)).toEqual(["paid"]);
    await expect(mark(admin, one.id, 2, false)).rejects.toThrow("trip_not_closed");

    const next = await plan();
    expect(next).toHaveLength(1);
    await close(admin, next);
    expect((await settlements()).map((s) => s.status).sort()).toEqual(["paid", "pending"]);
  });
});

describe("permissions of the new functions", () => {
  const NEW = [
    "add_stop",
    "close_trip",
    "remove_stop",
    "reopen_trip",
    "reorder_stops",
    "set_segment_mode",
    "set_settlement_paid",
    "update_stop",
  ];

  it("grants them to signed-in users only, with a fixed search path", async () => {
    const found = await rows<{
      proname: string;
      anon: boolean;
      auth: boolean;
      prosecdef: boolean;
      config: string;
    }>(
      `select p.proname, has_function_privilege('anon', p.oid, 'execute') as anon,
         has_function_privilege('authenticated', p.oid, 'execute') as auth,
         p.prosecdef, array_to_string(p.proconfig, ',') as config
       from pg_proc p where p.pronamespace = 'public'::regnamespace
         and p.proname = any($1) order by 1`,
      [NEW],
    );
    expect(found.map((f) => f.proname)).toEqual(NEW);
    for (const f of found) {
      expect(f).toMatchObject({
        anon: false,
        auth: true,
        prosecdef: true,
        config: 'search_path=""',
      });
    }
  });

  it("keeps the helpers private", async () => {
    await expect(as(db, admin, "select private.reconcile_segments($1)", [tripId])).rejects.toThrow(
      "permission denied",
    );
  });
});
