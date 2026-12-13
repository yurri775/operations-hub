"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface OrderSummary {
  order_number: string;
  sold_to_party: string;
  sales_organization: string;
  delivery_status_code: string | null;
  total_net_amount: string;
  currency: string;
}

export interface OrderPage {
  orders: OrderSummary[];
  next_offset: number | null;
  totals_by_currency: Record<string, string>;
}

const deliveryLabels = new Map([
  ["A", "Non livrée"],
  ["B", "Partiellement livrée"],
  ["C", "Entièrement livrée"],
  ["", "Hors périmètre de livraison"],
]);

export function deliveryLabel(code: string | null) {
  return code === null ? "Statut indisponible" : deliveryLabels.get(code) ?? `Statut SAP ${code}`;
}

export function formatAmount(amount: string, currency: string) {
  if (!amount) return "—";
  if (!/^[A-Z]{3}$/.test(currency)) return [amount, currency].filter(Boolean).join(" ");
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
    currencyDisplay: "code",
  }).format(Number(amount));
}

function DeliveryChart({ orders }: { orders: OrderSummary[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const statuses = [
    { code: "C", label: deliveryLabel("C"), color: "#0f766e" },
    { code: "B", label: deliveryLabel("B"), color: "#2563eb" },
    { code: "A", label: deliveryLabel("A"), color: "#c26817" },
    { code: "", label: deliveryLabel(""), color: "#64748b" },
    { code: "other", label: "Autres statuts SAP", color: "#7c3aed" },
  ];
  const counts = new Map<string, number>();
  for (const { delivery_status_code: code } of orders) {
    const key = code !== null && deliveryLabels.has(code) ? code : "other";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const segments = statuses.map((status) => ({ ...status, count: counts.get(status.code) ?? 0 }))
    .filter((status) => status.count > 0);
  const selected = segments.find((status) => status.code === picked);
  const share = (count: number) => count / orders.length;
  const percent = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 1 });
  let start = 0;
  const gradient = segments.map(({ count, color, code }) => {
    const end = start + share(count) * 100;
    const segmentColor = selected && selected.code !== code ? `color-mix(in srgb, ${color} 24%, white)` : color;
    const stop = `${segmentColor} ${start}% ${end}%`;
    start = end;
    return stop;
  }).join(", ");

  return (
    <figure className="min-w-0">
      <figcaption className="font-semibold">Commandes par statut de livraison</figcaption>
      <p className="mt-1 text-sm text-muted">Sélectionne un statut pour voir sa part dans la page.</p>
      <div className="mx-auto mt-5 grid size-40 place-items-center rounded-full"
        style={{ backgroundImage: `conic-gradient(${gradient})` }} aria-hidden>
        <div className="grid size-[7.5rem] content-center rounded-full bg-surface px-2 text-center">
          <strong className="text-3xl leading-tight tabular-nums">
            {selected ? percent.format(share(selected.count)) : orders.length}
          </strong>
          <span className="text-xs text-muted">
            {selected ? `${selected.count} sur ${orders.length}` : "commandes"}
          </span>
        </div>
      </div>
      <ul className="mt-4 space-y-1">
        {segments.map(({ code, label, count, color }) => (
          <li key={code}>
            <button type="button" aria-pressed={selected?.code === code}
              onClick={() => setPicked(selected?.code === code ? null : code)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600 aria-pressed:bg-navy-50">
              <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
              <span className="flex-1">{label}</span>
              <span className="whitespace-nowrap font-medium tabular-nums">
                {count} <span className="text-muted">· {percent.format(share(count))}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function axisTicks(values: number[]) {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const interval = (max - min || 1) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(interval));
  const multiplier = [1, 2, 2.5, 5, 10].find((candidate) => candidate * magnitude >= interval) ?? 10;
  const step = multiplier * magnitude;
  const first = Math.floor(min / step);
  const last = Math.ceil((max || (min === 0 ? 1 : 0)) / step);
  return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step);
}

const axisFormat = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 4 });

function AmountChart({
  page, selectedNumber, onSelect,
}: {
  page: OrderPage;
  selectedNumber: string | null;
  onSelect: (number: string) => void;
}) {
  const currencies = Object.keys(page.totals_by_currency).sort();
  const [picked, setPicked] = useState("");
  const [inspected, setInspected] = useState<string | null>(null);
  const [zoom, setZoom] = useState(false);
  const currency = currencies.includes(picked) ? picked : currencies[0];
  const series = page.orders.filter((order) => order.currency === currency && order.total_net_amount)
    .map((order) => ({ ...order, amount: Number(order.total_net_amount) }));
  const largest = Math.max(0, ...series.map(({ amount }) => Math.abs(amount)));
  const zoomLimit = largest / 10;
  const smallAmounts = series.filter(({ amount }) => Math.abs(amount) <= zoomLimit);
  const canZoom = smallAmounts.length > 0 && smallAmounts.length < series.length;
  const showSmallAmounts = zoom && canZoom;
  const bars = showSmallAmounts ? smallAmounts : series;
  const active = bars.find((bar) => bar.order_number === (inspected ?? selectedNumber));
  const ticks = axisTicks(bars.map(({ amount }) => amount));
  const min = ticks[0];
  const max = ticks[ticks.length - 1];
  const position = (value: number) => (value - min) / (max - min) * 100;
  const zero = position(0);

  return (
    <figure className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption className="font-semibold">Montants nets par commande</figcaption>
        {currencies.length > 1 ? (
          <select aria-label="Devise du graphique des montants" className="rounded-md border border-line bg-surface px-2 py-1 text-sm"
            value={currency} onChange={(event) => { setPicked(event.target.value); setInspected(null); setZoom(false); }}>
            {currencies.map((code) => <option key={code}>{code}</option>)}
          </select>
        ) : currency && <span className="rounded bg-navy-50 px-2 py-1 text-xs font-medium text-navy-700">{currency}</span>}
      </div>
      <p className="mt-1 text-sm text-muted">Survole une colonne pour lire son montant. Clique dessus pour ouvrir la fiche.</p>
      {bars.length ? (
        <div className="mt-4">
          {canZoom && (
            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <button type="button" aria-pressed={showSmallAmounts}
                onClick={() => { setZoom(!showSmallAmounts); setInspected(null); }}
                className="rounded-md border border-line px-2.5 py-1.5 text-xs font-medium text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600 aria-pressed:bg-navy-50">
                Zoom petits montants
              </button>
              {showSmallAmounts && (
                <span className="text-xs text-muted">Valeur absolue jusqu’à {formatAmount(String(zoomLimit), currency)}</span>
              )}
            </div>
          )}
          <div className="flex min-h-9 flex-wrap items-center gap-x-3 rounded-lg bg-navy-50 px-3 py-2 text-sm tabular-nums">
            {active ? (
              <>
                <span className="text-muted">Commande {active.order_number}</span>
                <strong>{formatAmount(active.total_net_amount, active.currency)}</strong>
              </>
            ) : <span className="text-muted">{bars.length} commandes en {currency}</span>}
          </div>
          <div className="mt-5 grid grid-cols-[auto_minmax(0,1fr)]">
            <div aria-hidden className="relative h-40 min-w-10 pr-2 text-right text-xs text-muted tabular-nums sm:h-48">
              {ticks.map((tick) => (
                <span key={tick} className="absolute right-2 translate-y-1/2 whitespace-nowrap"
                  style={{ bottom: `${position(tick)}%` }}>{axisFormat.format(tick)}</span>
              ))}
            </div>
            <div className="overflow-x-auto">
              <div style={{ minWidth: `${bars.length * 27}px` }} className="relative">
                <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40 sm:h-48">
                  {ticks.map((tick) => (
                    <div key={tick} className={cn("absolute inset-x-0 border-t", tick === 0 ? "border-navy-200" : "border-line")}
                      style={{ top: `${100 - position(tick)}%` }} />
                  ))}
                </div>
                <div className="grid" style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}>
                  {bars.map((bar) => {
                    const height = position(bar.amount) - zero;
                    const isSelected = selectedNumber === bar.order_number;
                    return (
                      <button key={bar.order_number} type="button"
                        aria-label={`Ouvrir la commande ${bar.order_number}, ${formatAmount(bar.total_net_amount, bar.currency)}`}
                        aria-current={isSelected ? "true" : undefined}
                        className="group min-w-0 rounded-sm text-center focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-navy-600"
                        onPointerEnter={() => setInspected(bar.order_number)} onPointerLeave={() => setInspected(null)}
                        onFocus={() => setInspected(bar.order_number)} onBlur={() => setInspected(null)}
                        onClick={() => onSelect(bar.order_number)}>
                        <span className="relative block h-40 group-hover:bg-navy-50/60 sm:h-48" aria-hidden>
                          <span className={cn("absolute inset-x-[18%] transition-colors", bar.amount < 0 ? "rounded-b bg-warning" : "rounded-t bg-navy-600",
                            isSelected && "bg-[#0f766e]")}
                            style={{
                              ...(height < 0 ? { top: `${100 - zero}%` } : { bottom: `${zero}%` }),
                              height: `${Math.abs(height)}%`,
                              minHeight: height === 0 ? 0 : 2,
                            }} />
                        </span>
                        <span className="block truncate px-0.5 pt-1.5 text-xs font-medium text-muted tabular-nums" aria-hidden>{bar.order_number}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-muted">Numéro de commande SAP</p>
        </div>
      ) : <p className="mt-4 text-sm text-muted">Aucun montant avec devise sur cette page.</p>}
    </figure>
  );
}

interface OverviewProps {
  page: OrderPage;
  pageIndex: number;
  selectedNumber: string | null;
  onSelect: (number: string) => void;
  onPrevious: () => void;
  onNext: () => void;
}

export function OrderOverview({ page, pageIndex, selectedNumber, onSelect, onPrevious, onNext }: OverviewProps) {
  const totals = Object.entries(page.totals_by_currency).sort(([a], [b]) => a.localeCompare(b));

  return (
    <>
      {page.orders.length > 0 && (
        <Card className="overflow-hidden">
          <div className="grid gap-4 border-b border-line bg-navy-50 px-5 py-4 sm:grid-cols-[12rem_1fr]">
            <div>
              <p className="text-sm text-muted">Commandes sur cette page</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{page.orders.length}</p>
            </div>
            <div>
              <p className="text-sm text-muted">Total net de la page par devise</p>
              <div className="mt-1 flex flex-wrap gap-x-6 gap-y-1">
                {totals.length ? totals.map(([currency, value]) => (
                  <p key={currency} className="text-2xl font-semibold tabular-nums">{formatAmount(value, currency)}</p>
                )) : <p className="text-sm text-muted">Aucun montant avec devise</p>}
              </div>
            </div>
          </div>
          <div className="grid gap-6 p-5 xl:grid-cols-[minmax(15rem,0.8fr)_minmax(0,2fr)]">
            <div className="border-b border-line pb-5 xl:border-r xl:border-b-0 xl:pr-5 xl:pb-0"><DeliveryChart orders={page.orders} /></div>
            <AmountChart page={page} selectedNumber={selectedNumber} onSelect={onSelect} />
          </div>
        </Card>
      )}
      <Card>
        <CardHeader title="Liste des commandes" description="Sélectionne un numéro pour voir les articles et le flux documentaire." />
        {page.orders.length ? (
          <div className="max-h-96 overflow-auto">
            <table aria-label="Liste des commandes SAP" className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-surface shadow-[0_1px_0_var(--color-line)]">
                <tr>
                  <th scope="col" className="px-5 py-3">Commande</th>
                  <th scope="col" className="px-4 py-3">Client</th>
                  <th scope="col" className="px-4 py-3">Organisation</th>
                  <th scope="col" className="px-4 py-3">Livraison</th>
                  <th scope="col" className="whitespace-nowrap px-5 py-3 text-right">Montant net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {page.orders.map((order) => (
                  <tr key={order.order_number} className={cn("hover:bg-navy-50", selectedNumber === order.order_number && "bg-navy-50")}>
                    <td className="px-5 py-2">
                      <button type="button" aria-label={`Voir la commande ${order.order_number}`}
                        aria-current={selectedNumber === order.order_number ? "true" : undefined}
                        className="rounded px-2 py-1 font-semibold text-navy-700 underline decoration-navy-200 underline-offset-4 hover:decoration-navy-700"
                        onClick={() => onSelect(order.order_number)}>{order.order_number}</button>
                    </td>
                    <td className="px-4 py-2 tabular-nums">{order.sold_to_party || "—"}</td>
                    <td className="px-4 py-2 tabular-nums">{order.sales_organization || "—"}</td>
                    <td className="px-4 py-2">{deliveryLabel(order.delivery_status_code)}</td>
                    <td className="whitespace-nowrap px-5 py-2 text-right tabular-nums">{formatAmount(order.total_net_amount, order.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="px-5 py-4 text-sm text-muted">SAP n’a renvoyé aucune commande pour cette page.</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3">
          <span className="text-sm text-muted">Page {pageIndex + 1}</span>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" disabled={!pageIndex} onClick={onPrevious}><ChevronLeft className="size-4" aria-hidden /> Précédente</Button>
            <Button type="button" variant="secondary" disabled={page.next_offset === null} onClick={onNext}>Suivante <ChevronRight className="size-4" aria-hidden /></Button>
          </div>
        </div>
      </Card>
    </>
  );
}
