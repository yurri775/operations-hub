import Link from "next/link";
import { Card, CardHeader } from "@/components/ui/card";
import { reportHref } from "@/lib/reporting";
import type { WeeklyCount } from "@/lib/types";

const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
const longDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" });
const countFormat = new Intl.NumberFormat("fr-FR");

interface ActivitySeries {
  label: string;
  path: string;
  color: string;
  result: PromiseSettledResult<WeeklyCount[]>;
}

export function ActivityReport({ requests, documents, scope }: {
  requests: PromiseSettledResult<WeeklyCount[]>;
  documents: PromiseSettledResult<WeeklyCount[]>;
  scope: URLSearchParams;
}) {
  const series: ActivitySeries[] = [
    { label: "Demandes créées", path: "/requests", color: "bg-navy-600", result: requests },
    { label: "Documents importés", path: "/documents", color: "bg-success", result: documents },
  ];
  const weeks = new Map<string, { start: string; end: string; bars: { series: ActivitySeries; count: number }[] }>();
  for (const activity of series) {
    if (activity.result.status !== "fulfilled") continue;
    for (const { start, end, count } of activity.result.value) {
      const week = weeks.get(start) ?? { start, end, bars: [] };
      week.bars.push({ series: activity, count });
      weeks.set(start, week);
    }
  }
  const timeline = [...weeks.values()].sort((a, b) => a.start.localeCompare(b.start));
  const peak = Math.max(0, ...timeline.flatMap((week) => week.bars.map(({ count }) => count)));
  const rawStep = Math.max(1, peak / 4);
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step = ([1, 2, 5, 10].find((factor) => factor * magnitude >= rawStep) ?? 10) * magnitude;
  const ceiling = Math.ceil(peak / step) * step;
  const ticks = Array.from({ length: ceiling / step + 1 }, (_, index) => index * step);

  return (
    <Card className="mb-5">
      <CardHeader title="Activité par semaine"
        description="Jusqu’à huit semaines dans le périmètre choisi. Sélectionne une colonne pour ouvrir la liste sur cette semaine." />
      <figure aria-label="Activité par semaine" className="p-5">
        <figcaption className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {series.map((activity) => (
            <span key={activity.path} className="flex items-center gap-2">
              <span className={`size-3 rounded-sm ${activity.color}`} aria-hidden />
              {activity.label}
              {activity.result.status === "rejected" && <span className="text-muted">· Données indisponibles</span>}
            </span>
          ))}
        </figcaption>
        {peak ? (
          <div className="mt-5 grid grid-cols-[auto_minmax(0,1fr)]">
            <div className="relative mt-5 h-40 min-w-9 text-right text-xs text-muted tabular-nums" aria-hidden>
              {ticks.map((tick) => (
                <span key={tick} className="absolute right-2 translate-y-1/2" style={{ bottom: `${tick / ceiling * 100}%` }}>
                  {countFormat.format(tick)}
                </span>
              ))}
            </div>
            <div className="overflow-x-auto">
              <div className="relative pt-5" style={{ minWidth: `${timeline.length * 52}px` }}>
                <div className="pointer-events-none absolute inset-x-0 top-5 h-40" aria-hidden>
                  {ticks.map((tick) => <div key={tick} className="absolute inset-x-0 border-t border-line"
                    style={{ top: `${100 - tick / ceiling * 100}%` }} />)}
                </div>
                <div className="grid" style={{ gridTemplateColumns: `repeat(${timeline.length}, minmax(0,1fr))` }}>
                  {timeline.map(({ start, end, bars }) => (
                    <div key={start} className="min-w-0 text-center">
                      <div className="flex h-40 justify-center gap-1 px-1 sm:gap-2">
                        {bars.map(({ count, series: activity }) => {
                          const label = `${activity.label} du ${longDate.format(new Date(start))} au ${longDate.format(new Date(end))} · ${count}`;
                          return (
                            <Link key={activity.path} title={label} aria-label={label}
                              href={reportHref(activity.path, scope, { date_from: start, date_to: end })}
                              className="group relative w-full max-w-12 rounded-t-sm hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600">
                              <span aria-hidden className={`absolute inset-x-0 bottom-0 flex justify-center rounded-t-sm ${activity.color}`}
                                style={{ height: `${count / ceiling * 100}%` }}>
                                <span className={`absolute -top-5 text-xs font-medium tabular-nums ${count ? "" : "invisible group-hover:visible group-focus-visible:visible"}`}>{count}</span>
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                      <p className="pt-2 text-xs text-muted tabular-nums">{shortDate.format(new Date(start))}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted">
            {series.every(({ result }) => result.status === "rejected")
              ? "Le graphique est indisponible. Actualise pour réessayer."
              : "Aucune activité enregistrée pour ces semaines dans les données disponibles."}
          </p>
        )}
      </figure>
    </Card>
  );
}
