"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FileText, Send, Upload } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { useSession } from "@/components/layout/session";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ErrorMessage, Spinner } from "@/components/ui/feedback";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { api } from "@/lib/api";

type Source = { document_id: string; title: string; page: number; excerpt: string };
type EvaluationCase = {
  question: string;
  management: boolean;
  expected_source: string | null;
  expected_page: number | null;
  actual_source: string | null;
  actual_page: number | null;
  passed: boolean;
};

const EXAMPLES = [
  "Comment affecter une demande classée ?",
  "Comment valider une facture ?",
  "Quelle est la durée de la garantie standard ?",
];

export default function AssistantPage() {
  return <Suspense fallback={<Spinner />}><AssistantContext /></Suspense>;
}

function AssistantContext() {
  const requestId = useSearchParams().get("request_id");
  return <AssistantView key={requestId ?? ""} requestId={requestId} />;
}

function AssistantView({ requestId }: { requestId: string | null }) {
  const { role } = useSession();
  const canManage = role === "ADMIN" || role === "MANAGER";
  const [question, setQuestion] = useState("");
  const [response, setResponse] = useState<{ question: string; sources: Source[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitted = question.trim();
    if (busy || submitted.length < 3) return;
    setBusy(true);
    setError(null);
    setResponse(null);
    try {
      const { sources } = await api<{ sources: Source[] }>("/api/knowledge/ask", {
        method: "POST",
        body: JSON.stringify({ question: submitted, request_id: requestId }),
      });
      setResponse({ question: submitted, sources });
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Assistant" description="Retrouvez les passages pertinents dans les procédures auxquelles vous avez accès." />
      {requestId && (
        <p className="mb-4 text-muted">
          Recherche liée à une demande ·{" "}
          <Link className="text-navy-700 hover:underline" href={`/requests/${encodeURIComponent(requestId)}`}>Revenir à la demande</Link>
        </p>
      )}
      <div className={canManage ? "grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]" : "max-w-3xl"}>
        <div className="space-y-4">
          <Card className="p-5">
            <form onSubmit={ask} className="space-y-3">
              <div>
                <Label htmlFor="knowledge-question">Votre question</Label>
                <Textarea id="knowledge-question" rows={3} minLength={3} maxLength={500} required
                  value={question} onChange={(event) => setQuestion(event.target.value)} />
              </div>
              <Button type="submit" disabled={busy || question.trim().length < 3}>
                <Send className="size-4" aria-hidden /> Rechercher
              </Button>
            </form>
            <ul aria-label="Exemples de questions" className="mt-4 flex flex-wrap gap-2">
              {EXAMPLES.map((example) => (
                <li key={example}>
                  <button type="button" className="rounded-md border border-line px-2.5 py-1 text-xs text-navy-700 hover:bg-canvas"
                    onClick={() => setQuestion(example)}>{example}</button>
                </li>
              ))}
            </ul>
          </Card>
          {error && <ErrorMessage message={error} />}
          {busy && <Spinner label="Recherche dans les procédures…" />}
          {response && (
            <Card aria-live="polite">
              <CardHeader title="Résultat" description={response.question} />
              {response.sources.length === 0 ? (
                <p className="p-5 text-muted">Je n’ai pas trouvé assez d’informations dans les procédures accessibles pour répondre à cette question.</p>
              ) : (
                <ol className="divide-y divide-line">
                  {response.sources.map((source, index) => (
                    <li key={`${source.document_id}-${source.page}-${index}`} className="space-y-2 p-5">
                      <p className="flex items-start gap-2 font-medium text-navy-700">
                        <FileText className="mt-0.5 size-4 shrink-0" aria-hidden />
                        <span>{source.title} · page {source.page}</span>
                      </p>
                      <blockquote className="border-l-2 border-navy-200 pl-3 leading-relaxed [overflow-wrap:anywhere]">{source.excerpt}</blockquote>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          )}
        </div>
        {canManage && <div className="space-y-4"><ImportDocument /><Evaluation /></div>}
      </div>
    </>
  );
}

function ImportDocument() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imported, setImported] = useState<{ title: string; page_count: number } | null>(null);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const body = new FormData(form);
    setBusy(true);
    setError(null);
    setImported(null);
    try {
      const result = await api<{ title: string; page_count: number }>("/api/knowledge/documents", { method: "POST", body });
      setImported(result);
      form.reset();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader title="Ajouter une procédure" description="PDF de 10 pages maximum. Les pages scannées sont lues par OCR." />
      <form className="space-y-3 p-5" onSubmit={upload}>
        <fieldset disabled={busy} className="space-y-3">
          <div>
            <Label htmlFor="knowledge-title">Titre</Label>
            <Input id="knowledge-title" name="title" maxLength={200} required />
          </div>
          <div>
            <Label htmlFor="knowledge-file">Fichier PDF</Label>
            <input id="knowledge-file" name="file" type="file" accept="application/pdf,.pdf" required
              className="w-full text-xs text-muted file:mr-2 file:rounded-md file:border file:border-line file:bg-canvas file:px-2 file:py-1 file:text-ink" />
          </div>
          <div>
            <Label htmlFor="knowledge-visibility">Visibilité</Label>
            <Select id="knowledge-visibility" name="visibility" defaultValue="MANAGEMENT">
              <option value="MANAGEMENT">Responsables et administrateurs</option>
              <option value="ORGANIZATION">Tous les utilisateurs de l’organisation</option>
            </Select>
          </div>
          <Button type="submit" variant="secondary" disabled={busy}>
            <Upload className="size-4" aria-hidden /> {busy ? "Import en cours…" : "Importer"}
          </Button>
        </fieldset>
        {error && <ErrorMessage message={error} />}
        {imported && <p role="status" className="text-success">{imported.title} · {imported.page_count} page(s) indexée(s).</p>}
      </form>
    </Card>
  );
}

function Evaluation() {
  const [cases, setCases] = useState<EvaluationCase[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      setCases(await api<EvaluationCase[]>("/api/knowledge/evaluation"));
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader title="Évaluation de l’assistant" description="Questions et refus attendus sur le corpus de démonstration." />
      <div className="space-y-3 p-5">
        <Button type="button" variant="secondary" disabled={busy} onClick={() => void run()}>
          {busy ? "Évaluation en cours…" : "Exécuter l’évaluation"}
        </Button>
        {error && <ErrorMessage message={error} />}
        {cases && <details>
          <summary className="cursor-pointer font-medium">{cases.filter((item) => item.passed).length} cas réussis sur {cases.length}</summary>
          <ul className="mt-2 space-y-3 text-xs">
            {cases.map((item) => (
              <li key={`${item.question}-${item.management}`}>
                <p><span className={item.passed ? "text-success" : "text-danger"}>{item.passed ? "Réussi" : "Échec"}</span> · {item.question}</p>
                <p className="text-muted">{item.management ? "Responsable" : "Collaborateur"} · {item.actual_source ? `${item.actual_source}, p. ${item.actual_page}` : "Aucune source"}</p>
                {!item.passed && <p className="text-muted">Attendu {item.expected_source ? `${item.expected_source}, p. ${item.expected_page}` : "aucune source"}</p>}
              </li>
            ))}
          </ul>
        </details>}
      </div>
    </Card>
  );
}
