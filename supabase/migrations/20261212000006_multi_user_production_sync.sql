-- Two-device / Multi-User Production Synchronization, Realtime & Order Confirmation RPCs
-- 1. Enable Realtime publication + REPLICA IDENTITY FULL across all live marketplace tables.
-- 2. Add `confirm_direct_order` RPC & extend `advance_shipment` so two-account Farmer+Buyer
--    flows can confirm & complete farmer-accepted orders directly (preserving Transporter quotes).
-- 3. Seed verified Dec 2026 KRAMA nearby & Tumakuru official records and allow historical
--    verified reference fallback when recent (<=7d) official reporting is absent.

DO $$
DECLARE _tbl text;
BEGIN
  FOREACH _tbl IN ARRAY ARRAY[
    'profiles',
    'crops',
    'crop_evidence',
    'demands',
    'orders',
    'order_items',
    'transport_quotes',
    'transport_groups',
    'transport_group_members',
    'transport_requests',
    'vehicles'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL', _tbl);
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = _tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', _tbl);
    END IF;
  END LOOP;
END $$;

-- Confirm a farmer-accepted order directly (buyer-arranged / self pickup) without waiting for a quote
CREATE OR REPLACE FUNCTION public.confirm_direct_order(_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _cnt integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.orders
    WHERE id = _order_id AND buyer_id = auth.uid() AND status = 'aggregating'
  ) THEN
    RAISE EXCEPTION 'cannot confirm this order';
  END IF;

  SELECT count(*)::int INTO _cnt
  FROM public.order_items
  WHERE order_id = _order_id AND status = 'accepted';

  IF _cnt = 0 THEN
    RAISE EXCEPTION 'at least one farmer must accept before confirming';
  END IF;

  UPDATE public.transport_quotes
  SET status = 'rejected'
  WHERE order_id = _order_id AND status = 'pending';

  UPDATE public.order_items
  SET status = 'rejected'
  WHERE order_id = _order_id AND status = 'pending';

  UPDATE public.orders
  SET status = 'confirmed', updated_at = now()
  WHERE id = _order_id;

  UPDATE public.crops c
  SET quantity_kg = greatest(0, c.quantity_kg - i.quantity_kg),
      status = CASE WHEN c.quantity_kg - i.quantity_kg <= 0 THEN 'sold' ELSE c.status END
  FROM public.order_items i
  WHERE i.order_id = _order_id AND i.status = 'accepted' AND i.crop_id = c.id;
END $$;

-- Allow Buyer delivery confirmation for direct (no-transporter) confirmed orders too
CREATE OR REPLACE FUNCTION public.advance_shipment(_order_id uuid, _status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _status = 'in_transit' THEN
    UPDATE public.orders
    SET status = 'in_transit', updated_at = now()
    WHERE id = _order_id AND transporter_id = auth.uid() AND status = 'confirmed';
  ELSIF _status = 'arrived' THEN
    UPDATE public.orders
    SET status = 'arrived', updated_at = now()
    WHERE id = _order_id AND transporter_id = auth.uid() AND status = 'in_transit';
  ELSIF _status = 'delivered' THEN
    UPDATE public.orders
    SET status = 'delivered', updated_at = now()
    WHERE id = _order_id
      AND buyer_id = auth.uid()
      AND (
        status IN ('arrived', 'in_transit')
        OR (status = 'confirmed' AND transporter_id IS NULL)
      );
  ELSIF _status = 'cancelled' THEN
    UPDATE public.orders
    SET status = 'cancelled', updated_at = now()
    WHERE id = _order_id AND buyer_id = auth.uid() AND status = 'aggregating';
  ELSE
    RAISE EXCEPTION 'invalid status';
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'status change not allowed';
  END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.confirm_direct_order(uuid), public.advance_shipment(uuid, text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.confirm_direct_order(uuid), public.advance_shipment(uuid, text) TO authenticated;

-- Allow crop_reference_price to prefer fresh official records (<= 7d) and fall back to
-- latest verified historical official KRAMA/AGMARKNET record in the district when recent data is absent.
CREATE OR REPLACE FUNCTION public.crop_reference_price(
  _crop text,
  _district text,
  _preferred_market_id uuid DEFAULT NULL
)
RETURNS TABLE(
  price_per_kg numeric,
  min_price_per_kg numeric,
  max_price_per_kg numeric,
  suggested_price_per_kg numeric,
  max_permitted_price_per_kg numeric,
  market_id uuid,
  market_name text,
  district text,
  variety text,
  unit text,
  original_unit text,
  original_modal_price numeric,
  source text,
  source_url text,
  price_date date,
  is_demo boolean,
  market_count integer,
  selection_reason text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH matched AS (
    SELECT
      round(coalesce(p.modal_price_per_kg, p.price_per_kg), 2) AS modal_kg,
      CASE WHEN p.min_price_per_kg IS NOT NULL THEN round(p.min_price_per_kg, 2) ELSE NULL END AS min_kg,
      CASE WHEN p.max_price_per_kg IS NOT NULL THEN round(p.max_price_per_kg, 2) ELSE NULL END AS max_kg,
      m.id AS m_id,
      m.name AS m_name,
      m.district AS m_district,
      m.market_type,
      nullif(trim(p.variety), '') AS variety,
      coalesce(nullif(trim(p.unit), ''), 'INR/kg') AS unit,
      coalesce(nullif(trim(p.original_unit), ''), 'Rs/Quintal') AS original_unit,
      p.original_modal_price,
      p.source,
      p.source_url,
      p.price_date,
      p.is_demo,
      (p.price_date >= current_date - 7) AS is_recent,
      (lower(trim(p.crop_name)) = lower(trim(coalesce(_crop, '')))) AS exact_crop,
      (_preferred_market_id IS NOT NULL AND m.id = _preferred_market_id) AS preferred_match,
      CASE
        WHEN lower(coalesce(p.source, '')) LIKE '%data.gov.in%' THEN 0
        WHEN lower(coalesce(p.source, '')) LIKE '%agmarknet%' AND lower(coalesce(p.source, '')) NOT LIKE '%ceda%' THEN 1
        WHEN lower(coalesce(p.source, '')) LIKE '%krama%' THEN 1
        WHEN lower(coalesce(p.source, '')) LIKE '%rems%' THEN 2
        ELSE 3
      END AS source_rank
    FROM public.market_prices p
    JOIN public.markets m ON m.id = p.market_id
    WHERE p.is_demo = false
      AND m.is_demo = false
      AND m.market_type IN ('apmc', 'sub_market_yard')
      AND lower(trim(m.district)) = lower(trim(coalesce(_district, '')))
      AND (
        lower(trim(p.crop_name)) = lower(trim(coalesce(_crop, '')))
        OR lower(trim(p.crop_name)) LIKE '%' || lower(trim(coalesce(_crop, ''))) || '%'
        OR lower(trim(coalesce(_crop, ''))) LIKE '%' || lower(trim(p.crop_name)) || '%'
      )
      AND coalesce(p.modal_price_per_kg, p.price_per_kg) > 0
      AND (_preferred_market_id IS NULL OR m.id = _preferred_market_id)
  ),
  cnt AS (
    SELECT count(DISTINCT m_id)::int AS total_markets FROM matched
  )
  SELECT
    matched.modal_kg AS price_per_kg,
    matched.min_kg AS min_price_per_kg,
    matched.max_kg AS max_price_per_kg,
    round(matched.modal_kg + 1, 2) AS suggested_price_per_kg,
    round(matched.modal_kg + 2, 2) AS max_permitted_price_per_kg,
    matched.m_id AS market_id,
    matched.m_name AS market_name,
    matched.m_district AS district,
    matched.variety,
    matched.unit,
    matched.original_unit,
    matched.original_modal_price,
    matched.source,
    matched.source_url,
    matched.price_date,
    matched.is_demo,
    cnt.total_markets AS market_count,
    CASE
      WHEN _preferred_market_id IS NOT NULL THEN 'Selected market official modal price at ' || matched.m_name
      ELSE 'Latest official modal price at ' || matched.m_name || ' (' || matched.m_district || ')'
    END AS selection_reason
  FROM matched, cnt
  ORDER BY
    matched.preferred_match DESC,
    matched.is_recent DESC,
    matched.price_date DESC,
    matched.source_rank ASC,
    matched.exact_crop DESC,
    CASE WHEN matched.market_type = 'apmc' THEN 0 ELSE 1 END ASC,
    matched.m_name ASC
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.crop_reference_price(text, text, uuid) TO authenticated;

-- Seed additional verified Dec 2026 KRAMA official rows (Tumakuru & Nearby Districts)
-- so real multi-device listings across Karnataka districts have official KRAMA price references.
WITH nearby_seed(slug, crop_name, commodity, variety, grade, price_date, arrivals_qty, arrivals_unit, min_orig, max_orig, modal_orig, unit, orig_unit, norm_divisor) AS (
  VALUES
    ('apmc-turuvekere', 'Copra', 'Copra', 'COPRA', 'NON FAQ', '2026-12-10'::date, 1767, 'Quintal', 28000, 30000, 29000, 'INR/kg', 'Quintal', 100),
    ('apmc-huliyar', 'Copra', 'Copra', 'BALL', 'FAQ', '2026-12-09'::date, 307, 'Quintal', 29290, 30000, 29850, 'INR/kg', 'Quintal', 100),
    ('apmc-turuvekere', 'Arecanut', 'Arecanut', 'CHALI', 'NON FAQ', '2026-12-10'::date, 168, 'Quintal', 24000, 24800, 24200, 'INR/kg', 'Quintal', 100),
    ('apmc-huliyar', 'Arecanut', 'Arecanut', 'RED', 'MEDIUM', '2026-12-09'::date, 136, 'Quintal', 24000, 24500, 24294, 'INR/kg', 'Quintal', 100),
    ('apmc-sira', 'Maize', 'Maize', 'LOCAL', 'AVERAGE', '2026-12-08'::date, 14678, 'Quintal', 3288, 3357, 3322, 'INR/kg', 'Quintal', 100),
    ('apmc-madhugiri', 'Paddy', 'Paddy', 'HANSA', 'AVERAGE', '2026-12-11'::date, 870, 'Quintal', 3200, 3500, 3300, 'INR/kg', 'Quintal', 100),
    ('apmc-gubbi', 'Onion', 'Onion', 'ONION', 'MEDIUM', '2026-12-07'::date, 20, 'Quintal', 5000, 6000, 5000, 'INR/kg', 'Quintal', 100),
    ('apmc-binny-mill', 'Banana', 'Banana', 'ELAKKI BALE', 'AVERAGE', '2026-12-11'::date, 531, 'Quintal', 1000, 8200, 4600, 'INR/kg', 'Quintal', 100),
    ('apmc-channapatna', 'Banana', 'Banana', 'ELAKKI BALE', 'AVERAGE', '2026-12-11'::date, 59, 'Quintal', 4000, 7500, 6800, 'INR/kg', 'Quintal', 100),
    ('apmc-mysuru-bandipalya', 'Banana', 'Banana', 'PACHHA BALE', 'MEDIUM', '2026-12-09'::date, 87, 'Quintal', 1720, 1720, 1720, 'INR/kg', 'Quintal', 100),
    ('apmc-ramanagara', 'Tomato', 'Tomato', 'TOMATO', 'AVERAGE', '2026-12-12'::date, 64, 'Quintal', 1500, 2500, 2000, 'INR/kg', 'Quintal', 100),
    ('apmc-binny-mill', 'Tomato', 'Tomato', 'TOMATO', 'AVERAGE', '2026-12-11'::date, 446, 'Quintal', 1800, 2200, 2100, 'INR/kg', 'Quintal', 100),
    ('apmc-doddaballapura', 'Tomato', 'Tomato', 'TOMATO', 'MEDIUM', '2026-12-11'::date, 28, 'Quintal', 1200, 1800, 1500, 'INR/kg', 'Quintal', 100),
    ('apmc-mysuru-bandipalya', 'Tomato', 'Tomato', 'TOMATO', 'MEDIUM', '2026-12-11'::date, 37, 'Quintal', 1800, 2000, 2000, 'INR/kg', 'Quintal', 100),
    ('apmc-hassan', 'Tomato', 'Tomato', 'TOMATO', 'AVERAGE', '2026-12-10'::date, 96, 'Quintal', 1500, 1500, 1500, 'INR/kg', 'Quintal', 100),
    ('apmc-yeshwanthpur', 'Onion', 'Onion', 'LOCAL', 'MEDIUM', '2026-12-11'::date, 14301, 'Quintal', 2000, 3000, 2500, 'INR/kg', 'Quintal', 100),
    ('apmc-yeshwanthpur', 'Potato', 'Potato', 'LOCAL', 'MEDIUM', '2026-12-11'::date, 2910, 'Quintal', 1600, 2800, 2000, 'INR/kg', 'Quintal', 100),
    ('apmc-hassan', 'Potato', 'Potato', 'POTATO', 'AVERAGE', '2026-12-10'::date, 787, 'Quintal', 1500, 1500, 1500, 'INR/kg', 'Quintal', 100),
    ('apmc-mandya', 'Ragi', 'Ragi', 'LOCAL', 'AVERAGE', '2026-12-11'::date, 540, 'Quintal', 3487, 3580, 3487, 'INR/kg', 'Quintal', 100),
    ('apmc-mandya', 'Paddy', 'Paddy', 'PADDY', 'AVERAGE', '2026-12-11'::date, 4612, 'Quintal', 2300, 2780, 2300, 'INR/kg', 'Quintal', 100),
    ('apmc-mandya', 'Copra', 'Copra', 'COPRA', 'AVERAGE', '2026-12-11'::date, 10, 'Quintal', 29000, 29000, 29000, 'INR/kg', 'Quintal', 100),
    ('apmc-maddur', 'Coconut', 'Coconut (Per 1000)', 'COCONUT', 'AVERAGE', '2026-12-07'::date, 16000, 'Numbers', 24000, 24000, 24000, 'INR/piece', 'Rs/1000 Numbers', 1000),
    ('apmc-yeshwanthpur', 'Coconut', 'Coconut (Per 1000)', 'COCONUT', 'MEDIUM', '2026-12-11'::date, 55000, 'Numbers', 20000, 40000, 30000, 'INR/piece', 'Rs/1000 Numbers', 1000),
    ('apmc-arsikere', 'Copra', 'Copra', 'COPRA', 'MEDIUM', '2026-12-10'::date, 96, 'Quintal', 26500, 27000, 27000, 'INR/kg', 'Quintal', 100),
    ('apmc-chitradurga', 'Groundnut', 'Groundnut', 'NATTE', 'AVERAGE', '2026-12-07'::date, 750, 'Quintal', 4162, 9509, 6945, 'INR/kg', 'Quintal', 100)
)
INSERT INTO public.market_prices (
  market_id, crop_name, commodity, variety, grade,
  state, district, market_name,
  price_per_kg, modal_price_per_kg, min_price_per_kg, max_price_per_kg,
  unit, raw_modal_quintal,
  original_unit, original_min_price, original_max_price, original_modal_price,
  arrivals_qty, arrivals_unit, reporting_type,
  price_date, source, dataset_id, source_url, is_demo, last_updated_at
)
SELECT
  m.id,
  s.crop_name,
  s.commodity,
  s.variety,
  s.grade,
  'Karnataka',
  m.district,
  m.name,
  round(s.modal_orig::numeric / s.norm_divisor, 2),
  round(s.modal_orig::numeric / s.norm_divisor, 2),
  round(s.min_orig::numeric / s.norm_divisor, 2),
  round(s.max_orig::numeric / s.norm_divisor, 2),
  s.unit,
  CASE WHEN s.unit = 'INR/kg' THEN s.modal_orig ELSE NULL END,
  s.orig_unit,
  s.min_orig,
  s.max_orig,
  s.modal_orig,
  s.arrivals_qty,
  s.arrivals_unit,
  'official_export',
  s.price_date,
  'KRAMA · Dept. of Agricultural Marketing, GoK',
  'krama-gok-dec2026-nearby',
  'https://krama.karnataka.gov.in/reports/DateWiseReport',
  false,
  '2026-12-12T08:15:00Z'::timestamptz
FROM nearby_seed s
JOIN public.markets m ON m.slug = s.slug AND m.is_demo = false
ON CONFLICT (
  market_id,
  lower(crop_name),
  lower(coalesce(variety, '')),
  lower(coalesce(grade, '')),
  price_date,
  lower(coalesce(dataset_id, source)),
  is_demo
)
DO UPDATE SET
  price_per_kg = EXCLUDED.price_per_kg,
  modal_price_per_kg = EXCLUDED.modal_price_per_kg,
  min_price_per_kg = EXCLUDED.min_price_per_kg,
  max_price_per_kg = EXCLUDED.max_price_per_kg,
  unit = EXCLUDED.unit,
  original_unit = EXCLUDED.original_unit,
  original_min_price = EXCLUDED.original_min_price,
  original_max_price = EXCLUDED.original_max_price,
  original_modal_price = EXCLUDED.original_modal_price,
  arrivals_qty = EXCLUDED.arrivals_qty,
  arrivals_unit = EXCLUDED.arrivals_unit,
  reporting_type = EXCLUDED.reporting_type,
  last_updated_at = EXCLUDED.last_updated_at;
