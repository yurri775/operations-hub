import Link from "next/link";

interface DistributionRow {
  label: string;
  value: number;
  color: string;
  href?: string;
}

const percentage = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 1 });
const quantity = new Intl.NumberFormat("fr-FR");

export function Distribution({ title, rows, unit }: { title: string; rows: DistributionRow[]; unit: string }) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const stops: string[] = [];
  let start = 0;
  for (const { value, color } of rows) {
    if (!value) continue;
    const end = start + (value / total) * 100;
    stops.push(`${color} ${start}% ${end}%`);
    start = end;
  }

  return (
    <figure>
      <figcaption className="font-semibold">{title}</figcaption>
      <div className="mt-4 grid items-center gap-5 min-[440px]:grid-cols-[auto_minmax(0,1fr)]">
        <div className="mx-auto grid size-32 shrink-0 place-items-center rounded-full bg-navy-50"
          style={total ? { backgroundImage: `conic-gradient(${stops.join(", ")})` } : undefined} aria-hidden>
          <div className="grid size-24 content-center rounded-full bg-surface px-2 text-center">
            <strong className="text-2xl leading-tight tabular-nums">{quantity.format(total)}</strong>
            <span className="text-xs text-muted">{unit}</span>
          </div>
        </div>
        <ul className="min-w-0 space-y-0.5">
          {rows.map(({ label, value, color, href }) => {
            const content = <>
              <span className="size-2.5 shrink-0 rounded-full" aria-hidden style={{ backgroundColor: color }} />
              <span className="flex-1">{label}</span>
              <span className="whitespace-nowrap font-medium tabular-nums">
                {quantity.format(value)} <span className="font-normal text-muted">· {percentage.format(total ? value / total : 0)}</span>
              </span>
            </>;
            return (
              <li key={label}>
                {href ? (
                  <Link href={href} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-navy-50 hover:underline focus-visible:outline-2 focus-visible:outline-navy-600">{content}</Link>
                ) : <div className="flex items-center gap-2 px-2 py-1.5 text-sm">{content}</div>}
              </li>
            );
          })}
        </ul>
      </div>
    </figure>
  );
}
