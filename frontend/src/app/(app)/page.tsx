"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { NAV } from "@/components/layout/nav";
import { useSession } from "@/components/layout/session";
import { Distribution } from "@/components/reporting/distribution";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Spinner } from "@/components/ui/feedback";
import { api } from "@/lib/api";
import { formatPercent } from "@/lib/labels";
import type { DocumentStats, Health, RequestStats } from "@/lib/types";

const MODULE_DESCRIPTIONS: Record<string, string> = {
  "/documents": "Factures et garanties à contrôler",
  "/assistant": "Questions et sources dans les procédures internes",
  "/analytics": "Indicateurs des demandes et des documents",
};

function requestsSummary(stats: RequestStats | null, failed: boolean): string {
  if (failed) return "Indicateurs indisponibles";
  if (!stats) return "…";
  const parts = [`${stats.open} ouverte${stats.open > 1 ? "s" : ""}`];
  if (stats.overdue) parts.push(`${stats.overdue} en retard`);
  if (stats.to_classify) parts.push(`${stats.to_classify} à classer`);
  return parts.join(" · ");
}

export default function OverviewPage() {
  const me = useSession();
  const [health, setHealth] = useState<Health | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [stats, setStats] = useState<RequestStats | null>(null);
  const [statsError, setStatsError] = useState(false);
  const [documents, setDocuments] = useState<DocumentStats | null>(null);

  useEffect(() => {
    const request = new AbortController();
    const options = { signal: request.signal, cache: "no-store" } as const;
    api<Health>("/api/health", options).then(setHealth).catch(() => { if (!request.signal.aborted) setHealthError(true); });
    api<RequestStats>("/api/requests/stats", options).then(setStats).catch(() => { if (!request.signal.aborted) setStatsError(true); });
    api<DocumentStats>("/api/documents/stats", options).then(setDocuments).catch(() => {});
    return () => request.abort();
  }, []);

  const modules = NAV.filter((i) => i.href === "/requests" || i.href in MODULE_DESCRIPTIONS);

  return (
    <>
      <PageHeader
        title={`Bonjour ${me.full_name.split(" ")[0]}`}
        description="Suivez les demandes ouvertes et les documents à contrôler sur votre périmètre."
      />

      {stats ? <OverviewActivity stats={stats} documents={documents} /> : !statsError && <Spinner label="Chargement de la vue d’ensemble…" />}

      <div className="grid gap-4 md:grid-cols-2">
        {modules.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="group">
            <Card className="flex h-full items-center gap-4 p-5 transition-colors group-hover:border-navy-200">
              <div className="rounded-md bg-navy-50 p-2.5 text-navy-700">
                <Icon className="size-5" aria-hidden />
              </div>
              <div className="flex-1">
                <p className="font-semibold">{label}</p>
                <p className={stats?.overdue && href === "/requests" ? "text-danger" : "text-muted"}>
                  {href === "/requests" ? requestsSummary(stats, statsError) : MODULE_DESCRIPTIONS[href]}
                </p>
              </div>
              <ArrowRight className="size-4 text-muted group-hover:text-navy-700" aria-hidden />
            </Card>
          </Link>
        ))}
      </div>

      <Card className="mt-6">
        <CardHeader title="État de la plateforme" description="Vérifié en direct auprès de l'API." />
        <dl className="grid gap-4 px-5 py-4 sm:grid-cols-3">
          <div>
            <dt className="text-muted">API</dt>
            <dd className="mt-1">
              {healthError ? <Badge tone="danger">Injoignable</Badge> : health ? <Badge tone="success">En ligne</Badge> : "…"}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Base de données</dt>
            <dd className="mt-1">{health ? <Badge tone="success">Connectée</Badge> : healthError ? "—" : "…"}</dd>
          </div>
          <div>
            <dt className="text-muted">Fournisseur d&apos;IA</dt>
            <dd className="mt-1">
              {health ? (
                <Badge tone={health.ai_provider.startsWith("mock") ? "warning" : "navy"}>
                  {health.ai_provider.startsWith("mock") ? "Mode démonstration (règles)" : health.ai_provider}
                </Badge>
              ) : (
                "…"
              )}
            </dd>
          </div>
        </dl>
      </Card>
    </>
  );
}

function OverviewActivity({ stats, documents }: { stats: RequestStats; documents: DocumentStats | null }) {
  const overdueShare = stats.open ? stats.overdue / stats.open : 0;
  const metrics = [
    { label: "Demandes ouvertes", value: stats.open, href: "/requests?open_only=true" },
    { label: "En retard SLA", value: stats.overdue, href: "/requests?overdue=true" },
    { label: "Demandes à classer", value: stats.to_classify, href: "/requests?status=NEW" },
    ...(documents ? [{ label: "Documents à vérifier", value: documents.to_review, href: "/documents?status=TO_REVIEW" }] : []),
  ];

  return (
    <Card className="mb-6">
      <CardHeader title="Suivi opérationnel" action={
        <Link href="/analytics" className="inline-flex items-center gap-1 text-navy-700 hover:underline">
          Ouvrir le pilotage <ArrowRight className="size-4" aria-hidden />
        </Link>
      } />
      <div className="grid gap-3 border-b border-line p-5 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ href, label, value }) => (
          <Link href={href} key={href} className="rounded-lg bg-canvas p-3 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600">
            <p className="text-sm text-muted">{label}</p>
            <p className={`mt-1 text-2xl font-semibold tabular-nums ${label === "En retard SLA" && value > 0 ? "text-danger" : ""}`}>{value}</p>
          </Link>
        ))}
      </div>
      <div className="grid items-start gap-6 p-5 lg:grid-cols-[3fr_2fr]">
        {stats.open ? (
          <Distribution title="Demandes ouvertes à suivre" unit="ouvertes" rows={[
            { label: "À classer", value: stats.to_classify, color: "#b54708", href: "/requests?status=NEW" },
            { label: "En attente d’informations", value: stats.waiting_info, color: "#7950a0", href: "/requests?status=WAITING_INFO" },
            { label: "Classées, affectées ou en cours", value: stats.open - stats.to_classify - stats.waiting_info, color: "#2f4a7a" },
          ]} />
        ) : <p className="text-sm text-muted">Aucune demande ouverte sur votre périmètre.</p>}
        <figure className="rounded-lg border border-line p-4">
          <figcaption className="font-semibold">Part des demandes ouvertes en retard SLA</figcaption>
          {stats.open ? (
            <>
              <p className="mt-2 text-2xl font-semibold tabular-nums">{formatPercent(overdueShare)}</p>
              <div aria-hidden className="mt-3 h-3 overflow-hidden rounded-full bg-navy-50">
                <div className="h-full rounded-full bg-danger" style={{ width: `${overdueShare * 100}%` }} />
              </div>
              <p className="mt-2 text-sm text-muted">{stats.overdue} en retard sur {stats.open} demandes ouvertes</p>
            </>
          ) : <p className="mt-2 text-sm text-muted">Aucune demande ouverte à mesurer.</p>}
        </figure>
      </div>
    </Card>
  );
}
