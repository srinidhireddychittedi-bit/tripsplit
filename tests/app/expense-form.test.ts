import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ExpenseForm } from "@/features/expenses/expense-form";

vi.mock("@/features/expenses/actions", () => ({ saveExpense: vi.fn() }));

const render = (isAdmin: boolean, date: string) =>
  renderToStaticMarkup(
    createElement(ExpenseForm, {
      tripId: "t",
      expenseId: "e",
      currency: "INR",
      timeZone: "Asia/Kolkata",
      isAdmin,
      people: [
        { id: "a", display_name: "Aman", joined_at: "2026-12-07T17:40:00Z", left_at: null },
      ],
      draft: {
        version: "",
        title: "",
        amount: "",
        category: "food",
        date,
        time: "10:00",
        paidBy: "a",
        splitType: "equal",
        isFixed: false,
        notes: "",
        reason: "",
        participants: null,
        exact: {},
      },
    }),
  );

describe("someone who joined after the expense", () => {
  it("is explained with their join time and a way to fix it", () => {
    const html = render(false, "2026-12-04");
    expect(html).toContain("Joined the trip after this (7 Dec 2026, 23:10).");
    expect(html).toContain("Only an admin can include them");
    expect(html).toContain('href="/trips/t/members"');
    expect(html).toContain("disabled");
  });

  it("can be ticked by an admin", () => {
    const html = render(true, "2026-12-04");
    expect(html).toContain("Tick anyone who should still pay");
    expect(html).not.toContain('disabled=""');
  });

  it("shows no hint when everyone was there", () => {
    expect(render(false, "2026-12-08")).not.toContain("not on the trip then");
  });
});
