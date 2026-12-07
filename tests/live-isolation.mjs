// Checks tenant isolation on the connected Supabase project with two throwaway
// demo (anonymous) visitors. Run: npm run test:live
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("Set the Supabase variables in .env.local");

const client = () => createClient(url, key, { auth: { persistSession: false } });
let failures = 0;
const check = (label, ok, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}${ok ? "" : ` ${detail}`}`);
};

async function visitor() {
  const db = client();
  const signIn = await db.auth.signInAnonymously();
  if (signIn.error) throw signIn.error;
  const trip = await db.rpc("create_demo_trip");
  if (trip.error) throw trip.error;
  return { db, tripId: trip.data };
}

const a = await visitor();
const b = await visitor();

const own = await a.db.from("trips").select("id, trip_members(id), route_stops(id)");
check("visitor sees exactly their own trip", own.data?.length === 1 && own.data[0].id === a.tripId);

const tables = [
  "trips", "trip_members", "route_stops", "route_segments", "expenses",
  "expense_participants", "expense_shares", "activity_logs",
];
for (const table of tables) {
  const column = table === "trips" ? "id" : "trip_id";
  const other = await b.db.from(table).select("*").eq(column, a.tripId);
  check(`other visitor reads nothing from ${table}`, !other.error && other.data.length === 0);
}

const signedOut = await client().from("trips").select("id");
check("signed-out read is refused", Boolean(signedOut.error), JSON.stringify(signedOut.data));

const write = await b.db.from("trips").update({ name: "x" }).eq("id", a.tripId);
check("direct write is refused", Boolean(write.error));

const invite = await a.db.rpc("create_invitation", { p_trip_id: a.tripId });
check("demo visitor cannot create invitations", invite.error?.message === "forbidden");

const join = await b.db.rpc("join_trip", { p_key: "ABCDEFGH23" });
check("demo visitor cannot join trips", join.error?.message === "demo_not_allowed");

await a.db.auth.signOut();
await b.db.auth.signOut();
console.log(failures ? `${failures} FAILED` : "all checks passed");
process.exitCode = failures ? 1 : 0;
