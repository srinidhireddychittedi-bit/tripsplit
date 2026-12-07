import { PageHeader } from "@/components/page-header";
import { PageContainer } from "@/components/page-container";
import { dateInTimeZone } from "@/domain";
import { ExpenseForm } from "@/features/expenses/expense-form";
import { loadTrip } from "@/features/trips/context";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Add expense" };

export default async function NewExpensePage({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const { trip, me, canWrite, isAdmin } = await loadTrip(tripId, "/expenses/new");
  if (!canWrite) redirect(`/trips/${trip.id}/expenses`);

  return (
    <PageContainer className="grid max-w-xl gap-4">
      <PageHeader eyebrow={trip.name} title="Add expense" />
      <ExpenseForm
        tripId={trip.id}
        // Fixed for this page view, so a double submit cannot add it twice.
        expenseId={crypto.randomUUID()}
        currency={trip.currency_code}
        timeZone={trip.timezone}
        people={trip.trip_members}
        isAdmin={isAdmin}
        draft={{
          version: "",
          title: "",
          amount: "",
          category: "food",
          date: dateInTimeZone(new Date(), trip.timezone),
          time: "",
          paidBy: me!.id,
          splitType: "equal",
          isFixed: false,
          notes: "",
          reason: "",
          participants: null,
          exact: {},
        }}
      />
    </PageContainer>
  );
}
