import { Card, CardContent, CardHeader } from "@/components/ui/card";

type Series = { name: string; color: string };

/**
 * Horizontal bars with every value written beside them, so nothing depends on
 * colour or hovering. Widths are for display only; money is never computed here.
 */
export function BarList({
  title,
  series,
  rows,
  format,
}: {
  title: string;
  series: Series[];
  rows: { label: string; values: number[] }[];
  format: (value: number) => string;
}) {
  const max = Math.max(1, ...rows.flatMap((row) => row.values));

  return (
    <Card>
      <CardHeader>
        <h2 className="font-semibold text-primary">{title}</h2>
        {series.length > 1 && (
          <ul className="flex gap-4 text-sm">
            {series.map((s) => (
              <li key={s.name} className="flex items-center gap-2">
                <span className="size-3 rounded-sm" style={{ background: s.color }} aria-hidden />
                {s.name}
              </li>
            ))}
          </ul>
        )}
      </CardHeader>
      <CardContent>
        <ul className="grid gap-3">
          {rows.map((row) => (
            <li key={row.label} className="grid gap-1 text-sm">
              <span>{row.label}</span>
              {row.values.map((value, i) => (
                <div
                  key={series[i].name}
                  className="flex items-center gap-2"
                  title={`${row.label}, ${series[i].name}: ${format(value)}`}
                >
                  <div className="h-3 flex-1">
                    <div
                      className="h-full rounded-r"
                      style={{ width: `${(value / max) * 100}%`, background: series[i].color }}
                    />
                  </div>
                  <span className="w-28 text-right tabular-nums">
                    <span className="sr-only">{series[i].name}: </span>
                    {format(value)}
                  </span>
                </div>
              ))}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
