import { useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Sprout, Store, Truck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getPendingAuthRole, meQuery, roleHome, setPendingAuthRole, type Role } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import farm from "@/assets/farm-banner.jpg";

export const Route = createFileRoute("/onboarding")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Set up your account — KrishiSetu" },
      { name: "description", content: "Choose whether you're a farmer, buyer or transport partner." },
      { property: "og:title", content: "Set up your account — KrishiSetu" },
      { property: "og:description", content: "Choose your KrishiSetu role." },
    ],
  }),
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.fetchQuery(meQuery);
    if (!me) throw redirect({ to: "/auth" });
    if (me.role) throw redirect({ to: roleHome[me.role] });
    return { me };
  },
  component: Onboarding,
});

const options: { role: Role; icon: typeof Sprout; title: string; text: string; biz: string }[] = [
  { role: "farmer", icon: Sprout, title: "Farmer", text: "I grow and sell crops", biz: "Farm name (optional)" },
  { role: "buyer", icon: Store, title: "Buyer / Market", text: "I purchase produce", biz: "Business name, e.g. Sunrise Supermarket" },
  { role: "transporter", icon: Truck, title: "Transport partner", text: "I move produce", biz: "Company name, e.g. Mahesh Transport" },
];

function Onboarding() {
  const { me } = Route.useRouteContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [role, setRole] = useState<Role>(() => getPendingAuthRole() ?? "farmer");
  const [name, setName] = useState(me.profile?.display_name ?? "");
  const [biz, setBiz] = useState("");
  const [location, setLocation] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.rpc("complete_onboarding", {
      _role: role,
      _display_name: name.trim(),
      _business: biz.trim() || null,
      _location: location.trim(),
      _phone: phone.trim() || null,
    } as never);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    setPendingAuthRole(null);
    await qc.invalidateQueries({ queryKey: ["me"] });
    navigate({ to: roleHome[role], replace: true });
  }

  const opt = options.find((o) => o.role === role)!;
  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <img src={farm} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-chrome/75" />
      <form onSubmit={submit} className="panel relative w-full max-w-xl space-y-5 p-8">
        <div>
          <h1 className="text-2xl font-bold">How will you use KrishiSetu?</h1>
          <p className="text-sm text-muted-foreground">Your role decides which dashboard you see. It can't be changed later.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {options.map((o) => (
            <button
              type="button"
              key={o.role}
              onClick={() => setRole(o.role)}
              className={cn(
                "rounded-lg border p-4 text-left transition-colors",
                role === o.role ? "border-primary bg-accent" : "hover:bg-muted",
              )}
            >
              <o.icon className="h-5 w-5 text-primary" />
              <div className="mt-2 text-sm font-bold">{o.title}</div>
              <div className="text-xs text-muted-foreground">{o.text}</div>
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Your name</Label>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{role === "farmer" ? "Farm name" : "Business name"}</Label>
            <Input placeholder={opt.biz} required={role !== "farmer"} value={biz} onChange={(e) => setBiz(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Town / district</Label>
            <Input required placeholder="e.g. Mandya" value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Phone (optional)</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        </div>
        <Button type="submit" className="h-11 w-full" disabled={busy}>
          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Continue
        </Button>
      </form>
    </div>
  );
}
