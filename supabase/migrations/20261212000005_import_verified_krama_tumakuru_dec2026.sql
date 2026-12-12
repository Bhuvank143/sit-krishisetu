-- Verified December 2026 KRAMA DateWiseReport Tumakuru Official Market Prices
-- Source: Government of Karnataka — Department of Agricultural Marketing / KSAMB
-- URL: https://krama.karnataka.gov.in/reports/DateWiseReport (Month: DECEMBER --2026)
-- Note: Preserves exact reporting dates (2026-12-01 to 2026-12-11), original units
-- (`Quintal` -> `/100` `INR/kg`, `Rs/1000 Numbers` -> `/1000` `INR/piece`), arrivals, and varieties.

WITH seed(slug, crop_name, commodity, variety, grade, price_date, arrivals_qty, arrivals_unit, min_orig, max_orig, modal_orig, unit, orig_unit, norm_divisor) AS (
  VALUES
    -- TIPTUR · Copra (COPRA & OTHER)
    ('apmc-tiptur', 'Copra', 'Copra', 'COPRA', 'AVERAGE', '2026-12-10'::date, 2560, 'Quintal', 28000, 30500, 29718, 'INR/kg', 'Quintal', 100),
    ('apmc-tiptur', 'Copra', 'Copra', 'COPRA', 'AVERAGE', '2026-12-07'::date, 1368, 'Quintal', 28000, 31000, 30600, 'INR/kg', 'Quintal', 100),
    ('apmc-tiptur', 'Copra', 'Copra', 'COPRA', 'AVERAGE', '2026-12-03'::date, 1235, 'Quintal', 27800, 30000, 28000, 'INR/kg', 'Quintal', 100),
    ('apmc-tiptur', 'Copra', 'Copra', 'OTHER', 'AVERAGE', '2026-12-09'::date, 638, 'Quintal', 11500, 17800, 17000, 'INR/kg', 'Quintal', 100),
    ('apmc-tiptur', 'Copra', 'Copra', 'OTHER', 'AVERAGE', '2026-12-08'::date, 580, 'Quintal', 7000, 28000, 17300, 'INR/kg', 'Quintal', 100),
    ('apmc-tiptur', 'Copra', 'Copra', 'OTHER', 'AVERAGE', '2026-12-07'::date, 1391, 'Quintal', 7500, 20000, 17800, 'INR/kg', 'Quintal', 100),
    ('apmc-tiptur', 'Copra', 'Copra', 'OTHER', 'AVERAGE', '2026-12-05'::date, 282, 'Quintal', 10800, 28000, 17250, 'INR/kg', 'Quintal', 100),
    ('apmc-tiptur', 'Copra', 'Copra', 'OTHER', 'AVERAGE', '2026-12-04'::date, 627, 'Quintal', 8400, 20000, 17000, 'INR/kg', 'Quintal', 100),
    ('apmc-tiptur', 'Copra', 'Copra', 'OTHER', 'AVERAGE', '2026-12-03'::date, 727, 'Quintal', 8500, 18000, 17000, 'INR/kg', 'Quintal', 100),
    ('apmc-tiptur', 'Copra', 'Copra', 'OTHER', 'AVERAGE', '2026-12-02'::date, 867, 'Quintal', 8400, 24900, 17600, 'INR/kg', 'Quintal', 100),
    ('apmc-tiptur', 'Copra', 'Copra', 'OTHER', 'AVERAGE', '2026-12-01'::date, 1104, 'Quintal', 9500, 18600, 17500, 'INR/kg', 'Quintal', 100),
    -- TIPTUR · Arecanut (RASHI)
    ('apmc-tiptur', 'Arecanut', 'Arecanut', 'RASHI', 'AVERAGE', '2026-12-09'::date, 12, 'Quintal', 41420, 41420, 41420, 'INR/kg', 'Quintal', 100),
    ('apmc-tiptur', 'Arecanut', 'Arecanut', 'RASHI', 'AVERAGE', '2026-12-05'::date, 2, 'Quintal', 40200, 41500, 41500, 'INR/kg', 'Quintal', 100),
    ('apmc-tiptur', 'Arecanut', 'Arecanut', 'RASHI', 'AVERAGE', '2026-12-02'::date, 9, 'Quintal', 38772, 38772, 38772, 'INR/kg', 'Quintal', 100),
    ('apmc-tiptur', 'Arecanut', 'Arecanut', 'RASHI', 'AVERAGE', '2026-12-01'::date, 46, 'Quintal', 42780, 43000, 43000, 'INR/kg', 'Quintal', 100),
    -- GUBBI · Ragi
    ('apmc-gubbi', 'Ragi', 'Ragi', 'LOCAL', 'MEDIUM', '2026-12-10'::date, 8, 'Quintal', 3500, 4000, 3500, 'INR/kg', 'Quintal', 100),
    ('apmc-gubbi', 'Ragi', 'Ragi', 'LOCAL', 'MEDIUM', '2026-12-09'::date, 12, 'Quintal', 3500, 4200, 3800, 'INR/kg', 'Quintal', 100),
    ('apmc-gubbi', 'Ragi', 'Ragi', 'MEDIUM', 'MEDIUM', '2026-12-08'::date, 38, 'Quintal', 3500, 4600, 4500, 'INR/kg', 'Quintal', 100),
    ('apmc-gubbi', 'Ragi', 'Ragi', 'LOCAL', 'MEDIUM', '2026-12-01'::date, 20, 'Quintal', 4200, 5000, 4800, 'INR/kg', 'Quintal', 100),
    -- GUBBI · Coconut (Per 1000) -> INR/piece (/1000)
    ('apmc-gubbi', 'Coconut', 'Coconut (Per 1000)', 'MEDIUM', 'MEDIUM', '2026-12-08'::date, 3800, 'Numbers', 2500, 4200, 2500, 'INR/piece', 'Rs/1000 Numbers', 1000),
    ('apmc-gubbi', 'Coconut', 'Coconut (Per 1000)', 'SMALL', 'MEDIUM', '2026-12-07'::date, 3000, 'Numbers', 2000, 3500, 2000, 'INR/piece', 'Rs/1000 Numbers', 1000),
    ('apmc-gubbi', 'Coconut', 'Coconut (Per 1000)', 'MEDIUM', 'MEDIUM', '2026-12-05'::date, 17400, 'Numbers', 3000, 4000, 3400, 'INR/piece', 'Rs/1000 Numbers', 1000),
    ('apmc-gubbi', 'Coconut', 'Coconut (Per 1000)', 'MEDIUM', 'MEDIUM', '2026-12-04'::date, 6800, 'Numbers', 3400, 4200, 3400, 'INR/piece', 'Rs/1000 Numbers', 1000),
    -- SIRA · Coconut (Per 1000) -> INR/piece (/1000)
    ('apmc-sira', 'Coconut', 'Coconut (Per 1000)', 'MEDIUM', 'AVERAGE', '2026-12-08'::date, 5679, 'Numbers', 23906, 23906, 23906, 'INR/piece', 'Rs/1000 Numbers', 1000),
    ('apmc-sira', 'Coconut', 'Coconut (Per 1000)', 'MEDIUM', 'AVERAGE', '2026-12-07'::date, 7000, 'Numbers', 25000, 28000, 26286, 'INR/piece', 'Rs/1000 Numbers', 1000),
    ('apmc-sira', 'Coconut', 'Coconut (Per 1000)', 'MEDIUM', 'AVERAGE', '2026-12-03'::date, 11276, 'Numbers', 20181, 24000, 22137, 'INR/piece', 'Rs/1000 Numbers', 1000),
    -- SIRA · Arecanut
    ('apmc-sira', 'Arecanut', 'Arecanut', 'OTHER', 'AVERAGE', '2026-12-08'::date, 428, 'Quintal', 24000, 41002, 27662, 'INR/kg', 'Quintal', 100),
    ('apmc-sira', 'Arecanut', 'Arecanut', 'OTHER', 'AVERAGE', '2026-12-07'::date, 970, 'Quintal', 20000, 40916, 25759, 'INR/kg', 'Quintal', 100),
    ('apmc-sira', 'Arecanut', 'Arecanut', 'OTHER', 'AVERAGE', '2026-12-04'::date, 165, 'Quintal', 24500, 24785, 24651, 'INR/kg', 'Quintal', 100),
    ('apmc-sira', 'Arecanut', 'Arecanut', 'OTHER', 'AVERAGE', '2026-12-03'::date, 378, 'Quintal', 10000, 38416, 21113, 'INR/kg', 'Quintal', 100),
    ('apmc-sira', 'Arecanut', 'Arecanut', 'OTHER', 'AVERAGE', '2026-12-02'::date, 100, 'Quintal', 24000, 26000, 25160, 'INR/kg', 'Quintal', 100),
    ('apmc-sira', 'Arecanut', 'Arecanut', 'OTHER', 'AVERAGE', '2026-12-01'::date, 74, 'Quintal', 12000, 31200, 24880, 'INR/kg', 'Quintal', 100),
    -- SIRA · Copra & Ragi
    ('apmc-sira', 'Copra', 'Copra', 'OTHER', 'AVERAGE', '2026-12-07'::date, 10, 'Quintal', 10700, 10700, 10700, 'INR/kg', 'Quintal', 100),
    ('apmc-sira', 'Copra', 'Copra', 'OTHER', 'AVERAGE', '2026-12-03'::date, 26, 'Quintal', 11000, 11000, 11000, 'INR/kg', 'Quintal', 100),
    ('apmc-sira', 'Ragi', 'Ragi', 'LOCAL', 'AVERAGE', '2026-12-09'::date, 12, 'Quintal', 3750, 3750, 3750, 'INR/kg', 'Quintal', 100),
    ('apmc-sira', 'Ragi', 'Ragi', 'LOCAL', 'AVERAGE', '2026-12-03'::date, 10, 'Quintal', 4200, 4200, 4200, 'INR/kg', 'Quintal', 100),
    -- MADHUGIRI · Arecanut & Copra
    ('apmc-madhugiri', 'Arecanut', 'Arecanut', 'OTHER', 'AVERAGE', '2026-12-11'::date, 112, 'Quintal', 23000, 25000, 24000, 'INR/kg', 'Quintal', 100),
    ('apmc-madhugiri', 'Arecanut', 'Arecanut', 'OTHER', 'AVERAGE', '2026-12-07'::date, 124, 'Quintal', 23500, 25000, 24000, 'INR/kg', 'Quintal', 100),
    ('apmc-madhugiri', 'Copra', 'Copra', 'OTHER', 'AVERAGE', '2026-12-07'::date, 15, 'Quintal', 9800, 11000, 10800, 'INR/kg', 'Quintal', 100),
    ('apmc-madhugiri', 'Copra', 'Copra', 'COPRA', 'AVERAGE', '2026-12-04'::date, 16, 'Quintal', 26500, 28000, 27500, 'INR/kg', 'Quintal', 100)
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
  CASE WHEN s.norm_divisor = 100 THEN s.modal_orig ELSE NULL END,
  s.orig_unit,
  s.min_orig,
  s.max_orig,
  s.modal_orig,
  s.arrivals_qty,
  s.arrivals_unit,
  'official_export',
  s.price_date,
  'KRAMA · Dept. of Agricultural Marketing, GoK',
  'krama-gok-datewise-export',
  'https://krama.karnataka.gov.in/reports/DateWiseReport',
  false,
  '2026-12-12T07:01:00Z'::timestamptz
FROM seed s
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

INSERT INTO public.market_price_import_logs (
  source, dataset_id, filename, reporting_type,
  records_total, records_valid, records_rejected,
  latest_reporting_date
)
VALUES (
  'KRAMA · Dept. of Agricultural Marketing, GoK',
  'krama-gok-datewise-export',
  'KRAMA_Tumakuru_Dec2026_DateWiseReport.xls',
  'official_export',
  40,
  40,
  0,
  '2026-12-11'::date
);
