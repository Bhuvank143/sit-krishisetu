import type {
  Crop,
  Demand,
  Market,
  MarketPrice,
  Order,
  TransportGroup,
  TransportRequest,
  Vehicle,
} from "@/lib/data";
import type { Evidence } from "@/lib/evidence";
import { KARNATAKA_MARKETS_CATALOGUE } from "@/lib/karnataka-markets";
import type { Me } from "@/lib/session";

export type DemoProfileRow = {
  id: string;
  display_name: string;
  business_name: string | null;
  location: string | null;
  phone: string | null;
};

export const DEMO_FARMER_ID = "demo-farmer-001";
const DEMO_OTHER_FARMER_ID = "demo-farmer-002";

export const DEMO_BUYER_1 = "demo-buyer-001";
const DEMO_BUYER_2 = "demo-buyer-002";
const DEMO_BUYER_3 = "demo-buyer-003";
const DEMO_BUYER_4 = "demo-buyer-004";

export const DEMO_TRANSPORTER_1 = "demo-transporter-001";
const DEMO_TRANSPORTER_2 = "demo-transporter-002";
const DEMO_TRANSPORTER_3 = "demo-transporter-003";

export const DEMO_ADMIN_ID = "demo-admin-001";

export type DemoImportLog = {
  id: string;
  imported_by: string | null;
  source: string;
  dataset_id: string;
  filename: string | null;
  reporting_type: string;
  records_total: number;
  records_valid: number;
  records_rejected: number;
  rejected_reasons: Array<{ rowNumber: number; reason: string; rawMarket: string; rawCommodity: string }>;
  latest_reporting_date: string | null;
  imported_at: string;
};

function daysFromNow(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function isoDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString();
}

const SLUG_TO_LEGACY_DEMO_ID: Record<string, string> = {
  "apmc-mandya": "demo-mkt-001",
  "apmc-mysuru-bandipalya": "demo-mkt-002",
  "apmc-yeshwanthpur": "demo-mkt-003",
  "apmc-maddur": "demo-mkt-004",
  "apmc-hassan": "demo-mkt-006",
};

export type DemoState = {
  me: Me;
  profiles: Record<string, DemoProfileRow>;
  crops: Crop[];
  evidence: Evidence[];
  markets: Market[];
  marketPrices: MarketPrice[];
  officialMarketPrices: MarketPrice[];
  importLogs: DemoImportLog[];
  demands: Demand[];
  orders: Order[];
  vehicles: Vehicle[];
  transportGroups: TransportGroup[];
  transportRequests: TransportRequest[];
  /** Local object/data URLs keyed by storage_path for demo evidence previews. */
  evidenceUrls: Record<string, string>;
};

export function createDemoSeed(): DemoState {
  const profiles: Record<string, DemoProfileRow> = {
    [DEMO_FARMER_ID]: {
      id: DEMO_FARMER_ID,
      display_name: "Ramesh Gowda",
      business_name: "Cauvery Valley Farms",
      location: "Mandya",
      phone: "+91 98450 11223",
    },
    [DEMO_OTHER_FARMER_ID]: {
      id: DEMO_OTHER_FARMER_ID,
      display_name: "Lakshmi Narayana",
      business_name: "Arkavathi Organics",
      location: "Maddur",
      phone: "+91 98451 22334",
    },
    [DEMO_BUYER_1]: {
      id: DEMO_BUYER_1,
      display_name: "Ananya Hegde",
      business_name: "GreenBasket Supermarkets",
      location: "Bengaluru Urban",
      phone: "+91 99001 44556",
    },
    [DEMO_BUYER_2]: {
      id: DEMO_BUYER_2,
      display_name: "Vikram Shetty",
      business_name: "Malnad Grand Hotels & Catering",
      location: "Mysuru",
      phone: "+91 99002 55667",
    },
    [DEMO_BUYER_3]: {
      id: DEMO_BUYER_3,
      display_name: "Kavitha Nair",
      business_name: "Kaveri Fresh Wholesale",
      location: "Mandya",
      phone: "+91 99003 66778",
    },
    [DEMO_BUYER_4]: {
      id: DEMO_BUYER_4,
      display_name: "Suresh Pai",
      business_name: "Deccan Agro Processors",
      location: "Hassan",
      phone: "+91 99004 77889",
    },
    [DEMO_TRANSPORTER_1]: {
      id: DEMO_TRANSPORTER_1,
      display_name: "Mahesh Kumar",
      business_name: "Mahesh Agri Logistics",
      location: "Mandya",
      phone: "+91 98801 33445",
    },
    [DEMO_TRANSPORTER_2]: {
      id: DEMO_TRANSPORTER_2,
      display_name: "Basavaraj Patil",
      business_name: "Sahyadri Freight Carriers",
      location: "Mysuru",
      phone: "+91 98802 44556",
    },
    [DEMO_TRANSPORTER_3]: {
      id: DEMO_TRANSPORTER_3,
      display_name: "Imran Khan",
      business_name: "Nandi Hills Cargo",
      location: "Bengaluru Rural",
      phone: "+91 98803 55667",
    },
    [DEMO_ADMIN_ID]: {
      id: DEMO_ADMIN_ID,
      display_name: "Meenakshi Deshmukh",
      business_name: "KrishiSetu State Market Desk",
      location: "Bengaluru",
      phone: "+91 80 2225 4400",
    },
  };

  const farmerProfile = profiles[DEMO_FARMER_ID]!;
  const me: Me = {
    userId: DEMO_FARMER_ID,
    email: "ramesh.gowda@demo.krishisetu.local",
    avatarUrl: null,
    role: "farmer",
    profile: {
      display_name: farmerProfile.display_name,
      business_name: farmerProfile.business_name,
      location: farmerProfile.location,
      phone: farmerProfile.phone,
    },
  };

  const crops: Crop[] = [
    {
      id: "demo-crop-001",
      farmer_id: DEMO_FARMER_ID,
      name: "Yelakki Banana",
      quality: "Grade A",
      quantity_kg: 1200,
      price_per_kg: 41,
      location: "Maddur",
      district: "Mandya",
      available_from: daysFromNow(1),
      harvest_date: daysFromNow(-1),
      status: "listed",
      lat: 12.58,
      lng: 77.04,
      location_precision: "village",
      notes: "Naturally ripened Yelakki bunches, packed in ventilated crates.",
      reference_price_per_kg: null,
      reference_max_price_per_kg: null,
      reference_market_id: null,
      reference_market_name: null,
      reference_date: null,
      reference_source: null,
      reference_is_demo: null,
      created_at: isoDaysAgo(2),
    },
    {
      id: "demo-crop-002",
      farmer_id: DEMO_FARMER_ID,
      name: "Nati Tomato",
      quality: "Grade A",
      quantity_kg: 850,
      price_per_kg: 25,
      location: "Pandavapura",
      district: "Mandya",
      available_from: daysFromNow(0),
      harvest_date: daysFromNow(-1),
      status: "listed",
      lat: 12.5,
      lng: 76.67,
      location_precision: "village",
      notes: "Firm red harvest, sorted by size.",
      reference_price_per_kg: null,
      reference_max_price_per_kg: null,
      reference_market_id: null,
      reference_market_name: null,
      reference_date: null,
      reference_source: null,
      reference_is_demo: null,
      created_at: isoDaysAgo(4),
    },
    {
      id: "demo-crop-003",
      farmer_id: DEMO_FARMER_ID,
      name: "Tender Coconut",
      quality: "Export quality",
      quantity_kg: 2000,
      price_per_kg: 30,
      location: "Maddur",
      district: "Mandya",
      available_from: daysFromNow(2),
      harvest_date: null,
      status: "listed",
      lat: 12.58,
      lng: 77.04,
      location_precision: "farm_approx",
      notes: "High water content green nuts from Maddur belt.",
      reference_price_per_kg: null,
      reference_max_price_per_kg: null,
      reference_market_id: null,
      reference_market_name: null,
      reference_date: null,
      reference_source: null,
      reference_is_demo: null,
      created_at: isoDaysAgo(6),
    },
    {
      id: "demo-crop-004",
      farmer_id: DEMO_FARMER_ID,
      name: "Red Onion",
      quality: "Grade B",
      quantity_kg: 600,
      price_per_kg: 26,
      location: "Mandya",
      district: "Mandya",
      available_from: daysFromNow(5),
      harvest_date: daysFromNow(-3),
      status: "withdrawn",
      lat: 12.52,
      lng: 76.89,
      location_precision: "district",
      notes: "Cured dry bulbs ready for bagging.",
      reference_price_per_kg: null,
      reference_max_price_per_kg: null,
      reference_market_id: null,
      reference_market_name: null,
      reference_date: null,
      reference_source: null,
      reference_is_demo: null,
      created_at: isoDaysAgo(9),
    },
    {
      id: "demo-crop-005",
      farmer_id: DEMO_OTHER_FARMER_ID,
      name: "Yelakki Banana",
      quality: "Grade A",
      quantity_kg: 600,
      price_per_kg: 42,
      location: "Channapatna",
      district: "Ramanagara",
      available_from: daysFromNow(1),
      harvest_date: daysFromNow(0),
      status: "listed",
      lat: 12.65,
      lng: 77.21,
      location_precision: "village",
      notes: null,
      reference_price_per_kg: null,
      reference_max_price_per_kg: null,
      reference_market_id: null,
      reference_market_name: null,
      reference_date: null,
      reference_source: null,
      reference_is_demo: null,
      created_at: isoDaysAgo(3),
    },
  ];

  // Build all 65 verified individual Karnataka markets (is_demo = false)
  const markets: Market[] = KARNATAKA_MARKETS_CATALOGUE.map((m) => ({
    id: SLUG_TO_LEGACY_DEMO_ID[m.slug] ?? m.slug,
    slug: m.slug,
    name: m.name,
    district: m.district,
    taluk: m.taluk,
    state: m.state,
    market_type: m.market_type,
    address: m.address,
    lat: m.lat,
    lng: m.lng,
    phone: m.phone,
    website: m.website,
    photo_url: null,
    rating: null,
    rating_count: null,
    rating_source: null,
    demand_note: m.demand_note,
    agmarknet_aliases: m.agmarknetAliases,
    is_demo: false,
    created_at: isoDaysAgo(30),
  }));

  // No hardcoded/sample/demo market prices — only genuine official AGMARKNET records are used.
  const marketPrices: MarketPrice[] = [];

  const demands: Demand[] = [
    {
      id: "demo-demand-001",
      buyer_id: DEMO_BUYER_1,
      crop_name: "Yelakki Banana",
      quantity_kg: 900,
      target_price_per_kg: 48,
      delivery_location: "Bengaluru Urban",
      needed_by: daysFromNow(3),
      status: "open",
      created_at: isoDaysAgo(1),
    },
    {
      id: "demo-demand-002",
      buyer_id: DEMO_BUYER_2,
      crop_name: "Nati Tomato",
      quantity_kg: 600,
      target_price_per_kg: 29,
      delivery_location: "Mysuru",
      needed_by: daysFromNow(2),
      status: "open",
      created_at: isoDaysAgo(2),
    },
    {
      id: "demo-demand-003",
      buyer_id: DEMO_BUYER_3,
      crop_name: "Tender Coconut",
      quantity_kg: 1500,
      target_price_per_kg: 34,
      delivery_location: "Mandya",
      needed_by: daysFromNow(4),
      status: "open",
      created_at: isoDaysAgo(2),
    },
    {
      id: "demo-demand-004",
      buyer_id: DEMO_BUYER_4,
      crop_name: "Banana",
      quantity_kg: 1100,
      target_price_per_kg: 45,
      delivery_location: "Hassan",
      needed_by: daysFromNow(6),
      status: "open",
      created_at: isoDaysAgo(3),
    },
    {
      id: "demo-demand-005",
      buyer_id: DEMO_BUYER_1,
      crop_name: "Potato",
      quantity_kg: 800,
      target_price_per_kg: 25,
      delivery_location: "Bengaluru Urban",
      needed_by: null,
      status: "open",
      created_at: isoDaysAgo(4),
    },
  ];

  const vehicles: Vehicle[] = [
    {
      id: "demo-veh-001",
      transporter_id: DEMO_TRANSPORTER_1,
      vehicle_type: "Tata Ace Gold",
      registration: "KA 11 AB 4821",
      capacity_kg: 1200,
      rate_per_km: 19,
      available: true,
      base_location: "Mandya",
      base_district: "Mandya",
      base_lat: 12.5218,
      base_lng: 76.8951,
      created_at: isoDaysAgo(15),
    },
    {
      id: "demo-veh-002",
      transporter_id: DEMO_TRANSPORTER_1,
      vehicle_type: "Mahindra Bolero Pik-Up",
      registration: "KA 11 CD 7710",
      capacity_kg: 1700,
      rate_per_km: 23,
      available: true,
      base_location: "Maddur",
      base_district: "Mandya",
      base_lat: 12.5844,
      base_lng: 77.0439,
      created_at: isoDaysAgo(12),
    },
    {
      id: "demo-veh-003",
      transporter_id: DEMO_TRANSPORTER_2,
      vehicle_type: "Ashok Leyland Dost+",
      registration: "KA 09 MN 3094",
      capacity_kg: 1500,
      rate_per_km: 22,
      available: true,
      base_location: "Mysuru",
      base_district: "Mysuru",
      base_lat: 12.2958,
      base_lng: 76.6394,
      created_at: isoDaysAgo(10),
    },
    {
      id: "demo-veh-004",
      transporter_id: DEMO_TRANSPORTER_3,
      vehicle_type: "Eicher Pro 2049 (14ft)",
      registration: "KA 40 EF 9120",
      capacity_kg: 3500,
      rate_per_km: 31,
      available: true,
      base_location: "Ramanagara",
      base_district: "Ramanagara",
      base_lat: 12.715,
      base_lng: 77.2813,
      created_at: isoDaysAgo(8),
    },
  ];

  const orders: Order[] = [
    {
      id: "demo-order-001",
      order_no: 42,
      buyer_id: DEMO_BUYER_1,
      demand_id: "demo-demand-001",
      crop_name: "Yelakki Banana",
      delivery_location: "Electronic City, Bengaluru",
      status: "aggregating",
      transporter_id: null,
      accepted_fare: null,
      created_at: isoDaysAgo(1),
      updated_at: isoDaysAgo(0),
      order_items: [
        {
          id: "demo-oi-001",
          order_id: "demo-order-001",
          crop_id: "demo-crop-001",
          farmer_id: DEMO_FARMER_ID,
          quantity_kg: 500,
          price_per_kg: 41,
          status: "pending",
          created_at: isoDaysAgo(1),
          crops: { name: "Yelakki Banana", location: "Maddur" },
        },
        {
          id: "demo-oi-002",
          order_id: "demo-order-001",
          crop_id: "demo-crop-005",
          farmer_id: DEMO_OTHER_FARMER_ID,
          quantity_kg: 400,
          price_per_kg: 42,
          status: "accepted",
          created_at: isoDaysAgo(1),
          crops: { name: "Yelakki Banana", location: "Channapatna" },
        },
      ],
      transport_quotes: [
        {
          id: "demo-tq-001",
          order_id: "demo-order-001",
          transporter_id: DEMO_TRANSPORTER_1,
          vehicle_id: "demo-veh-002",
          fare: 2650,
          note: "Morning pickup from Maddur & Channapatna.",
          status: "pending",
          created_at: isoDaysAgo(0),
        },
      ],
    },
    {
      id: "demo-order-002",
      order_no: 39,
      buyer_id: DEMO_BUYER_2,
      demand_id: "demo-demand-002",
      crop_name: "Nati Tomato",
      delivery_location: "Bandipalya, Mysuru",
      status: "in_transit",
      transporter_id: DEMO_TRANSPORTER_2,
      accepted_fare: 2400,
      created_at: isoDaysAgo(3),
      updated_at: isoDaysAgo(1),
      order_items: [
        {
          id: "demo-oi-003",
          order_id: "demo-order-002",
          crop_id: "demo-crop-002",
          farmer_id: DEMO_FARMER_ID,
          quantity_kg: 450,
          price_per_kg: 25,
          status: "accepted",
          created_at: isoDaysAgo(3),
          crops: { name: "Nati Tomato", location: "Pandavapura" },
        },
        {
          id: "demo-oi-004",
          order_id: "demo-order-002",
          crop_id: "demo-crop-005",
          farmer_id: DEMO_OTHER_FARMER_ID,
          quantity_kg: 350,
          price_per_kg: 26,
          status: "accepted",
          created_at: isoDaysAgo(3),
          crops: { name: "Nati Tomato", location: "Maddur" },
        },
      ],
      transport_quotes: [
        {
          id: "demo-tq-002",
          order_id: "demo-order-002",
          transporter_id: DEMO_TRANSPORTER_2,
          vehicle_id: "demo-veh-003",
          fare: 2400,
          note: "Insulated crates loaded.",
          status: "accepted",
          created_at: isoDaysAgo(2),
        },
      ],
    },
    {
      id: "demo-order-003",
      order_no: 34,
      buyer_id: DEMO_BUYER_3,
      demand_id: "demo-demand-003",
      crop_name: "Tender Coconut",
      delivery_location: "Mandya Town",
      status: "delivered",
      transporter_id: DEMO_TRANSPORTER_1,
      accepted_fare: 950,
      created_at: isoDaysAgo(8),
      updated_at: isoDaysAgo(6),
      order_items: [
        {
          id: "demo-oi-005",
          order_id: "demo-order-003",
          crop_id: "demo-crop-003",
          farmer_id: DEMO_FARMER_ID,
          quantity_kg: 800,
          price_per_kg: 30,
          status: "accepted",
          created_at: isoDaysAgo(8),
          crops: { name: "Tender Coconut", location: "Maddur" },
        },
      ],
      transport_quotes: [
        {
          id: "demo-tq-003",
          order_id: "demo-order-003",
          transporter_id: DEMO_TRANSPORTER_1,
          vehicle_id: "demo-veh-001",
          fare: 950,
          note: "Delivered on schedule.",
          status: "accepted",
          created_at: isoDaysAgo(7),
        },
      ],
    },
  ];

  const transportGroups: TransportGroup[] = [
    {
      id: "demo-tg-001",
      creator_id: DEMO_FARMER_ID,
      crop_name: "Yelakki Banana",
      destination_market_id: "demo-mkt-003",
      departure_date: daysFromNow(2),
      distance_km: 88,
      rate_per_km: 23,
      total_cost: 2024,
      vehicle_type: "Mahindra Bolero Pik-Up",
      vehicle_capacity_kg: 1700,
      pickup_label: "Maddur",
      pickup_district: "Mandya",
      pickup_lat: 12.58,
      pickup_lng: 77.04,
      allocation_method: "weight",
      status: "open",
      is_demo: true,
      created_at: isoDaysAgo(1),
      transport_group_members: [
        {
          id: "demo-tgm-001",
          group_id: "demo-tg-001",
          farmer_id: DEMO_FARMER_ID,
          pickup_location: "Maddur",
          quantity_kg: 600,
          confirmed: true,
          demo_label: null,
          created_at: isoDaysAgo(1),
        },
        {
          id: "demo-tgm-002",
          group_id: "demo-tg-001",
          farmer_id: DEMO_OTHER_FARMER_ID,
          pickup_location: "Channapatna",
          quantity_kg: 450,
          confirmed: true,
          demo_label: null,
          created_at: isoDaysAgo(1),
        },
      ],
    },
  ];

  const transportRequests: TransportRequest[] = [
    {
      id: "demo-tr-001",
      request_no: 1,
      farmer_id: DEMO_FARMER_ID,
      crop_id: "demo-crop-001",
      market_id: "demo-mkt-002",
      vehicle_id: "demo-veh-001",
      transporter_id: DEMO_TRANSPORTER_1,
      crop_name: "Yelakki Banana",
      quantity_kg: 800,
      pickup_location: "Maddur, Mandya",
      pickup_lat: 12.58,
      pickup_lng: 77.04,
      preferred_date: daysFromNow(1),
      estimated_distance_km: 72.4,
      estimated_duration_min: 103,
      estimated_fare: 1376,
      is_fare_estimated: true,
      note: "Morning 6 AM farm gate pickup",
      status: "accepted",
      created_at: isoDaysAgo(1),
      updated_at: isoDaysAgo(0),
    },
    {
      id: "demo-tr-002",
      request_no: 2,
      farmer_id: DEMO_OTHER_FARMER_ID,
      crop_id: "demo-crop-005",
      market_id: "demo-mkt-003",
      vehicle_id: "demo-veh-002",
      transporter_id: DEMO_TRANSPORTER_1,
      crop_name: "Yelakki Banana",
      quantity_kg: 600,
      pickup_location: "Channapatna, Ramanagara",
      pickup_lat: 12.65,
      pickup_lng: 77.21,
      preferred_date: daysFromNow(2),
      estimated_distance_km: 64.5,
      estimated_duration_min: 92,
      estimated_fare: 1484,
      is_fare_estimated: true,
      note: "Crates packed and ready near highway",
      status: "pending",
      created_at: isoDaysAgo(0),
      updated_at: isoDaysAgo(0),
    },
  ];

  return {
    me,
    profiles,
    crops,
    evidence: [],
    markets,
    marketPrices,
    officialMarketPrices: [],
    importLogs: [],
    demands,
    orders,
    vehicles,
    transportGroups,
    transportRequests,
    evidenceUrls: {},
  };
}
