"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, Bot, FileText, Inbox, RefreshCw, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { useSession } from "@/components/layout/session";
import { Distribution } from "@/components/reporting/distribution";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, ErrorMessage, Spinner } from "@/components/ui/feedback";
import { Input, Label, Select } from "@/components/ui/input";
import { api } from "@/lib/api";
import { formatPercent, STATUSES, STATUS_LABELS } from "@/lib/labels";
import { reportHref, reportScope, REPORT_SCOPE_KEYS } from "@/lib/reporting";
import type { DocumentStats, KnowledgeStats, ReferenceData, RequestStats, WeeklyCount } from "@/lib/types";
import { ActivityReport } from "./activity";
import { DataAnalysis } from "./analysis";

type Metrics = [
  PromiseSettledResult<RequestStats>,
  PromiseSettledResult<DocumentStats>,
  PromiseSettledResult<KnowledgeStats | null>,
  PromiseSettledResult<WeeklyCount[]>,
  PromiseSettledResult<WeeklyCount[]>,
];

export default function AnalyticsPage() {
  return <Suspense fallback={<Spinner />}><AnalyticsView /></Suspense>;
}

function AnalyticsView() {
  const router = useRouter();
  const { role } = useSession();
  const canReadKnowledgeStats = role === "ADMIN" || role === "MANAGER";
  const scope = reportScope(useSearchParams());
  const query = scope.toString();
  const [refresh, setRefresh] = useState(0);
  const [report, setReport] = useState<{ query: string; refresh: number; metrics: Metrics; capturedOn: string } | null>(null);
  const [reference, setReference] = useState<ReferenceData | null>(null);
  const [referenceError, setReferenceError] = useState(false);
  const metrics = report?.query === query && report.refresh === refresh ? report.metrics : null;

  useEffect(() => {
    const controller = new AbortController();
    api<ReferenceData>("/api/reference", { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted) {
        setReference(data);
        setReferenceError(false);
      }
    }).catch(() => {
      if (!controller.signal.aborted) setReferenceError(true);
    });
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal, cache: "no-store" } as const;
    void Promise.allSettled([
      api<RequestStats>(`/api/requests/stats?${query}`, options),
      api<DocumentStats>(`/api/documents/stats?${query}`, options),
      canReadKnowledgeStats ? api<KnowledgeStats>(`/api/knowledge/stats?${query}`, options) : Promise.resolve(null),
      api<WeeklyCount[]>(`/api/requests/activity?${query}`, options),
      api<WeeklyCount[]>(`/api/documents/activity?${query}`, options),
    ]).then((result) => {
      if (!controller.signal.aborted) setReport({ query, refresh, metrics: result, capturedOn: new Date().toISOString().slice(0, 10) });
    });
    return () => controller.abort();
  }, [query, refresh, canReadKnowledgeStats]);

  return (
    <>
      <PageHeader title="Pilotage" description="Suivez les demandes, le traitement des documents et l’usage de l’assistant.">
        <Button variant="secondary" disabled={!metrics} onClick={() => setRefresh((value) => value + 1)}>
          <RefreshCw className="size-4" aria-hidden /> Actualiser
        </Button>
      </PageHeader>
      <Filters key={query} scope={scope} reference={reference} referenceError={referenceError}
        onSubmit={(value) => router.replace(reportHref("/analytics", value))} />
      {metrics && report ? (
        <>
        <ActivityReport requests={metrics[3]} documents={metrics[4]} scope={scope} />
        <DataAnalysis requests={metrics[0].status === "fulfilled" ? metrics[0].value : null}
          documents={metrics[1].status === "fulfilled" ? metrics[1].value : null} requestActivity={metrics[3]}
          documentActivity={metrics[4]} scope={scope} capturedOn={report.capturedOn} />
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Report title="Demandes" href={reportHref("/requests", scope)} icon={Inbox}>
            {metrics[0].status === "fulfilled" ? <RequestReport stats={metrics[0].value} scope={scope} /> : (
              <ReportError message="Les indicateurs des demandes sont indisponibles. Actualisez pour réessayer." />
            )}
          </Report>
          <Report title="Documents" href={reportHref("/documents", scope)} icon={FileText}>
            {metrics[1].status === "fulfilled" ? <DocumentReport stats={metrics[1].value} scope={scope} /> : (
              <ReportError message="Les indicateurs des documents sont indisponibles. Actualisez pour réessayer." />
            )}
          </Report>
          {canReadKnowledgeStats && (
            <div className="lg:col-span-2">
              <Report title="Assistant" href="/assistant" icon={Bot}>
                {metrics[2].status === "fulfilled" && metrics[2].value ? <KnowledgeReport stats={metrics[2].value} /> : (
                  <ReportError message="Les indicateurs de l’assistant sont indisponibles. Actualisez pour réessayer." />
                )}
              </Report>
            </div>
          )}
          {metrics[0].status === "fulfilled" && metrics[0].value.by_team.length > 0 && (
            <TeamLoad teams={metrics[0].value.by_team} scope={scope} />
          )}
          {metrics[0].status === "fulfilled" && metrics[0].value.sap.orders > 0 && (
            <Card className="lg:col-span-2">
              <CardHeader title="Ventes SAP SD" description="Commandes fictives rattachées aux demandes du périmètre." />
              <dl className="grid gap-3 p-5 sm:grid-cols-3">
                <Metric label="Commandes rattachées" value={metrics[0].value.sap.orders} />
                <Metric label="Livraisons en retard" value={metrics[0].value.sap.deliveries_overdue} alert />
                <Metric label="Factures contestées" value={metrics[0].value.sap.disputed_invoices} alert />
              </dl>
            </Card>
          )}
        </div>
        </>
      ) : <Spinner label="Chargement des indicateurs…" />}
      <MetricDefinitions includeKnowledge={canReadKnowledgeStats} />
    </>
  );
}

function Filters({ scope, reference, referenceError, onSubmit }: {
  scope: URLSearchParams;
  reference: ReferenceData | null;
  referenceError: boolean;
  onSubmit: (scope: URLSearchParams) => void;
}) {
  const [error, setError] = useState<string | null>(null);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams(scope);
    for (const key of REPORT_SCOPE_KEYS) {
      const value = form.get(key);
      if (typeof value !== "string") continue;
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const start = next.get("date_from");
    const end = next.get("date_to");
    if (start && end && start > end) {
      setError("La date de début doit précéder la date de fin.");
      return;
    }
    setError(null);
    onSubmit(next);
  }

  return (
    <Card className="mb-5 p-4">
      <form className="space-y-3" onSubmit={apply}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <Label htmlFor="report-start">Du</Label>
            <Input id="report-start" name="date_from" type="date" defaultValue={scope.get("date_from") ?? ""} />
          </div>
          <div>
            <Label htmlFor="report-end">Au</Label>
            <Input id="report-end" name="date_to" type="date" defaultValue={scope.get("date_to") ?? ""} />
          </div>
          <div>
            <Label htmlFor="report-team">Équipe</Label>
            <ScopeSelect key={reference ? "ready" : "loading"} id="report-team" name="team_id"
              selected={scope.get("team_id") ?? ""} options={reference?.teams} all="Toutes les équipes" />
          </div>
          <div>
            <Label htmlFor="report-category">Catégorie</Label>
            <ScopeSelect key={reference ? "ready" : "loading"} id="report-category" name="category_id"
              selected={scope.get("category_id") ?? ""} options={reference?.categories} all="Toutes les catégories" />
          </div>
        </div>
        <p className="text-xs text-muted">Dates inclusives en UTC. La période utilise la création de la demande, l’import du document ou la date de recherche dans l’assistant. Pour les documents et les recherches, l’équipe et la catégorie viennent de la demande associée.</p>
        {error && <ErrorMessage message={error} />}
        {referenceError && <ErrorMessage message="Les équipes et catégories sont indisponibles. Utilisez Actualiser pour réessayer." />}
        <div className="flex gap-2">
          <Button type="submit">Appliquer les filtres</Button>
          <Button type="button" variant="ghost" onClick={(event) => {
            event.currentTarget.form?.reset();
            setError(null);
            if (scope.size) onSubmit(new URLSearchParams());
          }}>Réinitialiser</Button>
        </div>
      </form>
    </Card>
  );
}

function ScopeSelect({ id, name, selected, options, all }: {
  id: string;
  name: string;
  selected: string;
  options?: { id: string; name: string }[];
  all: string;
}) {
  return <Select id={id} name={name} defaultValue={selected} disabled={!options}>
    <option value="">{all}</option>
    {selected && !options?.some((option) => option.id === selected) && <option value={selected}>Filtre actuel</option>}
    {options?.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
  </Select>;
}

function Report({ title, href, icon: Icon, children }: {
  title: string;
  href: string;
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader title={title} action={
        <Link href={href} className="inline-flex items-center gap-1 text-navy-700 hover:underline">
          <Icon className="size-4" aria-hidden /> Ouvrir <span className="sr-only">le module {title}</span>
          <ArrowUpRight className="size-3" aria-hidden />
        </Link>
      } />
      {children}
    </Card>
  );
}

function ReportError({ message }: { message: string }) {
  return <div className="p-5"><ErrorMessage message={message} /></div>;
}

function RequestReport({ stats, scope }: { stats: RequestStats; scope: URLSearchParams }) {
  const colors = ["#b54708", "#526fe2", "#2f4a7a", "#09769c", "#7950a0", "#067647", "#687987"];
  const rows = STATUSES.map((status, index) => ({
    label: STATUS_LABELS[status],
    value: stats.by_status[status],
    color: colors[index],
    href: reportHref("/requests", scope, { status }),
  }));
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  if (!total) return <EmptyState icon={Inbox} title="Aucune demande visible">{scope.size ? "Modifiez les filtres pour élargir le périmètre." : "Les indicateurs s’afficheront dès qu’une demande sera visible sur votre périmètre."}</EmptyState>;

  return (
    <>
      <dl className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        <Metric label="Total" value={total} href={reportHref("/requests", scope)} />
        <Metric label="Ouvertes" value={stats.open} href={reportHref("/requests", scope, { open_only: "true" })} />
        <Metric label="En retard SLA" value={stats.overdue} href={reportHref("/requests", scope, { overdue: "true" })} alert />
        <Metric label="Résolues sur 7 jours" value={stats.resolved_last_7_days} />
      </dl>
      <div className="border-t border-line p-5"><Distribution title="Demandes par statut" rows={rows} unit="demandes" /></div>
    </>
  );
}

function DocumentReport({ stats, scope }: { stats: DocumentStats; scope: URLSearchParams }) {
  const total = stats.to_review + stats.validated + stats.rejected;
  if (!total) return <EmptyState icon={FileText} title="Aucun document">{scope.size ? "Modifiez les filtres pour élargir le périmètre." : "Les indicateurs s’afficheront après le premier import."}</EmptyState>;

  return (
    <>
      <dl className="grid grid-cols-2 gap-3 p-5">
        <Metric label="Total" value={total} href={reportHref("/documents", scope)} />
        <Metric label="Avec anomalie bloquante" value={stats.with_blocking} href={reportHref("/documents", scope, { blocking_only: "true" })} alert />
      </dl>
      <div className="border-t border-line p-5">
        <Distribution title="Documents par statut" unit="documents" rows={[
          { label: "À vérifier", value: stats.to_review, color: "#b54708", href: reportHref("/documents", scope, { status: "TO_REVIEW" }) },
          { label: "Validés", value: stats.validated, color: "#067647", href: reportHref("/documents", scope, { status: "VALIDATED" }) },
          { label: "Rejetés", value: stats.rejected, color: "#b42318", href: reportHref("/documents", scope, { status: "REJECTED" }) },
        ]} />
      </div>
    </>
  );
}

const milliseconds = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

function KnowledgeReport({ stats }: { stats: KnowledgeStats }) {
  if (!stats.total) return <EmptyState icon={Bot} title="Aucune recherche sur ce périmètre">
    Posez une question dans l’assistant. Pour associer une recherche à une équipe ou une catégorie, ouvrez l’assistant depuis une demande.
  </EmptyState>;

  return (
    <>
      <dl className="grid grid-cols-2 gap-3 p-5 md:grid-cols-5">
        <Metric label="Recherches" value={stats.total} />
        <Metric label="Avec source" value={stats.answered} />
        <Metric label="Sans source" value={stats.abstained} />
        <Metric label="Part avec source" value={formatPercent(stats.answered / stats.total)} />
        <Metric label="Durée moyenne" value={stats.average_duration_ms == null ? "—" : `${milliseconds.format(stats.average_duration_ms)} ms`} />
      </dl>
      <div className="border-t border-line p-5">
        <div className="max-w-md">
          <Distribution title="Résultats de l’assistant" unit="recherches" rows={[
            { label: "Avec source", value: stats.answered, color: "#067647" },
            { label: "Sans source", value: stats.abstained, color: "#687987" },
          ]} />
        </div>
      </div>
    </>
  );
}

function Metric({ label, value, href, alert = false }: { label: string; value: number | string; href?: string; alert?: boolean }) {
  return (
    <div className="rounded-md bg-canvas p-3">
      <dt className="text-xs text-muted">{href ? <Link href={href} className="hover:underline">{label}</Link> : label}</dt>
      <dd className={`mt-1 text-2xl font-semibold tabular-nums ${alert && typeof value === "number" && value > 0 ? "text-danger" : "text-ink"}`}>{value}</dd>
    </div>
  );
}

function TeamLoad({ teams, scope }: { teams: RequestStats["by_team"]; scope: URLSearchParams }) {
  const maxOpen = Math.max(0, ...teams.map(({ open }) => open));

  return (
    <Card className="lg:col-span-2">
      <CardHeader title="Charge par équipe" description="Demandes ouvertes déjà routées vers une équipe." />
      {maxOpen > 0 && (
        <figure aria-label="Charge par équipe et retards SLA" className="border-b border-line p-5">
          <figcaption className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
            <span className="flex items-center gap-2"><span className="size-3 rounded-sm bg-navy-600" /> Ouvertes sans retard</span>
            <span className="flex items-center gap-2"><span className="size-3 rounded-sm bg-danger" /> En retard SLA</span>
          </figcaption>
          <ul className="mt-4 space-y-3">
            {[...teams].sort((a, b) => b.open - a.open).map(({ team, open, overdue }) => (
              <li key={team.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[minmax(6rem,12rem)_minmax(0,1fr)_auto]">
                <Link href={reportHref("/requests", scope, { team_id: team.id, open_only: "true" })}
                  className="font-medium text-navy-700 hover:underline">{team.name}</Link>
                <div aria-hidden className="col-span-2 row-start-2 flex h-3 overflow-hidden rounded-full bg-navy-50 sm:col-span-1 sm:col-start-2 sm:row-start-1">
                  <span className="bg-navy-600" style={{ width: `${(open - overdue) / maxOpen * 100}%` }} />
                  <span className="bg-danger" style={{ width: `${overdue / maxOpen * 100}%` }} />
                </div>
                <span className="text-right text-muted tabular-nums">{open} ouvertes · {overdue} en retard</span>
              </li>
            ))}
          </ul>
        </figure>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="border-b border-line text-xs text-muted">
            <tr>
              <th scope="col" className="px-5 py-3 font-medium">Équipe</th>
              <th scope="col" className="px-3 py-3 text-right font-medium">Ouvertes</th>
              <th scope="col" className="px-3 py-3 text-right font-medium">En retard SLA</th>
              <th scope="col" className="px-5 py-3 text-right font-medium">Sans collaborateur affecté</th>
            </tr>
          </thead>
          <tbody>
            {teams.map(({ team, open, overdue, unassigned }) => (
              <tr key={team.id} className="border-b border-line last:border-0">
                <th scope="row" className="px-5 py-3 font-medium">
                  <Link href={reportHref("/requests", scope, { team_id: team.id, open_only: "true" })} className="text-navy-700 hover:underline">{team.name}</Link>
                </th>
                <td className="px-3 py-3 text-right tabular-nums">{open}</td>
                <td className={`px-3 py-3 text-right tabular-nums ${overdue > 0 ? "text-danger" : ""}`}>{overdue}</td>
                <td className="px-5 py-3 text-right tabular-nums">{unassigned}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

const DEFINITIONS = [
  ["Demandes · Total et statuts", "Nombre de demandes visibles dans le périmètre, ventilées par statut courant.", "Demandes enregistrées", "Mesure le volume et montre où les dossiers s’accumulent."],
  ["Demandes · Ouvertes", "Nombre de demandes au statut à classer, classée, affectée, en cours ou en attente d’informations.", "Statut courant des demandes", "Indique la taille de la file active."],
  ["Demandes · En retard SLA", "Demandes ouvertes dont l’échéance de résolution est dépassée ou dont l’échéance de prise en charge est dépassée sans première réponse.", "Échéances et première réponse", "Identifie les demandes qui nécessitent un suivi prioritaire."],
  ["Demandes · Résolues sur 7 jours", "Nombre de demandes du périmètre dont la date de résolution se situe dans les sept derniers jours.", "Date de résolution", "Indique le débit récent pour les demandes sélectionnées."],
  ["Documents · Total et statuts", "Somme des documents à vérifier, validés et rejetés dans le périmètre.", "Statut courant des documents", "Indique le volume importé et la part qui reste à contrôler."],
  ["Documents · Avec anomalie bloquante", "Nombre de documents à vérifier portant au moins une anomalie bloquante. Chaque document compte une fois.", "Anomalies du contrôle documentaire", "Mesure les dossiers qui nécessitent une correction avant validation."],
  ["Charge par équipe", "Pour chaque équipe, demandes ouvertes qui lui sont routées, sous-total en retard SLA et sous-total sans collaborateur affecté.", "Équipe et collaborateur affectés aux demandes", "Aide à répartir les demandes ouvertes et à suivre les retards."],
  ["Ventes SAP SD · Simulation", "Nombre de commandes distinctes rattachées aux demandes sélectionnées. Parmi elles, nombre de livraisons encore attendues dont la date promise est dépassée et nombre de factures signalées comme contestées.", "Commandes, livraisons et factures fictives", "Distingue les retards de livraison des litiges de facturation."],
] as const;

const KNOWLEDGE_DEFINITION = [
  "Assistant · Recherches, sources et durée",
  "Les recherches avec au moins une source sont comptées comme répondues. La part avec source est le nombre de recherches avec source divisé par le total. La durée moyenne est le temps de recherche mesuré côté serveur, en millisecondes.",
  "Résultats agrégés des recherches, datés en UTC. L’équipe et la catégorie sont celles de la demande au moment de la question.",
  "La part avec source indique à quelle fréquence le moteur trouve un passage. La pertinence se vérifie dans l’évaluation de l’assistant.",
] as const;

function MetricDefinitions({ includeKnowledge }: { includeKnowledge: boolean }) {
  const definitions = includeKnowledge ? [...DEFINITIONS, KNOWLEDGE_DEFINITION] : DEFINITIONS;
  return (
    <Card className="mt-5">
      <details className="p-5">
        <summary className="cursor-pointer font-semibold">Fiches des indicateurs</summary>
        <p className="mt-3 text-muted">Calcul à l’ouverture, à l’application des filtres ou lors d’une actualisation.</p>
        <dl className="mt-4 grid gap-3 md:grid-cols-2">
          {definitions.map(([title, formula, source, interpretation]) => (
            <div key={title} className="rounded-md border border-line p-3">
              <dt className="font-medium">{title}</dt>
              <dd className="mt-1 space-y-1 text-muted">
                <p>{formula}</p>
                <p><span className="font-medium text-ink">Source</span> · {source}</p>
                <p>{interpretation}</p>
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </Card>
  );
}
