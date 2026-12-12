import { KARNATAKA_MARKETS_CATALOGUE, canonicalDistrict } from "@/lib/karnataka-markets";

/** Karnataka's administrative districts — used for listing and delivery district selection. */
export const KARNATAKA_DISTRICTS = [
  "Bagalkot",
  "Ballari",
  "Belagavi",
  "Bengaluru Rural",
  "Bengaluru Urban",
  "Bidar",
  "Chamarajanagar",
  "Chikkaballapur",
  "Chikkamagaluru",
  "Chitradurga",
  "Dakshina Kannada",
  "Davangere",
  "Dharwad",
  "Gadag",
  "Hassan",
  "Haveri",
  "Kalaburagi",
  "Kodagu",
  "Kolar",
  "Koppal",
  "Mandya",
  "Mysuru",
  "Raichur",
  "Ramanagara",
  "Shivamogga",
  "Tumakuru",
  "Udupi",
  "Uttara Kannada",
  "Vijayanagara",
  "Vijayapura",
  "Yadgir",
] as const;

/**
 * Infer a Karnataka district from a saved profile location, town, or taluk name.
 * Returns null if no known district/town matches.
 */
export function inferDistrictFromLocation(locationText: string): string | null {
  const raw = locationText.trim();
  if (!raw) return null;
  const norm = canonicalDistrict(raw);

  // 1. Direct or substring match against official 31 district names
  for (const d of KARNATAKA_DISTRICTS) {
    const dNorm = canonicalDistrict(d);
    if (norm === dNorm || norm.includes(dNorm)) {
      return d;
    }
  }

  // 2. Match against known taluks/markets in Karnataka catalogue (e.g. Maddur -> Mandya, Tiptur -> Tumakuru)
  const lower = raw.toLowerCase();
  for (const m of KARNATAKA_MARKETS_CATALOGUE) {
    const talukLower = m.taluk.toLowerCase();
    if (talukLower && (lower === talukLower || lower.includes(talukLower))) {
      return m.district;
    }
    if (m.agmarknetAliases.some((a) => lower === a.toLowerCase())) {
      return m.district;
    }
  }

  return null;
}

/**
 * Validate that a pickup village/area does not explicitly conflict with the selected district
 * (e.g. "Mandya" entered while district is "Raichur").
 */
export function validateDistrictVillageConsistency(
  district: string,
  village: string,
): { valid: true } | { valid: false; error: string } {
  const d = district.trim();
  const v = village.trim();
  if (!d) {
    return { valid: false, error: "Select a district." };
  }
  if (!v) {
    return { valid: false, error: `Enter a village or pickup area in ${d}.` };
  }
  const inferred = inferDistrictFromLocation(v);
  if (inferred && canonicalDistrict(inferred) !== canonicalDistrict(d)) {
    return {
      valid: false,
      error: `Pickup area "${v}" belongs to ${inferred} district, which does not match selected district "${d}". Please enter a village or town in ${d}.`,
    };
  }
  return { valid: true };
}
