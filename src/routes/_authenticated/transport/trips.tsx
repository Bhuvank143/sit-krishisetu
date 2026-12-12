import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import { CropThumb, Empty, PageTitle, Panel, StatusBadge } from "@/components/app/bits";
import { useRpc } from "@/components/app/forms";
import { FarmerTransportRequestCard } from "@/components/app/quote";
import { Button } from "@/components/ui/button";
import {
  acceptedQty,
  inr,
  kg,
  marketsQuery,
  orderNo,
  ordersQuery,
  pickupLocations,
  profilesQuery,
  transportRequestsQuery,
  vehiclesQuery,
} from "@/lib/data";

export const Route = createFileRoute("/_authenticated/transport/trips")({
  head: () => ({
    meta: [
      { title: "My trips — KrishiSetu" },
      { name: "description", content: "Update shipment status from pickup to delivery." },
      { property: "og:title", content: "My trips — KrishiSetu" },
      { property: "og:description", content: "Update shipment status from pickup to delivery." },
    ],
  }),
  component: Trips,
});

function Trips() {
  const { me } = Route.useRouteContext();
  const { data: orders } = useSuspenseQuery(ordersQuery);
  const { data: profiles } = useSuspenseQuery(profilesQuery);
  const { data: transportRequests } = useSuspenseQuery(transportRequestsQuery);
  const { data: markets } = useSuspenseQuery(marketsQuery);
  const { data: vehicles } = useSuspenseQuery(vehiclesQuery);
  const { run, busy } = useRpc();

  const trips = orders.filter((o) => o.transporter_id === me.userId);
  const farmerTrips = transportRequests.filter(
    (r) =>
      r.transporter_id === me.userId &&
      ["accepted", "in_transit", "delivered"].includes(r.status),
  );
  const earned =
    trips
      .filter((o) => o.status === "delivered")
      .reduce((s, o) => s + Number(o.accepted_fare ?? 0), 0) +
    farmerTrips
      .filter((r) => r.status === "delivered")
      .reduce((s, r) => s + Number(r.estimated_fare ?? 0), 0);

  return (
    <>
      <PageTitle title="My Trips" subtitle={`Earnings from delivered trips: ${inr(earned)}`} />
      <Panel title="Farmer Market Trips">
        {farmerTrips.length === 0 ? (
          <Empty>No farmer-booked trips yet. Accepted requests from Available Loads appear here.</Empty>
        ) : (
          <div className="space-y-3">
            {farmerTrips.map((r) => (
              <FarmerTransportRequestCard
                key={r.id}
                request={r}
                farmerName={profiles[r.farmer_id]?.display_name || "Farmer"}
                market={markets.find((m) => m.id === r.market_id)}
                vehicle={vehicles.find((v) => v.id === r.vehicle_id)}
              />
            ))}
          </div>
        )}
      </Panel>
      <Panel title="Buyer Purchase Order Trips">
        {trips.length === 0 ? (
          <Empty>No buyer order trips yet. Quotes the buyer confirms show up here.</Empty>
        ) : (
          <ul className="divide-y">
            {trips.map((o) => {
              const b = profiles[o.buyer_id];
              const farmers = Array.from(
                new Set(
                  o.order_items
                    .filter((i) => i.status === "accepted")
                    .map((i) => profiles[i.farmer_id]?.display_name || "Farmer"),
                ),
              );
              return (
                <li key={o.id} className="flex flex-wrap items-center gap-4 py-4 text-sm">
                  <CropThumb name={o.crop_name} />
                  <div className="min-w-56 flex-1">
                    <div className="text-xs text-muted-foreground">
                      {orderNo(o)} · {b?.business_name || b?.display_name}
                    </div>
                    <div className="flex items-center gap-1 font-bold">
                      <MapPin className="h-3.5 w-3.5" />
                      {pickupLocations(o).join(", ")} → {o.delivery_location}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {o.crop_name} · {kg(acceptedQty(o))} · Pickup from {farmers.join(", ")}
                    </div>
                  </div>
                  <b>{inr(Number(o.accepted_fare ?? 0))}</b>
                  <StatusBadge status={o.status} />
                  {o.status === "confirmed" && (
                    <Button
                      size="sm"
                      disabled={busy === o.id}
                      onClick={() =>
                        run(o.id, "advance_shipment", { _order_id: o.id, _status: "in_transit" }, "Marked as picked up")
                      }
                    >
                      Start trip
                    </Button>
                  )}
                  {o.status === "in_transit" && (
                    <Button
                      size="sm"
                      disabled={busy === o.id}
                      onClick={() =>
                        run(o.id, "advance_shipment", { _order_id: o.id, _status: "arrived" }, "Marked as arrived")
                      }
                    >
                      Mark arrived
                    </Button>
                  )}
                  {o.status === "arrived" && (
                    <span className="text-xs text-muted-foreground">Waiting for buyer to confirm</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </>
  );
}
