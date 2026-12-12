import type { Market, Vehicle } from "@/lib/data";
import { approxCoordsForPlace, haversineKm, type LatLng } from "@/lib/geo";
import type { RouteInfo } from "@/lib/maps.functions";
import { ROAD_FACTOR } from "@/lib/recommend";

export type TransporterSummary = {
  id: string;
  display_name: string;
  business_name: string | null;
  location: string | null;
};

export type MatchedVehicle = {
  vehicle: Vehicle;
  transporter: TransporterSummary | null;
  fitsSingleTrip: boolean;
  trips: number;
  utilizationPct: number;
  marketDistanceKm: number;
  expectedDurationMin: number;
  distanceSource: "google_routes" | "estimated_road";
  pickupDistanceKm: number | null;
  estimatedFare: number;
  reasons: string[];
};

export type MatchVehiclesInput = {
  vehicles: Vehicle[];
  profiles: Record<string, TransporterSummary>;
  origin: LatLng;
  market: Market;
  quantityKg: number;
  roadRoute?: RouteInfo | null;
};

export function matchVehiclesForMarket({
  vehicles,
  profiles,
  origin,
  market,
  quantityKg,
  roadRoute,
}: MatchVehiclesInput): MatchedVehicle[] {
  if (!Number.isFinite(quantityKg) || quantityKg <= 0) return [];

  const available = vehicles.filter((v) => v.available && Number(v.capacity_kg) > 0);
  if (available.length === 0) return [];

  const hasGoogleRoute = Boolean(roadRoute && roadRoute.distanceKm > 0);
  const marketDistanceKm = hasGoogleRoute
    ? Math.round(roadRoute!.distanceKm * 10) / 10
    : Math.max(1, Math.round(haversineKm(origin, market) * ROAD_FACTOR * 10) / 10);
  const expectedDurationMin = hasGoogleRoute
    ? Math.max(10, Math.round(roadRoute!.durationMin))
    : Math.max(10, Math.round((marketDistanceKm / 42) * 60));
  const distanceSource: "google_routes" | "estimated_road" = hasGoogleRoute
    ? "google_routes"
    : "estimated_road";

  const matches: MatchedVehicle[] = available.map((v) => {
    const cap = Number(v.capacity_kg);
    const rate = Number(v.rate_per_km);
    const fitsSingleTrip = cap >= quantityKg;
    const trips = Math.max(1, Math.ceil(quantityKg / cap));
    const utilizationPct = Math.min(100, Math.round((quantityKg / (cap * trips)) * 100));
    const estimatedFare = Math.round(marketDistanceKm * rate * trips);
    const transporter = profiles[v.transporter_id] ?? null;

    const baseCoords: LatLng | null =
      v.base_lat != null && v.base_lng != null
        ? { lat: v.base_lat, lng: v.base_lng }
        : approxCoordsForPlace(
            v.base_location || v.base_district || transporter?.location || "",
          );
    const pickupDistanceKm = baseCoords
      ? Math.max(1, Math.round(haversineKm(baseCoords, origin) * ROAD_FACTOR * 10) / 10)
      : null;

    return {
      vehicle: v,
      transporter,
      fitsSingleTrip,
      trips,
      utilizationPct,
      marketDistanceKm,
      expectedDurationMin,
      distanceSource,
      pickupDistanceKm,
      estimatedFare,
      reasons: [],
    };
  });

  matches.sort(
    (a, b) =>
      Number(b.fitsSingleTrip) - Number(a.fitsSingleTrip) ||
      a.estimatedFare - b.estimatedFare ||
      (a.pickupDistanceKm ?? 999) - (b.pickupDistanceKm ?? 999) ||
      b.utilizationPct - a.utilizationPct,
  );

  const singleTrips = matches.filter((m) => m.fitsSingleTrip);
  const lowestFare = matches[0]?.estimatedFare ?? Infinity;
  const closestPickup = Math.min(
    ...matches.map((m) => m.pickupDistanceKm ?? Infinity),
  );
  const bestUtil = singleTrips.reduce((max, m) => Math.max(max, m.utilizationPct), 0);

  matches.forEach((m, index) => {
    const tags: string[] = [];
    if (index === 0) tags.push("Best overall match");
    if (m.fitsSingleTrip && m.utilizationPct === bestUtil) tags.push("Best capacity fit");
    else if (m.fitsSingleTrip) tags.push("Single-trip fit");
    else tags.push(`Needs ${m.trips} trips`);
    if (m.estimatedFare === lowestFare) tags.push("Lowest est. fare");
    if (m.pickupDistanceKm != null && m.pickupDistanceKm === closestPickup) {
      tags.push("Closest vehicle");
    }
    m.reasons = tags.slice(0, 3);
  });

  return matches;
}
