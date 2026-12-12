CREATE TABLE public.markets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  district text NOT NULL,
  market_type text NOT NULL DEFAULT 'apmc',
  address text NOT NULL DEFAULT '',
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  phone text,
  website text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.markets TO authenticated;
GRANT ALL ON public.markets TO service_role;
ALTER TABLE public.markets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "markets readable" ON public.markets FOR SELECT TO authenticated USING (true);

CREATE TABLE public.market_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  market_id uuid NOT NULL REFERENCES public.markets(id) ON DELETE CASCADE,
  crop_name text NOT NULL,
  price_per_kg numeric NOT NULL,
  source text NOT NULL DEFAULT 'Indicative seed data',
  price_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.market_prices TO authenticated;
GRANT ALL ON public.market_prices TO service_role;
ALTER TABLE public.market_prices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "market prices readable" ON public.market_prices FOR SELECT TO authenticated USING (true);

INSERT INTO public.markets (name, district, market_type, address, lat, lng) VALUES
  ('APMC Yard Yeshwanthpur', 'Bengaluru Urban', 'apmc', 'Yeshwanthpur, Bengaluru, Karnataka', 13.0280, 77.5408),
  ('APMC Market Kolar', 'Kolar', 'apmc', 'Kolar, Karnataka', 13.1358, 78.1292),
  ('APMC Bandipalya Mysuru', 'Mysuru', 'apmc', 'Bandipalya, Mysuru, Karnataka', 12.2460, 76.6390),
  ('APMC Amargol Hubballi', 'Dharwad', 'apmc', 'Amargol, Hubballi, Karnataka', 15.3900, 75.1100),
  ('APMC Belagavi', 'Belagavi', 'apmc', 'Belagavi, Karnataka', 15.8497, 74.4977),
  ('APMC Mangaluru', 'Dakshina Kannada', 'apmc', 'Mangaluru, Karnataka', 12.9141, 74.8560),
  ('APMC Tumakuru', 'Tumakuru', 'apmc', 'Tumakuru, Karnataka', 13.3392, 77.1130),
  ('APMC Shivamogga', 'Shivamogga', 'apmc', 'Shivamogga, Karnataka', 13.9299, 75.5681),
  ('APMC Davangere', 'Davangere', 'apmc', 'Davangere, Karnataka', 14.4644, 75.9218),
  ('APMC Hassan', 'Hassan', 'apmc', 'Hassan, Karnataka', 13.0072, 76.0962),
  ('APMC Mandya', 'Mandya', 'apmc', 'Mandya, Karnataka', 12.5218, 76.8951),
  ('APMC Chitradurga', 'Chitradurga', 'apmc', 'Chitradurga, Karnataka', 14.2226, 76.3980),
  ('APMC Ballari', 'Ballari', 'apmc', 'Ballari, Karnataka', 15.1394, 76.9214),
  ('APMC Kalaburagi', 'Kalaburagi', 'apmc', 'Kalaburagi, Karnataka', 17.3297, 76.8343),
  ('APMC Vijayapura', 'Vijayapura', 'apmc', 'Vijayapura, Karnataka', 16.8302, 75.7100),
  ('APMC Raichur', 'Raichur', 'apmc', 'Raichur, Karnataka', 16.2076, 77.3463);

INSERT INTO public.market_prices (market_id, crop_name, price_per_kg, source, price_date)
SELECT mk.id, p.crop_name, p.price, 'Indicative seed data', CURRENT_DATE
FROM public.markets mk
JOIN (VALUES
  ('APMC Yard Yeshwanthpur', 'Tomato', 26), ('APMC Yard Yeshwanthpur', 'Onion', 32), ('APMC Yard Yeshwanthpur', 'Banana', 30),
  ('APMC Market Kolar', 'Tomato', 22), ('APMC Market Kolar', 'Potato', 24), ('APMC Market Kolar', 'Onion', 28),
  ('APMC Bandipalya Mysuru', 'Banana', 32), ('APMC Bandipalya Mysuru', 'Coconut', 38), ('APMC Bandipalya Mysuru', 'Tomato', 24),
  ('APMC Amargol Hubballi', 'Onion', 30), ('APMC Amargol Hubballi', 'Potato', 22), ('APMC Amargol Hubballi', 'Cotton', 62),
  ('APMC Belagavi', 'Sugarcane', 3), ('APMC Belagavi', 'Onion', 27), ('APMC Belagavi', 'Potato', 21),
  ('APMC Mangaluru', 'Coconut', 42), ('APMC Mangaluru', 'Banana', 34), ('APMC Mangaluru', 'Arecanut', 310),
  ('APMC Tumakuru', 'Coconut', 36), ('APMC Tumakuru', 'Tomato', 21), ('APMC Tumakuru', 'Ragi', 34),
  ('APMC Shivamogga', 'Arecanut', 298), ('APMC Shivamogga', 'Banana', 29), ('APMC Shivamogga', 'Coconut', 37),
  ('APMC Davangere', 'Maize', 22), ('APMC Davangere', 'Onion', 29), ('APMC Davangere', 'Tomato', 23),
  ('APMC Hassan', 'Potato', 23), ('APMC Hassan', 'Coconut', 39), ('APMC Hassan', 'Tomato', 25),
  ('APMC Mandya', 'Sugarcane', 3), ('APMC Mandya', 'Banana', 31), ('APMC Mandya', 'Tomato', 23),
  ('APMC Chitradurga', 'Onion', 26), ('APMC Chitradurga', 'Groundnut', 58), ('APMC Chitradurga', 'Tomato', 20),
  ('APMC Ballari', 'Onion', 31), ('APMC Ballari', 'Tomato', 22), ('APMC Ballari', 'Chilli', 145),
  ('APMC Kalaburagi', 'Tur Dal', 96), ('APMC Kalaburagi', 'Onion', 28), ('APMC Kalaburagi', 'Jowar', 30),
  ('APMC Vijayapura', 'Grapes', 55), ('APMC Vijayapura', 'Onion', 27), ('APMC Vijayapura', 'Tomato', 21),
  ('APMC Raichur', 'Paddy', 22), ('APMC Raichur', 'Cotton', 60), ('APMC Raichur', 'Onion', 25)
) AS p(market_name, crop_name, price) ON p.market_name = mk.name;