import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isLocalDemoEnabled } from "@/lib/demo/config";
import { getDemoMe } from "@/lib/demo/store";

export type Role = "farmer" | "buyer" | "transporter" | "admin";

export type Me = {
  userId: string;
  email: string;
  avatarUrl: string | null;
  role: Role | null;
  profile: {
    display_name: string;
    business_name: string | null;
    location: string | null;
    phone: string | null;
  } | null;
};

const PENDING_ROLE_KEY = "krishisetu.pendingAuthRole";

export function setPendingAuthRole(role: Role | null) {
  if (typeof window === "undefined") return;
  try {
    if (role) window.sessionStorage.setItem(PENDING_ROLE_KEY, role);
    else window.sessionStorage.removeItem(PENDING_ROLE_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function getPendingAuthRole(): Role | null {
  if (typeof window === "undefined") return null;
  try {
    const val = window.sessionStorage.getItem(PENDING_ROLE_KEY);
    return val === "farmer" || val === "buyer" || val === "transporter" ? val : null;
  } catch {
    return null;
  }
}

export async function fetchMe(): Promise<Me | null> {
  if (isLocalDemoEnabled()) {
    return getDemoMe();
  }
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return null;
  const [{ data: roleRow }, { data: profile }] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("profiles")
      .select("display_name,business_name,location,phone")
      .eq("id", user.id)
      .maybeSingle(),
  ]);
  return {
    userId: user.id,
    email: user.email ?? "",
    avatarUrl: (user.user_metadata?.["avatar_url"] as string | undefined) ?? null,
    role: (roleRow?.role as Role | undefined) ?? null,
    profile: profile ?? null,
  };
}

export const meQuery = queryOptions({ queryKey: ["me"], queryFn: fetchMe, staleTime: 30_000 });

export const roleHome: Record<Role, "/farmer" | "/buyer" | "/transport" | "/admin"> = {
  farmer: "/farmer",
  buyer: "/buyer",
  transporter: "/transport",
  admin: "/admin",
};

export const roleLabel: Record<Role, string> = {
  farmer: "Farmer",
  buyer: "Buyer / Market",
  transporter: "Transporter",
  admin: "Market Admin",
};
