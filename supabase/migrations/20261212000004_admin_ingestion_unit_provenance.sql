-- Central Official Market Price Ingestion, Admin Role, Unit Normalization & Audit Logs
-- Supports:
--   1. Admin-only official KRAMA Excel / official export ingestion
--   2. Central data.gov.in AGMARKNET API ingestion
--   3. Authorized ReMS feed ingestion (when credentials/approval exist)
-- Preserves original units/values (Quintal -> kg, Coconut per-1000 / per-piece -> INR/piece),
-- historical reporting dates, arrivals, and explicit rejection of invalid / unsold zero-modal lots.

ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'admin';

-- Prevent public self-onboarding as administrator
CREATE OR REPLACE FUNCTION public.complete_onboarding(
  _role app_role,
  _display_name text,
  _business text,
  _location text,
  _phone text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;
  IF _role::text = 'admin' THEN
    RAISE EXCEPTION 'Administrator role cannot be self-assigned through onboarding.';
  END IF;
  IF EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid()) THEN
    RAISE EXCEPTION 'role already chosen';
  END IF;
  INSERT INTO user_roles (user_id, role) VALUES (auth.uid(), _role);
  INSERT INTO profiles (id, display_name, business_name, location, phone)
  VALUES (auth.uid(), _display_name, _business, _location, _phone)
  ON CONFLICT (id) DO UPDATE
    SET display_name = EXCLUDED.display_name,
        business_name = EXCLUDED.business_name,
        location = EXCLUDED.location,
        phone = EXCLUDED.phone;
END $$;

ALTER TABLE public.market_prices
  ADD COLUMN IF NOT EXISTS original_unit text NOT NULL DEFAULT 'Rs/Quintal',
  ADD COLUMN IF NOT EXISTS original_min_price numeric,
  ADD COLUMN IF NOT EXISTS original_max_price numeric,
  ADD COLUMN IF NOT EXISTS original_modal_price numeric,
  ADD COLUMN IF NOT EXISTS arrivals_qty numeric,
  ADD COLUMN IF NOT EXISTS arrivals_unit text,
  ADD COLUMN IF NOT EXISTS reporting_type text NOT NULL DEFAULT 'official_api';

UPDATE public.market_prices
SET
  original_modal_price = COALESCE(original_modal_price, raw_modal_quintal, modal_price_per_kg * 100),
  original_min_price = COALESCE(original_min_price, CASE WHEN min_price_per_kg IS NOT NULL THEN min_price_per_kg * 100 ELSE NULL END),
  original_max_price = COALESCE(original_max_price, CASE WHEN max_price_per_kg IS NOT NULL THEN max_price_per_kg * 100 ELSE NULL END)
WHERE unit = 'INR/kg' AND original_modal_price IS NULL;

CREATE TABLE IF NOT EXISTS public.market_price_import_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  imported_by uuid,
  source text NOT NULL,
  dataset_id text NOT NULL,
  filename text,
  reporting_type text NOT NULL DEFAULT 'official_export',
  records_total integer NOT NULL DEFAULT 0,
  records_valid integer NOT NULL DEFAULT 0,
  records_rejected integer NOT NULL DEFAULT 0,
  rejected_reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
  latest_reporting_date date,
  imported_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.market_price_import_logs TO authenticated;
GRANT ALL ON public.market_price_import_logs TO service_role;

ALTER TABLE public.market_price_import_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admins read import logs" ON public.market_price_import_logs;
CREATE POLICY "admins read import logs"
  ON public.market_price_import_logs FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role::text = 'admin'
    )
  );

-- Update upsert RPC to persist original units, arrivals, reporting_type and reject <= 0 modal prices
CREATE OR REPLACE FUNCTION public.upsert_official_market_prices(_rows jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _r jsonb;
  _cnt integer := 0;
  _modal numeric;
  _min numeric;
  _max numeric;
  _arrivals numeric;
  _dt date;
BEGIN
  FOR _r IN SELECT * FROM jsonb_array_elements(coalesce(_rows, '[]'::jsonb)) LOOP
    _modal := nullif(_r->>'modal_price_per_kg', '')::numeric;
    _min := nullif(_r->>'min_price_per_kg', '')::numeric;
    _max := nullif(_r->>'max_price_per_kg', '')::numeric;
    _arrivals := nullif(_r->>'arrivals_qty', '')::numeric;
    _dt := nullif(_r->>'price_date', '')::date;

    -- Strictly reject zero/negative modal prices, missing dates, or negative arrivals
    IF _modal IS NULL OR _modal <= 0 OR _dt IS NULL THEN
      CONTINUE;
    END IF;
    IF _min IS NOT NULL AND _min < 0 THEN CONTINUE; END IF;
    IF _max IS NOT NULL AND _max < 0 THEN CONTINUE; END IF;
    IF _min IS NOT NULL AND _max IS NOT NULL AND _max < _min THEN CONTINUE; END IF;
    IF _arrivals IS NOT NULL AND _arrivals < 0 THEN CONTINUE; END IF;

    INSERT INTO public.market_prices (
      market_id, crop_name, commodity, variety, grade,
      state, district, market_name,
      price_per_kg, modal_price_per_kg, min_price_per_kg, max_price_per_kg,
      unit, raw_modal_quintal,
      original_unit, original_min_price, original_max_price, original_modal_price,
      arrivals_qty, arrivals_unit, reporting_type,
      price_date, source, dataset_id, source_url, is_demo, last_updated_at
    )
    VALUES (
      (_r->>'market_id')::uuid,
      trim(_r->>'crop_name'),
      coalesce(trim(_r->>'commodity'), ''),
      coalesce(trim(_r->>'variety'), ''),
      coalesce(trim(_r->>'grade'), ''),
      coalesce(nullif(trim(_r->>'state'), ''), 'Karnataka'),
      coalesce(trim(_r->>'district'), ''),
      coalesce(trim(_r->>'market_name'), ''),
      _modal,
      _modal,
      _min,
      _max,
      coalesce(nullif(trim(_r->>'unit'), ''), 'INR/kg'),
      nullif(_r->>'raw_modal_quintal', '')::numeric,
      coalesce(nullif(trim(_r->>'original_unit'), ''), 'Rs/Quintal'),
      nullif(_r->>'original_min_price', '')::numeric,
      nullif(_r->>'original_max_price', '')::numeric,
      nullif(_r->>'original_modal_price', '')::numeric,
      _arrivals,
      nullif(trim(_r->>'arrivals_unit'), ''),
      coalesce(nullif(trim(_r->>'reporting_type'), ''), 'official_api'),
      _dt,
      coalesce(nullif(trim(_r->>'source'), ''), 'AGMARKNET · data.gov.in'),
      nullif(trim(_r->>'dataset_id'), ''),
      nullif(trim(_r->>'source_url'), ''),
      false,
      coalesce((_r->>'last_updated_at')::timestamptz, now())
    )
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
      raw_modal_quintal = EXCLUDED.raw_modal_quintal,
      original_unit = EXCLUDED.original_unit,
      original_min_price = EXCLUDED.original_min_price,
      original_max_price = EXCLUDED.original_max_price,
      original_modal_price = EXCLUDED.original_modal_price,
      arrivals_qty = EXCLUDED.arrivals_qty,
      arrivals_unit = EXCLUDED.arrivals_unit,
      reporting_type = EXCLUDED.reporting_type,
      commodity = EXCLUDED.commodity,
      district = EXCLUDED.district,
      market_name = EXCLUDED.market_name,
      source = EXCLUDED.source,
      source_url = EXCLUDED.source_url,
      last_updated_at = EXCLUDED.last_updated_at;
    _cnt := _cnt + 1;
  END LOOP;
  RETURN _cnt;
END $$;

REVOKE EXECUTE ON FUNCTION public.upsert_official_market_prices(jsonb) FROM anon, public, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_official_market_prices(jsonb) TO service_role;

-- Update crop_reference_price to expose unit + original_unit + original_modal_price
DROP FUNCTION IF EXISTS public.crop_reference_price(text, text, uuid);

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
      AND p.price_date >= current_date - 7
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
    matched.price_date DESC,
    matched.source_rank ASC,
    matched.exact_crop DESC,
    CASE WHEN matched.market_type = 'apmc' THEN 0 ELSE 1 END ASC,
    matched.m_name ASC
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.crop_reference_price(text, text, uuid) TO authenticated;
