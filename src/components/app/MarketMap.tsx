import { useEffect, useRef, useState, type ReactNode } from "react";
import "leaflet/dist/leaflet.css";
import type * as LeafletNS from "leaflet";
import { MarkerClusterer } from "@googlemaps/markerclusterer";
import { LocateFixed, Maximize2 } from "lucide-react";
import { clusterMarkers } from "@/lib/map-clustering";

export type MapMarket = {
  id: string;
  name: string;
  district: string;
  market_type: string;
  lat: number;
  lng: number;
  priceLabel?: string | null;
  hasRecentPrice?: boolean;
};

type Props = {
  markets: MapMarket[];
  farmer: { lat: number; lng: number; label: string } | null;
  selectedId: string | null;
  hoveredId?: string | null | undefined;
  routePolyline: string | null;
  filterActive?: boolean | undefined;
  radiusKm?: number | null | undefined;
  panTarget?: { id: string; lat: number; lng: number; seq: number } | null | undefined;
  onSelect: (id: string) => void;
  onHover?: ((id: string | null) => void) | undefined;
  overlay?: ReactNode | undefined;
};

const COLORS = {
  apmc: "#1c6c31",
  subYard: "#0f766e",
  private: "#1565c0",
  noPrice: "#64748b",
  farmer: "#eab308",
  selected: "#c62828",
};

declare global {
  interface Window {
    __krishiMapInit?: () => void;
  }
}

let loaderPromise: Promise<void> | null = null;

/** Whether a Google Maps browser API key is configured. */
export function hasGoogleMapsBrowserKey(): boolean {
  return Boolean(import.meta.env["VITE_GOOGLE_MAPS_API_KEY"]);
}

/** Single shared Google Maps loader for every map in the app. */
export function loadMaps(): Promise<void> {
  if (loaderPromise) return loaderPromise;
  loaderPromise = new Promise<void>((resolve, reject) => {
    if (window.google?.maps?.Map) return resolve();
    const key = import.meta.env["VITE_GOOGLE_MAPS_API_KEY"];
    if (!key) return reject(new Error("Google Maps integration is pending (VITE_GOOGLE_MAPS_API_KEY not set)."));
    window.__krishiMapInit = () => resolve();
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&loading=async&libraries=geometry&callback=__krishiMapInit&region=IN`;
    s.async = true;
    s.onerror = () => reject(new Error("Could not load Google Maps."));
    document.head.appendChild(s);
  }).catch((e) => {
    loaderPromise = null;
    throw e;
  });
  return loaderPromise;
}

export function pin(color: string, scale: number): google.maps.Symbol {
  return {
    path: "M 0,0 C -2,-20 -10,-22 -10,-30 A 10,10 0 1,1 10,-30 C 10,-22 2,-20 0,0 z",
    fillColor: color,
    fillOpacity: 1,
    strokeColor: "#ffffff",
    strokeWeight: 1.5,
    scale,
    anchor: new google.maps.Point(0, 0),
  };
}

/** Decode a Google Maps encoded polyline without requiring Google JS globals. */
function decodePolyline(encoded: string): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let b: number;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    pts.push([lat / 1e5, lng / 1e5]);
  }
  return pts;
}

function marketColor(m: MapMarket, highlight: boolean): string {
  if (highlight) return COLORS.selected;
  if (m.hasRecentPrice === false) return COLORS.noPrice;
  if (m.market_type === "apmc") return COLORS.apmc;
  if (m.market_type === "sub_market_yard") return COLORS.subYard;
  return COLORS.private;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) =>
    ch === "&" ? "&amp;" : ch === "<" ? "&lt;" : ch === ">" ? "&gt;" : ch === '"' ? "&quot;" : "&#39;",
  );
}

function createPinIcon(
  L: typeof LeafletNS,
  color: string,
  highlighted: boolean,
  priceLabel?: string | null,
) {
  const size = highlighted ? 34 : 26;
  const h = Math.round(size * 1.3);
  const badgeHtml = priceLabel
    ? `<span style="position:absolute;top:${h - 4}px;left:50%;transform:translateX(-50%);white-space:nowrap;border-radius:9999px;background:#ffffff;color:#14532d;border:1px solid ${color};padding:0 5px;font-size:10px;font-weight:700;line-height:15px;box-shadow:0 1px 3px rgba(0,0,0,0.22);">${escapeHtml(priceLabel)}</span>`
    : "";

  return L.divIcon({
    className: "krishi-map-pin",
    html: `<div style="position:relative;width:${size}px;height:${h}px;">
      <svg width="${size}" height="${h}" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,0.28));transition:transform .15s ease;">
        <path d="M14 35C14 35 26 22.8 26 13.5C26 6.6 20.6 1 14 1C7.4 1 2 6.6 2 13.5C2 22.8 14 35 14 35Z" fill="${color}" stroke="#ffffff" stroke-width="2.2"/>
        <circle cx="14" cy="13.5" r="4.5" fill="#ffffff"/>
      </svg>
      ${badgeHtml}
    </div>`,
    iconSize: [size, h],
    iconAnchor: [size / 2, h],
  });
}

function createClusterIcon(L: typeof LeafletNS, count: number) {
  const dim = count >= 10 ? 38 : 34;
  return L.divIcon({
    className: "krishi-map-cluster",
    html: `<div style="width:${dim}px;height:${dim}px;border-radius:9999px;background:#1c6c31;color:#ffffff;border:3px solid #fef9c3;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;box-shadow:0 3px 8px rgba(0,0,0,0.3);">${count}</div>`,
    iconSize: [dim, dim],
    iconAnchor: [dim / 2, dim / 2],
  });
}

function createFarmerIcon(L: typeof LeafletNS) {
  return L.divIcon({
    className: "krishi-farm-pin",
    html: `<div style="position:relative;width:26px;height:26px;display:flex;align-items:center;justify-content:center;">
      <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(234,179,8,0.35);"></span>
      <span style="position:relative;width:16px;height:16px;border-radius:9999px;background:${COLORS.farmer};border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></span>
    </div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

function isTouchPrimary(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(hover: none)").matches;
}

export function MarketMap(props: Props) {
  if (!hasGoogleMapsBrowserKey()) {
    return <LeafletMarketMap {...props} />;
  }
  return <GoogleMarketMap {...props} />;
}

function zoomForRadius(radiusKm: number | null | undefined): number {
  if (radiusKm == null) return 10;
  if (radiusKm <= 25) return 11;
  if (radiusKm <= 50) return 10;
  if (radiusKm <= 100) return 9;
  return 8;
}

function LeafletMarketMap({
  markets,
  farmer,
  selectedId,
  hoveredId,
  routePolyline,
  filterActive = false,
  radiusKm = null,
  panTarget = null,
  onSelect,
  onHover,
  overlay,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const LRef = useRef<typeof LeafletNS | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const clusterMarkersRef = useRef<Map<string, LeafletNS.Marker>>(new Map());
  const farmerMarkerRef = useRef<LeafletNS.Marker | null>(null);
  const radiusCircleRef = useRef<LeafletNS.Circle | null>(null);
  const routeLayerRef = useRef<LeafletNS.Polyline | null>(null);
  const onSelectRef = useRef(onSelect);
  const onHoverRef = useRef(onHover);
  const hoveredIdRef = useRef(hoveredId);
  onSelectRef.current = onSelect;
  onHoverRef.current = onHover;
  hoveredIdRef.current = hoveredId;

  const [ready, setReady] = useState(false);
  const [zoom, setZoom] = useState(() => (farmer && !filterActive ? zoomForRadius(radiusKm) : 9));
  const lastViewSigRef = useRef("");
  const lastPanSeqRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    import("leaflet")
      .then((mod) => {
        const L = mod.default ?? mod;
        if (cancelled || !containerRef.current || mapRef.current) return;
        LRef.current = L;
        const initCenter: [number, number] = farmer ? [farmer.lat, farmer.lng] : [12.5218, 76.8951];
        const initZoom = farmer && !filterActive ? zoomForRadius(radiusKm) : 9;
        const map = L.map(containerRef.current, {
          center: initCenter,
          zoom: initZoom,
          zoomControl: true,
          scrollWheelZoom: false,
        });
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          maxZoom: 18,
        }).addTo(map);
        map.on("click", () => onHoverRef.current?.(null));
        map.on("zoomend", () => setZoom(map.getZoom()));
        mapRef.current = map;
        setZoom(map.getZoom());
        setReady(true);
      })
      .catch(() => {
        // Non-DOM test environment fallback
      });

    const markersMap = clusterMarkersRef.current;
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markersMap.clear();
      farmerMarkerRef.current = null;
      radiusCircleRef.current = null;
      routeLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function fitAll() {
    const L = LRef.current;
    const map = mapRef.current;
    if (!L || !map) return;
    const pts: Array<[number, number]> = markets.map((m) => [m.lat, m.lng]);
    if (farmer) pts.push([farmer.lat, farmer.lng]);
    if (pts.length === 0) return;
    if (pts.length === 1) {
      map.setView(pts[0]!, 11);
      return;
    }
    map.fitBounds(L.latLngBounds(pts), { padding: [44, 44], maxZoom: 12 });
  }

  function centerOnFarm() {
    const map = mapRef.current;
    if (!map || !farmer) return;
    map.flyTo([farmer.lat, farmer.lng], zoomForRadius(radiusKm), { duration: 0.45 });
  }

  // Center on farmer neighborhood initially / when radius changes; fit filtered markets only when an explicit region/search filter is active
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;

    const viewSig = filterActive
      ? `filter:${markets.map((m) => m.id).sort().join("|")}:${radiusKm ?? ""}:${farmer ? `${farmer.lat},${farmer.lng}` : ""}`
      : `local:${farmer ? `${farmer.lat},${farmer.lng}` : "none"}:${radiusKm ?? ""}`;

    if (viewSig === lastViewSigRef.current) return;
    lastViewSigRef.current = viewSig;

    if (filterActive) {
      const pts: Array<[number, number]> = markets.map((m) => [m.lat, m.lng]);
      if (pts.length > 1) {
        map.fitBounds(L.latLngBounds(pts), { padding: [44, 44], maxZoom: 12 });
      } else if (pts.length === 1) {
        map.setView(pts[0]!, 11);
      } else if (farmer) {
        map.setView([farmer.lat, farmer.lng], zoomForRadius(radiusKm));
      }
      return;
    }

    if (farmer) {
      map.setView([farmer.lat, farmer.lng], zoomForRadius(radiusKm));
    }
  }, [markets, farmer, filterActive, radiusKm, ready]);

  // Explicit pan when a user selects a market from the list
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !panTarget) return;
    if (panTarget.seq === lastPanSeqRef.current) return;
    lastPanSeqRef.current = panTarget.seq;
    map.flyTo([panTarget.lat, panTarget.lng], Math.max(map.getZoom(), 11), { duration: 0.45 });
  }, [panTarget, ready]);

  // Radius overlay circle when farmer location & radius filter are set
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;
    radiusCircleRef.current?.remove();
    radiusCircleRef.current = null;
    if (farmer && radiusKm != null && radiusKm > 0) {
      radiusCircleRef.current = L.circle([farmer.lat, farmer.lng], {
        radius: radiusKm * 1000,
        color: COLORS.apmc,
        weight: 1.5,
        dashArray: "6 6",
        fillColor: COLORS.apmc,
        fillOpacity: 0.06,
      }).addTo(map);
    }
  }, [farmer, radiusKm, ready]);

  // Reconcile clustered & individual market markers
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;

    // Keep selected/hovered market unclustered if currently active
    const activeMarketIds = new Set(
      [selectedId, hoveredId].filter((x): x is string => Boolean(x)),
    );
    const activePoints = markets.filter((m) => activeMarketIds.has(m.id));
    const clusterablePoints = markets.filter((m) => !activeMarketIds.has(m.id));

    const clusters = [
      ...clusterMarkers(clusterablePoints, zoom),
      ...activePoints.map((m) => ({
        id: m.id,
        lat: m.lat,
        lng: m.lng,
        items: [m],
        isCluster: false,
      })),
    ];

    // Clear and re-render current zoom clusters cleanly
    for (const marker of clusterMarkersRef.current.values()) {
      marker.remove();
    }
    clusterMarkersRef.current.clear();

    for (const c of clusters) {
      if (c.isCluster) {
        const clusterMarker = L.marker([c.lat, c.lng], {
          icon: createClusterIcon(L, c.items.length),
          title: `${c.items.length} markets — click to zoom in`,
          zIndexOffset: 500,
        }).addTo(map);
        clusterMarker.on("click", (e) => {
          L.DomEvent.stopPropagation(e);
          const bounds = L.latLngBounds(c.items.map((m) => [m.lat, m.lng] as [number, number]));
          map.fitBounds(bounds, { padding: [48, 48], maxZoom: Math.max(zoom + 2, 12) });
        });
        clusterMarkersRef.current.set(c.id, clusterMarker);
      } else {
        const m = c.items[0]!;
        const highlight = m.id === selectedId || m.id === hoveredId;
        const color = marketColor(m, highlight);
        const marker = L.marker([m.lat, m.lng], {
          icon: createPinIcon(L, color, highlight, m.priceLabel),
          title: m.name,
        }).addTo(map);
        let hoverTimer: number | null = null;
        marker.on("mouseover", () => {
          if (hoverTimer !== null) window.clearTimeout(hoverTimer);
          hoverTimer = window.setTimeout(() => {
            onHoverRef.current?.(m.id);
          }, 150);
        });
        marker.on("mouseout", () => {
          if (hoverTimer !== null) {
            window.clearTimeout(hoverTimer);
            hoverTimer = null;
          }
        });
        marker.on("click", (e) => {
          L.DomEvent.stopPropagation(e);
          if (hoverTimer !== null) {
            window.clearTimeout(hoverTimer);
            hoverTimer = null;
          }
          if (isTouchPrimary() && hoveredIdRef.current !== m.id) {
            onHoverRef.current?.(m.id);
            return;
          }
          onHoverRef.current?.(m.id);
          onSelectRef.current(m.id);
        });
        marker.setZIndexOffset(highlight ? 1000 : m.hasRecentPrice === false ? -50 : 100);
        clusterMarkersRef.current.set(m.id, marker);
      }
    }
  }, [markets, selectedId, hoveredId, farmer, ready, zoom]);

  // Farmer location marker
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;

    if (!farmer) {
      farmerMarkerRef.current?.remove();
      farmerMarkerRef.current = null;
      return;
    }
    if (!farmerMarkerRef.current) {
      farmerMarkerRef.current = L.marker([farmer.lat, farmer.lng], {
        icon: createFarmerIcon(L),
        title: farmer.label,
        zIndexOffset: 1200,
      })
        .bindTooltip(farmer.label, { direction: "top", offset: [0, -10] })
        .addTo(map);
    } else {
      farmerMarkerRef.current.setLatLng([farmer.lat, farmer.lng]);
      farmerMarkerRef.current.setTooltipContent(farmer.label);
    }
  }, [farmer, ready]);

  // Route line (Google polyline if available, else dashed line between farm & active market)
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;

    routeLayerRef.current?.remove();
    routeLayerRef.current = null;

    if (routePolyline) {
      const coords = decodePolyline(routePolyline);
      if (coords.length > 1) {
        routeLayerRef.current = L.polyline(coords, {
          color: COLORS.apmc,
          weight: 4,
          opacity: 0.85,
        }).addTo(map);
        return;
      }
    }

    const activeId = hoveredId ?? selectedId;
    const activeMarket = markets.find((m) => m.id === activeId);
    if (farmer && activeMarket) {
      routeLayerRef.current = L.polyline(
        [
          [farmer.lat, farmer.lng],
          [activeMarket.lat, activeMarket.lng],
        ],
        {
          color: COLORS.apmc,
          weight: 2.5,
          dashArray: "6 6",
          opacity: 0.75,
        },
      ).addTo(map);
    }
  }, [routePolyline, farmer, markets, selectedId, hoveredId, ready]);

  return (
    <div
      className="isolate relative z-0 h-full min-h-[24rem] w-full overflow-hidden rounded-xl border bg-muted"
      aria-label="Interactive agricultural markets map"
      onMouseLeave={() => onHover?.(null)}
    >
      <div ref={containerRef} className="z-0 h-full w-full" />

      {/* Map navigation & legend controls */}
      <div className="pointer-events-none absolute right-2.5 top-2.5 z-[400] flex flex-col items-end gap-1.5">
        <div className="pointer-events-auto flex gap-1.5">
          {farmer && (
            <button
              type="button"
              onClick={centerOnFarm}
              className="inline-flex items-center gap-1 rounded-md border bg-card/95 px-2.5 py-1 text-xs font-medium text-foreground shadow-sm hover:bg-card"
              title="Center on farm"
            >
              <LocateFixed className="h-3.5 w-3.5 text-primary" />
              Farm
            </button>
          )}
          <button
            type="button"
            onClick={fitAll}
            className="inline-flex items-center gap-1 rounded-md border bg-card/95 px-2.5 py-1 text-xs font-medium text-foreground shadow-sm hover:bg-card"
            title="Show all markets"
          >
            <Maximize2 className="h-3.5 w-3.5 text-primary" />
            Fit all
          </button>
        </div>
        <div className="flex flex-wrap gap-2 rounded-md border bg-card/90 px-2 py-1 text-[10px] text-muted-foreground shadow-sm backdrop-blur">
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: COLORS.apmc }} />APMC Yard</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: COLORS.subYard }} />Sub-Yard</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: COLORS.private }} />Private</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: COLORS.farmer }} />Your farm</span>
        </div>
      </div>

      {overlay}
    </div>
  );
}

function GoogleMarketMap({
  markets,
  farmer,
  selectedId,
  hoveredId,
  routePolyline,
  filterActive = false,
  radiusKm = null,
  panTarget = null,
  onSelect,
  onHover,
  overlay,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<Map<string, google.maps.Marker>>(new Map());
  const clustererRef = useRef<MarkerClusterer | null>(null);
  const farmerMarkerRef = useRef<google.maps.Marker | null>(null);
  const polyRef = useRef<google.maps.Polyline | null>(null);
  const circleRef = useRef<google.maps.Circle | null>(null);
  const onSelectRef = useRef(onSelect);
  const onHoverRef = useRef(onHover);
  const hoveredIdRef = useRef(hoveredId);
  onSelectRef.current = onSelect;
  onHoverRef.current = onHover;
  hoveredIdRef.current = hoveredId;
  const [mapReady, setMapReady] = useState(false);
  const lastViewSigRef = useRef("");
  const lastPanSeqRef = useRef(0);

  // Init map once
  useEffect(() => {
    let cancelled = false;
    loadMaps()
      .then(() => {
        if (cancelled || !ref.current || mapRef.current) return;
        const map = new google.maps.Map(ref.current, {
          center: farmer ? { lat: farmer.lat, lng: farmer.lng } : { lat: 12.5218, lng: 76.8951 },
          zoom: farmer && !filterActive ? zoomForRadius(radiusKm) : 9,
          clickableIcons: false,
          mapTypeControl: false,
          streetViewControl: false,
          styles: [{ featureType: "poi", stylers: [{ visibility: "off" }] }],
        });
        map.addListener("click", () => onHoverRef.current?.(null));
        mapRef.current = map;
        clustererRef.current = new MarkerClusterer({ map });
        setMapReady(true);
      })
      .catch((e) => console.error(e));
    return () => {
      cancelled = true;
      circleRef.current?.setMap(null);
      clustererRef.current?.clearMarkers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    const viewSig = filterActive
      ? `filter:${markets.map((m) => m.id).sort().join("|")}:${radiusKm ?? ""}:${farmer ? `${farmer.lat},${farmer.lng}` : ""}`
      : `local:${farmer ? `${farmer.lat},${farmer.lng}` : "none"}:${radiusKm ?? ""}`;
    if (viewSig === lastViewSigRef.current) return;
    lastViewSigRef.current = viewSig;

    if (filterActive) {
      const bounds = new google.maps.LatLngBounds();
      markets.forEach((m) => bounds.extend({ lat: m.lat, lng: m.lng }));
      if (!bounds.isEmpty()) map.fitBounds(bounds, 48);
      else if (farmer) {
        map.setCenter({ lat: farmer.lat, lng: farmer.lng });
        map.setZoom(zoomForRadius(radiusKm));
      }
    } else if (farmer) {
      map.setCenter({ lat: farmer.lat, lng: farmer.lng });
      map.setZoom(zoomForRadius(radiusKm));
    }
  }, [markets, farmer, filterActive, radiusKm, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !panTarget) return;
    if (panTarget.seq === lastPanSeqRef.current) return;
    lastPanSeqRef.current = panTarget.seq;
    map.panTo({ lat: panTarget.lat, lng: panTarget.lng });
    if ((map.getZoom() ?? 9) < 11) map.setZoom(11);
  }, [panTarget, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    circleRef.current?.setMap(null);
    circleRef.current = null;
    if (farmer && radiusKm != null && radiusKm > 0) {
      circleRef.current = new google.maps.Circle({
        map,
        center: { lat: farmer.lat, lng: farmer.lng },
        radius: radiusKm * 1000,
        strokeColor: COLORS.apmc,
        strokeWeight: 1.5,
        strokeOpacity: 0.7,
        fillColor: COLORS.apmc,
        fillOpacity: 0.06,
      });
    }
  }, [farmer, radiusKm, mapReady]);

  // Reconcile market markers & clusters
  useEffect(() => {
    const map = mapRef.current;
    const clusterer = clustererRef.current;
    if (!mapReady || !map || !clusterer) return;

    const seen = new Set<string>();
    const currentMarkers: google.maps.Marker[] = [];

    for (const m of markets) {
      seen.add(m.id);
      let marker = markersRef.current.get(m.id);
      if (!marker) {
        marker = new google.maps.Marker({ title: m.name });
        marker.addListener("mouseover", () => onHoverRef.current?.(m.id));
        marker.addListener("click", () => {
          if (isTouchPrimary() && hoveredIdRef.current !== m.id) {
            onHoverRef.current?.(m.id);
            return;
          }
          onHoverRef.current?.(m.id);
          onSelectRef.current(m.id);
        });
        markersRef.current.set(m.id, marker);
      }
      marker.setPosition({ lat: m.lat, lng: m.lng });
      const highlight = m.id === selectedId || m.id === hoveredId;
      marker.setIcon(pin(marketColor(m, highlight), highlight ? 1.55 : 1.1));
      marker.setLabel(
        m.priceLabel
          ? { text: m.priceLabel, color: "#14532d", fontSize: "11px", fontWeight: "700" }
          : null,
      );
      marker.setZIndex(highlight ? 10 : 1);
      currentMarkers.push(marker);
    }

    for (const [id, marker] of markersRef.current) {
      if (!seen.has(id)) {
        marker.setMap(null);
        markersRef.current.delete(id);
      }
    }

    clusterer.clearMarkers();
    clusterer.addMarkers(currentMarkers);
  }, [markets, selectedId, hoveredId, mapReady]);

  // Farmer marker
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    if (!farmer) {
      farmerMarkerRef.current?.setMap(null);
      farmerMarkerRef.current = null;
      return;
    }
    if (!farmerMarkerRef.current) {
      farmerMarkerRef.current = new google.maps.Marker({
        map,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          fillColor: COLORS.farmer,
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 2.5,
          scale: 10,
        },
        title: farmer.label,
        zIndex: 50,
      });
    }
    farmerMarkerRef.current.setPosition({ lat: farmer.lat, lng: farmer.lng });
    farmerMarkerRef.current.setTitle(farmer.label);
  }, [farmer, mapReady]);

  // Route polyline + fit bounds
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    polyRef.current?.setMap(null);
    polyRef.current = null;
    if (!routePolyline) return;
    const path = google.maps.geometry.encoding.decodePath(routePolyline);
    polyRef.current = new google.maps.Polyline({
      map,
      path,
      strokeColor: COLORS.selected,
      strokeWeight: 4,
      strokeOpacity: 0.85,
    });
    const bounds = new google.maps.LatLngBounds();
    path.forEach((p) => bounds.extend(p));
    map.fitBounds(bounds, 60);
  }, [routePolyline, mapReady]);

  function fitAll() {
    const map = mapRef.current;
    if (!map) return;
    const bounds = new google.maps.LatLngBounds();
    markets.forEach((m) => bounds.extend({ lat: m.lat, lng: m.lng }));
    if (farmer) bounds.extend({ lat: farmer.lat, lng: farmer.lng });
    if (!bounds.isEmpty()) map.fitBounds(bounds, 48);
  }

  return (
    <div
      className="relative h-full min-h-[24rem] w-full overflow-hidden rounded-xl border"
      onMouseLeave={() => onHover?.(null)}
    >
      <div ref={ref} className="h-full min-h-[24rem] w-full rounded-xl" aria-label="Interactive agricultural markets map" />
      <div className="pointer-events-none absolute right-2.5 top-2.5 z-[10] flex gap-1.5">
        <button
          type="button"
          onClick={fitAll}
          className="pointer-events-auto inline-flex items-center gap-1 rounded-md border bg-card/95 px-2.5 py-1 text-xs font-medium text-foreground shadow-sm hover:bg-card"
        >
          <Maximize2 className="h-3.5 w-3.5 text-primary" />
          Fit all
        </button>
      </div>
      {overlay}
    </div>
  );
}
