import type { Crop, Demand, MarketPrice, OrderItem, Reference, Vehicle } from "@/lib/data";
import type { NormalizedAgmarknetPrice } from "@/lib/agmarknet.server";
import type { Evidence } from "@/lib/evidence";
import { filterOfficialPrices } from "@/lib/price-service";
import { createIndicativePresentationPrices } from "./indicative-prices";
import { parseVerifiedKramaTumakuruExports } from "@/lib/krama-tumakuru-dec2026";
import {
  KRAMA_NEARBY_DATASET_ID,
  parseVerifiedKramaNearbyDec2026Exports,
} from "@/lib/krama-nearby-dec2026";
import { selectReferencePrice, validateListingPrice, type ReferenceLookupResult } from "@/lib/pricing";
import type { Me, Role } from "@/lib/session";
import {
  createDemoSeed,
  DEMO_ADMIN_ID,
  DEMO_BUYER_1,
  DEMO_FARMER_ID,
  DEMO_TRANSPORTER_1,
  type DemoImportLog,
  type DemoState,
} from "./seed";

const DEMO_ROLE_STORAGE_KEY = "krishisetu.demoRole";
const DEMO_OFFICIAL_PRICES_KEY = "krishisetu.officialPrices.v1";
const DEMO_IMPORT_LOGS_KEY = "krishisetu.importLogs.v1";
const DEMO_KRAMA_SEEDED_KEY = "krishisetu.kramaDec2026Seeded.v2";

function loadStoredJson<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function saveStoredJson(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

function removeStoredKey(key: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* storage unavailable */
  }
}

const DEMO_ACCOUNT_BY_ROLE: Record<Role, { userId: string; email: string }> = {
  farmer: {
    userId: DEMO_FARMER_ID,
    email: "ramesh.gowda@demo.krishisetu.local",
  },
  buyer: {
    userId: DEMO_BUYER_1,
    email: "ananya.hegde@demo.krishisetu.local",
  },
  transporter: {
    userId: DEMO_TRANSPORTER_1,
    email: "mahesh.kumar@demo.krishisetu.local",
  },
  admin: {
    userId: DEMO_ADMIN_ID,
    email: "admin.mandi@demo.krishisetu.local",
  },
};

let state: DemoState | null = null;
let memoryDemoRole: Role | null = null;

function isValidRole(value: unknown): value is Role {
  return value === "farmer" || value === "buyer" || value === "transporter" || value === "admin";
}

function buildMeForRole(s: DemoState, role: Role): Me {
  const account = DEMO_ACCOUNT_BY_ROLE[role];
  const prof = s.profiles[account.userId];
  return {
    userId: account.userId,
    email: account.email,
    avatarUrl: null,
    role,
    profile: prof
      ? {
          display_name: prof.display_name,
          business_name: prof.business_name,
          location: prof.location,
          phone: prof.phone,
        }
      : null,
  };
}

function ensureState(): DemoState {
  if (!state) {
    state = createDemoSeed();
    const storedPrices = loadStoredJson<MarketPrice[]>(DEMO_OFFICIAL_PRICES_KEY);
    if (Array.isArray(storedPrices) && storedPrices.length > 0) {
      state.officialMarketPrices = filterOfficialPrices(storedPrices);
    }
    const storedLogs = loadStoredJson<DemoImportLog[]>(DEMO_IMPORT_LOGS_KEY);
    if (Array.isArray(storedLogs) && storedLogs.length > 0) {
      state.importLogs = storedLogs;
    }

    // In local dev browser mode, ingest verified Dec 2026 KRAMA Tumakuru & nearby official exports
    const isTestEnv = Boolean(import.meta.env["VITEST"]);
    if (
      typeof window !== "undefined" &&
      !isTestEnv &&
      (!window.localStorage.getItem(DEMO_KRAMA_SEEDED_KEY) ||
        !state.officialMarketPrices.some((p) => p.dataset_id === KRAMA_NEARBY_DATASET_ID))
    ) {
      importVerifiedKramaTumakuruBundleInto(state);
    }
  }
  return state;
}

function importVerifiedKramaTumakuruBundleInto(s: DemoState): MarketPrice[] {
  const bundle = parseVerifiedKramaTumakuruExports();
  const nearbyBundle = parseVerifiedKramaNearbyDec2026Exports();
  const allBundleRecords = [...bundle.records, ...nearbyBundle.records];

  const marketBySlug = new Map<string, string>();
  for (const m of s.markets) {
    if (!m.is_demo && m.slug) marketBySlug.set(m.slug, m.id);
  }
  const byKey = new Map<string, MarketPrice>();
  for (const existing of s.officialMarketPrices) {
    const k = `${existing.market_id}|${existing.crop_name.toLowerCase()}|${existing.variety.toLowerCase()}|${existing.grade.toLowerCase()}|${existing.price_date}|${(existing.dataset_id ?? existing.source).toLowerCase()}`;
    byKey.set(k, existing);
  }
  const added: MarketPrice[] = [];
  const nowIso = new Date().toISOString();
  for (const rec of allBundleRecords) {
    const marketId = marketBySlug.get(rec.marketSlug);
    if (!marketId) continue;
    const k = `${marketId}|${rec.cropName.toLowerCase()}|${rec.variety.toLowerCase()}|${rec.grade.toLowerCase()}|${rec.priceDate}|${rec.datasetId.toLowerCase()}`;
    const row: MarketPrice = {
      id: `krama-${rec.datasetId}-${rec.marketSlug}-${rec.cropName}-${rec.variety}-${rec.priceDate}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-"),
      market_id: marketId,
      crop_name: rec.cropName,
      commodity: rec.commodity,
      variety: rec.variety,
      grade: rec.grade,
      state: rec.state,
      district: rec.district,
      market_name: rec.marketName,
      price_per_kg: rec.modalPricePerKg,
      modal_price_per_kg: rec.modalPricePerKg,
      min_price_per_kg: rec.minPricePerKg,
      max_price_per_kg: rec.maxPricePerKg,
      unit: rec.unit,
      original_unit: rec.originalUnit,
      original_min_price: rec.originalMinPrice,
      original_max_price: rec.originalMaxPrice,
      original_modal_price: rec.originalModalPrice,
      raw_modal_quintal: rec.rawModalQuintal ?? null,
      arrivals_qty: rec.arrivalsQty ?? null,
      arrivals_unit: rec.arrivalsUnit ?? null,
      reporting_type: rec.reportingType,
      price_date: rec.priceDate,
      source: rec.source,
      dataset_id: rec.datasetId,
      source_url: rec.sourceUrl,
      is_demo: false,
      last_updated_at: rec.fetchedAt ?? nowIso,
      created_at: nowIso,
    };
    byKey.set(k, row);
    added.push(row);
  }
  s.officialMarketPrices = Array.from(byKey.values()).sort((a, b) =>
    b.price_date.localeCompare(a.price_date),
  );
  const logEntry: DemoImportLog = {
    id: `imp-krama-dec2026`,
    imported_by: DEMO_ADMIN_ID,
    source: bundle.source,
    dataset_id: bundle.datasetId,
    filename: "KRAMA_Tumakuru_Dec2026_DateWiseReport.xls",
    reporting_type: "official_export",
    records_total: bundle.records.length,
    records_valid: bundle.records.length,
    records_rejected: bundle.rejectedCount,
    rejected_reasons: [],
    latest_reporting_date: bundle.latestReportingDate,
    imported_at: nowIso,
  };
  const nearbyLog: DemoImportLog = {
    id: `imp-krama-nearby-dec2026`,
    imported_by: DEMO_ADMIN_ID,
    source: nearbyBundle.source,
    dataset_id: nearbyBundle.datasetId,
    filename: "KRAMA_Nearby_Dec2026_DateWiseReport.xls",
    reporting_type: "official_export",
    records_total: nearbyBundle.records.length,
    records_valid: nearbyBundle.records.length,
    records_rejected: nearbyBundle.rejectedCount,
    rejected_reasons: [],
    latest_reporting_date: nearbyBundle.latestReportingDate,
    imported_at: nowIso,
  };
  s.importLogs = [
    nearbyLog,
    logEntry,
    ...s.importLogs.filter((l) => l.id !== logEntry.id && l.id !== nearbyLog.id),
  ];
  saveStoredJson(DEMO_OFFICIAL_PRICES_KEY, s.officialMarketPrices);
  saveStoredJson(DEMO_IMPORT_LOGS_KEY, s.importLogs);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(DEMO_KRAMA_SEEDED_KEY, "1");
    } catch {
      /* ignore */
    }
  }
  return added;
}

export function importVerifiedKramaTumakuruBundle(): { added: MarketPrice[]; log: DemoImportLog } {
  const s = ensureState();
  const added = importVerifiedKramaTumakuruBundleInto(s);
  return { added, log: s.importLogs[0]! };
}

export function getActiveDemoRole(): Role | null {
  if (typeof window !== "undefined") {
    try {
      const stored = window.localStorage.getItem(DEMO_ROLE_STORAGE_KEY);
      if (isValidRole(stored)) {
        memoryDemoRole = stored;
        return stored;
      }
      return null;
    } catch {
      return memoryDemoRole;
    }
  }
  return memoryDemoRole;
}

export function setActiveDemoRole(role: Role | null): Me | null {
  memoryDemoRole = role;
  if (typeof window !== "undefined") {
    try {
      if (role) window.localStorage.setItem(DEMO_ROLE_STORAGE_KEY, role);
      else window.localStorage.removeItem(DEMO_ROLE_STORAGE_KEY);
    } catch {
      /* storage unavailable */
    }
  }
  const s = ensureState();
  if (!role) return null;
  const me = buildMeForRole(s, role);
  s.me = me;
  return me;
}

export function clearDemoSession() {
  setActiveDemoRole(null);
}

export function getDemoMe(): Me | null {
  const role = getActiveDemoRole();
  if (!role) return null;
  const s = ensureState();
  const me = buildMeForRole(s, role);
  s.me = me;
  return me;
}

export function getDemoAccountPreview(role: Role) {
  const s = ensureState();
  return buildMeForRole(s, role);
}

export function getDemoState(): DemoState {
  const s = ensureState();
  const activeRole = getActiveDemoRole();
  if (activeRole) {
    s.me = buildMeForRole(s, activeRole);
  }
  return s;
}

export function resetDemoState(): DemoState {
  const prev = state;
  if (prev) {
    for (const url of Object.values(prev.evidenceUrls)) {
      if (url.startsWith("blob:") && typeof URL !== "undefined") {
        URL.revokeObjectURL(url);
      }
    }
  }
  removeStoredKey(DEMO_OFFICIAL_PRICES_KEY);
  removeStoredKey(DEMO_IMPORT_LOGS_KEY);
  removeStoredKey(DEMO_KRAMA_SEEDED_KEY);
  state = createDemoSeed();
  const activeRole = getActiveDemoRole();
  if (activeRole) {
    state.me = buildMeForRole(state, activeRole);
  }
  return state;
}

export function getDemoProfilesMap() {
  const s = ensureState();
  return Object.fromEntries(
    Object.values(s.profiles).map((p) => [
      p.id,
      {
        id: p.id,
        display_name: p.display_name,
        business_name: p.business_name,
        location: p.location,
      },
    ]),
  );
}

export function updateDemoProfile(
  userId: string,
  patch: {
    display_name: string;
    business_name: string | null;
    location: string | null;
    phone: string | null;
  },
) {
  const s = ensureState();
  s.profiles[userId] = {
    id: userId,
    display_name: patch.display_name,
    business_name: patch.business_name || null,
    location: patch.location || null,
    phone: patch.phone || null,
  };
  if (userId === s.me.userId) {
    s.me = {
      ...s.me,
      profile: {
        display_name: patch.display_name,
        business_name: patch.business_name || null,
        location: patch.location || null,
        phone: patch.phone || null,
      },
    };
  }
}

export function setDemoOfficialPrices(records: NormalizedAgmarknetPrice[]): MarketPrice[] {
  const s = ensureState();
  const marketBySlug = new Map<string, string>();
  for (const m of s.markets) {
    if (!m.is_demo && m.slug) {
      marketBySlug.set(m.slug, m.id);
    }
  }
  const nowIso = new Date().toISOString();
  const byKey = new Map<string, MarketPrice>();
  // Preserve all previously stored historical official records (never overwrite older reporting dates)
  for (const existing of s.officialMarketPrices) {
    const k = `${existing.market_id}|${existing.crop_name.toLowerCase()}|${existing.variety.toLowerCase()}|${existing.grade.toLowerCase()}|${existing.price_date}|${(existing.dataset_id ?? existing.source).toLowerCase()}`;
    byKey.set(k, existing);
  }
  const added: MarketPrice[] = [];
  for (const rec of records) {
    const marketId = marketBySlug.get(rec.marketSlug);
    if (!marketId) continue;
    const k = `${marketId}|${rec.cropName.toLowerCase()}|${rec.variety.toLowerCase()}|${rec.grade.toLowerCase()}|${rec.priceDate}|${(rec.datasetId || rec.source).toLowerCase()}`;
    const row: MarketPrice = {
      id: `ogd-${rec.datasetId}-${rec.marketSlug}-${rec.cropName}-${rec.variety}-${rec.priceDate}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-"),
      market_id: marketId,
      crop_name: rec.cropName,
      commodity: rec.commodity,
      variety: rec.variety,
      grade: rec.grade,
      state: rec.state,
      district: rec.district,
      market_name: rec.marketName,
      price_per_kg: rec.modalPricePerKg,
      modal_price_per_kg: rec.modalPricePerKg,
      min_price_per_kg: rec.minPricePerKg,
      max_price_per_kg: rec.maxPricePerKg,
      unit: rec.unit || "INR/kg",
      original_unit: rec.originalUnit || "Rs/Quintal",
      original_min_price: rec.originalMinPrice ?? null,
      original_max_price: rec.originalMaxPrice ?? null,
      original_modal_price: rec.originalModalPrice ?? rec.rawModalQuintal ?? null,
      raw_modal_quintal: rec.rawModalQuintal ?? null,
      arrivals_qty: rec.arrivalsQty ?? null,
      arrivals_unit: rec.arrivalsUnit ?? null,
      reporting_type: rec.reportingType || "official_api",
      price_date: rec.priceDate,
      source: rec.source,
      dataset_id: rec.datasetId,
      source_url: rec.sourceUrl,
      is_demo: false,
      last_updated_at: rec.fetchedAt ?? nowIso,
      created_at: nowIso,
    };
    byKey.set(k, row);
    added.push(row);
  }
  s.officialMarketPrices = Array.from(byKey.values()).sort((a, b) =>
    b.price_date.localeCompare(a.price_date),
  );
  saveStoredJson(DEMO_OFFICIAL_PRICES_KEY, s.officialMarketPrices);
  return added;
}

export function addDemoImportLog(log: Omit<DemoImportLog, "id" | "imported_at">): DemoImportLog {
  const s = ensureState();
  const entry: DemoImportLog = {
    ...log,
    id: `imp-${crypto.randomUUID().slice(0, 8)}`,
    imported_at: new Date().toISOString(),
  };
  s.importLogs = [entry, ...s.importLogs];
  saveStoredJson(DEMO_IMPORT_LOGS_KEY, s.importLogs);
  return entry;
}

export function getDemoImportLogs(): DemoImportLog[] {
  return [...ensureState().importLogs];
}

export function getCombinedDemoMarketPrices(): MarketPrice[] {
  const s = ensureState();
  const isBrowserRuntime = typeof window !== "undefined" && !import.meta.env["VITEST"];

  if (
    isBrowserRuntime &&
    (!window.localStorage.getItem(DEMO_KRAMA_SEEDED_KEY) ||
      !s.officialMarketPrices.some((p) => p.dataset_id === KRAMA_NEARBY_DATASET_ID))
  ) {
    importVerifiedKramaTumakuruBundleInto(s);
  }
  s.marketPrices = [];

  const official = filterOfficialPrices(s.officialMarketPrices);
  if (!isBrowserRuntime) {
    return official;
  }

  const farmerCropNames = s.crops.map((c) => c.name);
  const indicative = createIndicativePresentationPrices(s.markets, official, farmerCropNames);
  return [...official, ...indicative];
}

export function getDemoReferenceLookup(
  crop: string,
  district: string,
  preferredMarketId?: string | null,
): ReferenceLookupResult {
  const s = ensureState();
  const allowIndicativeFallback =
    typeof window !== "undefined" && !import.meta.env["VITEST"];
  return selectReferencePrice({
    markets: s.markets,
    prices: getCombinedDemoMarketPrices(),
    cropName: crop,
    district,
    preferredMarketId,
    allowIndicativeFallback,
  });
}

export function getDemoReferencePrice(
  crop: string,
  district: string,
  preferredMarketId?: string | null,
): Reference | null {
  const res = getDemoReferenceLookup(crop, district, preferredMarketId);
  return res.available ? res.reference : null;
}

export function publishDemoCropListing(
  cropInput: {
    id: string;
    name: string;
    quantity_kg: number;
    price_per_kg: number;
    quality: string;
    location: string;
    district: string;
    available_from: string;
    harvest_date: string;
    lat: number | null;
    lng: number | null;
    location_precision: string | null;
    reference_market_id?: string | null;
  },
  evidenceInput: Array<{ kind: string; path: string; duration_seconds?: number }>,
) {
  const s = getDemoState();
  const lookup = getDemoReferenceLookup(
    cropInput.name,
    cropInput.district,
    cropInput.reference_market_id,
  );
  const check = validateListingPrice(cropInput.price_per_kg, lookup);
  if (!check.valid) {
    throw new Error(check.error);
  }
  const ref = lookup.available ? lookup.reference : null;
  if (!ref) {
    throw new Error("Reference price unavailable.");
  }
  const newCrop: Crop = {
    id: cropInput.id,
    farmer_id: s.me.userId || DEMO_FARMER_ID,
    name: cropInput.name,
    quantity_kg: cropInput.quantity_kg,
    price_per_kg: cropInput.price_per_kg,
    quality: cropInput.quality,
    location: cropInput.location,
    district: cropInput.district || null,
    available_from: cropInput.available_from,
    harvest_date: cropInput.harvest_date || null,
    lat: cropInput.lat,
    lng: cropInput.lng,
    location_precision: cropInput.location_precision,
    notes: null,
    status: "listed",
    reference_price_per_kg: ref.price_per_kg,
    reference_max_price_per_kg: ref.max_permitted_price_per_kg,
    reference_market_id: ref.market_id,
    reference_market_name: ref.market_name,
    reference_date: ref.price_date,
    reference_source: ref.source,
    reference_is_demo: ref.is_demo,
    created_at: new Date().toISOString(),
  };
  s.crops = [newCrop, ...s.crops];

  for (const ev of evidenceInput) {
    s.evidence.push({
      id: `demo-ev-${crypto.randomUUID()}`,
      crop_id: cropInput.id,
      farmer_id: s.me.userId || DEMO_FARMER_ID,
      kind: ev.kind,
      storage_path: ev.path,
      mime_type: ev.kind === "video" ? "video/webm" : "image/jpeg",
      size_bytes: 0,
      duration_seconds: ev.duration_seconds ?? null,
      status: "uploaded",
      created_at: new Date().toISOString(),
    });
  }
}

export function updateDemoCropStatus(cropId: string, status: string) {
  const s = ensureState();
  s.crops = s.crops.map((c) => (c.id === cropId ? { ...c, status } : c));
}

export function addDemoDemand(input: {
  buyer_id: string;
  crop_name: string;
  quantity_kg: number;
  target_price_per_kg: number;
  delivery_location: string;
  needed_by: string | null;
}) {
  const s = ensureState();
  const demand: Demand = {
    id: `demo-demand-${crypto.randomUUID()}`,
    buyer_id: input.buyer_id,
    crop_name: input.crop_name,
    quantity_kg: input.quantity_kg,
    target_price_per_kg: input.target_price_per_kg,
    delivery_location: input.delivery_location,
    needed_by: input.needed_by,
    status: "open",
    created_at: new Date().toISOString(),
  };
  s.demands = [demand, ...s.demands];
}

export function updateDemoDemandStatus(demandId: string, status: string) {
  const s = ensureState();
  s.demands = s.demands.map((d) => (d.id === demandId ? { ...d, status } : d));
}

export function addDemoVehicle(input: {
  transporter_id: string;
  vehicle_type: string;
  registration: string | null;
  capacity_kg: number;
  rate_per_km: number;
  base_location: string | null;
  base_district: string | null;
  base_lat: number | null;
  base_lng: number | null;
}) {
  const s = ensureState();
  const vehicle: Vehicle = {
    id: `demo-veh-${crypto.randomUUID()}`,
    transporter_id: input.transporter_id,
    vehicle_type: input.vehicle_type,
    registration: input.registration,
    capacity_kg: input.capacity_kg,
    rate_per_km: input.rate_per_km,
    available: true,
    base_location: input.base_location,
    base_district: input.base_district,
    base_lat: input.base_lat,
    base_lng: input.base_lng,
    created_at: new Date().toISOString(),
  };
  s.vehicles = [vehicle, ...s.vehicles];
}

export function updateDemoVehicle(vehicleId: string, patch: { available?: boolean }) {
  const s = ensureState();
  s.vehicles = s.vehicles.map((v) =>
    v.id === vehicleId ? { ...v, ...(patch.available !== undefined ? { available: patch.available } : {}) } : v,
  );
}

export function removeDemoVehicle(vehicleId: string) {
  const s = ensureState();
  s.vehicles = s.vehicles.filter((v) => v.id !== vehicleId);
}

export function storeDemoEvidenceBlob(path: string, blob: Blob): string {
  const s = ensureState();
  const url =
    typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
      ? URL.createObjectURL(blob)
      : "";
  s.evidenceUrls[path] = url;
  return url;
}

export function removeDemoEvidenceFiles(paths: string[]) {
  const s = ensureState();
  for (const path of paths) {
    const url = s.evidenceUrls[path];
    if (url?.startsWith("blob:") && typeof URL !== "undefined") {
      URL.revokeObjectURL(url);
    }
    delete s.evidenceUrls[path];
  }
}

export function getDemoEvidenceUrl(path: string): string | null {
  const s = ensureState();
  return s.evidenceUrls[path] ?? null;
}

export function addDemoCropEvidence(args: {
  cropId: string;
  kind: "photo" | "video";
  path: string;
  duration: number | null;
}): string {
  const s = getDemoState();
  const id = `demo-ev-${crypto.randomUUID()}`;
  s.evidence = s.evidence.filter((e) => !(e.crop_id === args.cropId && e.kind === args.kind));
  s.evidence.push({
    id,
    crop_id: args.cropId,
    farmer_id: s.me.userId || DEMO_FARMER_ID,
    kind: args.kind,
    storage_path: args.path,
    mime_type: args.kind === "video" ? "video/webm" : "image/jpeg",
    size_bytes: 0,
    duration_seconds: args.duration,
    status: "uploaded",
    created_at: new Date().toISOString(),
  });
  return id;
}

export function removeDemoCropEvidence(evidenceId: string): string | null {
  const s = ensureState();
  const found = s.evidence.find((e) => e.id === evidenceId);
  if (!found) return null;
  s.evidence = s.evidence.filter((e) => e.id !== evidenceId);
  return found.storage_path;
}

export function runDemoRpc(fn: string, args: Record<string, unknown>): { error: { message: string } | null } {
  const s = getDemoState();

  if (fn === "propose_order") {
    const itemsArg = Array.isArray(args["_items"])
      ? (args["_items"] as Array<{ crop_id: string; quantity_kg: number; price_per_kg?: number }>)
      : [];
    if (itemsArg.length === 0) {
      return { error: { message: "Select at least one listing." } };
    }
    const orderId = `demo-order-${crypto.randomUUID()}`;
    const nextNo = s.orders.reduce((max, o) => Math.max(max, o.order_no), 0) + 1;
    const now = new Date().toISOString();
    const orderItems: OrderItem[] = [];
    for (const it of itemsArg) {
      const crop = s.crops.find((c) => c.id === it.crop_id && c.status === "listed");
      if (!crop) return { error: { message: "Listing unavailable." } };
      if (Number(it.quantity_kg) <= 0 || Number(it.quantity_kg) > Number(crop.quantity_kg)) {
        return { error: { message: `Quantity exceeds available for ${crop.name}.` } };
      }
      orderItems.push({
        id: `demo-oi-${crypto.randomUUID()}`,
        order_id: orderId,
        crop_id: crop.id,
        farmer_id: crop.farmer_id,
        quantity_kg: Number(it.quantity_kg),
        price_per_kg: it.price_per_kg ?? crop.price_per_kg,
        status: "pending",
        created_at: now,
        crops: { name: crop.name, location: crop.location },
      });
    }
    s.orders = [
      {
        id: orderId,
        order_no: nextNo,
        buyer_id: s.me.userId || DEMO_BUYER_1,
        demand_id: args["_demand_id"] ? String(args["_demand_id"]) : null,
        crop_name: String(args["_crop_name"] ?? "Produce"),
        delivery_location: String(args["_delivery_location"] ?? ""),
        status: "aggregating",
        transporter_id: null,
        accepted_fare: null,
        created_at: now,
        updated_at: now,
        order_items: orderItems,
        transport_quotes: [],
      },
      ...s.orders,
    ];
    return { error: null };
  }

  if (fn === "respond_order_item") {
    const itemId = String(args["_item_id"] ?? "");
    const accept = Boolean(args["_accept"]);
    let found = false;
    s.orders = s.orders.map((order) => {
      if (!order.order_items.some((i) => i.id === itemId)) return order;
      found = true;
      return {
        ...order,
        updated_at: new Date().toISOString(),
        order_items: order.order_items.map((item) =>
          item.id === itemId ? { ...item, status: accept ? "accepted" : "rejected" } : item,
        ),
      };
    });
    return found ? { error: null } : { error: { message: "Order item not found in demo store." } };
  }

  if (fn === "submit_quote") {
    const orderId = String(args["_order_id"] ?? "");
    const fare = Number(args["_fare"] ?? 0);
    const vehicleId = args["_vehicle_id"] ? String(args["_vehicle_id"]) : null;
    const note = args["_note"] ? String(args["_note"]) : null;
    const transporterId = s.me.userId || DEMO_TRANSPORTER_1;
    let found = false;
    const now = new Date().toISOString();
    s.orders = s.orders.map((order) => {
      if (order.id !== orderId || order.status !== "aggregating") return order;
      found = true;
      const existing = order.transport_quotes.find((q) => q.transporter_id === transporterId);
      const nextQuotes = existing
        ? order.transport_quotes.map((q) =>
            q.transporter_id === transporterId
              ? { ...q, fare, vehicle_id: vehicleId, note, status: "pending" }
              : q,
          )
        : [
            ...order.transport_quotes,
            {
              id: `demo-tq-${crypto.randomUUID()}`,
              order_id: orderId,
              transporter_id: transporterId,
              vehicle_id: vehicleId,
              fare,
              note,
              status: "pending",
              created_at: now,
            },
          ];
      return { ...order, updated_at: now, transport_quotes: nextQuotes };
    });
    return found ? { error: null } : { error: { message: "Order is not open for quotes." } };
  }

  if (fn === "accept_quote") {
    const quoteId = String(args["_quote_id"] ?? "");
    let updated = false;
    const now = new Date().toISOString();
    s.orders = s.orders.map((order) => {
      const q = order.transport_quotes.find((x) => x.id === quoteId);
      if (!q || order.status !== "aggregating") return order;
      updated = true;
      return {
        ...order,
        status: "confirmed",
        transporter_id: q.transporter_id,
        accepted_fare: q.fare,
        updated_at: now,
        transport_quotes: order.transport_quotes.map((x) => ({
          ...x,
          status: x.id === quoteId ? "accepted" : "rejected",
        })),
        order_items: order.order_items.map((i) => ({
          ...i,
          status: i.status === "pending" ? "rejected" : i.status,
        })),
      };
    });
    return updated ? { error: null } : { error: { message: "Cannot confirm this order." } };
  }

  if (fn === "confirm_direct_order") {
    const orderId = String(args["_order_id"] ?? "");
    const now = new Date().toISOString();
    let updated = false;
    s.orders = s.orders.map((order) => {
      if (order.id !== orderId || order.status !== "aggregating") return order;
      const acceptedItems = order.order_items.filter((i) => i.status === "accepted");
      if (acceptedItems.length === 0) return order;
      updated = true;
      for (const item of acceptedItems) {
        s.crops = s.crops.map((c) => {
          if (c.id !== item.crop_id) return c;
          const remaining = Math.max(0, Number(c.quantity_kg) - Number(item.quantity_kg));
          return { ...c, quantity_kg: remaining, status: remaining <= 0 ? "sold" : c.status };
        });
      }
      return {
        ...order,
        status: "confirmed",
        updated_at: now,
        transport_quotes: order.transport_quotes.map((x) => ({ ...x, status: "rejected" })),
        order_items: order.order_items.map((i) => ({
          ...i,
          status: i.status === "pending" ? "rejected" : i.status,
        })),
      };
    });
    return updated ? { error: null } : { error: { message: "Cannot confirm order until a farmer accepts." } };
  }

  if (fn === "advance_shipment") {
    const orderId = String(args["_order_id"] ?? "");
    const status = String(args["_status"] ?? "");
    const allowed: Record<string, string[]> = {
      in_transit: ["confirmed"],
      arrived: ["in_transit"],
      delivered: ["arrived", "in_transit"],
      cancelled: ["aggregating"],
    };
    const prev = allowed[status];
    if (!prev) return { error: { message: "Invalid status." } };
    let updated = false;
    s.orders = s.orders.map((o) => {
      const directDeliveryAllowed =
        status === "delivered" && o.status === "confirmed" && !o.transporter_id;
      if (o.id !== orderId || (!prev.includes(o.status) && !directDeliveryAllowed)) return o;
      updated = true;
      return { ...o, status, updated_at: new Date().toISOString() };
    });
    return updated ? { error: null } : { error: { message: "Status change not allowed." } };
  }

  if (fn === "request_vehicle_transport") {
    const vehicleId = String(args["_vehicle_id"] ?? "");
    const marketId = String(args["_market_id"] ?? "");
    const vehicle = s.vehicles.find((v) => v.id === vehicleId);
    const market = s.markets.find((m) => m.id === marketId);
    if (!vehicle || !vehicle.available) {
      return { error: { message: "Selected vehicle is not available." } };
    }
    if (!market) {
      return { error: { message: "Selected market was not found." } };
    }
    const qty = Number(args["_quantity_kg"] ?? 0);
    if (!Number.isFinite(qty) || qty <= 0) {
      return { error: { message: "Quantity must be positive." } };
    }
    const nextNo = s.transportRequests.reduce((max, r) => Math.max(max, r.request_no), 0) + 1;
    const now = new Date().toISOString();
    s.transportRequests = [
      {
        id: `demo-tr-${crypto.randomUUID()}`,
        request_no: nextNo,
        farmer_id: s.me.userId || DEMO_FARMER_ID,
        crop_id: args["_crop_id"] ? String(args["_crop_id"]) : null,
        market_id: market.id,
        vehicle_id: vehicle.id,
        transporter_id: vehicle.transporter_id,
        crop_name: String(args["_crop_name"] ?? "").trim() || "Crop",
        quantity_kg: qty,
        pickup_location: String(args["_pickup_location"] ?? "").trim(),
        pickup_lat: typeof args["_pickup_lat"] === "number" ? args["_pickup_lat"] : null,
        pickup_lng: typeof args["_pickup_lng"] === "number" ? args["_pickup_lng"] : null,
        preferred_date: String(args["_preferred_date"] ?? new Date().toISOString().slice(0, 10)),
        estimated_distance_km: Math.max(0, Number(args["_estimated_distance_km"] ?? 0)),
        estimated_duration_min: Math.max(0, Math.round(Number(args["_estimated_duration_min"] ?? 0))),
        estimated_fare: Math.max(0, Math.round(Number(args["_estimated_fare"] ?? 0))),
        is_fare_estimated: true,
        note: args["_note"] ? String(args["_note"]).trim() || null : null,
        status: "pending",
        created_at: now,
        updated_at: now,
      },
      ...s.transportRequests,
    ];
    return { error: null };
  }

  if (fn === "respond_transport_request") {
    const reqId = String(args["_request_id"] ?? "");
    const accept = Boolean(args["_accept"]);
    const note = typeof args["_note"] === "string" && args["_note"].trim() ? args["_note"].trim() : null;
    let found = false;
    s.transportRequests = s.transportRequests.map((r) => {
      if (r.id !== reqId || r.status !== "pending") return r;
      found = true;
      return {
        ...r,
        status: accept ? "accepted" : "declined",
        note: note ?? r.note,
        updated_at: new Date().toISOString(),
      };
    });
    return found ? { error: null } : { error: { message: "Transport request cannot be updated." } };
  }

  if (fn === "advance_farmer_transport") {
    const reqId = String(args["_request_id"] ?? "");
    const status = String(args["_status"] ?? "");
    const allowedPrev: Record<string, string[]> = {
      in_transit: ["accepted"],
      delivered: ["accepted", "in_transit"],
      cancelled: ["pending", "accepted"],
    };
    const prevList = allowedPrev[status];
    if (!prevList) {
      return { error: { message: "Invalid transport status." } };
    }
    let found = false;
    s.transportRequests = s.transportRequests.map((r) => {
      if (r.id !== reqId || !prevList.includes(r.status)) return r;
      found = true;
      return { ...r, status, updated_at: new Date().toISOString() };
    });
    return found ? { error: null } : { error: { message: "Transport status change not allowed." } };
  }

  return { error: { message: `Action "${fn}" is not available in local demo mode.` } };
}
