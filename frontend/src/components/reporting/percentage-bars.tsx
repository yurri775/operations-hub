import { formatPercent } from "@/lib/labels";

export function PercentageBars({ title, rows }: {
  title: string;
  rows: { label: string; value: number; detail?: string }[];
}) {
  const ticks = [0, 25, 50, 75, 100];

  return (
    <figure>
      <figcaption className="font-semibold">{title}</figcaption>
      <div className="mt-4 grid grid-cols-[minmax(0,1.3fr)_minmax(5rem,2fr)_auto] items-center gap-x-3 gap-y-3 text-sm sm:gap-x-5">
        <div className="col-start-2 flex justify-between text-xs text-muted tabular-nums" aria-hidden>
          {ticks.map((tick) => <span key={tick}>{tick === 100 ? "100 %" : tick}</span>)}
        </div>
        <div className="col-start-3" />
        {rows.map(({ label, value, detail }) => (
          <div className="contents" key={label}>
            <div className="min-w-0">
              <span className="font-medium">{label}</span>
              {detail && <span className="block text-xs text-muted">{detail}</span>}
            </div>
            <div className="relative h-3 overflow-hidden rounded-sm bg-navy-50" aria-hidden>
              {ticks.slice(1, -1).map((tick) => (
                <span key={tick} className="absolute inset-y-0 border-l border-navy-200" style={{ left: `${tick}%` }} />
              ))}
              <span className="absolute inset-y-0 left-0 rounded-sm bg-navy-600" style={{ width: `${value * 100}%` }} />
            </div>
            <span className="whitespace-nowrap text-right font-semibold tabular-nums">{formatPercent(value)}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}
