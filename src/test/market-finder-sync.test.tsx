import { describe, expect, it, vi, afterEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { Suspense, type ReactNode } from "react";
import { resetDemoState } from "@/lib/demo/store";

let lastMapProps: Record<string, unknown> = {};

vi.mock("@tanstack/react-start", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-start")>();
  return {
    ...actual,
    useServerFn: () =>
      vi.fn().mockResolvedValue({
        status: "missing_key",
        recordsFetched: 0,
        recordsNormalized: 0,
        recordsUpserted: 0,
        unmatchedMarkets: [],
        latestArrivalDate: null,
        lastSyncedAt: new Date().toISOString(),
        datasetId: "9ef84268-d588-465a-a308-a864a43d0070",
        sourceUrl: "",
        attribution: "",
        message: "No live API key configured",
        records: [],
        sources: [],
        conflictsCount: 0,
      }),
  };
});

vi.mock("@/components/app/MarketMap", () => ({
  hasGoogleMapsBrowserKey: () => false,
  MarketMap: (props: Record<string, unknown>) => {
    lastMapProps = props;
    const markets = (props["markets"] as Array<{ id: string; name: string }>) ?? [];
    const onSelect = props["onSelect"] as (id: string) => void;
    return (
      <div data-testid="mock-market-map">
        <span data-testid="map-count">{markets.length}</span>
        {markets[0] && (
          <button type="button" onClick={() => onSelect(markets[0]!.id)}>
            MockPin:{markets[0]!.name}
          </button>
        )}
        {markets[1] && (
          <button type="button" onClick={() => onSelect(markets[1]!.id)}>
            MockPin:{markets[1]!.name}
          </button>
        )}
        {props["overlay"] as ReactNode}
      </div>
    );
  },
}));

vi.mock("@/components/app/TopMarketsPanel", () => ({
  TopMarketsPanel: () => <div data-testid="top-markets-stub" />,
}));

vi.mock("@/components/app/TransportMatchPanel", () => ({
  TransportMatchPanel: () => <div data-testid="transport-match-stub" />,
}));

import { MarketFinder } from "@/components/app/MarketFinder";

function renderMarketFinder(farmLocation = "Mandya") {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <Suspense fallback={<div>loading</div>}>
        <MarketFinder userId="demo-farmer-001" farmLocation={farmLocation} myCropNames={["Banana"]} />
      </Suspense>
    </QueryClientProvider>,
  );
}

describe("MarketFinder Map Centering, Filtering & Selection Sync", () => {
  afterEach(() => {
    resetDemoState();
    lastMapProps = {};
  });

  it("centers initially on Mandya farm location without fitting all 65 markets, and syncs list <-> map filtering and selection", async () => {
    vi.stubEnv("VITE_LOCAL_DEMO", "true");
    renderMarketFinder("Mandya");

    // 1. Initial load: centered on Mandya, filterActive = false, no stale selection, zero sample prices
    const mapCountEl = await screen.findByTestId("map-count");
    const initialCount = Number(mapCountEl.textContent);
    expect(initialCount).toBeGreaterThanOrEqual(65);
    expect(lastMapProps["filterActive"]).toBe(false);
    expect(lastMapProps["selectedId"]).toBeNull();
    const farmer = lastMapProps["farmer"] as { lat: number; lng: number } | null;
    expect(farmer).not.toBeNull();
    expect(farmer!.lat).toBeGreaterThan(12.3);
    expect(farmer!.lat).toBeLessThan(12.8);
    expect(screen.queryByText(/SAMPLE|DEMO PRICE/i)).not.toBeInTheDocument();

    // 2. Map-to-list sync: clicking a pin updates selectedId AND opens matching MarketPreviewCard
    const pinBtns = screen.getAllByRole("button", { name: /^MockPin:/ });
    fireEvent.click(pinBtns[0]!);
    const firstPinName = pinBtns[0]!.textContent!.replace("MockPin:", "");
    expect(lastMapProps["selectedId"]).toBeTruthy();
    expect(screen.getByRole("dialog", { name: `Preview of ${firstPinName}` })).toBeInTheDocument();

    // 3. Radius filters: 25 km <= 50 km <= 100 km and map markers match list count
    const selects = screen.getAllByRole("combobox");
    const districtSelect = selects[1]!;
    const radiusSelect = selects[2]!;

    fireEvent.change(radiusSelect, { target: { value: "25" } });
    const count25 = Number(screen.getByTestId("map-count").textContent);
    expect(count25).toBeGreaterThan(0);
    expect(count25).toBeLessThan(initialCount);

    fireEvent.change(radiusSelect, { target: { value: "50" } });
    const count50 = Number(screen.getByTestId("map-count").textContent);
    expect(count50).toBeGreaterThanOrEqual(count25);

    fireEvent.change(radiusSelect, { target: { value: "100" } });
    const count100 = Number(screen.getByTestId("map-count").textContent);
    expect(count100).toBeGreaterThanOrEqual(count50);

    // 4. Stale selection prevention: switching to Tumakuru clears any non-Tumakuru selection & sets filterActive = true
    fireEvent.change(radiusSelect, { target: { value: "" } });
    fireEvent.change(districtSelect, { target: { value: "Tumakuru" } });
    expect(screen.getByTestId("map-count").textContent).toBe("10");
    expect(lastMapProps["filterActive"]).toBe(true);
    expect(lastMapProps["selectedId"]).toBeNull();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // 5. List-to-map sync: clicking a Tumakuru market sets selectedId & panTarget to that exact market
    const tipturBtn = screen.getByRole("button", { name: /APMC Yard, Tiptur/i });
    fireEvent.click(tipturBtn);
    const pan = lastMapProps["panTarget"] as { id: string; lat: number; lng: number } | null;
    expect(pan).not.toBeNull();
    expect(lastMapProps["selectedId"]).toBe(pan!.id);
  });
});
