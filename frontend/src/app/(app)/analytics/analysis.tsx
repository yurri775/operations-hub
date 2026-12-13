import Link from "next/link";
import { Card, CardHeader } from "@/components/ui/card";
import { reportHref } from "@/lib/reporting";
import type { DocumentStats, RequestStats, WeeklyCount } from "@/lib/types";

const periodDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const percent = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 1 });
const signedPercent = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" });
const count = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const signedCount = new Intl.NumberFormat("fr-FR", { signDisplay: "exceptZero" });
const SIX_DAYS_MS = 6 * 24 * 60 * 60 * 1000;

function periodLabel(week: WeeklyCount) {
  const start = periodDate.format(new Date(week.start));
  const end = periodDate.format(new Date(week.end));
  return week.start === week.end ? start : `du ${start} au ${end}`;
}

function compareWeeks(weeks: WeeklyCount[], capturedOn: string) {
  const complete = weeks.filter(({ start, end }) => (
    end < capturedOn && Date.parse(end) - Date.parse(start) === SIX_DAYS_MS
  ));
  const current = complete.at(-1);
  const previous = complete.at(-2);
  const comparison = current && previous ? {
    current,
    previous,
    difference: current.count - previous.count,
    relative: previous.count ? (current.count - previous.count) / previous.count : null,
  } : null;
  const lastThree = complete.slice(-3);
  const mean = lastThree.length === 3 ? lastThree.reduce((sum, week) => sum + week.count, 0) / 3 : null;
  const latest = weeks.at(-1);
  return { comparison, mean, partial: latest !== current ? latest : undefined };
}

function WeeklyComparison({ label, result, capturedOn }: {
  label: string;
  result: PromiseSettledResult<WeeklyCount[]>;
  capturedOn: string;
}) {
  if (result.status === "rejected") {
    return <p className="text-sm text-muted">{label} · Données hebdomadaires indisponibles.</p>;
  }
  const { comparison, mean, partial } = compareWeeks(result.value, capturedOn);

  return (
    <div>
      <h4 className="font-medium">{label}</h4>
      {comparison ? (
        <dl className="mt-2 space-y-2 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <dt className="text-muted">{periodLabel(comparison.previous)} → {periodLabel(comparison.current)}</dt>
            <dd className="font-semibold tabular-nums">{count.format(comparison.previous.count)} → {count.format(comparison.current.count)}</dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <dt className="text-muted">Variation</dt>
            <dd className="font-semibold tabular-nums">
              {signedCount.format(comparison.difference)}
              {comparison.relative === null ? " · volume précédent nul" : ` · ${signedPercent.format(comparison.relative)}`}
            </dd>
          </div>
          {mean !== null && (
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <dt className="text-muted">Moyenne des 3 dernières semaines terminées</dt>
              <dd className="font-semibold tabular-nums">{count.format(mean)} / semaine</dd>
            </div>
          )}
        </dl>
      ) : <p className="mt-2 text-sm text-muted">Deux semaines civiles complètes sont nécessaires pour comparer les volumes.</p>}
      {partial && (
        <p className="mt-2 text-sm text-muted">
          Dernier intervalle partiel {periodLabel(partial)} · <strong className="font-semibold text-ink tabular-nums">{count.format(partial.count)}</strong>
        </p>
      )}
    </div>
  );
}

function DelayConcentration({ stats, scope }: { stats: RequestStats; scope: URLSearchParams }) {
  const teams = stats.by_team.filter(({ overdue }) => overdue > 0).sort((a, b) => b.overdue - a.overdue);
  const remainder = stats.overdue - teams.reduce((sum, team) => sum + team.overdue, 0);
  const groups = teams.map(({ team, overdue }) => ({
    label: team.name,
    overdue,
    href: reportHref("/requests", scope, { team_id: team.id, overdue: "true" }),
  }));
  if (remainder > 0) {
    groups.push({ label: "Autres retards du périmètre", overdue: remainder, href: reportHref("/requests", scope, { overdue: "true" }) });
  }
  groups.sort((a, b) => b.overdue - a.overdue);
  let cumulative = 0;
  const ranked = groups.map((group) => {
    cumulative += group.overdue;
    return { ...group, part: group.overdue / stats.overdue, cumulative: cumulative / stats.overdue };
  });
  const top = teams[0];
  const highestRate = [...teams].sort((a, b) => b.overdue / b.open - a.overdue / a.open)[0];

  return (
    <div>
      <h3 className="font-semibold">Retards SLA</h3>
      <p className="mt-2 text-sm text-muted">
        <strong className="text-ink tabular-nums">
          {stats.open ? `${percent.format(stats.overdue / stats.open)} en retard` : "Aucune demande ouverte"}
        </strong>
        {stats.open ? ` · ${stats.overdue} sur ${stats.open} demandes ouvertes` : ""}
      </p>
      {top && (
        <p className="mt-2 text-sm text-muted">
          Plus grand nombre de retards parmi les équipes affichées · <strong className="font-medium text-ink">{top.team.name}</strong>, {top.overdue} sur {stats.overdue}.
        </p>
      )}
      {highestRate && (
        <p className="mt-1 text-sm text-muted">
          Taux de retard le plus élevé parmi les équipes affichées · <strong className="font-medium text-ink">{highestRate.team.name}</strong>, {percent.format(highestRate.overdue / highestRate.open)} ({highestRate.overdue} sur {highestRate.open}).
        </p>
      )}
      {ranked.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table aria-label="Concentration des retards SLA" className="w-full whitespace-nowrap text-left text-sm">
            <thead className="border-b border-line text-xs text-muted">
              <tr>
                <th scope="col" className="pb-2 pr-3 font-medium">Équipe</th>
                <th scope="col" className="px-2 pb-2 text-right font-medium">Retards</th>
                <th scope="col" className="px-2 pb-2 text-right font-medium">Part</th>
                <th scope="col" className="pb-2 pl-2 text-right font-medium">Cumul</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {ranked.map(({ label, overdue, href, part, cumulative }) => (
                <tr key={href}>
                  <th scope="row" className="py-2 pr-3 font-medium"><Link href={href} className="text-navy-700 hover:underline">{label}</Link></th>
                  <td className="px-2 text-right tabular-nums">{overdue}</td>
                  <td className="px-2 text-right tabular-nums">{percent.format(part)}</td>
                  <td className="pl-2 text-right tabular-nums">{percent.format(cumulative)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function DataAnalysis({ requests, documents, requestActivity, documentActivity, scope, capturedOn }: {
  requests: RequestStats | null;
  documents: DocumentStats | null;
  requestActivity: PromiseSettledResult<WeeklyCount[]>;
  documentActivity: PromiseSettledResult<WeeklyCount[]>;
  scope: URLSearchParams;
  capturedOn: string;
}) {
  return (
    <Card className="mb-5">
      <CardHeader title="Analyse des données" description="Évolution des volumes et concentration des retards sur le périmètre filtré." />
      <div className="grid gap-5 p-5 xl:grid-cols-2">
        <section>
          <h3 className="font-semibold">Évolution hebdomadaire</h3>
          <div className="mt-3 space-y-4 rounded-lg bg-canvas p-4">
            <WeeklyComparison label="Demandes créées" result={requestActivity} capturedOn={capturedOn} />
            <div className="border-t border-line pt-4">
              <WeeklyComparison label="Documents importés" result={documentActivity} capturedOn={capturedOn} />
            </div>
          </div>
        </section>
        <section className="space-y-4">
          {requests ? <DelayConcentration stats={requests} scope={scope} /> : <p className="text-sm text-muted">Indicateurs SLA indisponibles.</p>}
          {documents && (
            <div className="border-t border-line pt-3">
              <h3 className="font-semibold">Documents avec anomalie bloquante</h3>
              <p className="mt-1 text-sm text-muted">
                {documents.to_review ? (
                  <>
                    <strong className="text-ink tabular-nums">{percent.format(documents.with_blocking / documents.to_review)}</strong>
                    {" · "}{documents.with_blocking} sur {documents.to_review} documents à vérifier
                  </>
                ) : "Aucun document à vérifier sur ce périmètre."}
              </p>
            </div>
          )}
        </section>
      </div>
      <details className="border-t border-line px-5 py-3 text-sm text-muted">
        <summary className="cursor-pointer font-medium text-ink">Comment les chiffres sont calculés</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>La variation en % divise l’écart par le volume de la semaine précédente. Si ce volume vaut zéro, seul l’écart en nombre est affiché.</li>
          <li>Les semaines comparées vont du lundi au dimanche en UTC. La semaine en cours et les périodes coupées par les filtres sont exclues de la comparaison.</li>
          <li>Le taux SLA divise les retards par les demandes ouvertes. La part par équipe divise ses retards par tous les retards du périmètre. Le cumul additionne ces parts dans l’ordre du tableau.</li>
        </ul>
      </details>
    </Card>
  );
}
