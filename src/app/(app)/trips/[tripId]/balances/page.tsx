import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import { PageContainer } from "@/components/page-container";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { formatMoney } from "@/domain";
import { closeTrip, reopenTrip, setPaid } from "@/features/balances/actions";
import { settlementPosition } from "@/features/balances/position";
import { listSettlements, type Settlement } from "@/features/balances/queries";
import { SettlementSteps } from "@/features/balances/steps";
import { TransferRow } from "@/features/balances/transfer-row";
import { listExpenses, toLedger } from "@/features/expenses/queries";
import { loadTrip } from "@/features/trips/context";
import { formatDateTime } from "@/lib/datetime";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Balances" };

export default async function BalancesPage({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const [{ trip, me, names }, expenses, settlements] = await Promise.all([
    loadTrip(tripId, "/balances"),
    listExpenses(tripId),
    listSettlements(tripId),
  ]);
  const position = settlementPosition(
    trip.trip_members.map((m) => m.id),
    expenses.map(toLedger),
    settlements,
  );
  const money = (minor: number) => formatMoney(minor, trip.currency_code);

  if (!position) {
    return (
      <PageContainer>
        <p role="alert" className="text-destructive">
          These figures do not reconcile, so nothing is shown. Please report this.
        </p>
      </PageContainer>
    );
  }

  const { balances, plan } = position;
  const closed = trip.status === "closed";
  // Hides controls only; the database functions enforce the same rules.
  const isAdmin = me?.role === "admin" && me.left_at === null;
  const paid = settlements.filter((s) => s.status === "paid");
  const unpaid = settlements.length - paid.length;

  const row = (s: Settlement) => {
    const done = s.status === "paid";
    const receiverOrAdmin = isAdmin || me?.id === s.to_member_id;
    const mayChange =
      closed && (receiverOrAdmin || (!done && me?.id === s.from_member_id));
    return (
      <TransferRow
        key={s.id}
        from={names.get(s.from_member_id) ?? "Someone"}
        to={names.get(s.to_member_id) ?? "Someone"}
        amount={money(s.amount_minor)}
      >
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Badge variant={done ? "default" : "outline"}>{done ? "Paid" : "Not paid"}</Badge>
          {s.paid_at && (
            <span>
              {formatDateTime(s.paid_at, trip.timezone)}
              {s.marked_by && `, recorded by ${names.get(s.marked_by) ?? "someone"}`}
            </span>
          )}
        </p>
        {mayChange && (
          <ActionForm
            action={setPaid}
            hidden={{
              tripId: trip.id,
              settlementId: s.id,
              version: s.version,
              paid: done ? "false" : "true",
            }}
            submitLabel={done ? "Undo, not paid" : "Mark as paid"}
            pendingLabel="Saving…"
            variant={done ? "ghost" : "outline"}
            size="sm"
          />
        )}
      </TransferRow>
    );
  };

  return (
    <PageContainer className="grid max-w-2xl gap-4">
      <PageHeader eyebrow={trip.name} title="Balances" />
      <SettlementSteps current={closed ? 2 : expenses.length > 0 ? 1 : 0} />

      {closed ? (
        <Card>
          <CardHeader>
            <h2 className="text-primary">Final settlement</h2>
            <p className="text-sm text-muted-foreground">
              {settlements.length === 0
                ? "The trip is closed and nobody owes anything."
                : unpaid === 0
                  ? "The trip is closed and every payment is marked as paid."
                  : `The trip is closed. ${unpaid} payment(s) still to be made.`}{" "}
              <Link href={`/trips/${trip.id}/summary`} className="text-primary underline">
                See the trip summary
              </Link>
            </p>
          </CardHeader>
          {(settlements.length > 0 || isAdmin) && (
            <CardContent className="grid gap-4">
              {settlements.length > 0 && <ul className="grid gap-2">{settlements.map(row)}</ul>}
              {isAdmin && (
                <ActionForm
                  action={reopenTrip}
                  hidden={{ tripId: trip.id }}
                  submitLabel="Reopen trip"
                  pendingLabel="Reopening…"
                  variant="outline"
                />
              )}
            </CardContent>
          )}
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <h2 className="text-primary">Settle up</h2>
              <p className="text-sm text-muted-foreground">
                {plan.transactionCount === 0
                  ? "Everyone is square."
                  : `${plan.transactionCount} payment(s) clear every balance${
                      plan.isMinimal ? ", the fewest possible" : ""
                    }. These are suggestions until the trip is closed.`}
              </p>
              {plan.transactionCount > 0 && (
                <p className="text-sm text-muted-foreground">
                  {isAdmin
                    ? "To mark payments as paid, close the trip below."
                    : "Payments can be marked as paid after an admin closes the trip."}
                </p>
              )}
            </CardHeader>
            {(plan.transactionCount > 0 || isAdmin) && (
              <CardContent className="grid gap-4">
                {plan.transactionCount > 0 && (
                  <ul className="grid gap-2">
                    {plan.transfers.map((t) => (
                      <TransferRow
                        key={`${t.from}-${t.to}`}
                        from={names.get(t.from) ?? "Someone"}
                        to={names.get(t.to) ?? "Someone"}
                        amount={money(t.amount)}
                      />
                    ))}
                  </ul>
                )}
                {isAdmin && (
                  <details className="reveal text-sm">
                    <summary>Close the trip</summary>
                    <div className="grid gap-3 pt-3">
                      <p>
                        Closing saves these payments so they can be marked as paid. Expenses,
                        members and the route cannot change until an admin reopens the trip.
                      </p>
                      <ActionForm
                        action={closeTrip}
                        hidden={{ tripId: trip.id, ledgerVersion: trip.ledger_version }}
                        submitLabel="Close trip"
                        pendingLabel="Closing…"
                      />
                    </div>
                  </details>
                )}
              </CardContent>
            )}
          </Card>
          {paid.length > 0 && (
            <Card>
              <CardHeader>
                <h2 className="text-primary">Already paid</h2>
              </CardHeader>
              <CardContent>
                <ul className="grid gap-2">{paid.map(row)}</ul>
              </CardContent>
            </Card>
          )}
        </>
      )}

      <Card>
        <CardHeader>
          <h2 className="text-primary">Everyone</h2>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-3">
            {balances.map((b) => (
              <li key={b.memberId} className="grid gap-1 border-b pb-3 last:border-0">
                <div className="flex justify-between gap-3">
                  <span className="font-medium">{names.get(b.memberId)}</span>
                  <span className="font-semibold tabular-nums">
                    {b.outstanding > 0
                      ? `gets back ${money(b.outstanding)}`
                      : b.outstanding < 0
                        ? `owes ${money(-b.outstanding)}`
                        : "square"}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Paid {money(b.paid)} · share of costs {money(b.consumed)}
                </p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
