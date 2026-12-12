import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { CalendarDays, Check, MapPin, Truck, X } from "lucide-react";
import { CropThumb, Empty, PageTitle, Panel, StatusBadge } from "@/components/app/bits";
import { useRpc } from "@/components/app/forms";
import { Button } from "@/components/ui/button";
import {
  acceptedQty,
  inr,
  inrExact,
  kg,
  marketsQuery,
  orderNo,
  ordersQuery,
  profilesQuery,
  transportRequestNo,
  transportRequestsQuery,
  vehiclesQuery,
} from "@/lib/data";

export const Route = createFileRoute("/_authenticated/farmer/orders")({
  head: () => ({
    meta: [
      { title: "Orders & transport — KrishiSetu" },
      { name: "description", content: "Answer buyer requests and follow shared or booked shipments." },
      { property: "og:title", content: "Orders & transport — KrishiSetu" },
      { property: "og:description", content: "Answer buyer requests and follow shared or booked shipments." },
    ],
  }),
  component: FarmerOrders,
});

function FarmerOrders() {
  const { me } = Route.useRouteContext();
  const { data: orders } = useSuspenseQuery(ordersQuery);
  const { data: profiles } = useSuspenseQuery(profilesQuery);
  const { data: transportRequests } = useSuspenseQuery(transportRequestsQuery);
  const { data: markets } = useSuspenseQuery(marketsQuery);
  const { data: vehicles } = useSuspenseQuery(vehiclesQuery);
  const { run, busy } = useRpc();
  const mine = orders.filter((o) => o.order_items.some((i) => i.farmer_id === me.userId));
  const myRequests = transportRequests.filter((r) => r.farmer_id === me.userId);

  return (
    <>
      <PageTitle
        title="Orders & Transport"
        subtitle="Manage buyer purchase requests, shared group shipments, and direct vehicle bookings."
        action={
          <Button asChild size="sm" variant="outline">
            <Link to="/farmer/markets">Find market & transport</Link>
          </Button>
        }
      />

      <Panel title="My Direct Transport Requests">
        {myRequests.length === 0 ? (
          <Empty>
            No direct transport bookings yet. Select a market in{" "}
            <Link to="/farmer/markets" className="font-semibold text-primary">
              Markets
            </Link>{" "}
            to match and request a vehicle.
          </Empty>
        ) : (
          <ul className="divide-y">
            {myRequests.map((r) => {
              const market = markets.find((m) => m.id === r.market_id);
              const vehicle = vehicles.find((v) => v.id === r.vehicle_id);
              const transporter = profiles[r.transporter_id];
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm">
                  <div className="flex items-start gap-3">
                    <CropThumb name={r.crop_name} className="h-10 w-10" />
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-muted-foreground">{transportRequestNo(r)}</span>
                        <StatusBadge status={r.status} />
                      </div>
                      <div className="font-bold">
                        {r.crop_name} · {kg(Number(r.quantity_kg))} → {market?.name ?? "Market"}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Truck className="h-3 w-3" />
                          {transporter?.business_name || transporter?.display_name || "Transporter"} (
                          {vehicle?.vehicle_type || "Vehicle"})
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          Pickup: {r.pickup_location || "Farm"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3 w-3" />
                          {new Date(r.preferred_date).toLocaleDateString("en-IN")}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-bold">{inr(Number(r.estimated_fare))}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {r.estimated_distance_km} km · ~{r.estimated_duration_min} min
                      </div>
                    </div>
                    {["pending", "accepted"].includes(r.status) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy === r.id}
                        onClick={() =>
                          run(
                            r.id,
                            "advance_farmer_transport",
                            { _request_id: r.id, _status: "cancelled" },
                            "Transport request cancelled",
                          )
                        }
                      >
                        Cancel
                      </Button>
                    )}
                    {r.status === "in_transit" && (
                      <Button
                        size="sm"
                        disabled={busy === r.id}
                        onClick={() =>
                          run(
                            r.id,
                            "advance_farmer_transport",
                            { _request_id: r.id, _status: "delivered" },
                            "Marked as delivered",
                          )
                        }
                      >
                        Confirm delivered
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <Panel title="Buyer Purchase Orders">
        {mine.length === 0 ? (
          <Empty>No buyer requests yet. Requests appear here when a buyer picks your listing.</Empty>
        ) : (
          <div className="space-y-4">
            {mine.map((o) => {
              const my = o.order_items.filter((i) => i.farmer_id === me.userId);
              const buyer = profiles[o.buyer_id];
              const transporter = o.transporter_id ? profiles[o.transporter_id] : null;
              const total = acceptedQty(o);
              const myAccepted = my.filter((i) => i.status === "accepted").reduce((s, i) => s + Number(i.quantity_kg), 0);
              const farmers = new Set(o.order_items.filter((i) => i.status === "accepted").map((i) => i.farmer_id)).size;
              return (
                <div key={o.id} className="rounded-lg border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-muted-foreground">{orderNo(o)}</div>
                      <div className="font-bold">{buyer?.business_name || buyer?.display_name || "Buyer"}</div>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3 w-3" />Deliver to {o.delivery_location}
                      </div>
                    </div>
                    <StatusBadge status={o.status} />
                  </div>
                  <ul className="mt-4 divide-y rounded-lg border">
                    {my.map((i) => (
                      <li key={i.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                        <CropThumb name={i.crops?.name ?? o.crop_name} className="h-9 w-9" />
                        <div className="flex-1">
                          <div className="font-semibold">{i.crops?.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {kg(Number(i.quantity_kg))} at {inrExact(Number(i.price_per_kg))}/kg ={" "}
                            {inr(Number(i.quantity_kg) * Number(i.price_per_kg))}
                          </div>
                        </div>
                        {i.status === "pending" && o.status === "aggregating" ? (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              disabled={busy === i.id}
                              onClick={() => run(i.id, "respond_order_item", { _item_id: i.id, _accept: true }, "You joined this shipment")}
                            >
                              <Check className="mr-1 h-4 w-4" />Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy === i.id}
                              onClick={() => run(i.id, "respond_order_item", { _item_id: i.id, _accept: false }, "Request declined")}
                            >
                              <X className="mr-1 h-4 w-4" />Decline
                            </Button>
                          </div>
                        ) : (
                          <StatusBadge status={i.status} />
                        )}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      Grouped load: <b className="text-foreground">{kg(total)}</b> from {farmers} farmer
                      {farmers === 1 ? "" : "s"}
                    </span>
                    {transporter && (
                      <span className="flex items-center gap-1">
                        <Truck className="h-3.5 w-3.5" />
                        {transporter.business_name || transporter.display_name}
                      </span>
                    )}
                    {o.accepted_fare != null && total > 0 && myAccepted > 0 && (
                      <span>
                        Your transport share (by weight):{" "}
                        <b className="text-foreground">{inr((Number(o.accepted_fare) * myAccepted) / total)}</b> of{" "}
                        {inr(Number(o.accepted_fare))}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </>
  );
}
