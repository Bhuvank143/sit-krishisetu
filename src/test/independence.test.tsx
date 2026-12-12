import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MarketMap, hasGoogleMapsBrowserKey } from "@/components/app/MarketMap";
import { SupplyMap } from "@/components/app/SupplyMap";
import { hasSupabaseConfig } from "@/integrations/supabase/client";

describe("Independent Supabase & Map Provider Switching", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("detects when Supabase config is absent vs configured", () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "");
    expect(hasSupabaseConfig()).toBe(false);

    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    expect(hasSupabaseConfig()).toBe(true);
  });

  it("detects when Google Maps browser key is pending vs configured", () => {
    vi.stubEnv("VITE_GOOGLE_MAPS_API_KEY", "");
    expect(hasGoogleMapsBrowserKey()).toBe(false);

    vi.stubEnv("VITE_GOOGLE_MAPS_API_KEY", "AIza_test_key");
    expect(hasGoogleMapsBrowserKey()).toBe(true);
  });

  it("renders real Leaflet MarketMap container without Google Maps credentials", () => {
    vi.stubEnv("VITE_LOCAL_DEMO", "false");
    vi.stubEnv("VITE_GOOGLE_MAPS_API_KEY", "");

    render(
      <MarketMap
        markets={[
          {
            id: "m1",
            name: "Mandya Market",
            district: "Mandya",
            market_type: "apmc",
            lat: 12.52,
            lng: 76.89,
          },
        ]}
        farmer={{ lat: 12.58, lng: 77.04, label: "Your farm" }}
        selectedId={null}
        routePolyline={null}
        onSelect={() => {}}
      />,
    );

    expect(screen.getByLabelText("Interactive agricultural markets map")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Fit all/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Farm/i })).toBeInTheDocument();
  });

  it("renders real Leaflet SupplyMap container without Google Maps credentials", () => {
    vi.stubEnv("VITE_GOOGLE_MAPS_API_KEY", "");

    render(
      <SupplyMap
        groups={[{ key: "12.5800,77.0400", lat: 12.58, lng: 77.04, count: 2, title: "2 listings" }]}
        selectedKey={null}
        delivery={{ lat: 12.97, lng: 77.59, label: "Bengaluru" }}
        onSelect={() => {}}
        overlay={<div>Overlay card</div>}
      />,
    );

    expect(screen.getByLabelText("Map of farmer crop listings")).toBeInTheDocument();
    expect(screen.getByText("Overlay card")).toBeInTheDocument();
  });
});
