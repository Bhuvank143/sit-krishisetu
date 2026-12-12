import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type LatLng = { lat: number; lng: number };
export type RouteInfo = { distanceKm: number; durationMin: number; polyline: string };
export type PlaceInfo = {
  rating: number | null;
  reviewCount: number;
  address: string | null;
  phone: string | null;
  website: string | null;
  hours: string[] | null;
  photos: Array<{ url: string; attribution: string }>;
};

function getGoogleMapsServerKey(): string {
  const key = typeof process !== "undefined" ? process.env["GOOGLE_MAPS_API_KEY"]?.trim() : undefined;
  if (!key) {
    throw new Error(
      "Google Maps integration is pending configuration (set GOOGLE_MAPS_API_KEY on the server to enable).",
    );
  }
  return key;
}

async function googleMapsRequest(url: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(url, init);
  if (res.status === 403) {
    const details = (await res.json().catch(() => null))?.error?.details ?? [];
    const reason = details.find((d: { reason?: string }) => d.reason)?.reason;
    if (reason === "API_KEY_HTTP_REFERRER_BLOCKED") {
      throw new Error(
        "Google Maps server key is referrer-restricted. Set its application restrictions to None or IP addresses in Google Cloud Console.",
      );
    }
    if (reason === "API_KEY_SERVICE_BLOCKED") {
      throw new Error(
        "Google Maps server key does not allow this API. Add it to the key's allowed-APIs list in Google Cloud Console.",
      );
    }
    throw new Error("Google Maps request was denied (403). Check the server key's restrictions.");
  }
  if (!res.ok) {
    const body = await res.text();
    console.error(`Google Maps API failed [${res.status}]: ${body}`);
    throw new Error(`Google Maps request failed (${res.status}).`);
  }
  return res.json();
}

/** Geocode a free-text place (village/district) to coordinates. */
export const geocodePlace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { query: string }) => {
    if (!data?.query || data.query.length > 200) throw new Error("Invalid place query");
    return data;
  })
  .handler(async ({ data }) => {
    const key = getGoogleMapsServerKey();
    const json = (await googleMapsRequest(
      `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(data.query)}&components=country:IN&region=in&key=${encodeURIComponent(key)}`,
    )) as {
      status: string;
      results?: Array<{
        geometry: { location: { lat: number; lng: number } };
        formatted_address: string;
        types?: string[];
      }>;
    };
    const first = json.results?.[0];
    if (!first) return null;
    const t = first.types ?? [];
    const precision: "village" | "district" | "area" = t.some((x) =>
      ["locality", "sublocality", "neighborhood", "postal_code", "premise", "route", "street_address"].includes(x),
    )
      ? "village"
      : t.some((x) => ["administrative_area_level_2", "administrative_area_level_3"].includes(x))
        ? "district"
        : "area";
    return {
      lat: first.geometry.location.lat,
      lng: first.geometry.location.lng,
      label: first.formatted_address,
      precision,
    };
  });

/** Driving route between two points via Google Routes API. */
export const getRoute = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { from: LatLng; to: LatLng }) => {
    const ok = (p: LatLng) => p && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
    if (!ok(data?.from) || !ok(data?.to)) throw new Error("Invalid coordinates");
    return data;
  })
  .handler(async ({ data }): Promise<RouteInfo | null> => {
    const key = getGoogleMapsServerKey();
    const json = (await googleMapsRequest("https://routes.googleapis.com/directions/v2:computeRoutes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline",
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: data.from.lat, longitude: data.from.lng } } },
        destination: { location: { latLng: { latitude: data.to.lat, longitude: data.to.lng } } },
        travelMode: "DRIVE",
      }),
    })) as {
      routes?: Array<{ distanceMeters?: number; duration?: string; polyline?: { encodedPolyline?: string } }>;
    };
    const r = json.routes?.[0];
    if (!r?.polyline?.encodedPolyline || !r.duration) return null;
    return {
      distanceKm: Math.round(((r.distanceMeters ?? 0) / 1000) * 10) / 10,
      durationMin: Math.round(parseFloat(r.duration) / 60),
      polyline: r.polyline.encodedPolyline,
    };
  });

/** Live place details (rating, reviews, photos, hours) for a market via Google Places API (New). */
export const getMarketPlaceInfo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { name: string; district: string }) => {
    if (!data?.name || data.name.length > 150) throw new Error("Invalid market name");
    return data;
  })
  .handler(async ({ data }): Promise<PlaceInfo | null> => {
    const key = getGoogleMapsServerKey();
    const search = (await googleMapsRequest("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.nationalPhoneNumber,places.websiteUri,places.regularOpeningHours.weekdayDescriptions,places.photos.name,places.photos.authorAttributions",
      },
      body: JSON.stringify({ textQuery: `${data.name} ${data.district} Karnataka`, pageSize: 1 }),
    })) as {
      places?: Array<{
        formattedAddress?: string;
        rating?: number;
        userRatingCount?: number;
        nationalPhoneNumber?: string;
        websiteUri?: string;
        regularOpeningHours?: { weekdayDescriptions?: string[] };
        photos?: Array<{ name: string; authorAttributions?: Array<{ displayName?: string }> }>;
      }>;
    };
    const p = search.places?.[0];
    if (!p) return null;
    const photos: PlaceInfo["photos"] = [];
    for (const photo of (p.photos ?? []).slice(0, 3)) {
      try {
        const media = (await googleMapsRequest(
          `https://places.googleapis.com/v1/${photo.name}/media?maxWidthPx=800&skipHttpRedirect=true`,
          {
            headers: {
              "X-Goog-Api-Key": key,
            },
          },
        )) as { photoUri?: string };
        if (media.photoUri) {
          photos.push({
            url: media.photoUri,
            attribution: photo.authorAttributions?.[0]?.displayName ?? "Google Maps user",
          });
        }
      } catch {
        // Optional imagery failing must not break the details panel.
      }
    }
    return {
      rating: p.rating ?? null,
      reviewCount: p.userRatingCount ?? 0,
      address: p.formattedAddress ?? null,
      phone: p.nationalPhoneNumber ?? null,
      website: p.websiteUri ?? null,
      hours: p.regularOpeningHours?.weekdayDescriptions ?? null,
      photos,
    };
  });
