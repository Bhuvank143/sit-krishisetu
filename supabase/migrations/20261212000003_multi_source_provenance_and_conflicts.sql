-- Multi-source historical market price provenance & conflict preservation
-- 1. Preserve separate historical records per (market, crop, variety, grade, reporting_date, dataset_id/source)
-- 2. Never overwrite older dates or conflicting publisher values silently

ALTER TABLE public.market_prices
  ADD COLUMN IF NOT EXISTS unit text NOT NULL DEFAULT 'INR/kg',
  ADD COLUMN IF NOT EXISTS raw_modal_quintal numeric;

DROP INDEX IF EXISTS public.market_prices_dedup_idx;

CREATE UNIQUE INDEX IF NOT EXISTS market_prices_multi_source_dedup_idx
  ON public.market_prices (
    market_id,
    lower(crop_name),
    lower(coalesce(variety, '')),
    lower(coalesce(grade, '')),
    price_date,
    lower(coalesce(dataset_id, source)),
    is_demo
  );

CREATE INDEX IF NOT EXISTS market_prices_history_idx
  ON public.market_prices (market_id, lower(crop_name), price_date DESC)
  WHERE is_demo = false;

-- Update atomic upsert RPC so historical dates & distinct publishers never overwrite each other
CREATE OR REPLACE FUNCTION public.upsert_official_market_prices(_rows jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _r jsonb;
  _cnt integer := 0;
BEGIN
  FOR _r IN SELECT * FROM jsonb_array_elements(coalesce(_rows, '[]'::jsonb)) LOOP
    INSERT INTO public.market_prices (
      market_id, crop_name, commodity, variety, grade,
      state, district, market_name,
      price_per_kg, modal_price_per_kg, min_price_per_kg, max_price_per_kg,
      unit, raw_modal_quintal,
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
      (_r->>'modal_price_per_kg')::numeric,
      (_r->>'modal_price_per_kg')::numeric,
      nullif(_r->>'min_price_per_kg', '')::numeric,
      nullif(_r->>'max_price_per_kg', '')::numeric,
      coalesce(nullif(trim(_r->>'unit'), ''), 'INR/kg'),
      nullif(_r->>'raw_modal_quintal', '')::numeric,
      (_r->>'price_date')::date,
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
      raw_modal_quintal = EXCLUDED.raw_modal_quintal,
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

-- Update crop_reference_price to prefer primary AGMARKNET (data.gov.in) over secondary CEDA AGMARKNET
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
      p.source,
      p.source_url,
      p.price_date,
      p.is_demo,
      (lower(trim(p.crop_name)) = lower(trim(coalesce(_crop, '')))) AS exact_crop,
      (_preferred_market_id IS NOT NULL AND m.id = _preferred_market_id) AS preferred_match,
      CASE
        WHEN lower(coalesce(p.source, '')) LIKE '%data.gov.in%' THEN 0
        WHEN lower(coalesce(p.source, '')) LIKE '%agmarknet%' AND lower(coalesce(p.source, '')) NOT LIKE '%ceda%' THEN 1
        ELSE 2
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
