import { createFileRoute, redirect } from "@tanstack/react-router";
import { roleHome } from "@/lib/session";

export const Route = createFileRoute("/_authenticated/dashboard")({
  beforeLoad: ({ context }) => {
    throw redirect({ to: roleHome[context.me.role!], replace: true });
  },
});
