import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BalancesPage from "@/app/(app)/trips/[tripId]/balances/page";

const state = vi.hoisted(() => ({
  me: { id: "a", role: "admin", left_at: null as string | null },
  status: "closed",
  paid: false,
}));

vi.mock("@/features/balances/actions", () => ({
  closeTrip: vi.fn(),
  reopenTrip: vi.fn(),
  setPaid: vi.fn(),
}));
vi.mock("@/features/trips/context", () => ({
  loadTrip: async () => ({
    trip: {
      id: "t",
      status: state.status,
      currency_code: "INR",
      timezone: "Asia/Kolkata",
      ledger_version: 1,
      trip_members: [{ id: "a" }, { id: "b" }, { id: "c" }],
    },
    me: state.me,
    names: new Map([
      ["a", "Aman"],
      ["b", "Riya"],
      ["c", "Neha"],
    ]),
  }),
}));
vi.mock("@/features/expenses/queries", () => ({
  listExpenses: async () => [],
  toLedger: vi.fn(),
}));
// Riya pays Aman. With no expenses, a paid row leaves Aman owing it back.
vi.mock("@/features/balances/queries", () => ({
  listSettlements: async () => [
    {
      id: "s",
      from_member_id: "b",
      to_member_id: "a",
      amount_minor: 100,
      status: state.paid ? "paid" : "pending",
      paid_at: state.paid ? "2026-12-07T10:00:00Z" : null,
      marked_by: state.paid ? "b" : null,
      version: 1,
    },
  ],
}));

const render = async () =>
  renderToStaticMarkup(await BalancesPage({ params: Promise.resolve({ tripId: "t" }) }));
const as = (id: string, role = "member", left_at: string | null = null) => {
  state.me = { id, role, left_at };
};

beforeEach(() => {
  state.status = "closed";
  state.paid = false;
});

describe("closed trip", () => {
  it.each([
    ["an admin", "c", "admin", true, true],
    ["the receiver", "a", "member", true, true],
    ["the payer", "b", "member", true, false],
    ["someone else", "c", "member", false, false],
  ])("offers %s the right payment buttons", async (_, id, role, mark, undo) => {
    as(id, role);
    expect((await render()).includes("Mark as paid")).toBe(mark);
    state.paid = true;
    expect((await render()).includes("Undo, not paid")).toBe(undo);
  });

  it("lets only an admin reopen, and a departed payer still pay", async () => {
    as("b", "member", "2026-12-06T10:00:00Z");
    const html = await render();
    expect(html).toContain("Mark as paid");
    expect(html).not.toContain("Reopen trip");
    as("a", "admin");
    expect(await render()).toContain("Reopen trip");
  });
});

describe("payment record", () => {
  it("shows who paid whom, how much, when and who recorded it", async () => {
    state.paid = true;
    as("c");
    const html = await render();
    for (const text of ["Riya", "Aman", "₹1.00", ">Paid<", "recorded by Riya", "7 Dec 2026"]) {
      expect(html).toContain(text);
    }
  });
});

describe("open trip", () => {
  it("lists past payments without buttons and offers closing to admins", async () => {
    state.status = "active";
    state.paid = true;
    as("a", "admin");
    const html = await render();
    expect(html).toContain("Already paid");
    expect(html).toContain("Close trip");
    expect(html).not.toContain("Undo, not paid");
    as("b");
    expect(await render()).not.toContain("Close trip");
  });

  it("says that payments are marked after closing", async () => {
    state.status = "active";
    state.paid = true;
    as("a", "admin");
    expect(await render()).toContain("To mark payments as paid, close the trip below.");
    as("b");
    expect(await render()).toContain("after an admin closes the trip");
  });
});
