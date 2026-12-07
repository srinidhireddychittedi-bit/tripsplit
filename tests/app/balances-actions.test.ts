import { beforeEach, describe, expect, it, vi } from "vitest";
import { closeTrip, reopenTrip } from "@/features/balances/actions";

const state = vi.hoisted(() => ({ role: "member", left_at: null as string | null }));
const rpc = vi.hoisted(() => vi.fn(async () => ({ data: null, error: null })));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc }) }));
vi.mock("@/server/auth", () => ({ requireUser: async () => ({ id: "u" }) }));
vi.mock("@/features/trips/queries", () => ({
  getTrip: async () => ({
    trip_members: [{ id: "a", user_id: "u", role: state.role, left_at: state.left_at }],
  }),
}));
vi.mock("@/features/expenses/queries", () => ({
  listExpenses: async () => [],
  toLedger: vi.fn(),
}));
vi.mock("@/features/balances/queries", () => ({ listSettlements: async () => [] }));

const form = () => {
  const data = new FormData();
  data.set("tripId", "3f0f7a3e-5b1a-4c55-9d55-0d1c5a1b2c3d");
  data.set("ledgerVersion", "1");
  return data;
};

beforeEach(() => {
  rpc.mockClear();
  state.role = "member";
  state.left_at = null;
});

describe.each([
  ["close", closeTrip],
  ["reopen", reopenTrip],
])("the server %s action", (_, action) => {
  it("stops a member, or an admin who left, before the database", async () => {
    expect(await action({}, form())).toEqual({ error: "You are not allowed to do that." });
    state.role = "admin";
    state.left_at = "2026-12-01T00:00:00Z";
    expect(await action({}, form())).toHaveProperty("error");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("lets an active admin through", async () => {
    state.role = "admin";
    expect(await action({}, form())).toHaveProperty("message");
    expect(rpc).toHaveBeenCalledOnce();
  });
});
