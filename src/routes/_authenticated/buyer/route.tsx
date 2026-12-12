import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/buyer")({
  beforeLoad: ({ context }) => {
    if (context.me.role !== "buyer") throw redirect({ to: "/dashboard" });
  },
  component: Outlet,
});
