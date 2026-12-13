import { useState } from "react";
import { ClipboardList, ReceiptText, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/input";
import type { SapRequestFlow, SapSalesOrder } from "@/lib/types";

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "UTC" });

function displayDate(date: string): string {
  return dateFormat.format(new Date(date));
}

export function SapFlowCard({ flow, busy, onSave }: {
  flow: SapRequestFlow;
  busy: boolean;
  onSave: (orderNumber: string | null) => Promise<void>;
}) {
  const { order, available_order_numbers: options } = flow;
  const linkedNumber = order?.order_number ?? "";
  const [selected, setSelected] = useState(linkedNumber);
  if (!order && options.length === 0) return null;

  return (
    <Card>
      <CardHeader title="Flux de vente SAP SD" description="Simulation avec données fictives" />
      {order ? <SalesSteps order={order} /> : <p className="px-5 py-4 text-muted">Sélectionnez une commande de ce client pour afficher le flux.</p>}
      {options.length > 0 && (
        <form className="space-y-2 border-t border-line px-5 py-4" onSubmit={(event) => {
          event.preventDefault();
          if (!busy && selected !== linkedNumber) void onSave(selected || null);
        }}>
          <Label htmlFor="sap-order-number">Commande rattachée</Label>
          <Select id="sap-order-number" value={selected} disabled={busy} onChange={(event) => setSelected(event.target.value)}>
            <option value="">Aucune commande</option>
            {options.map((number) => <option key={number} value={number}>{number}</option>)}
          </Select>
          <Button type="submit" variant="secondary" disabled={busy || selected === linkedNumber}>
            Enregistrer le rattachement
          </Button>
        </form>
      )}
    </Card>
  );
}

function SalesSteps({ order }: { order: SapSalesOrder }) {
  const pendingDelivery = order.shipped_on ? "En transit" : "En attente d’expédition";
  return (
    <ol className="divide-y divide-line px-5">
      <li className="flex gap-3 py-4">
        <ClipboardList className="mt-0.5 size-4 shrink-0 text-navy-700" aria-hidden />
        <div>
          <p className="font-medium">Commande {order.order_number}</p>
          <p className="text-muted">Créée le {displayDate(order.ordered_on)}</p>
        </div>
      </li>
      <li className="flex gap-3 py-4">
        <Truck className="mt-0.5 size-4 shrink-0 text-navy-700" aria-hidden />
        <div className="space-y-1">
          <p className="font-medium">Livraison{order.delivery_number && ` ${order.delivery_number}`}</p>
          <p className="text-muted">Promise le {displayDate(order.promised_on)}</p>
          {order.shipped_on && <p className="text-muted">Expédiée le {displayDate(order.shipped_on)}</p>}
          {order.delivered_on ? <Badge tone="success">Livrée le {displayDate(order.delivered_on)}</Badge>
            : <Badge tone={order.delivery_overdue ? "danger" : "navy"}>{pendingDelivery}{order.delivery_overdue && " · En retard"}</Badge>}
        </div>
      </li>
      <li className="flex gap-3 py-4">
        <ReceiptText className="mt-0.5 size-4 shrink-0 text-navy-700" aria-hidden />
        <div className="space-y-1">
          <p className="font-medium">Facture{order.invoice_number && ` ${order.invoice_number}`}</p>
          {order.invoiced_on && <p className="text-muted">Émise le {displayDate(order.invoiced_on)}</p>}
          {order.billing_disputed && <Badge tone="warning">Contestée</Badge>}
          {!order.invoice_number && <p className="text-muted">À émettre</p>}
        </div>
      </li>
    </ol>
  );
}
