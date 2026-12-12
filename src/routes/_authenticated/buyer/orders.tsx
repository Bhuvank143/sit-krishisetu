import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { MapPin, Truck } from "lucide-react";
import { CropThumb, Empty, PageTitle, Panel, StatusBadge } from "@/components/app/bits";
import { useRpc } from "@/components/app/forms";
import { Button } from "@/components/ui/button";
import { acceptedQty, acceptedValue, inr, inrExact, kg, orderNo, ordersQuery, profilesQuery, vehiclesQuery } from "@/lib/data";

export const Route = createFileRoute("/_authenticated/buyer/orders")({
  head: () => ({
    meta: [
      { title: "Purchase orders — KrishiSetu" },
      { name: "description", content: "Track farmer responses, transport quotes and deliveries." },
      { property: "og:title", content: "Purchase orders — KrishiSetu" },
      { property: "og:description", content: "Track farmer responses, transport quotes and deliveries." },
    ],
  }),
  component: BuyerOrders,
});

function BuyerOrders() {
  const { me } = Route.useRouteContext();
  const { data: orders } = useSuspenseQuery(ordersQuery);
  const { data: profiles } = useSuspenseQuery(profilesQuery);
  const { data: vehicles } = useSuspenseQuery(vehiclesQuery);
  const { run, busy } = useRpc();
  const mine = orders.filter((o) => o.buyer_id === me.userId);

  return (
    <>
      <PageTitle title="Purchase Orders" subtitle="Farmers confirm supply, transporters quote, you confirm the order and the delivery." />
      {mine.length === 0 && <Panel><Empty>No purchase orders yet.</Empty></Panel>}
      {mine.map((o) => {
        const qty = acceptedQty(o);
        const t = o.transporter_id ? profiles[o.transporter_id] : null;
        return (
          <Panel key={o.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs text-muted-foreground">{orderNo(o)} · {new Date(o.created_at).toLocaleDateString("en-IN")}</div>
                <div className="font-bold">{o.crop_name}</div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />Deliver to {o.delivery_location}</div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={o.status} />
                {o.status === "aggregating" && (
                  <Button size="sm" variant="ghost" disabled={busy === o.id} onClick={() => run(o.id, "advance_shipment", { _order_id: o.id, _status: "cancelled" }, "Order cancelled")}>Cancel</Button>
                )}
              </div>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div>
                <div className="mb-2 text-xs font-semibold text-muted-foreground">Farmer supply</div>
                <ul className="divide-y rounded-lg border">
                  {o.order_items.map((i) => {
                    const f = profiles[i.farmer_id];
                    return (
                      <li key={i.id} className="flex items-center gap-3 p-3 text-sm">
                        <CropThumb name={i.crops?.name ?? o.crop_name} className="h-8 w-8" />
                        <div className="flex-1">
                          <div className="font-semibold">{f?.display_name || "Farmer"}</div>
                          <div className="text-xs text-muted-foreground">
                            {i.crops?.name} · {kg(Number(i.quantity_kg))} at {inrExact(Number(i.price_per_kg))}/kg · {i.crops?.location}
                          </div>
                        </div>
                        <StatusBadge status={i.status} />
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-2 text-xs text-muted-foreground">Accepted: <b className="text-foreground">{kg(qty)}</b> · Produce value <b className="text-foreground">{inr(acceptedValue(o))}</b></div>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold text-muted-foreground">Transport</div>
                {o.status === "aggregating" ? (
                  <div className="space-y-3">
                    {o.transport_quotes.length === 0 ? (
                      <Empty>{qty > 0 ? "Waiting for transport quotes (or confirm direct/self pickup below)." : "Transport quotes open once a farmer accepts."}</Empty>
                    ) : (
                      <ul className="divide-y rounded-lg border">
                        {o.transport_quotes.map((q) => {
                          const tp = profiles[q.transporter_id];
                          const v = vehicles.find((x) => x.id === q.vehicle_id);
                          return (
                            <li key={q.id} className="flex items-center gap-3 p-3 text-sm">
                              <Truck className="h-5 w-5 text-tint-blue-fg" />
                              <div className="flex-1">
                                <div className="font-semibold">{tp?.business_name || tp?.display_name || "Transporter"}</div>
                                <div className="text-xs text-muted-foreground">{v ? `${v.vehicle_type} · ${kg(Number(v.capacity_kg))}` : "Vehicle not specified"}{q.note ? ` · ${q.note}` : ""}</div>
                              </div>
                              <b>{inr(Number(q.fare))}</b>
                              <Button size="sm" disabled={busy === q.id || qty === 0} onClick={() => run(q.id, "accept_quote", { _quote_id: q.id }, "Order confirmed")}>Confirm order</Button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    {qty > 0 && (
                      <Button
                        size="sm"
                        variant={o.transport_quotes.length === 0 ? "default" : "outline"}
                        className="w-full"
                        disabled={busy === o.id}
                        onClick={() =>
                          run(
                            o.id,
                            "confirm_direct_order",
                            { _order_id: o.id },
                            "Order confirmed for direct / buyer-arranged pickup",
                          )
                        }
                      >
                        Confirm order (direct / self pickup)
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="rounded-lg border p-3 text-sm">
                    {t ? (
                      <>
                        <div className="font-semibold">{t.business_name || t.display_name}</div>
                        <div className="text-xs text-muted-foreground">Fare {inr(Number(o.accepted_fare ?? 0))}</div>
                      </>
                    ) : (
                      <span className="text-muted-foreground">Direct / buyer-arranged transport.</span>
                    )}
                    {(["in_transit", "arrived"].includes(o.status) ||
                      (o.status === "confirmed" && !o.transporter_id)) && (
                      <Button className="mt-3 w-full" disabled={busy === o.id} onClick={() => run(o.id, "advance_shipment", { _order_id: o.id, _status: "delivered" }, "Delivery confirmed")}>Confirm delivery received</Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </Panel>
        );
      })}
    </>
  );
}
