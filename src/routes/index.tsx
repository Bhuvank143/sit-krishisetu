import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Leaf, Sprout, Store, Truck } from "lucide-react";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import type { Role } from "@/lib/session";
import farm from "@/assets/farm-banner.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "KrishiSetu — Connect farmers, buyers and transporters" },
      { name: "description", content: "List crops, source produce directly from farmers and book shared transport on one marketplace." },
      { property: "og:title", content: "KrishiSetu — Farm-to-market marketplace" },
      { property: "og:description", content: "List crops, source produce directly from farmers and book shared transport." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const roles: { role: Role; icon: typeof Sprout; title: string; text: string }[] = [
  { role: "farmer", icon: Sprout, title: "Farmer", text: "List harvests, compare markets and book transport." },
  { role: "buyer", icon: Store, title: "Buyer / Market", text: "Post demand, combine supply from farmers and track orders." },
  { role: "transporter", icon: Truck, title: "Transporter", text: "Find nearby loads, accept bookings and manage trips." },
];

function Landing() {
  const demo = isLocalDemoEnabled();
  return (
    <div className="relative min-h-screen overflow-hidden">
      <img src={farm} alt="" width={1920} height={640} className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-chrome/70" />
      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-6">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-chrome-foreground">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary">
              <Leaf className="h-5 w-5 text-primary-foreground" />
            </span>
            <span className="font-display text-xl font-bold">KrishiSetu</span>
            {demo && (
              <span className="rounded-full bg-tint-amber px-2.5 py-0.5 text-xs font-semibold text-tint-amber-fg">
                Local Demo
              </span>
            )}
          </div>
          <Link
            to="/auth"
            className="rounded-lg border border-chrome-border bg-chrome/60 px-4 py-2 text-sm font-semibold text-chrome-foreground hover:bg-chrome"
          >
            Sign in
          </Link>
        </header>
        <main className="flex flex-1 flex-col justify-center py-16">
          <h1 className="max-w-2xl text-4xl font-extrabold leading-tight text-chrome-foreground md:text-5xl">
            The bridge between your farm and the market.
          </h1>
          <p className="mt-4 max-w-xl text-chrome-foreground/80">
            Farmers, buyers and transport partners work on the same orders — from listing a crop to confirmed delivery.
          </p>
          <div className="mt-8 flex gap-3">
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Choose role & sign in
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-14 grid gap-3 md:grid-cols-3">
            {roles.map((r) => (
              <Link
                key={r.role}
                to="/auth"
                search={{ role: r.role }}
                className="group rounded-xl border border-chrome-border bg-chrome/70 p-5 backdrop-blur transition-colors hover:border-primary hover:bg-chrome/90"
              >
                <div className="flex items-center justify-between">
                  <r.icon className="h-6 w-6 text-tint-green" />
                  <ArrowRight className="h-4 w-4 text-chrome-muted transition-transform group-hover:translate-x-0.5 group-hover:text-chrome-foreground" />
                </div>
                <h2 className="mt-3 font-bold text-chrome-foreground">{r.title}</h2>
                <p className="mt-1 text-sm text-chrome-muted">{r.text}</p>
              </Link>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
