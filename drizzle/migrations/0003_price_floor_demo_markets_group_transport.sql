-- 1. Data status flags on markets and prices
ALTER TABLE public.markets
  ADD COLUMN is_demo boolean NOT NULL DEFAULT false,
  ADD COLUMN rating numeric,
  ADD COLUMN rating_count integer,
  ADD COLUMN rating_source text,
  ADD COLUMN demand_note text;
ALTER TABLE public.market_prices ADD COLUMN is_demo boolean NOT NULL DEFAULT true;
UPDATE public.market_prices SET is_demo = true WHERE source = 'Indicative seed data';

-- 2. Reference price on each listing
ALTER TABLE public.crops
  ADD COLUMN reference_price_per_kg numeric,
  ADD COLUMN reference_source text,
  ADD COLUMN reference_date date,
  ADD COLUMN reference_is_demo boolean;

-- Official reference for a crop in a district: APMC prices recorded for that district only.
CREATE OR REPLACE FUNCTION public.crop_reference_price(_crop text, _district text)
RETURNS TABLE(price_per_kg numeric, source text, price_date date, is_demo boolean, market_count integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT round(avg(p.price_per_kg), 2), min(p.source), max(p.price_date), bool_or(p.is_demo), count(*)::int
  FROM market_prices p JOIN markets m ON m.id = p.market_id
  WHERE m.market_type = 'apmc' AND lower(m.district) = lower(trim(coalesce(_district,'')))
    AND lower(p.crop_name) = lower(trim(coalesce(_crop,'')))
  HAVING count(*) > 0
$$;
GRANT EXECUTE ON FUNCTION public.crop_reference_price(text, text) TO authenticated;

-- Maximum markup a farmer may add above the reference (0.5 = +50%).
CREATE OR REPLACE FUNCTION public.price_max_markup() RETURNS numeric LANGUAGE sql IMMUTABLE AS $$ SELECT 0.5::numeric $$;
GRANT EXECUTE ON FUNCTION public.price_max_markup() TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_crop_price_floor()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM crop_reference_price(NEW.name, NEW.district);
  IF r.price_per_kg IS NULL THEN
    NEW.reference_price_per_kg := NULL; NEW.reference_source := NULL; NEW.reference_date := NULL; NEW.reference_is_demo := NULL;
    RETURN NEW;
  END IF;
  IF NEW.price_per_kg < r.price_per_kg THEN
    RAISE EXCEPTION 'Price ₹%/kg is below the reference ₹%/kg for % in %. Minimum allowed: ₹%/kg', NEW.price_per_kg, r.price_per_kg, NEW.name, NEW.district, r.price_per_kg;
  END IF;
  IF NEW.price_per_kg > round(r.price_per_kg * (1 + price_max_markup()), 2) THEN
    RAISE EXCEPTION 'Price ₹%/kg is more than % percent above the reference ₹%/kg. Maximum allowed: ₹%/kg', NEW.price_per_kg, round(price_max_markup()*100), r.price_per_kg, round(r.price_per_kg * (1 + price_max_markup()), 2);
  END IF;
  NEW.reference_price_per_kg := r.price_per_kg; NEW.reference_source := r.source; NEW.reference_date := r.price_date; NEW.reference_is_demo := r.is_demo;
  RETURN NEW;
END $$;
CREATE TRIGGER crops_price_floor BEFORE INSERT OR UPDATE OF price_per_kg, name, district ON public.crops
  FOR EACH ROW EXECUTE FUNCTION public.enforce_crop_price_floor();

-- 3. Buyer offers: optional offered price per item, never below the listing's reference
CREATE OR REPLACE FUNCTION public.propose_order(_crop_name text, _delivery_location text, _demand_id uuid, _items jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _oid uuid; _it jsonb; _c crops; _price numeric;
BEGIN
  IF NOT has_role(auth.uid(),'buyer') THEN RAISE EXCEPTION 'only buyers can propose orders'; END IF;
  IF jsonb_array_length(_items) = 0 THEN RAISE EXCEPTION 'select at least one listing'; END IF;
  INSERT INTO orders (buyer_id, demand_id, crop_name, delivery_location) VALUES (auth.uid(), _demand_id, _crop_name, _delivery_location) RETURNING id INTO _oid;
  FOR _it IN SELECT * FROM jsonb_array_elements(_items) LOOP
    SELECT * INTO _c FROM crops WHERE id = (_it->>'crop_id')::uuid AND status='listed';
    IF _c.id IS NULL THEN RAISE EXCEPTION 'listing unavailable'; END IF;
    IF (_it->>'quantity_kg')::numeric <= 0 OR (_it->>'quantity_kg')::numeric > _c.quantity_kg THEN RAISE EXCEPTION 'quantity exceeds available for %', _c.name; END IF;
    _price := coalesce(nullif(_it->>'price_per_kg','')::numeric, _c.price_per_kg);
    IF _c.reference_price_per_kg IS NOT NULL AND _price < _c.reference_price_per_kg THEN
      RAISE EXCEPTION 'Offer ₹%/kg for % is below the reference ₹%/kg. Minimum allowed offer: ₹%/kg', _price, _c.name, _c.reference_price_per_kg, _c.reference_price_per_kg;
    END IF;
    IF _price <= 0 THEN RAISE EXCEPTION 'offer price must be positive'; END IF;
    INSERT INTO order_items (order_id, crop_id, farmer_id, quantity_kg, price_per_kg)
    VALUES (_oid, _c.id, _c.farmer_id, (_it->>'quantity_kg')::numeric, _price);
  END LOOP;
  RETURN _oid;
END $$;

-- 4. Demo markets and buyers (clearly flagged; ratings are simulated)
INSERT INTO public.markets (name, district, market_type, address, lat, lng, is_demo, rating, rating_count, rating_source, demand_note) VALUES
  ('Demo Mandya Wholesale Market', 'Mandya', 'wholesale', 'Near Mandya city (demo location)', 12.5300, 76.9050, true, 4.4, 28, 'Simulated', 'Banana, tomato, sugarcane'),
  ('Demo Maddur Market Yard', 'Mandya', 'market_yard', 'Maddur, Mandya district (demo location)', 12.5843, 77.0430, true, 4.1, 17, 'Simulated', 'Banana, coconut'),
  ('Demo Srirangapatna Fresh Mart', 'Mandya', 'supermarket', 'Srirangapatna (demo location)', 12.4140, 76.7040, true, 4.0, 12, 'Simulated', 'Vegetables, fruit'),
  ('Demo Mandya Jaggery Processor', 'Mandya', 'processor', 'Mandya outskirts (demo location)', 12.5000, 76.8700, true, 3.9, 9, 'Simulated', 'Sugarcane'),
  ('Demo Mysuru Hotel Supply Co.', 'Mysuru', 'hotel', 'Mysuru city (demo location)', 12.3100, 76.6500, true, 4.3, 22, 'Simulated', 'Banana leaves, coconut, tomato'),
  ('Demo Mysuru Restaurant Buyers', 'Mysuru', 'restaurant', 'Mysuru city (demo location)', 12.2950, 76.6400, true, 4.2, 15, 'Simulated', 'Tomato, onion'),
  ('Demo Mysuru Private Buyer', 'Mysuru', 'private_buyer', 'Hebbal, Mysuru (demo location)', 12.3500, 76.6100, true, 4.0, 11, 'Simulated', 'Banana, coconut'),
  ('Demo Bengaluru Supermarket DC', 'Bengaluru Urban', 'supermarket', 'Bengaluru (demo location)', 12.9700, 77.6400, true, 4.5, 41, 'Simulated', 'Tomato, onion, banana'),
  ('Demo Bengaluru Wholesale Traders', 'Bengaluru Urban', 'wholesale', 'Bengaluru (demo location)', 12.9900, 77.5700, true, 4.2, 33, 'Simulated', 'Onion, potato'),
  ('Demo Bengaluru Food Processor', 'Bengaluru Rural', 'processor', 'Doddaballapur area (demo location)', 13.2900, 77.5400, true, 4.0, 14, 'Simulated', 'Tomato, banana'),
  ('Demo Hassan Coconut Buyers', 'Hassan', 'private_buyer', 'Hassan (demo location)', 13.0200, 76.1100, true, 4.1, 10, 'Simulated', 'Coconut'),
  ('Demo Tumakuru Wholesale Market', 'Tumakuru', 'wholesale', 'Tumakuru (demo location)', 13.3500, 77.1000, true, 3.8, 8, 'Simulated', 'Coconut, ragi');

INSERT INTO public.market_prices (market_id, crop_name, price_per_kg, source, is_demo)
SELECT mk.id, p.crop, p.price, 'DEMO sample price', true FROM public.markets mk JOIN (VALUES
  ('Demo Mandya Wholesale Market','Banana',32),('Demo Mandya Wholesale Market','Tomato',24),('Demo Mandya Wholesale Market','Sugarcane',3.2),
  ('Demo Maddur Market Yard','Banana',31),('Demo Maddur Market Yard','Coconut',37),
  ('Demo Srirangapatna Fresh Mart','Tomato',26),('Demo Srirangapatna Fresh Mart','Banana',33),
  ('Demo Mandya Jaggery Processor','Sugarcane',3.4),
  ('Demo Mysuru Hotel Supply Co.','Banana',34),('Demo Mysuru Hotel Supply Co.','Coconut',40),('Demo Mysuru Hotel Supply Co.','Tomato',27),
  ('Demo Mysuru Restaurant Buyers','Tomato',28),('Demo Mysuru Restaurant Buyers','Onion',33),
  ('Demo Mysuru Private Buyer','Banana',33),('Demo Mysuru Private Buyer','Coconut',39),
  ('Demo Bengaluru Supermarket DC','Tomato',29),('Demo Bengaluru Supermarket DC','Onion',34),('Demo Bengaluru Supermarket DC','Banana',35),
  ('Demo Bengaluru Wholesale Traders','Onion',33),('Demo Bengaluru Wholesale Traders','Potato',26),
  ('Demo Bengaluru Food Processor','Tomato',25),('Demo Bengaluru Food Processor','Banana',30),
  ('Demo Hassan Coconut Buyers','Coconut',41),
  ('Demo Tumakuru Wholesale Market','Coconut',37),('Demo Tumakuru Wholesale Market','Ragi',35)
) AS p(market, crop, price) ON p.market = mk.name;

-- 5. Group transport
CREATE TABLE public.transport_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid,
  destination_market_id uuid NOT NULL REFERENCES public.markets(id) ON DELETE CASCADE,
  crop_name text NOT NULL,
  pickup_label text NOT NULL,
  pickup_district text,
  pickup_lat double precision,
  pickup_lng double precision,
  departure_date date NOT NULL,
  vehicle_type text NOT NULL DEFAULT 'Mini truck',
  vehicle_capacity_kg numeric NOT NULL CHECK (vehicle_capacity_kg > 0),
  distance_km numeric NOT NULL CHECK (distance_km >= 0),
  rate_per_km numeric NOT NULL CHECK (rate_per_km >= 0),
  total_cost numeric GENERATED ALWAYS AS (round(distance_km * rate_per_km)) STORED,
  allocation_method text NOT NULL DEFAULT 'by_weight' CHECK (allocation_method IN ('by_weight')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','confirmed','cancelled')),
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.transport_group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.transport_groups(id) ON DELETE CASCADE,
  farmer_id uuid,
  demo_label text,
  quantity_kg numeric NOT NULL CHECK (quantity_kg > 0),
  pickup_location text NOT NULL DEFAULT '',
  confirmed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, farmer_id)
);
GRANT SELECT ON public.transport_groups, public.transport_group_members TO authenticated;
GRANT ALL ON public.transport_groups, public.transport_group_members TO service_role;
ALTER TABLE public.transport_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_group_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "groups readable" ON public.transport_groups FOR SELECT TO authenticated USING (true);
CREATE POLICY "group members readable" ON public.transport_group_members FOR SELECT TO authenticated USING (true);

CREATE OR REPLACE FUNCTION public._group_load(_gid uuid) RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(sum(quantity_kg),0) FROM transport_group_members WHERE group_id = _gid
$$;
REVOKE EXECUTE ON FUNCTION public._group_load FROM anon, public, authenticated;

CREATE OR REPLACE FUNCTION public.create_transport_group(_market_id uuid, _crop text, _pickup_label text, _pickup_district text, _pickup_lat double precision, _pickup_lng double precision, _departure date, _vehicle_type text, _capacity numeric, _distance_km numeric, _rate numeric, _my_qty numeric)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _gid uuid;
BEGIN
  IF NOT has_role(auth.uid(),'farmer') THEN RAISE EXCEPTION 'only farmers can create transport groups'; END IF;
  IF _my_qty IS NULL OR _my_qty <= 0 THEN RAISE EXCEPTION 'enter your load in kg'; END IF;
  IF _my_qty > _capacity THEN RAISE EXCEPTION 'your load exceeds the vehicle capacity'; END IF;
  IF _departure < current_date THEN RAISE EXCEPTION 'departure date is in the past'; END IF;
  INSERT INTO transport_groups (creator_id, destination_market_id, crop_name, pickup_label, pickup_district, pickup_lat, pickup_lng, departure_date, vehicle_type, vehicle_capacity_kg, distance_km, rate_per_km)
  VALUES (auth.uid(), _market_id, trim(_crop), trim(_pickup_label), nullif(trim(_pickup_district),''), _pickup_lat, _pickup_lng, _departure, coalesce(nullif(trim(_vehicle_type),''),'Mini truck'), _capacity, _distance_km, _rate)
  RETURNING id INTO _gid;
  INSERT INTO transport_group_members (group_id, farmer_id, quantity_kg, pickup_location) VALUES (_gid, auth.uid(), _my_qty, trim(_pickup_label));
  RETURN _gid;
END $$;

CREATE OR REPLACE FUNCTION public.join_transport_group(_group_id uuid, _qty numeric, _pickup text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g transport_groups;
BEGIN
  IF NOT has_role(auth.uid(),'farmer') THEN RAISE EXCEPTION 'only farmers can join transport groups'; END IF;
  SELECT * INTO g FROM transport_groups WHERE id = _group_id FOR UPDATE;
  IF g.id IS NULL OR g.status <> 'open' THEN RAISE EXCEPTION 'this group is not open'; END IF;
  IF g.is_demo THEN RAISE EXCEPTION 'demo groups cannot be joined — create a real group instead'; END IF;
  IF _qty IS NULL OR _qty <= 0 THEN RAISE EXCEPTION 'enter your load in kg'; END IF;
  IF _group_load(_group_id) + _qty > g.vehicle_capacity_kg THEN
    RAISE EXCEPTION 'only % kg capacity left', g.vehicle_capacity_kg - _group_load(_group_id);
  END IF;
  INSERT INTO transport_group_members (group_id, farmer_id, quantity_kg, pickup_location) VALUES (_group_id, auth.uid(), _qty, coalesce(trim(_pickup),''));
END $$;

CREATE OR REPLACE FUNCTION public.leave_transport_group(_group_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM transport_group_members m USING transport_groups g
  WHERE m.group_id = _group_id AND m.farmer_id = auth.uid() AND g.id = m.group_id AND g.status = 'open' AND NOT m.confirmed;
  IF NOT FOUND THEN RAISE EXCEPTION 'you can only leave an open group before confirming'; END IF;
  IF NOT EXISTS (SELECT 1 FROM transport_group_members WHERE group_id = _group_id) THEN
    UPDATE transport_groups SET status = 'cancelled' WHERE id = _group_id;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.confirm_group_participation(_group_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE transport_group_members SET confirmed = true WHERE group_id = _group_id AND farmer_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'you are not in this group'; END IF;
  IF NOT EXISTS (SELECT 1 FROM transport_group_members WHERE group_id = _group_id AND NOT confirmed) THEN
    UPDATE transport_groups SET status = 'confirmed' WHERE id = _group_id;
  END IF;
END $$;

-- Demo groups (simulated participants, not real farmers)
INSERT INTO public.transport_groups (destination_market_id, crop_name, pickup_label, pickup_district, pickup_lat, pickup_lng, departure_date, vehicle_type, vehicle_capacity_kg, distance_km, rate_per_km, is_demo)
SELECT m.id, g.crop, g.pickup, 'Mandya', g.lat, g.lng, current_date + g.days, g.vehicle, g.cap, g.km, g.rate, true
FROM (VALUES
  ('APMC Bandipalya Mysuru','Banana','Mandya town',12.5218,76.8951,2,'Tata Ace (mini truck)',1500,45,22),
  ('APMC Yard Yeshwanthpur','Tomato','Mandya town',12.5218,76.8951,3,'Eicher 14 ft truck',4000,105,30),
  ('Demo Maddur Market Yard','Banana','Mandya town',12.5218,76.8951,1,'Tata Ace (mini truck)',1500,22,22)
) AS g(market, crop, pickup, lat, lng, days, vehicle, cap, km, rate)
JOIN public.markets m ON m.name = g.market;

INSERT INTO public.transport_group_members (group_id, demo_label, quantity_kg, pickup_location)
SELECT g.id, x.label, x.qty, x.pickup FROM public.transport_groups g
JOIN (VALUES
  ('Banana', 'APMC Bandipalya Mysuru', 'Demo farmer A', 500, 'Mandya town'),
  ('Banana', 'APMC Bandipalya Mysuru', 'Demo farmer B', 400, 'Keragodu'),
  ('Banana', 'APMC Bandipalya Mysuru', 'Demo farmer C', 300, 'Shivalli'),
  ('Tomato', 'APMC Yard Yeshwanthpur', 'Demo farmer D', 1200, 'Mandya town'),
  ('Tomato', 'APMC Yard Yeshwanthpur', 'Demo farmer E', 800, 'Besagarahalli'),
  ('Banana', 'Demo Maddur Market Yard', 'Demo farmer F', 600, 'Mandya town')
) AS x(crop, market, label, qty, pickup) ON x.crop = g.crop_name
JOIN public.markets m ON m.id = g.destination_market_id AND m.name = x.market
WHERE g.is_demo;

ALTER PUBLICATION supabase_realtime ADD TABLE public.transport_groups, public.transport_group_members;