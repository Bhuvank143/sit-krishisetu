import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Package, ShoppingCart, Truck, Wallet } from "lucide-react";
import { Banner, CropThumb, Empty, Panel, Stat, StatusBadge } from "@/components/app/bits";
import { PostDemandDialog } from "@/components/app/forms";
import { Button } from "@/components/ui/button";
import { acceptedQty, acceptedValue, cropsQuery, inr, kg, orderNo, ordersQuery, profilesQuery } from "@/lib/data";
import market from "@/assets/market-banner.jpg";

export const Route = createFileRoute("/_authenticated/buyer/")({
  head: () => ({
    meta: [
      { title: "Buyer dashboard — KrishiSetu" },
      { name: "description", content: "Source produce directly from farmers and track purchase orders." },
      { property: "og:title", content: "Buyer dashboard — KrishiSetu" },
      { property: "og:description", content: "Source produce directly from farmers." },
    ],
  }),
  component: BuyerHome,
});

function BuyerHome() {
  const { me } = Route.useRouteContext();
  const { data: orders } = useSuspenseQuery(ordersQuery);
  const { data: crops } = useSuspenseQuery(cropsQuery);
  const { data: profiles } = useSuspenseQuery(profilesQuery);
  const mine = orders.filter((o) => o.buyer_id === me.userId);
  const active = mine.filter((o) => !["delivered", "cancelled"].includes(o.status));
  const pendingDel = mine.filter((o) => ["confirmed", "in_transit", "arrived"].includes(o.status));
  const purchased = mine.filter((o) => o.status === "delivered").reduce((s, o) => s + acceptedQty(o), 0);
  const spent = mine.filter((o) => o.status === "delivered").reduce((s, o) => s + acceptedValue(o) + Number(o.accepted_fare ?? 0), 0);
  const listings = crops.filter((c) => c.status === "listed").slice(0, 4);
  const name = me.profile?.business_name || me.profile?.display_name || "Buyer";

  return (
    <>
      <Banner
        image={market}
        title={name}
        subtitle="Source fresh and reliable produce directly from farmers."
        action={<PostDemandDialog userId={me.userId} location={me.profile?.location ?? ""} trigger={<Button variant="secondary">Post a Demand</Button>} />}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={ShoppingCart} tint="blue" label="Active Orders" value={active.length} />
        <Stat icon={Truck} tint="orange" label="Pending Deliveries" value={pendingDel.length} />
        <Stat icon={Package} tint="amber" label="Total Purchased" value={kg(purchased)} />
        <Stat icon={Wallet} tint="green" label="Spent (delivered)" value={inr(spent)} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Farmer Listings for You" action={<Link to="/buyer/browse" className="text-xs font-semibold text-primary">View All →</Link>}>
          {listings.length ? (
            <ul className="divide-y">
              {listings.map((c) => {
                const f = profiles[c.farmer_id];
                return (
                  <li key={c.id} className="flex items-center gap-3 py-3 text-sm">
                    <CropThumb name={c.name} />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{c.name}</div>
                      <div className="truncate text-xs text-muted-foreground">{f?.display_name || "Farmer"} · {c.location}</div>
                      <div className="text-xs">{inr(Number(c.price_per_kg))} / kg · {kg(Number(c.quantity_kg))} · {c.quality}</div>
                    </div>
                    <Button asChild size="sm"><Link to="/buyer/browse" search={{ crop: c.name }}>Request</Link></Button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty>No farmer listings yet.</Empty>
          )}
        </Panel>
        <Panel title="My Purchase Orders" action={<Link to="/buyer/orders" className="text-xs font-semibold text-primary">View All →</Link>}>
          {mine.length ? (
            <ul className="divide-y">
              {mine.slice(0, 5).map((o) => (
                <li key={o.id} className="grid grid-cols-[5rem_1fr_6rem_auto] items-center gap-3 py-3 text-sm">
                  <span className="text-muted-foreground">{orderNo(o)}</span>
                  <span className="font-semibold">{o.crop_name}</span>
                  <span>{kg(acceptedQty(o))}</span>
                  <StatusBadge status={o.status} />
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No orders yet. Pick farmer listings in Browse Crops to start one.</Empty>
          )}
        </Panel>
      </div>
    </>
  );
}
