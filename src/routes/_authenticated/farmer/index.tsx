import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, MapPin, Recycle, Sprout, Store, Truck, Sparkles } from "lucide-react";
import { Banner, CropThumb, Empty, IconTile, Panel, StatusBadge, type Tint } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { cropsQuery, demandsQuery, inr, kg, ordersQuery, profilesQuery } from "@/lib/data";
import farm from "@/assets/farm-banner.jpg";

export const Route = createFileRoute("/_authenticated/farmer/")({
  head: () => ({
    meta: [
      { title: "Farmer dashboard — KrishiSetu" },
      { name: "description", content: "Your crops, buyer demand and shipments at a glance." },
      { property: "og:title", content: "Farmer dashboard — KrishiSetu" },
      { property: "og:description", content: "Your crops, buyer demand and shipments at a glance." },
    ],
  }),
  component: FarmerHome,
});

const actions: { to: "/farmer/crops" | "/farmer/markets" | "/farmer/orders" | "/farmer/advisor"; icon: typeof Sprout; tint: Tint; title: string; text: string; search?: { add: boolean } }[] = [
  { to: "/farmer/crops", icon: Sprout, tint: "green", title: "Add Crop", text: "List your harvest", search: { add: true } },
  { to: "/farmer/markets", icon: Store, tint: "orange", title: "Find Buyers", text: "Markets, hotels & more" },
  { to: "/farmer/orders", icon: Truck, tint: "blue", title: "Book Transport", text: "Share & save cost" },
  { to: "/farmer/advisor", icon: Recycle, tint: "violet", title: "Crop Utilization", text: "Explore zero-waste uses" },
];

function FarmerHome() {
  const { me } = Route.useRouteContext();
  const { data: crops } = useSuspenseQuery(cropsQuery);
  const { data: demands } = useSuspenseQuery(demandsQuery);
  const { data: profiles } = useSuspenseQuery(profilesQuery);
  const { data: orders } = useSuspenseQuery(ordersQuery);

  const mine = crops.filter((c) => c.farmer_id === me.userId && c.status === "listed");
  const active = mine[0];
  const names = mine.map((c) => c.name.toLowerCase());
  const matches = demands
    .filter((d) => d.status === "open" && (names.length === 0 || names.some((n) => d.crop_name.toLowerCase().includes(n) || n.includes(d.crop_name.toLowerCase()))))
    .sort((a, b) => Number(b.target_price_per_kg) - Number(a.target_price_per_kg))
    .slice(0, 4);
  const pending = orders.flatMap((o) => o.order_items).filter((i) => i.farmer_id === me.userId && i.status === "pending").length;
  const first = (me.profile?.display_name || "").split(" ")[0] || "Farmer";

  return (
    <>
      <Banner image={farm} title={`Namaskara ${me.profile?.display_name || first} 👋`} subtitle="Let's get the best value for your crops today." />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map((a) => (
          <Link key={a.title} to={a.to} search={a.search as never} className="panel flex items-center gap-3 p-4 transition-transform hover:-translate-y-0.5">
            <IconTile icon={a.icon} tint={a.tint} />
            <div>
              <div className="text-sm font-bold">{a.title}</div>
              <div className="text-xs text-muted-foreground">{a.text}</div>
            </div>
          </Link>
        ))}
      </div>

      {pending > 0 && (
        <Link to="/farmer/orders" className="panel flex items-center justify-between gap-3 border-primary/40 bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground">
          You have {pending} buyer request{pending > 1 ? "s" : ""} waiting for your answer
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}

      <div className="grid gap-4 xl:grid-cols-[1fr_1.3fr_1fr]">
        <Panel title="My Active Crop" action={<Link to="/farmer/crops" className="text-xs font-semibold text-primary">Manage Crops</Link>}>
          {active ? (
            <>
              <div className="flex gap-4">
                <CropThumb name={active.name} className="h-20 w-20" />
                <div className="flex-1 space-y-1 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold">{active.name}</span>
                    <StatusBadge status={active.status} />
                  </div>
                  <div className="text-muted-foreground">Quantity: <span className="text-foreground">{kg(Number(active.quantity_kg))}</span></div>
                  <div className="text-muted-foreground">Available: <span className="text-foreground">{new Date(active.available_from).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span></div>
                  <div className="text-muted-foreground">Your price: <span className="text-foreground">{inr(Number(active.price_per_kg))} / kg</span></div>
                </div>
              </div>
              <div className="mt-4 flex justify-end">
                <Button asChild size="sm"><Link to="/farmer/orders">View Offers <ArrowRight className="ml-1 h-4 w-4" /></Link></Button>
              </div>
              {mine.length > 1 && <p className="mt-3 text-xs text-muted-foreground">+{mine.length - 1} more listed crop{mine.length > 2 ? "s" : ""}</p>}
            </>
          ) : (
            <Empty>No crops listed yet. <Link to="/farmer/crops" search={{ add: true }} className="font-semibold text-primary">Add your first crop</Link></Empty>
          )}
        </Panel>

        <Panel title="Best Market for Your Crop" action={<Link to="/farmer/markets" className="text-xs font-semibold text-primary">See All Markets →</Link>}>
          {matches.length ? (
            <ul className="divide-y">
              {matches.map((d) => {
                const buyer = profiles[d.buyer_id];
                const crop = mine.find((c) => d.crop_name.toLowerCase().includes(c.name.toLowerCase()) || c.name.toLowerCase().includes(d.crop_name.toLowerCase()));
                const est = crop ? Math.min(Number(crop.quantity_kg), Number(d.quantity_kg)) * Number(d.target_price_per_kg) : null;
                return (
                  <li key={d.id} className="flex items-center gap-3 py-3 text-sm">
                    <CropThumb name={d.crop_name} className="h-9 w-9" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">{buyer?.business_name || buyer?.display_name || "Buyer"}</div>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{d.delivery_location} · {d.crop_name} · {kg(Number(d.quantity_kg))}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold">{inr(Number(d.target_price_per_kg))} / kg</div>
                      {est !== null && <div className="rounded bg-tint-green px-1.5 text-xs font-semibold text-tint-green-fg">Est. value {inr(est)}</div>}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty>No open buyer demand {names.length ? "for your crops " : ""}yet.</Empty>
          )}
        </Panel>

        <Panel title="AI Crop Advisor" className="bg-tint-amber/40">
          <p className="-mt-2 mb-4 text-xs text-muted-foreground">Explore more value from every part of your crop.</p>
          <div className="flex items-center gap-3 rounded-lg border bg-card p-3">
            <Sparkles className="h-5 w-5 text-tint-amber-fg" />
            <div className="text-sm">
              Get a zero-waste plan for <b>{active?.name ?? "your crop"}</b>: crop parts, uses and buyer types.
            </div>
          </div>
          <Button asChild className="mt-4 w-full">
            <Link to="/farmer/advisor" search={active ? { crop: active.name } : {}}>View Full Utilization Plan</Link>
          </Button>
        </Panel>
      </div>
    </>
  );
}
