import { useEffect, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  Bell,
  LayoutDashboard,
  Sprout,
  Store,
  Truck,
  Sparkles,
  ShoppingBasket,
  ClipboardList,
  Megaphone,
  Package,
  Route as RouteIcon,
  Car,
  User,
  LogOut,
  Leaf,
  Globe,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import { clearDemoSession, resetDemoState } from "@/lib/demo/store";
import { meQuery, roleLabel, setPendingAuthRole, type Role } from "@/lib/session";
import { ordersQuery, transportRequestsQuery, useLiveMarketplace } from "@/lib/data";
import { installFirstInteractionSpeechPrimer } from "@/lib/voice-announcement";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import farmBg from "@/assets/farm-banner.jpg";

type AppPath =
  | "/farmer"
  | "/farmer/crops"
  | "/farmer/markets"
  | "/farmer/orders"
  | "/farmer/advisor"
  | "/buyer"
  | "/buyer/browse"
  | "/buyer/orders"
  | "/buyer/demands"
  | "/transport"
  | "/transport/loads"
  | "/transport/trips"
  | "/transport/vehicles"
  | "/admin/prices"
  | "/profile";
type NavItem = { to: AppPath; label: string; icon: typeof Sprout; top?: boolean };

const NAV: Record<Role, NavItem[]> = {
  farmer: [
    { to: "/farmer", label: "Dashboard", icon: LayoutDashboard, top: true },
    { to: "/farmer/crops", label: "My Crops", icon: Sprout, top: true },
    { to: "/farmer/markets", label: "Markets", icon: Store, top: true },
    { to: "/farmer/orders", label: "Orders & Transport", icon: Truck, top: true },
    { to: "/farmer/advisor", label: "AI Crop Advisor", icon: Sparkles, top: true },
    { to: "/profile", label: "Profile", icon: User },
  ],
  buyer: [
    { to: "/buyer", label: "Dashboard", icon: LayoutDashboard, top: true },
    { to: "/buyer/browse", label: "Browse Crops", icon: ShoppingBasket, top: true },
    { to: "/buyer/orders", label: "Purchase Orders", icon: ClipboardList, top: true },
    { to: "/buyer/demands", label: "Demand Planner", icon: Megaphone, top: true },
    { to: "/profile", label: "Profile", icon: User },
  ],
  transporter: [
    { to: "/transport", label: "Dashboard", icon: LayoutDashboard, top: true },
    { to: "/transport/loads", label: "Available Loads", icon: Package, top: true },
    { to: "/transport/trips", label: "My Trips", icon: RouteIcon, top: true },
    { to: "/transport/vehicles", label: "Vehicle Details", icon: Car, top: true },
    { to: "/profile", label: "Profile", icon: User },
  ],
  admin: [
    { to: "/admin/prices", label: "Price Ingestion", icon: ShieldCheck, top: true },
    { to: "/profile", label: "Profile", icon: User },
  ],
};

function Brand() {
  return (
    <Link to="/dashboard" className="flex items-center gap-2 text-chrome-foreground">
      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
        <Leaf className="h-4.5 w-4.5 text-primary-foreground" />
      </span>
      <span className="font-display text-lg font-bold">KrishiSetu</span>
    </Link>
  );
}

function useActionCount(role: Role, userId: string) {
  const { data: orders } = useSuspenseQuery(ordersQuery);
  const { data: transportRequests = [] } = useQuery(transportRequestsQuery);
  if (role === "admin") return 0;
  if (role === "farmer")
    return orders.filter((o) => o.status === "aggregating").flatMap((o) => o.order_items).filter((i) => i.farmer_id === userId && i.status === "pending").length;
  if (role === "buyer")
    return orders.filter((o) => o.buyer_id === userId && ((o.status === "aggregating" && o.transport_quotes.some((q) => q.status === "pending")) || o.status === "arrived")).length;
  const openBuyerLoads = orders.filter((o) => o.status === "aggregating" && !o.transport_quotes.some((q) => q.transporter_id === userId)).length;
  const pendingDirect = transportRequests.filter((r) => r.transporter_id === userId && r.status === "pending").length;
  return openBuyerLoads + pendingDirect;
}

export function AppShell({ children }: { children: ReactNode }) {
  useLiveMarketplace();
  useEffect(() => installFirstInteractionSpeechPrimer(), []);
  const { data: me } = useSuspenseQuery(meQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const role = me!.role!;
  const items = NAV[role];
  const name = me!.profile?.business_name || me!.profile?.display_name || me!.email;
  const count = useActionCount(role, me!.userId);
  const notifTo: AppPath =
    role === "farmer"
      ? "/farmer/orders"
      : role === "buyer"
        ? "/buyer/orders"
        : role === "admin"
          ? "/admin/prices"
          : "/transport/loads";
  const demo = isLocalDemoEnabled();

  async function signOut() {
    setPendingAuthRole(null);
    await qc.cancelQueries();
    qc.clear();
    if (demo) {
      clearDemoSession();
      toast.info("Signed out — choose a role to sign back in.");
      navigate({ to: "/auth", replace: true });
      return;
    }
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  async function resetDemo() {
    resetDemoState();
    await qc.invalidateQueries();
    toast.success("Demo data reset to defaults");
  }

  return (
    <div className="relative min-h-screen">
      <img src={farmBg} alt="" className="fixed inset-0 -z-10 h-full w-full scale-110 object-cover blur-md" />
      <div className="fixed inset-0 -z-10 bg-chrome/80" />
      <div className="mx-auto max-w-[1400px] p-0 md:p-5">
        <div className="app-frame overflow-hidden border-chrome-border bg-chrome md:rounded-2xl md:border">
          <header className="flex h-16 items-center gap-4 border-b border-chrome-border px-4 md:px-6">
            <Brand />
            <div className="ml-auto flex items-center gap-3">
              {demo && (
                <span className="hidden rounded-full bg-tint-amber px-2.5 py-0.5 text-xs font-semibold text-tint-amber-fg sm:inline-flex">
                  Local Demo
                </span>
              )}
              <Link to={notifTo} className="relative rounded-full p-2 text-chrome-foreground hover:bg-chrome-active" aria-label="Notifications">
                <Bell className="h-5 w-5" />
                {count > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                    {count}
                  </span>
                )}
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-lg px-1.5 py-1 hover:bg-chrome-active">
                  {me!.avatarUrl ? (
                    <img src={me!.avatarUrl} alt="" className="h-8 w-8 rounded-full" />
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-tint-amber font-bold text-tint-amber-fg">
                      {name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden text-left sm:block">
                    <span className="block max-w-40 truncate text-sm font-semibold text-chrome-foreground">{name}</span>
                    <span className="block text-xs text-chrome-muted">{roleLabel[role]}</span>
                  </span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="truncate">{me!.email}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/profile"><User className="mr-2 h-4 w-4" />Profile</Link>
                  </DropdownMenuItem>
                  {demo && (
                    <DropdownMenuItem onClick={resetDemo}>
                      <RotateCcw className="mr-2 h-4 w-4" />Reset demo data
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={signOut}>
                    <LogOut className="mr-2 h-4 w-4" />Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>
          <div className="flex">
            <aside className="hidden w-56 shrink-0 flex-col border-r border-chrome-border p-3 md:flex">
              <nav className="flex flex-col gap-1">
                {items.map((i) => (
                  <Link
                    key={i.to}
                    to={i.to}
                    activeOptions={{ exact: true }}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-chrome-muted transition-colors hover:bg-chrome-2 hover:text-chrome-foreground data-[status=active]:bg-chrome-active data-[status=active]:text-chrome-foreground"
                  >
                    <i.icon className="h-4.5 w-4.5" />
                    {i.label}
                  </Link>
                ))}
              </nav>
              <div className="mt-auto flex items-center gap-2 px-3 pt-10 text-sm text-chrome-muted">
                <Globe className="h-4 w-4" /> English
              </div>
            </aside>
            <main className="min-w-0 flex-1 space-y-4 bg-chrome-2 p-3 pb-24 md:p-5 md:pb-5">{children}</main>
          </div>
        </div>
      </div>
      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-chrome-border bg-chrome py-2 md:hidden">
        {items.slice(0, 5).map((i) => (
          <Link
            key={i.to}
            to={i.to}
            activeOptions={{ exact: true }}
            className="flex flex-col items-center gap-0.5 px-2 text-[10px] text-chrome-muted data-[status=active]:text-chrome-foreground"
          >
            <i.icon className="h-5 w-5" />
            {i.label.split(" ")[0]}
          </Link>
        ))}
      </nav>
    </div>
  );
}
