import { ArrowRight } from "lucide-react";

/** One payment, drawn as a ticket: who pays whom, and the amount on the stub. */
export function TransferRow({
  from,
  to,
  amount,
  children,
}: {
  from: string;
  to: string;
  amount: string;
  children?: React.ReactNode;
}) {
  return (
    <li className="grid gap-2 rounded-xl border bg-card p-3">
      <div className="flex items-stretch gap-3">
        <div className="mr-auto flex flex-wrap items-center gap-x-2">
          <span className="font-medium">{from}</span>
          <ArrowRight className="size-4 text-coral" aria-label="pays" />
          <span className="font-medium">{to}</span>
        </div>
        <span className="flex items-center border-l-2 border-dashed pl-3 text-lg font-semibold tabular-nums">
          {amount}
        </span>
      </div>
      {children}
    </li>
  );
}
