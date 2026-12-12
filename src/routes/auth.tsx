import { useEffect, useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Leaf, Loader2, ShieldCheck, Sprout, Store, Truck } from "lucide-react";
import { toast } from "sonner";
import { hasSupabaseConfig, supabase } from "@/integrations/supabase/client";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import { getDemoAccountPreview, getDemoMe, setActiveDemoRole } from "@/lib/demo/store";
import { roleHome, roleLabel, setPendingAuthRole, type Role } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import farm from "@/assets/farm-banner.jpg";

function parseRole(raw: unknown): Role | undefined {
  return raw === "farmer" || raw === "buyer" || raw === "transporter" || raw === "admin"
    ? raw
    : undefined;
}

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { role?: Role | undefined } => ({
    role: parseRole(s["role"]),
  }),
  beforeLoad: ({ search }) => {
    if (isLocalDemoEnabled() && !search.role) {
      const existing = getDemoMe();
      if (existing?.role) {
        throw redirect({ to: roleHome[existing.role], replace: true });
      }
    }
  },
  head: () => ({
    meta: [
      { title: "Sign in — KrishiSetu" },
      { name: "description", content: "Choose Farmer, Buyer/Market, or Transporter and sign in to KrishiSetu." },
      { property: "og:title", content: "Sign in — KrishiSetu" },
      { property: "og:description", content: "Sign in or create your KrishiSetu account." },
    ],
  }),
  component: AuthPage,
});

const ROLE_OPTIONS: {
  role: Role;
  icon: typeof Sprout;
  title: string;
  subtitle: string;
}[] = [
  { role: "farmer", icon: Sprout, title: "Farmer", subtitle: "Sell crops & book transport" },
  { role: "buyer", icon: Store, title: "Buyer / Market", subtitle: "Browse supply & place orders" },
  { role: "transporter", icon: Truck, title: "Transporter", subtitle: "Accept loads & manage trips" },
];

function AuthPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const search = Route.useSearch();
  const demo = isLocalDemoEnabled();
  const supabaseReady = hasSupabaseConfig();

  const [selectedRole, setSelectedRole] = useState<Role>(search.role ?? "farmer");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (search.role) setSelectedRole(search.role);
  }, [search.role]);

  useEffect(() => {
    setPendingAuthRole(selectedRole);
  }, [selectedRole]);

  useEffect(() => {
    if (demo || !supabaseReady) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) navigate({ to: "/dashboard", replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate, demo, supabaseReady]);

  async function enterDemoRole(role: Role) {
    setBusy(true);
    setActiveDemoRole(role);
    await qc.invalidateQueries();
    setBusy(false);
    navigate({ to: roleHome[role], replace: true });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabaseReady) {
      toast.error("Supabase is not configured yet.");
      return;
    }
    setPendingAuthRole(selectedRole);
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin + "/auth" },
        });
        if (error) throw error;
        if (!data.session) setSent(true);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const demoPreview = demo ? getDemoAccountPreview(selectedRole) : null;

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <img src={farm} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-chrome/75" />
      <div className="panel relative w-full max-w-lg p-6 sm:p-8">
        <div className="mb-5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary">
              <Leaf className="h-5 w-5 text-primary-foreground" />
            </span>
            <span className="font-display text-xl font-bold">KrishiSetu</span>
          </div>
          {demo && (
            <span className="rounded-full bg-tint-amber px-2.5 py-0.5 text-xs font-semibold text-tint-amber-fg">
              Local Demo Mode
            </span>
          )}
        </div>

        <h1 className="text-2xl font-bold">
          {demo ? "Choose your role" : mode === "signin" ? "Sign in to KrishiSetu" : "Create your account"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {demo
            ? "Select a Farmer, Buyer / Market, or Transporter account to explore."
            : "Select how you use KrishiSetu, then sign in with your email."}
        </p>

        {/* Three clear role options */}
        <div className="mt-5 grid gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="Select role">
          {ROLE_OPTIONS.map((opt) => {
            const active = selectedRole === opt.role;
            return (
              <button
                key={opt.role}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelectedRole(opt.role)}
                className={cn(
                  "rounded-xl border p-3.5 text-left transition-all",
                  active
                    ? "border-primary bg-accent ring-1 ring-primary/30"
                    : "bg-card hover:bg-muted",
                )}
              >
                <opt.icon className={cn("h-5 w-5", active ? "text-primary" : "text-muted-foreground")} />
                <div className="mt-2 text-sm font-bold">{opt.title}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">{opt.subtitle}</div>
              </button>
            );
          })}
        </div>

        {demo ? (
          <div className="mt-5 space-y-4">
            {demoPreview && (
              <div className="rounded-xl border bg-muted/50 p-4 text-sm">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Demo {roleLabel[selectedRole]} Account
                </div>
                <div className="mt-1 font-bold text-foreground">
                  {demoPreview.profile?.business_name || demoPreview.profile?.display_name}
                </div>
                <div className="text-xs text-muted-foreground">
                  {demoPreview.profile?.display_name} · {demoPreview.profile?.location} · {demoPreview.email}
                </div>
              </div>
            )}
            <Button
              type="button"
              className="h-11 w-full"
              disabled={busy}
              onClick={() => enterDemoRole(selectedRole)}
            >
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Continue as {roleLabel[selectedRole]}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <div className="border-t pt-3 text-center">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
                disabled={busy}
                onClick={() => enterDemoRole("admin")}
              >
                <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                Operator Demo: Market Data Admin (/admin/prices)
              </Button>
            </div>
          </div>
        ) : (
          <>
            {!supabaseReady && (
              <div className="mt-4 rounded-lg border border-amber-300/60 bg-tint-amber p-3 text-xs text-tint-amber-fg">
                Supabase credentials are not configured yet. Add <code className="font-mono">VITE_SUPABASE_URL</code> and{" "}
                <code className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code> to <code className="font-mono">.env.local</code>, or set{" "}
                <code className="font-mono">VITE_LOCAL_DEMO=true</code> for local demo mode.
              </div>
            )}

            {sent ? (
              <div className="mt-6 rounded-lg bg-tint-green p-4 text-sm text-tint-green-fg">
                Check <b>{email}</b> for a confirmation link, then come back and sign in.
              </div>
            ) : (
              <form onSubmit={submit} className="mt-5 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
                <Button type="submit" className="h-11 w-full" disabled={busy}>
                  {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {mode === "signin"
                    ? `Sign in (${roleLabel[selectedRole]})`
                    : `Create ${roleLabel[selectedRole]} account`}
                </Button>
              </form>
            )}

            <p className="mt-5 text-center text-sm text-muted-foreground">
              {mode === "signin" ? "New to KrishiSetu?" : "Already have an account?"}{" "}
              <button
                type="button"
                className="font-semibold text-primary hover:underline"
                onClick={() => {
                  setMode(mode === "signin" ? "signup" : "signin");
                  setSent(false);
                }}
              >
                {mode === "signin" ? "Create an account" : "Sign in"}
              </button>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
