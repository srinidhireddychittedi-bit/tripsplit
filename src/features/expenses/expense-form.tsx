"use client";

import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { evaluateEligibility, formatMoney, parseAmount, splitEqual } from "@/domain";
import { formatDate, fromLocalInput, toLocalInput } from "@/lib/datetime";
import Link from "next/link";
import { useState } from "react";
import { saveExpense } from "./actions";
import { toMember, type TripPerson } from "./allocation";
import { CATEGORIES } from "./categories";

const SELECT = "field-select";

export type ExpenseDraft = {
  version: number | "";
  title: string;
  amount: string;
  category: string;
  date: string;
  time: string;
  paidBy: string;
  splitType: "equal" | "exact";
  isFixed: boolean;
  notes: string;
  reason: string;
  /** Null for a new expense: whoever was on the trip is preselected. */
  participants: string[] | null;
  exact: Record<string, string>;
};

/** Says when the person joined or left, so it is clear why they are unticked. */
function outsideNote(person: TripPerson, joinedLater: boolean, timeZone: string) {
  const local = toLocalInput(joinedLater ? person.joined_at : person.left_at!, timeZone);
  const when = `${formatDate(local.slice(0, 10))}, ${local.slice(11)}`;
  return joinedLater
    ? `Joined the trip after this (${when}).`
    : `Left the trip before this (${when}).`;
}

export function ExpenseForm({
  tripId,
  expenseId,
  currency,
  timeZone,
  people,
  isAdmin,
  draft,
}: {
  tripId: string;
  expenseId: string;
  currency: string;
  timeZone: string;
  people: TripPerson[];
  isAdmin: boolean;
  draft: ExpenseDraft;
}) {
  // Fixed when the form opens. The page refreshes itself when anyone changes the
  // trip; taking the newer version then would overwrite their edit with these
  // older values, and a new id would let a retry add the expense twice.
  const [base] = useState({ expenseId, version: draft.version });
  const [date, setDate] = useState(draft.date);
  const [time, setTime] = useState(draft.time);
  const [amount, setAmount] = useState(draft.amount);
  const [splitType, setSplitType] = useState(draft.splitType);
  const [exact, setExact] = useState(draft.exact);
  // Only explicit choices; everyone else follows the date.
  const [picked, setPicked] = useState<Record<string, boolean>>(() =>
    draft.participants
      ? Object.fromEntries(people.map((p) => [p.id, draft.participants!.includes(p.id)]))
      : {},
  );

  const rows = people.map((person) => {
    const eligibility = date
      ? evaluateEligibility({
          member: toMember(person),
          when: time
            ? { precision: "timestamp", at: fromLocalInput(`${date}T${time}`, timeZone) }
            : { precision: "date", date },
          timeZone,
        })
      : null;
    const eligible = eligibility?.included ?? true;
    const allowed = eligible || isAdmin;
    return {
      person,
      eligible,
      allowed,
      note: eligible
        ? null
        : outsideNote(person, eligibility!.status === "joined_later", timeZone),
      checked: allowed && (picked[person.id] ?? eligible),
    };
  });

  const chosen = rows.filter((row) => row.checked).map((row) => row.person.id);
  const total = parseAmount(amount, currency);
  const equalShares = new Map(
    total.ok && chosen.length
      ? splitEqual(total.minor, chosen).map((s) => [s.memberId, s.amount])
      : [],
  );
  const entered = chosen.reduce((sum, id) => {
    const share = parseAmount(exact[id] ?? "", currency, { allowZero: true });
    return sum + (share.ok ? share.minor : 0);
  }, 0);
  const left = total.ok ? total.minor - entered : 0;
  const overriding = rows.some((row) => row.checked && !row.eligible);

  return (
    <ActionForm
      action={saveExpense}
      hidden={{ tripId, expenseId: base.expenseId, version: base.version }}
      submitLabel={base.version === "" ? "Add expense" : "Save changes"}
      pendingLabel="Saving…"
    >
      {draft.version !== base.version && (
        <p role="alert" className="rounded-md border border-coral p-3 text-sm">
          Someone else changed this expense while you had it open. Reload the page to see their
          version before saving.
        </p>
      )}
      <div className="grid gap-1">
        <Label htmlFor="title">What was it for?</Label>
        <Input id="title" name="title" defaultValue={draft.title} maxLength={120} required />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1">
          <Label htmlFor="amount">Amount ({currency})</Label>
          <Input
            id="amount"
            name="amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="category">Category</Label>
          <select id="category" name="category" defaultValue={draft.category} className={SELECT}>
            {Object.entries(CATEGORIES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="date">Date</Label>
          <Input
            id="date"
            name="date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="time">Time (optional)</Label>
          <Input
            id="time"
            name="time"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="paidBy">Paid by</Label>
          <select id="paidBy" name="paidBy" defaultValue={draft.paidBy} className={SELECT}>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.display_name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="splitType">Split</Label>
          <select
            id="splitType"
            name="splitType"
            value={splitType}
            onChange={(e) => setSplitType(e.target.value as "equal" | "exact")}
            className={SELECT}
          >
            <option value="equal">Equally</option>
            <option value="exact">Exact amounts</option>
          </select>
        </div>
      </div>

      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">Who shares it?</legend>
        {rows.some((row) => !row.eligible) && (
          <p className="text-sm text-muted-foreground">
            {isAdmin
              ? "Some people were not on the trip then. Tick anyone who should still pay and say why, or "
              : "Some people were not on the trip then. Only an admin can include them, or "}
            <Link href={`/trips/${tripId}/members`} className="text-primary underline">
              correct their join or leave time
            </Link>
            .
          </p>
        )}
        {rows.map(({ person, allowed, note, checked }) => (
          <div key={person.id} className="flex items-center gap-3 rounded-md border p-2">
            <label className="mr-auto flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="participant"
                value={person.id}
                checked={checked}
                disabled={!allowed}
                onChange={(e) => setPicked({ ...picked, [person.id]: e.target.checked })}
                className="size-4 accent-primary"
              />
              <span>
                {person.display_name}
                {note && <span className="block text-xs text-muted-foreground">{note}</span>}
              </span>
            </label>
            {checked &&
              (splitType === "exact" ? (
                <Input
                  aria-label={`Amount for ${person.display_name}`}
                  name={`amount:${person.id}`}
                  inputMode="decimal"
                  className="w-28"
                  value={exact[person.id] ?? ""}
                  onChange={(e) => setExact({ ...exact, [person.id]: e.target.value })}
                />
              ) : (
                equalShares.has(person.id) && (
                  <span className="text-sm tabular-nums">
                    {formatMoney(equalShares.get(person.id)!, currency)}
                  </span>
                )
              ))}
          </div>
        ))}
        {splitType === "exact" && total.ok && (
          <p role="status" className="text-sm">
            {left === 0
              ? "The amounts add up."
              : left > 0
                ? `${formatMoney(left, currency)} still to assign.`
                : `${formatMoney(-left, currency)} too much.`}
          </p>
        )}
      </fieldset>

      {overriding && (
        <div className="grid gap-1 rounded-md border border-coral p-3">
          <Label htmlFor="reason">Why include someone who was not on the trip then?</Label>
          <Input id="reason" name="reason" defaultValue={draft.reason} maxLength={500} />
          <p className="text-xs text-muted-foreground">This is recorded with your name.</p>
        </div>
      )}

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="isFixed"
          defaultChecked={draft.isFixed}
          className="size-4 accent-primary"
        />
        Fixed cost, booked in advance
      </label>
      <div className="grid gap-1">
        <Label htmlFor="notes">Notes (optional)</Label>
        <Input id="notes" name="notes" defaultValue={draft.notes} maxLength={2000} />
      </div>
    </ActionForm>
  );
}
