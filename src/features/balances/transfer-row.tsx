import { ArrowRight } from "lucide-react";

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
    <li className="grid gap-2 rounded-md border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{from}</span>
        <ArrowRight className="size-4 text-coral" aria-label="pays" />
        <span className="mr-auto font-medium">{to}</span>
        <span className="font-semibold tabular-nums">{amount}</span>
      </div>
      {children}
    </li>
  );
}
