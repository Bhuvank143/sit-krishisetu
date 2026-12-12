# KrishiSetu

KrishiSetu connects **farmers**, **buyers**, and **transporters** on one marketplace — from listing harvests and checking market prices to grouping shipments and tracking deliveries.

## Quick Start (Local Demo Mode)

You can run KrishiSetu locally without connecting to Supabase or Google Maps by enabling **Local Development Demo Mode**. This mode uses an in-memory mock data adapter for the Farmer Module (farmer profile, crop listings, markets & market prices, buyer demands, orders, transport providers, and vehicles) and bypasses authentication on Farmer routes.

### Security & Production Safeguards
- Demo mode is **strictly restricted to local development** (`import.meta.env.DEV === true` and `NODE_ENV !== "production"`).
- It **never activates in production builds** (`vite build`), even if `VITE_LOCAL_DEMO=true` is set in the environment.

### Running Locally
1. Install dependencies:
   ```sh
   npm install
   ```
2. Create `.env.local` in the project root (see `.env.example`):
   ```env
   VITE_LOCAL_DEMO=true
   GROQ_API_KEY=your_groq_api_key_optional_in_demo
   ```
3. Start the dev server:
   ```sh
   npm run dev
   ```
4. Open `http://localhost:8080/farmer` (or click **Open Farmer Demo** on `http://localhost:8080/`).
   - `/farmer` — Farmer Dashboard
   - `/farmer/crops` — My Crops (add, withdraw/relist, manage photo/video evidence)
   - `/farmer/markets` — Markets & Open Buyer Demand
   - `/farmer/orders` — Orders & Transport
   - `/farmer/advisor` — AI Crop Advisor (zero-waste utilization plans)
   - `/profile` — Farmer Profile

## Independent Supabase Backend Setup

When disabling demo mode (`VITE_LOCAL_DEMO=false`), connect your own Supabase project:

1. **Environment variables** (in `.env.local` or deployment environment):
   - `VITE_SUPABASE_URL` & `SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` & `SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-side only)
   - Optional: `DATABASE_URL` for Drizzle (`npx drizzle-kit`)
2. **Apply SQL migrations** from `supabase/migrations/` (in order `0000` → `0004`) via Supabase CLI (`supabase link --project-ref <ref>` then `supabase db push`) or the Supabase SQL Editor. These set up:
   - Core tables (`profiles`, `user_roles`, `crops`, `demands`, `vehicles`, `orders`, `order_items`, `transport_quotes`, `markets`, `market_prices`, `crop_evidence`, `transport_groups`, `transport_group_members`)
   - RLS policies & `SECURITY DEFINER` RPCs
   - Private `crop-evidence` storage bucket & storage policies
   - `supabase_realtime` publication
3. **Authentication**:
   - Email/password auth works out of the box.
   - If enabling Google OAuth in Supabase Auth, configure your Google OAuth Client ID/Secret in Supabase Dashboard → Authentication → Providers → Google, and add `<your-origin>/auth` to Redirect URLs.

## Groq AI Integration

The AI Crop Advisor uses Groq (`src/lib/groq.server.ts`) on the server:
- Set `GROQ_API_KEY` (server-only, never prefix with `VITE_`).
- Optional: set `GROQ_MODEL` (defaults to `openai/gpt-oss-20b`).

## Google Maps Integration (Pending)

Google Maps setup is currently paused. Without Google Maps keys, the app uses schematic interactive SVG maps in `MarketMap` and `SupplyMap` and straight-line distance fallbacks where applicable.

To enable full Google Maps later:
1. Enable **Maps JavaScript API**, **Geocoding API**, **Routes API**, and **Places API (New)** in Google Cloud.
2. Set `VITE_GOOGLE_MAPS_API_KEY` (browser key) and `GOOGLE_MAPS_API_KEY` (server key) in `.env.local` / production secrets.
