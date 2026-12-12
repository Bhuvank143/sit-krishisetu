export type LatLng = { lat: number; lng: number };

export const KARNATAKA_COORDS: Record<string, LatLng> = {
  bagalkot: { lat: 16.185, lng: 75.6961 },
  ballari: { lat: 15.1394, lng: 76.9214 },
  bellary: { lat: 15.1394, lng: 76.9214 },
  belagavi: { lat: 15.8873, lng: 74.5034 },
  belgaum: { lat: 15.8873, lng: 74.5034 },
  "bengaluru rural": { lat: 13.2466, lng: 77.7118 },
  "bengaluru urban": { lat: 12.9716, lng: 77.5946 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  bidar: { lat: 17.9104, lng: 77.5199 },
  chamarajanagar: { lat: 11.9261, lng: 76.9437 },
  chikkaballapur: { lat: 13.55, lng: 77.87 },
  chikkamagaluru: { lat: 13.3161, lng: 75.772 },
  chitradurga: { lat: 14.2226, lng: 76.398 },
  "dakshina kannada": { lat: 12.9141, lng: 74.856 },
  mangaluru: { lat: 12.9141, lng: 74.856 },
  davangere: { lat: 14.4666, lng: 75.9242 },
  harihar: { lat: 14.5129, lng: 75.8072 },
  channagiri: { lat: 14.024, lng: 75.9258 },
  dharwad: { lat: 15.4725, lng: 75.0153 },
  hubballi: { lat: 15.3977, lng: 75.0964 },
  gadag: { lat: 15.4315, lng: 75.6355 },
  hassan: { lat: 12.99515, lng: 76.08819 },
  arsikere: { lat: 13.32306, lng: 76.25353 },
  channarayapatna: { lat: 12.908, lng: 76.398 },
  belur: { lat: 13.161, lng: 75.861 },
  holenarasipura: { lat: 12.7755, lng: 76.2575 },
  sakleshpur: { lat: 12.9431, lng: 75.7905 },
  arkalgud: { lat: 12.7667, lng: 76.0592 },
  haveri: { lat: 14.7951, lng: 75.3991 },
  kalaburagi: { lat: 17.3297, lng: 76.8343 },
  gulbarga: { lat: 17.3297, lng: 76.8343 },
  kodagu: { lat: 12.3375, lng: 75.8069 },
  kolar: { lat: 13.1377, lng: 78.13 },
  bangarapet: { lat: 12.992, lng: 78.1793 },
  malur: { lat: 13.0046, lng: 77.9381 },
  mulbagal: { lat: 13.1637, lng: 78.3921 },
  srinivaspur: { lat: 13.3375, lng: 78.2111 },
  chintamani: { lat: 13.4015, lng: 78.0553 },
  koppal: { lat: 15.3505, lng: 76.1548 },
  mandya: { lat: 12.5214, lng: 76.8762 },
  maddur: { lat: 12.5839, lng: 77.0434 },
  malavalli: { lat: 12.3861, lng: 77.0595 },
  pandavapura: { lat: 12.5152, lng: 76.6875 },
  nagamangala: { lat: 12.8123, lng: 76.7585 },
  krishnarajapet: { lat: 12.6657, lng: 76.3983 },
  srirangapatna: { lat: 12.4244, lng: 76.6936 },
  mysuru: { lat: 12.2609, lng: 76.6605 },
  mysore: { lat: 12.2609, lng: 76.6605 },
  nanjangud: { lat: 12.12, lng: 76.68 },
  hunsur: { lat: 12.3046, lng: 76.2954 },
  periyapatna: { lat: 12.335, lng: 76.1007 },
  raichur: { lat: 16.2076, lng: 77.3463 },
  ramanagara: { lat: 12.7201, lng: 77.2834 },
  channapatna: { lat: 12.6548, lng: 77.205 },
  kanakapura: { lat: 12.5461, lng: 77.421 },
  magadi: { lat: 12.9571, lng: 77.2231 },
  shivamogga: { lat: 13.9458, lng: 75.5512 },
  sagar: { lat: 14.165, lng: 75.029 },
  bhadravathi: { lat: 13.8402, lng: 75.7038 },
  shikaripura: { lat: 14.264, lng: 75.3588 },
  tumakuru: { lat: 13.3492, lng: 77.1158 },
  tumkur: { lat: 13.3492, lng: 77.1158 },
  batavadi: { lat: 13.3492, lng: 77.1158 },
  tiptur: { lat: 13.2542, lng: 76.4771 },
  sira: { lat: 13.7412, lng: 76.9009 },
  gubbi: { lat: 13.3122, lng: 76.941 },
  kunigal: { lat: 13.0232, lng: 77.0252 },
  turuvekere: { lat: 13.1637, lng: 76.6664 },
  huliyar: { lat: 13.5828, lng: 76.5361 },
  koratagere: { lat: 13.5212, lng: 77.2394 },
  madhugiri: { lat: 13.66, lng: 77.21 },
  pavagada: { lat: 14.1, lng: 77.27 },
  doddaballapura: { lat: 13.2925, lng: 77.5431 },
  hoskote: { lat: 13.0722, lng: 77.7731 },
  nelamangala: { lat: 13.0993, lng: 77.3942 },
  devanahalli: { lat: 13.2466, lng: 77.7118 },
  udupi: { lat: 13.3409, lng: 74.7421 },
  "uttara kannada": { lat: 14.8, lng: 74.13 },
  vijayanagara: { lat: 15.2689, lng: 76.3909 },
  vijayapura: { lat: 16.8302, lng: 75.71 },
  yadgir: { lat: 16.77, lng: 77.1376 },
};

/** Look up approximate coordinates for a known Karnataka town/district name without fabricating precision. */
export function approxCoordsForPlace(query: string): {
  lat: number;
  lng: number;
  precision: "village" | "district" | "area";
} | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  for (const [place, coords] of Object.entries(KARNATAKA_COORDS)) {
    if (q.includes(place)) {
      return {
        lat: coords.lat,
        lng: coords.lng,
        precision:
          place === "mandya" || place === "mysuru" || place === "bengaluru" || place === "hassan"
            ? "district"
            : "village",
      };
    }
  }
  return null;
}

/** Great-circle (straight-line) distance in km. Not a road distance. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Round coordinates to ~1 km so a device location never reveals an exact home. */
export function coarsen(p: LatLng): LatLng {
  return { lat: Math.round(p.lat * 100) / 100, lng: Math.round(p.lng * 100) / 100 };
}

export const precisionLabel: Record<string, string> = {
  farm_approx: "Approximate farm area (~1 km)",
  village: "Village / town level",
  district: "District level only",
  area: "Approximate area",
};
