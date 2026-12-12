import { haversineKm } from "@/lib/geo";

export type ClusterablePoint = {
  id: string;
  lat: number;
  lng: number;
};

export type MarkerCluster<T extends ClusterablePoint> = {
  id: string;
  lat: number;
  lng: number;
  items: T[];
  isCluster: boolean;
};

/**
 * Deterministic zoom-aware spatial clustering for map markers.
 * At zoom >= 11, individual agricultural market yards remain unclustered unless overlapping (< 0.5 km).
 */
export function clusterMarkers<T extends ClusterablePoint>(
  points: T[],
  zoom: number,
): MarkerCluster<T>[] {
  if (points.length === 0) return [];
  const radiusKm =
    zoom >= 11 ? 0.5 : zoom >= 10 ? 8 : zoom >= 9 ? 16 : zoom >= 8 ? 28 : 45;

  const remaining = [...points];
  const clusters: MarkerCluster<T>[] = [];

  while (remaining.length > 0) {
    const seed = remaining.shift()!;
    const group: T[] = [seed];

    for (let i = remaining.length - 1; i >= 0; i--) {
      const candidate = remaining[i]!;
      if (haversineKm(seed, candidate) <= radiusKm) {
        group.push(candidate);
        remaining.splice(i, 1);
      }
    }

    if (group.length === 1) {
      clusters.push({
        id: seed.id,
        lat: seed.lat,
        lng: seed.lng,
        items: group,
        isCluster: false,
      });
    } else {
      const avgLat = group.reduce((s, p) => s + p.lat, 0) / group.length;
      const avgLng = group.reduce((s, p) => s + p.lng, 0) / group.length;
      clusters.push({
        id: `cluster:${group.map((g) => g.id).sort().join(",")}`,
        lat: avgLat,
        lng: avgLng,
        items: group,
        isCluster: true,
      });
    }
  }

  return clusters;
}
