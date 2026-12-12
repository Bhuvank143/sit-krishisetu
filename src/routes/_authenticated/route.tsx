import { Suspense } from "react";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { meQuery } from "@/lib/session";
import { ordersQuery } from "@/lib/data";
import { AppShell } from "@/components/app/shell";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.fetchQuery(meQuery);
    if (!me) throw redirect({ to: "/auth" });
    if (!me.role) throw redirect({ to: "/onboarding" });
    await context.queryClient.ensureQueryData(ordersQuery);
    return { me };
  },
  pendingComponent: Loading,
  component: () => (
    <AppShell>
      <Suspense fallback={<Loading />}>
        <Outlet />
      </Suspense>
    </AppShell>
  ),
});

function Loading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-chrome-muted">
      <Loader2 className="h-6 w-6 animate-spin" />
    </div>
  );
}
