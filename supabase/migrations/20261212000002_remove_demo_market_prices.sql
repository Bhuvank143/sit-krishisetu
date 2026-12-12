-- Remove all hardcoded/sample/demo market prices and demo markets from the database.
-- KrishiSetu only serves genuine official AGMARKNET / data.gov.in market prices (is_demo = false).

DELETE FROM public.market_prices WHERE is_demo = true;
DELETE FROM public.markets WHERE is_demo = true;
