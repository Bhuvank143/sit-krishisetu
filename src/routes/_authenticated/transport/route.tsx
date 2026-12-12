import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/transport")({
  beforeLoad: ({ context }) => {
    if (context.me.role !== "transporter") throw redirect({ to: "/dashboard" });
  },
  component: Outlet,
});
