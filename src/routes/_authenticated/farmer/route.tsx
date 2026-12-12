import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/farmer")({
  beforeLoad: ({ context }) => {
    if (context.me.role !== "farmer") throw redirect({ to: "/dashboard" });
  },
  component: Outlet,
});
