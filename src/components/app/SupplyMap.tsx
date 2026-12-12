import { useEffect, useRef, useState, type ReactNode } from "react";
import { MarkerClusterer } from "@googlemaps/markerclusterer";
import type * as LeafletNS from "leaflet";
import { Loader2 } from "lucide-react";
import { hasGoogleMapsBrowserKey, loadMaps } from "@/components/app/MarketMap";

/** One map pin = one distinct listing location (several listings can share it). */
export type SupplyGroup = { key: string; lat: number; lng: number; count: number; title: string };

type Props = {
  groups: SupplyGroup[];
  selectedKey: string | null;
  delivery: { lat: number; lng: number; label: string } | null;
  onSelect: (key: string | null) => void;
  overlay?: ReactNode;
};

// Brand-aligned marker colours.
const C = { farm: "#1c6c31", selected: "#c2410c", delivery: "#1d4ed8", stroke: "#ffffff" };

function farmIcon(selected: boolean, count: number): google.maps.Symbol {
  return {
    path: "M 0,0 C -2,-20 -10,-22 -10,-30 A 10,10 0 1,1 10,-30 C 10,-22 2,-20 0,0 z",
    fillColor: selected ? C.selected : C.farm,
    fillOpacity: 1,
    strokeColor: C.stroke,
    strokeWeight: 1.5,
    scale: selected ? 1.5 : count > 1 ? 1.25 : 1.1,
    anchor: new google.maps.Point(0, 0),
    labelOrigin: new google.maps.Point(0, -30),
  };
}

function createSupplyDivIcon(L: typeof LeafletNS, selected: boolean, count: number) {
  const color = selected ? C.selected : C.farm;
  const size = selected ? 34 : 28;
  const label = count > 1 ? String(count) : "";
  return L.divIcon({
    className: "krishi-supply-pin",
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2.5px solid #fff;color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.3);">${label}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function LeafletSupplyMap({ groups, selectedKey, delivery, onSelect, overlay }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const LRef = useRef<typeof LeafletNS | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const markersRef = useRef<Map<string, LeafletNS.Marker>>(new Map());
  const deliveryRef = useRef<LeafletNS.Marker | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const [ready, setReady] = useState(false);
  const lastFitRef = useRef("");

  useEffect(() => {
    let cancelled = false;
    import("leaflet")
      .then((mod) => {
        const L = mod.default ?? mod;
        if (cancelled || !containerRef.current || mapRef.current) return;
        LRef.current = L;
        const map = L.map(containerRef.current, {
          center: [13.5, 76.5],
          zoom: 7,
          zoomControl: true,
          scrollWheelZoom: false,
        });
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          maxZoom: 18,
        }).addTo(map);
        map.on("click", () => onSelectRef.current(null));
        mapRef.current = map;
        setReady(true);
      })
      .catch(() => {
        // Non-DOM test environment
      });

    const markersMap = markersRef.current;
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markersMap.clear();
      deliveryRef.current = null;
    };
  }, []);

  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;

    const seen = new Set<string>();
    for (const g of groups) {
      seen.add(g.key);
      const sel = g.key === selectedKey;
      let m = markersRef.current.get(g.key);
      if (!m) {
        m = L.marker([g.lat, g.lng], {
          icon: createSupplyDivIcon(L, sel, g.count),
          title: g.title,
        }).addTo(map);
        m.on("click", (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectRef.current(g.key);
        });
        markersRef.current.set(g.key, m);
      } else {
        m.setLatLng([g.lat, g.lng]);
        m.setIcon(createSupplyDivIcon(L, sel, g.count));
      }
      m.setZIndexOffset(sel ? 1000 : 0);
    }

    for (const [k, m] of markersRef.current) {
      if (!seen.has(k)) {
        m.remove();
        markersRef.current.delete(k);
      }
    }

    const sig = groups.map((g) => g.key).sort().join("|");
    if (sig !== lastFitRef.current) {
      lastFitRef.current = sig;
      const pts: Array<[number, number]> = groups.map((g) => [g.lat, g.lng]);
      if (delivery) pts.push([delivery.lat, delivery.lng]);
      if (pts.length > 1) {
        map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 11 });
      } else if (pts.length === 1) {
        map.setView(pts[0]!, 10);
      }
    }
  }, [groups, selectedKey, delivery, ready]);

  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;
    if (!delivery) {
      deliveryRef.current?.remove();
      deliveryRef.current = null;
      return;
    }
    if (!deliveryRef.current) {
      deliveryRef.current = L.marker([delivery.lat, delivery.lng], {
        icon: L.divIcon({
          className: "krishi-delivery-pin",
          html: `<div style="width:16px;height:16px;border-radius:9999px;background:${C.delivery};border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        }),
        title: `Delivery: ${delivery.label}`,
        zIndexOffset: 1500,
      }).addTo(map);
    } else {
      deliveryRef.current.setLatLng([delivery.lat, delivery.lng]);
    }
  }, [delivery, ready]);

  return (
    <div className="isolate relative z-0 h-full min-h-80 w-full overflow-hidden rounded-lg border bg-muted" aria-label="Map of farmer crop listings">
      <div ref={containerRef} className="absolute inset-0 z-0" />
      <div className="pointer-events-none absolute right-2 top-2 z-[400] flex flex-wrap gap-2 rounded border bg-card/90 px-2 py-1 text-[10px] text-muted-foreground shadow-sm">
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: C.farm }} />Farm supply</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: C.delivery }} />Delivery</span>
      </div>
      {overlay}
    </div>
  );
}

export function SupplyMap(props: Props) {
  if (!hasGoogleMapsBrowserKey()) {
    return <LeafletSupplyMap {...props} />;
  }
  return <GoogleSupplyMap {...props} />;
}

function GoogleSupplyMap({ groups, selectedKey, delivery, onSelect, overlay }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const clustererRef = useRef<MarkerClusterer | null>(null);
  const markersRef = useRef<Map<string, google.maps.Marker>>(new Map());
  const deliveryRef = useRef<google.maps.Marker | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastFitRef = useRef<string>("");

  useEffect(() => {
    let cancelled = false;
    loadMaps()
      .then(() => {
        if (cancelled || !ref.current || mapRef.current) return;
        const map = new google.maps.Map(ref.current, {
          center: { lat: 14.5, lng: 76.5 },
          zoom: 7,
          clickableIcons: false,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          styles: [{ featureType: "poi", stylers: [{ visibility: "off" }] }],
        });
        map.addListener("click", () => onSelectRef.current(null));
        mapRef.current = map;
        clustererRef.current = new MarkerClusterer({ map, markers: [] });
        setReady(true);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load the map."));
    return () => {
      cancelled = true;
    };
  }, []);

  // Reconcile markers with the filtered listing groups; remove stale ones.
  useEffect(() => {
    const map = mapRef.current;
    const clusterer = clustererRef.current;
    if (!ready || !map || !clusterer) return;
    const seen = new Set<string>();
    const added: google.maps.Marker[] = [];
    for (const g of groups) {
      seen.add(g.key);
      let m = markersRef.current.get(g.key);
      if (!m) {
        m = new google.maps.Marker({ position: { lat: g.lat, lng: g.lng } });
        m.addListener("click", () => onSelectRef.current(g.key));
        markersRef.current.set(g.key, m);
        added.push(m);
      }
      const sel = g.key === selectedKey;
      m.setTitle(g.title);
      m.setIcon(farmIcon(sel, g.count));
      m.setLabel(g.count > 1 ? { text: String(g.count), color: C.stroke, fontSize: "11px", fontWeight: "700" } : null);
      m.setZIndex(sel ? 1000 : 1);
    }
    const removed: google.maps.Marker[] = [];
    for (const [k, m] of markersRef.current) {
      if (!seen.has(k)) {
        removed.push(m);
        markersRef.current.delete(k);
      }
    }
    if (removed.length) clusterer.removeMarkers(removed, true);
    if (added.length) clusterer.addMarkers(added, true);
    clusterer.render();

    // Fit to results only when the set of results changes (not on selection).
    const sig = groups.map((g) => g.key).sort().join("|");
    if (sig !== lastFitRef.current) {
      lastFitRef.current = sig;
      if (groups.length) {
        const b = new google.maps.LatLngBounds();
        groups.forEach((g) => b.extend({ lat: g.lat, lng: g.lng }));
        if (delivery) b.extend(delivery);
        map.fitBounds(b, 60);
        if (groups.length === 1 && !delivery) google.maps.event.addListenerOnce(map, "idle", () => map.getZoom()! > 11 && map.setZoom(11));
      }
    }
  }, [groups, selectedKey, ready, delivery]);

  // Move to selected listing.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !selectedKey) return;
    const g = groups.find((x) => x.key === selectedKey);
    if (!g) return;
    map.panTo({ lat: g.lat, lng: g.lng });
    if ((map.getZoom() ?? 7) < 10) map.setZoom(10);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey, ready]);

  // Buyer delivery point.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    if (!delivery) {
      deliveryRef.current?.setMap(null);
      deliveryRef.current = null;
      return;
    }
    if (!deliveryRef.current) {
      deliveryRef.current = new google.maps.Marker({
        map,
        zIndex: 2000,
        icon: { path: google.maps.SymbolPath.CIRCLE, fillColor: C.delivery, fillOpacity: 1, strokeColor: C.stroke, strokeWeight: 2, scale: 8 },
      });
    }
    deliveryRef.current.setPosition(delivery);
    deliveryRef.current.setTitle(`Delivery: ${delivery.label}`);
  }, [delivery, ready]);

  return (
    <div className="relative h-full min-h-80 w-full overflow-hidden rounded-lg border bg-muted">
      <div ref={ref} className="absolute inset-0" aria-label="Map of farmer crop listings" />
      {!ready && !error && (
        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin" /></div>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">{error}</div>
      )}
      {overlay}
    </div>
  );
}
