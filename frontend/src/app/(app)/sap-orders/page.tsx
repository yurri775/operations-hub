"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowRight, Search } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { useSession } from "@/components/layout/session";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ErrorMessage, Spinner } from "@/components/ui/feedback";
import { Input, Label } from "@/components/ui/input";
import { api } from "@/lib/api";
import { deliveryLabel, formatAmount, OrderOverview, type OrderPage, type OrderSummary } from "./overview";

interface SandboxOrder extends OrderSummary {
  items: SandboxOrderItem[];
  items_have_more: boolean;
  document_flow: DocumentFlow;
}

interface SandboxOrderItem {
  item_number: string;
  material: string;
  description: string;
  quantity: string;
  unit: string;
  net_amount: string;
  currency: string;
  document_flow: DocumentFlow;
}

interface LinkedDocument {
  number: string;
  category: string;
  level: number;
  predecessor_number: string;
  predecessor_category: string;
}

interface DocumentFlow {
  documents: LinkedDocument[];
  has_more: boolean;
}

const documentCategories = new Map(Object.entries({
  H: "Commande de retour",
  J: "Livraison sortante",
  K: "Demande d’avoir",
  M: "Facture",
  N: "Annulation de facture",
  O: "Avoir",
  R: "Mouvement de marchandises",
  T: "Livraison de retour",
}));

function groupDocuments(order: SandboxOrder) {
  const grouped = new Map<string, LinkedDocument & { posts: Set<string> }>();
  const steps = new Map<string, { source: string; number: string; targets: Map<string, LinkedDocument>; level: number }>();
  const flows = [
    { flow: order.document_flow, post: null },
    ...order.items.map((item) => ({ flow: item.document_flow, post: item.item_number })),
  ];

  for (const { flow, post } of flows) {
    for (const document of flow.documents) {
      const key = `${document.category}:${document.number}`;
      const entry = grouped.get(key) ?? { ...document, posts: new Set<string>() };
      entry.level = Math.min(entry.level, document.level);
      if (post) entry.posts.add(post);
      grouped.set(key, entry);

      const predecessor = document.predecessor_number || (document.level === 0 ? order.order_number : "");
      if (!predecessor) continue;
      const category = document.predecessor_category;
      const source = predecessor === order.order_number
        ? "Commande"
        : documentCategories.get(category) ?? `Catégorie SAP ${category || "—"}`;
      const stepKey = `${source}:${predecessor}`;
      const step = steps.get(stepKey) ?? { source, number: predecessor, targets: new Map(), level: document.level };
      step.targets.set(key, document);
      step.level = Math.min(step.level, document.level);
      steps.set(stepKey, step);
    }
  }

  return {
    documents: [...grouped.values()].sort((a, b) => a.level - b.level),
    steps: [...steps.values()].sort((a, b) => a.level - b.level),
    partial: order.items_have_more || flows.some(({ flow }) => flow.has_more),
  };
}

const quantityFormat = new Intl.NumberFormat("fr-FR");

type Result<T> = { value: T; error?: never } | { error: string; value?: never };

export default function SapOrdersPage() {
  const { role } = useSession();
  const canRead = role === "ADMIN" || role === "MANAGER";
  const detail = useRef<HTMLDivElement>(null);
  const [number, setNumber] = useState("");
  const [offsets, setOffsets] = useState([0]);
  const [pageResult, setPageResult] = useState<Result<OrderPage> | null>(null);
  const [pageRetry, setPageRetry] = useState(0);
  const [pickedNumber, setPickedNumber] = useState<string | null>(null);
  const [orderResult, setOrderResult] = useState<(Result<SandboxOrder> & { number: string }) | null>(null);
  const [lookupCount, setLookupCount] = useState(0);
  const offset = offsets[offsets.length - 1];
  const overview = pageResult?.value;
  const selectedNumber = pickedNumber ?? overview?.orders[0]?.order_number ?? null;
  const currentLookup = orderResult?.number === selectedNumber ? orderResult : null;
  const order = currentLookup?.value;
  const documentFlow = order?.document_flow && groupDocuments(order);

  useEffect(() => {
    if (!canRead) return;
    const request = new AbortController();
    api<OrderPage>(`/api/sap/sandbox/orders?offset=${offset}`, { cache: "no-store", signal: request.signal })
      .then((value) => { if (!request.signal.aborted) setPageResult({ value }); })
      .catch((issue) => {
        if (!request.signal.aborted) setPageResult({ error: issue instanceof Error ? issue.message : "La liste SAP est indisponible." });
      });
    return () => request.abort();
  }, [canRead, offset, pageRetry]);

  useEffect(() => {
    if (!canRead || !selectedNumber) return;
    const request = new AbortController();
    api<SandboxOrder>(`/api/sap/sandbox/orders/${encodeURIComponent(selectedNumber)}`, { cache: "no-store", signal: request.signal })
      .then((value) => { if (!request.signal.aborted) setOrderResult({ number: selectedNumber, value }); })
      .catch((issue) => {
        if (!request.signal.aborted) setOrderResult({ number: selectedNumber, error: issue instanceof Error ? issue.message : "La consultation a échoué." });
      });
    return () => request.abort();
  }, [canRead, selectedNumber, lookupCount]);

  if (!canRead) {
    return <ErrorMessage message="La consultation des commandes SAP est réservée aux responsables et administrateurs." />;
  }

  function choose(reference: string) {
    setNumber(reference);
    setPickedNumber(reference);
    setOrderResult(null);
    setLookupCount((count) => count + 1);
    detail.current?.scrollIntoView({ block: "start" });
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (/^[0-9]{1,10}$/.test(number)) choose(number);
  }

  function goToPage(nextOffsets: number[]) {
    setOffsets(nextOffsets);
    setPageResult(null);
    setOrderResult(null);
    setPickedNumber(null);
    setNumber("");
  }

  return (
    <>
      <PageHeader title="Commandes SAP" description="Consultation en lecture seule du bac à sable officiel de SAP S/4HANA Cloud." />
      <div className="max-w-7xl space-y-5">
        <Card className="p-5">
          <form onSubmit={search} className="flex flex-wrap items-end gap-3">
            <div className="min-w-48 flex-1">
              <Label htmlFor="sap-order">Numéro de commande</Label>
              <Input id="sap-order" value={number} onChange={(event) => setNumber(event.target.value)}
                inputMode="numeric" pattern="[0-9]{1,10}" placeholder="Ex. 46" required maxLength={10} />
            </div>
            <Button type="submit" disabled={!number}>
              <Search className="size-4" aria-hidden /> Rechercher
            </Button>
          </form>
        </Card>
        {!pageResult && <Spinner label="Chargement des commandes SAP…" />}
        {pageResult?.error && (
          <div className="space-y-2">
            <ErrorMessage message={pageResult.error} />
            <Button variant="secondary" onClick={() => { setPageResult(null); setPageRetry((count) => count + 1); }}>Recharger la liste</Button>
          </div>
        )}
        {overview && (
          <OrderOverview page={overview} pageIndex={offsets.length - 1} selectedNumber={selectedNumber}
            onSelect={choose}
            onPrevious={() => goToPage(offsets.slice(0, -1))}
            onNext={() => { if (overview.next_offset !== null) goToPage([...offsets, overview.next_offset]); }} />
        )}
        <div ref={detail} className="scroll-mt-20" aria-live="polite">
        {selectedNumber && !currentLookup && <Spinner label={`Chargement de la commande ${selectedNumber}…`} />}
        {currentLookup?.error && <ErrorMessage message={currentLookup.error} />}
        {order && (
          <Card>
            <CardHeader title={`Commande ${order.order_number}`} description="API Sales Order (A2X) · Bac à sable SAP" />
            <dl className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
              <div><dt className="text-muted">Client donneur d’ordre</dt><dd className="font-medium">{order.sold_to_party || "—"}</dd></div>
              <div><dt className="text-muted">Organisation commerciale</dt><dd className="font-medium">{order.sales_organization || "—"}</dd></div>
              <div><dt className="text-muted">Statut de livraison</dt><dd className="font-medium">{deliveryLabel(order.delivery_status_code)}</dd></div>
              <div><dt className="text-muted">Montant net total</dt><dd className="font-medium">{formatAmount(order.total_net_amount, order.currency)}</dd></div>
            </dl>
            <section aria-labelledby="sap-order-items" className="border-t border-line p-5">
              <h3 id="sap-order-items" className="mb-3 font-semibold">Lignes de commande</h3>
              {order.items.length ? (
                <div className="overflow-x-auto">
                  <table aria-labelledby="sap-order-items" className="w-full text-left text-sm">
                    <thead className="border-b border-line text-muted">
                      <tr>
                        <th scope="col" className="p-2">Poste</th>
                        <th scope="col" className="p-2">Article</th>
                        <th scope="col" className="p-2 text-right">Quantité demandée</th>
                        <th scope="col" className="p-2 text-right">Montant net</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {order.items.map((item) => (
                        <tr key={item.item_number}>
                          <td className="p-2 tabular-nums">{item.item_number}</td>
                          <td className="p-2">
                            <span className="font-medium">{item.material || "—"}</span>
                            {item.description && <span className="block text-muted">{item.description}</span>}
                          </td>
                          <td className="whitespace-nowrap p-2 text-right tabular-nums">
                            {item.quantity ? [quantityFormat.format(Number(item.quantity)), item.unit].filter(Boolean).join(" ") : "—"}
                          </td>
                          <td className="whitespace-nowrap p-2 text-right tabular-nums">{formatAmount(item.net_amount, item.currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="text-sm text-muted">SAP n’a renvoyé aucune ligne pour cette commande.</p>}
              {order.items_have_more && <p className="mt-3 text-sm text-muted">SAP indique que cette liste est partielle.</p>}
            </section>
            {documentFlow && (
              <section aria-labelledby="sap-order-documents" className="border-t border-line p-5">
                <h3 id="sap-order-documents" className="mb-3 font-semibold">Documents liés</h3>
                {documentFlow.steps.length > 0 && (
                  <figure className="mb-5 rounded-lg border border-line bg-canvas p-4">
                    <figcaption className="font-medium">Schéma du flux documentaire</figcaption>
                    <p className="mt-1 text-sm text-muted">Lis chaque flèche du document d’origine vers les documents qui en découlent.</p>
                    <ul className="mt-4 space-y-3">
                      {documentFlow.steps.map((step) => (
                        <li key={`${step.source}:${step.number}`} className="grid items-start gap-2 sm:grid-cols-[minmax(9rem,12rem)_1.5rem_1fr]">
                          <div className="rounded-md border border-navy-200 bg-navy-50 px-3 py-2">
                            <span className="block text-xs text-muted">{step.source}</span>
                            <span className="font-semibold tabular-nums">{step.number}</span>
                          </div>
                          <ArrowRight className="mt-4 hidden size-5 text-muted sm:block" aria-hidden />
                          <ArrowDown className="ml-3 size-5 text-muted sm:hidden" aria-hidden />
                          <ul className="flex flex-wrap gap-2">
                            {[...step.targets.values()].map((document) => (
                              <li key={`${document.category}:${document.number}`} className="rounded-md border border-line bg-surface px-3 py-2">
                                <span className="block text-xs text-muted">{documentCategories.get(document.category) ?? `Catégorie SAP ${document.category}`}</span>
                                <span className="font-semibold tabular-nums">{document.number}</span>
                              </li>
                            ))}
                          </ul>
                        </li>
                      ))}
                    </ul>
                  </figure>
                )}
                {documentFlow.documents.length ? (
                  <div className="overflow-x-auto">
                    <table aria-labelledby="sap-order-documents" className="w-full text-left text-sm">
                      <thead className="border-b border-line text-muted">
                        <tr>
                          <th scope="col" className="p-2">Type</th>
                          <th scope="col" className="p-2">Référence SAP</th>
                          <th scope="col" className="p-2">Postes de la commande</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {documentFlow.documents.map((document) => (
                          <tr key={`${document.category}:${document.number}`}>
                            <td className="p-2">{documentCategories.get(document.category) ?? `Catégorie SAP ${document.category}`}</td>
                            <td className="p-2 font-medium tabular-nums">{document.number}</td>
                            <td className="p-2 tabular-nums">{[...document.posts].join(", ") || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <p className="text-sm text-muted">SAP n’a renvoyé aucun document lié à cette commande.</p>}
                {documentFlow.partial && <p className="mt-3 text-sm text-muted">SAP indique que cette liste est partielle.</p>}
              </section>
            )}
          </Card>
        )}
        </div>
      </div>
    </>
  );
}
