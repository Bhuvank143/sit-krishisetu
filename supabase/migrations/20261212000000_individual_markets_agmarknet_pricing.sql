-- Phase 1 & Phase 3 Migration:
-- 1. Verified individual Karnataka agricultural markets (64 APMC main yards & sub-market yards)
-- 2. Official AGMARKNET / data.gov.in daily price schema (modal/min/max ₹/kg, variety, grade, attribution, history)
-- 3. Strict listing price limit enforcement (modal + ₹1/kg suggested, modal + ₹2/kg strict max, block missing/stale reference)

-- 1. Extend public.markets for individual yards & AGMARKNET matching
ALTER TABLE public.markets
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS state text NOT NULL DEFAULT 'Karnataka',
  ADD COLUMN IF NOT EXISTS taluk text,
  ADD COLUMN IF NOT EXISTS agmarknet_aliases text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS photo_url text;

CREATE UNIQUE INDEX IF NOT EXISTS markets_slug_uidx ON public.markets(slug);

-- Map legacy single-district market names to verified individual slugs so existing FKs remain intact
UPDATE public.markets SET slug = 'apmc-yeshwanthpur' WHERE name = 'APMC Yard Yeshwanthpur' AND slug IS NULL;
UPDATE public.markets SET slug = 'apmc-kolar' WHERE name = 'APMC Market Kolar' AND slug IS NULL;
UPDATE public.markets SET slug = 'apmc-mysuru-bandipalya' WHERE name = 'APMC Bandipalya Mysuru' AND slug IS NULL;
UPDATE public.markets SET slug = 'apmc-hubballi-amargol' WHERE name = 'APMC Amargol Hubballi' AND slug IS NULL;
UPDATE public.markets SET slug = 'apmc-belagavi' WHERE name = 'APMC Belagavi' AND slug IS NULL;
UPDATE public.markets SET slug = 'apmc-mangaluru' WHERE name = 'APMC Mangaluru' AND slug IS NULL;
UPDATE public.markets SET slug = 'apmc-tumakuru-batawadi' WHERE name = 'APMC Tumakuru' AND slug IS NULL;
UPDATE public.markets SET slug = 'apmc-shivamogga' WHERE name = 'APMC Shivamogga' AND slug IS NULL;
UPDATE public.markets SET slug = 'apmc-davangere' WHERE name = 'APMC Davangere' AND slug IS NULL;
UPDATE public.markets SET slug = 'apmc-hassan' WHERE name = 'APMC Hassan' AND slug IS NULL;
UPDATE public.markets SET slug = 'apmc-mandya' WHERE name = 'APMC Mandya' AND slug IS NULL;
UPDATE public.markets SET slug = 'apmc-chitradurga' WHERE name = 'APMC Chitradurga' AND slug IS NULL;
UPDATE public.markets SET slug = 'apmc-ballari' WHERE name = 'APMC Ballari' AND slug IS NULL;
UPDATE public.markets SET slug = 'apmc-kalaburagi' WHERE name = 'APMC Kalaburagi' AND slug IS NULL;
UPDATE public.markets SET slug = 'apmc-vijayapura' WHERE name = 'APMC Vijayapura' AND slug IS NULL;
UPDATE public.markets SET slug = 'apmc-raichur' WHERE name = 'APMC Raichur' AND slug IS NULL;

-- Upsert all 64 verified individual Karnataka agricultural markets (is_demo = false)
INSERT INTO public.markets (slug, name, district, taluk, state, market_type, address, lat, lng, website, demand_note, agmarknet_aliases, is_demo)
VALUES
  -- Tumakuru (9)
  ('apmc-tumakuru-batawadi', 'APMC Main Yard, Batawadi (Tumakuru)', 'Tumakuru', 'Tumakuru', 'Karnataka', 'apmc', 'APMC Yard, Batawadi, Tumakuru, Karnataka 572103', 13.3422, 77.1017, 'https://tumkur.nic.in', 'Coconut, Ragi, Tomato, Groundnut, Maize', ARRAY['Tumkur','Tumakuru','Batawadi'], false),
  ('apmc-tiptur', 'APMC Yard, Tiptur', 'Tumakuru', 'Tiptur', 'Karnataka', 'apmc', 'APMC Yard, Tiptur, Tumakuru District, Karnataka 572201', 13.2542, 76.4771, NULL, 'Copra, Coconut, Ragi, Arecanut', ARRAY['Tiptur'], false),
  ('apmc-sira', 'APMC Yard, Sira', 'Tumakuru', 'Sira', 'Karnataka', 'apmc', 'APMC Yard, Sira, Tumakuru District, Karnataka 572137', 13.7412, 76.9009, NULL, 'Groundnut, Pomegranate, Onion, Ragi', ARRAY['Sira'], false),
  ('apmc-gubbi', 'APMC Yard, Gubbi', 'Tumakuru', 'Gubbi', 'Karnataka', 'sub_market_yard', 'APMC Yard, Gubbi, Tumakuru District, Karnataka 572216', 13.3122, 76.9410, NULL, 'Coconut, Arecanut, Banana, Ragi', ARRAY['Gubbi'], false),
  ('apmc-kunigal', 'APMC Yard, Kunigal', 'Tumakuru', 'Kunigal', 'Karnataka', 'sub_market_yard', 'APMC Yard, Kunigal, Tumakuru District, Karnataka 572130', 13.0232, 77.0252, NULL, 'Ragi, Paddy, Coconut, Tomato', ARRAY['Kunigal'], false),
  ('apmc-turuvekere', 'APMC Yard, Turuvekere', 'Tumakuru', 'Turuvekere', 'Karnataka', 'sub_market_yard', 'APMC Yard, Turuvekere, Tumakuru District, Karnataka 572227', 13.1637, 76.6664, NULL, 'Copra, Coconut, Ragi', ARRAY['Turuvekere','Turvekere'], false),
  ('apmc-koratagere', 'APMC Yard, Koratagere', 'Tumakuru', 'Koratagere', 'Karnataka', 'sub_market_yard', 'APMC Yard, Koratagere, Tumakuru District, Karnataka 572129', 13.5212, 77.2394, NULL, 'Groundnut, Maize, Ragi, Tamarind', ARRAY['Koratagere'], false),
  ('apmc-madhugiri', 'APMC Yard, Madhugiri', 'Tumakuru', 'Madhugiri', 'Karnataka', 'apmc', 'APMC Yard, Madhugiri, Tumakuru District, Karnataka 572132', 13.6600, 77.2100, NULL, 'Groundnut, Maize, Ragi, Tamarind', ARRAY['Madhugiri'], false),
  ('apmc-pavagada', 'APMC Yard, Pavagada', 'Tumakuru', 'Pavagada', 'Karnataka', 'sub_market_yard', 'APMC Yard, Pavagada, Tumakuru District, Karnataka 561202', 14.1000, 77.2700, NULL, 'Groundnut, Tur Dal, Sunflower', ARRAY['Pavagada'], false),
  -- Mandya (7)
  ('apmc-mandya', 'APMC Main Yard, Mandya', 'Mandya', 'Mandya', 'Karnataka', 'apmc', 'APMC Market Road, V.V. Nagar, Mandya, Karnataka 571401', 12.5214, 76.8762, NULL, 'Banana, Tomato, Paddy, Sugarcane, Ragi', ARRAY['Mandya'], false),
  ('apmc-maddur', 'APMC Yard & Tender Coconut Market, Maddur', 'Mandya', 'Maddur', 'Karnataka', 'apmc', 'APMC Yard, Bengaluru-Mysuru Highway, Maddur, Mandya District, Karnataka 571428', 12.5839, 77.0434, NULL, 'Tender Coconut, Coconut, Banana, Tomato', ARRAY['Maddur','Maddur Tender Coconut'], false),
  ('apmc-malavalli', 'APMC Yard, Malavalli', 'Mandya', 'Malavalli', 'Karnataka', 'sub_market_yard', 'APMC Yard, Malavalli, Mandya District, Karnataka 571430', 12.3861, 77.0595, NULL, 'Ragi, Paddy, Coconut, Banana', ARRAY['Malavalli','Malavally'], false),
  ('apmc-pandavapura', 'APMC Yard, Pandavapura', 'Mandya', 'Pandavapura', 'Karnataka', 'sub_market_yard', 'APMC Yard, Pandavapura, Mandya District, Karnataka 571434', 12.5152, 76.6875, NULL, 'Sugarcane, Paddy, Tomato, Banana', ARRAY['Pandavapura'], false),
  ('apmc-nagamangala', 'APMC Yard, Nagamangala', 'Mandya', 'Nagamangala', 'Karnataka', 'sub_market_yard', 'APMC Yard, Nagamangala, Mandya District, Karnataka 571432', 12.8123, 76.7585, NULL, 'Ragi, Coconut, Groundnut', ARRAY['Nagamangala'], false),
  ('apmc-kr-pet', 'APMC Yard, Krishnarajapet (K.R. Pet)', 'Mandya', 'Krishnarajapet', 'Karnataka', 'sub_market_yard', 'APMC Yard, Krishnarajapet, Mandya District, Karnataka 571426', 12.6657, 76.3983, NULL, 'Coconut, Sugarcane, Paddy, Ragi', ARRAY['K.R. Pet','KR Pet','Krishnarajpet','Krishnarajapet'], false),
  ('apmc-srirangapatna', 'APMC Yard, Srirangapatna', 'Mandya', 'Srirangapatna', 'Karnataka', 'sub_market_yard', 'Bengaluru-Mysuru Road, Cauvery Extension, Srirangapatna, Karnataka 571438', 12.4244, 76.6936, NULL, 'Paddy, Banana, Vegetables', ARRAY['Srirangapatna','Srirangapattana'], false),
  -- Mysuru (6)
  ('apmc-mysuru-bandipalya', 'APMC Bandipalya Main Yard, Mysuru', 'Mysuru', 'Mysuru', 'Karnataka', 'apmc', 'Mysuru-Nanjangud Road, Bandipalya, Hosahundi, Mysuru, Karnataka 570025', 12.2609, 76.6605, NULL, 'Banana, Tomato, Onion, Coconut, Vegetables', ARRAY['Mysore','Mysuru','Bandipalya','Mysore (Bandipalya)'], false),
  ('apmc-nanjangud', 'APMC Yard, Nanjangud', 'Mysuru', 'Nanjangud', 'Karnataka', 'apmc', 'APMC Yard, Nanjangud, Mysuru District, Karnataka 571301', 12.1200, 76.6800, NULL, 'Nanjangud Rasabale Banana, Paddy, Cotton, Jowar', ARRAY['Nanjangud','Nanjanagud'], false),
  ('apmc-hunsur', 'APMC Yard, Hunsur', 'Mysuru', 'Hunsur', 'Karnataka', 'sub_market_yard', 'APMC Yard, Hunsur, Mysuru District, Karnataka 571105', 12.3046, 76.2954, NULL, 'Maize, Ragi, Ginger, Banana', ARRAY['Hunsur'], false),
  ('apmc-t-narasipura', 'APMC Yard, T. Narasipura', 'Mysuru', 'T. Narasipura', 'Karnataka', 'sub_market_yard', 'State Highway 84, Helavara Hundi, T. Narasipura, Mysuru District, Karnataka 571124', 12.2075, 76.8950, NULL, 'Paddy, Sugarcane, Banana, Coconut', ARRAY['T. Narasipura','T.Narasipura','T Narasipura','Tirumakudal Narsipur'], false),
  ('apmc-kr-nagar', 'APMC Yard, K.R. Nagar', 'Mysuru', 'Krishnarajanagara', 'Karnataka', 'sub_market_yard', 'APMC Yard, Near SH-117, Krishnarajanagara, Mysuru District, Karnataka 571602', 12.4372, 76.3806, NULL, 'Paddy, Maize, Coconut, Banana', ARRAY['K.R. Nagar','KR Nagar','Krishnarajanagara','Krishnarajanagar'], false),
  ('apmc-periyapatna', 'APMC Yard, Periyapatna', 'Mysuru', 'Periyapatna', 'Karnataka', 'sub_market_yard', 'APMC Yard, Periyapatna, Mysuru District, Karnataka 571107', 12.3350, 76.1007, NULL, 'Maize, Ginger, Ragi, Vegetables', ARRAY['Periyapatna','Piriyapatna'], false),
  -- Hassan (7)
  ('apmc-hassan', 'APMC Main Yard, Hassan', 'Hassan', 'Hassan', 'Karnataka', 'apmc', 'B.M. Road, APMC Yard, Hassan, Karnataka 573201', 12.99515, 76.08819, NULL, 'Potato, Tomato, Coconut, Maize, Ginger', ARRAY['Hassan'], false),
  ('apmc-arsikere', 'APMC Yard, Arsikere', 'Hassan', 'Arsikere', 'Karnataka', 'apmc', 'B.H. Road (NH-73), Subhash Nagar, Arsikere, Hassan District, Karnataka 573103', 13.32306, 76.25353, NULL, 'Copra, Coconut, Ragi, Banana', ARRAY['Arsikere','Arasikere'], false),
  ('apmc-channarayapatna', 'APMC Yard, Channarayapatna', 'Hassan', 'Channarayapatna', 'Karnataka', 'sub_market_yard', 'Baguru Road, Channarayapatna, Hassan District, Karnataka 573116', 12.9080, 76.3980, NULL, 'Coconut, Ragi, Potato, Tomato', ARRAY['Channarayapatna'], false),
  ('apmc-belur', 'APMC Yard, Belur', 'Hassan', 'Belur', 'Karnataka', 'sub_market_yard', 'APMC Yard, Belur, Hassan District, Karnataka 573115', 13.1610, 75.8610, NULL, 'Potato, Maize, Ginger, Banana', ARRAY['Belur'], false),
  ('apmc-holenarasipura', 'APMC Yard, Holenarasipura', 'Hassan', 'Holenarasipura', 'Karnataka', 'sub_market_yard', 'Arkalgud Road, Holenarasipura, Hassan District, Karnataka 573211', 12.7755, 76.2575, NULL, 'Paddy, Potato, Sugarcane, Maize', ARRAY['Holenarasipura','Holenarsipur'], false),
  ('apmc-sakleshpur', 'APMC Yard, Sakleshpur', 'Hassan', 'Sakleshpur', 'Karnataka', 'sub_market_yard', 'APMC Yard, Sakleshpur, Hassan District, Karnataka 573134', 12.9431, 75.7905, NULL, 'Cardamom, Pepper, Arecanut, Banana', ARRAY['Sakleshpur','Sakaleshapura'], false),
  ('apmc-arkalgud', 'APMC Yard, Arkalgud', 'Hassan', 'Arkalgud', 'Karnataka', 'sub_market_yard', 'APMC Yard, Arkalgud, Hassan District, Karnataka 573102', 12.7667, 76.0592, NULL, 'Potato, Maize, Ginger, Paddy', ARRAY['Arkalgud','Arakalgud'], false),
  -- Bengaluru Urban & Rural (8)
  ('apmc-yeshwanthpur', 'APMC Main Yard, Yeshwanthpur (Bengaluru)', 'Bengaluru Urban', 'Bengaluru North', 'Karnataka', 'apmc', 'APMC Yard, Yeshwanthpur Industrial Suburb, Bengaluru, Karnataka 560022', 13.0159, 77.5451, NULL, 'Onion, Potato, Tomato, Banana, Pulses', ARRAY['Bangalore','Bengaluru','Yeshwanthpur','Yeswanthpur'], false),
  ('apmc-binny-mill', 'APMC Sub-Yard, Binny Mill (Bengaluru)', 'Bengaluru Urban', 'Bengaluru South', 'Karnataka', 'sub_market_yard', 'Binny Mill Layout, Binny Pete, Bengaluru, Karnataka 560002', 12.9645, 77.5683, NULL, 'Fruits, Banana, Mango, Vegetables', ARRAY['Binny Mill','Binnymill','Binny Mill (F&V)'], false),
  ('apmc-kr-market', 'APMC Sub-Yard, K.R. Market (Bengaluru)', 'Bengaluru Urban', 'Bengaluru South', 'Karnataka', 'sub_market_yard', 'Krishnarajendra Market, Halsuru Gate, Bengaluru, Karnataka 560002', 12.9606, 77.5750, NULL, 'Flowers, Tomato, Vegetables, Banana', ARRAY['K.R. Market','KR Market','City Market'], false),
  ('apmc-dasanapura', 'APMC Mega Sub-Yard, Dasanapura (Makali)', 'Bengaluru Urban', 'Bengaluru North', 'Karnataka', 'sub_market_yard', 'Makali Village, Dasanapura Hobli, Tumakuru Road, Bengaluru North, Karnataka 562162', 13.1077, 77.4572, NULL, 'Onion, Potato, Garlic, Wholesale Vegetables', ARRAY['Dasanapura','Makali'], false),
  ('apmc-doddaballapura', 'APMC Yard, Doddaballapura', 'Bengaluru Rural', 'Doddaballapura', 'Karnataka', 'apmc', 'APMC Yard, Doddaballapura, Bengaluru Rural District, Karnataka 561203', 13.2925, 77.5431, NULL, 'Tomato, Ragi, Maize, Grapes, Vegetables', ARRAY['Doddaballapura','Doddaballapur'], false),
  ('apmc-hoskote', 'APMC Yard, Hoskote', 'Bengaluru Rural', 'Hoskote', 'Karnataka', 'sub_market_yard', 'T.G. Extension, Opp. Mission Hospital, Hoskote, Bengaluru Rural, Karnataka 562114', 13.0722, 77.7731, NULL, 'Tomato, Potato, Beans, Ragi', ARRAY['Hoskote','Hosakote'], false),
  ('apmc-nelamangala', 'APMC Yard, Nelamangala', 'Bengaluru Rural', 'Nelamangala', 'Karnataka', 'sub_market_yard', 'APMC Yard, Nelamangala, Bengaluru Rural District, Karnataka 562123', 13.0993, 77.3942, NULL, 'Ragi, Coconut, Banana, Vegetables', ARRAY['Nelamangala'], false),
  ('apmc-devanahalli', 'APMC Yard, Devanahalli', 'Bengaluru Rural', 'Devanahalli', 'Karnataka', 'sub_market_yard', 'APMC Yard, Devanahalli, Bengaluru Rural District, Karnataka 562110', 13.2466, 77.7118, NULL, 'Grapes, Tomato, Ragi, Pomelo', ARRAY['Devanahalli'], false),
  -- Kolar & Chikkaballapur (7)
  ('apmc-kolar', 'APMC Main Yard, Kolar', 'Kolar', 'Kolar', 'Karnataka', 'apmc', 'APMC Market Yard, Kolar, Karnataka 563101', 13.1377, 78.1300, NULL, 'Tomato, Potato, Onion, Mango', ARRAY['Kolar'], false),
  ('apmc-bangarapet', 'APMC Yard, Bangarapet', 'Kolar', 'Bangarapet', 'Karnataka', 'sub_market_yard', 'APMC Yard, Bangarapet, Kolar District, Karnataka 563114', 12.9920, 78.1793, NULL, 'Tomato, Potato, Ragi, Vegetables', ARRAY['Bangarapet','Bangarpet'], false),
  ('apmc-malur', 'APMC Yard, Malur', 'Kolar', 'Malur', 'Karnataka', 'sub_market_yard', 'APMC Yard, Malur, Kolar District, Karnataka 563130', 13.0046, 77.9381, NULL, 'Tomato, Potato, Beans, Ragi', ARRAY['Malur'], false),
  ('apmc-mulbagal', 'APMC Yard, Mulbagal', 'Kolar', 'Mulbagal', 'Karnataka', 'sub_market_yard', 'APMC Yard, Mulbagal, Kolar District, Karnataka 563131', 13.1637, 78.3921, NULL, 'Tomato, Groundnut, Ragi, Mango', ARRAY['Mulbagal','Mulabagilu'], false),
  ('apmc-srinivaspur', 'APMC Yard, Srinivaspur', 'Kolar', 'Srinivaspur', 'Karnataka', 'sub_market_yard', 'APMC Yard, Srinivaspur, Kolar District, Karnataka 563135', 13.3375, 78.2111, NULL, 'Mango, Tomato, Tamarind, Ragi', ARRAY['Srinivaspur','Srinivasapura'], false),
  ('apmc-chintamani', 'APMC Yard, Chintamani', 'Chikkaballapur', 'Chintamani', 'Karnataka', 'apmc', 'APMC Yard, Chintamani, Chikkaballapur District, Karnataka 563125', 13.4015, 78.0553, NULL, 'Tomato, Groundnut, Ragi, Tamarind', ARRAY['Chintamani'], false),
  ('apmc-chikkaballapur', 'APMC Main Yard, Chikkaballapur', 'Chikkaballapur', 'Chikkaballapur', 'Karnataka', 'apmc', 'APMC Yard, Chikkaballapur, Karnataka 562101', 13.5500, 77.8700, NULL, 'Onion, Potato, Tomato, Grapes', ARRAY['Chikkaballapur','Chikballapur','Chikkaballapura'], false),
  -- Ramanagara (4)
  ('apmc-ramanagara', 'APMC Main Yard, Ramanagara', 'Ramanagara', 'Ramanagara', 'Karnataka', 'apmc', 'APMC Yard, Ramanagara, Karnataka 562159', 12.7201, 77.2834, NULL, 'Banana, Coconut, Mango, Ragi', ARRAY['Ramanagara','Ramanagar'], false),
  ('apmc-channapatna', 'APMC Yard, Channapatna', 'Ramanagara', 'Channapatna', 'Karnataka', 'sub_market_yard', 'APMC Yard, Channapatna, Ramanagara District, Karnataka 562160', 12.6548, 77.2050, NULL, 'Coconut, Banana, Ragi, Mango', ARRAY['Channapatna'], false),
  ('apmc-kanakapura', 'APMC Yard, Kanakapura', 'Ramanagara', 'Kanakapura', 'Karnataka', 'sub_market_yard', 'APMC Yard, Kanakapura, Ramanagara District, Karnataka 562117', 12.5461, 77.4210, NULL, 'Banana, Mango, Coconut, Ragi', ARRAY['Kanakapura'], false),
  ('apmc-magadi', 'APMC Yard, Magadi', 'Ramanagara', 'Magadi', 'Karnataka', 'sub_market_yard', 'APMC Yard, Magadi, Ramanagara District, Karnataka 562120', 12.9571, 77.2231, NULL, 'Ragi, Tomato, Banana', ARRAY['Magadi'], false),
  -- Shivamogga & Davangere (7)
  ('apmc-shivamogga', 'APMC Main Yard, Shivamogga', 'Shivamogga', 'Shivamogga', 'Karnataka', 'apmc', 'APMC Yard, Sagar Road, Shivamogga, Karnataka 577204', 13.9458, 75.5512, NULL, 'Arecanut, Paddy, Maize, Banana, Coconut', ARRAY['Shimoga','Shivamogga'], false),
  ('apmc-sagar', 'APMC Yard, Sagar', 'Shivamogga', 'Sagar', 'Karnataka', 'apmc', 'APMC Yard, Sagar, Shivamogga District, Karnataka 577401', 14.1650, 75.0290, NULL, 'Arecanut, Pepper, Ginger, Paddy', ARRAY['Sagar','Sagara'], false),
  ('apmc-bhadravathi', 'APMC Yard, Bhadravathi', 'Shivamogga', 'Bhadravathi', 'Karnataka', 'sub_market_yard', 'APMC Yard, Bhadravathi, Shivamogga District, Karnataka 577301', 13.8402, 75.7038, NULL, 'Paddy, Arecanut, Banana, Coconut', ARRAY['Bhadravathi'], false),
  ('apmc-shikaripura', 'APMC Yard, Shikaripura', 'Shivamogga', 'Shikaripura', 'Karnataka', 'sub_market_yard', 'APMC Yard, Shikaripura, Shivamogga District, Karnataka 577427', 14.2640, 75.3588, NULL, 'Maize, Paddy, Arecanut, Ginger', ARRAY['Shikaripura'], false),
  ('apmc-davangere', 'APMC RMC Yard, Davangere', 'Davangere', 'Davangere', 'Karnataka', 'apmc', 'RMC Yard, Davangere, Karnataka 577001', 14.4666, 75.9242, NULL, 'Maize, Onion, Paddy, Cotton, Tomato', ARRAY['Davangere','Davanagere'], false),
  ('apmc-harihar', 'APMC Yard, Harihar', 'Davangere', 'Harihar', 'Karnataka', 'sub_market_yard', 'APMC Yard, Harihar, Davangere District, Karnataka 577601', 14.5129, 75.8072, NULL, 'Paddy, Maize, Onion, Groundnut', ARRAY['Harihar'], false),
  ('apmc-channagiri', 'APMC Yard, Channagiri', 'Davangere', 'Channagiri', 'Karnataka', 'apmc', 'APMC Yard, Channagiri, Davangere District, Karnataka 577213', 14.0240, 75.9258, NULL, 'Arecanut, Maize, Coconut, Banana', ARRAY['Channagiri'], false),
  -- Other Major Hubs (9)
  ('apmc-hubballi-amargol', 'APMC Amargol Main Yard, Hubballi', 'Dharwad', 'Hubballi', 'Karnataka', 'apmc', 'APMC Yard, Amargol, Hubballi, Dharwad District, Karnataka 580025', 15.3977, 75.0964, NULL, 'Onion, Potato, Cotton, Chilli, Maize', ARRAY['Hubli','Hubballi','Hubli (Amargol)','Amargol'], false),
  ('apmc-dharwad', 'New APMC Yard, Dharwad', 'Dharwad', 'Dharwad', 'Karnataka', 'apmc', 'New APMC Yard, Dharwad, Karnataka 580001', 15.4725, 75.0153, NULL, 'Onion, Potato, Soybean, Groundnut', ARRAY['Dharwad'], false),
  ('apmc-belagavi', 'APMC Main Yard, Belagavi', 'Belagavi', 'Belagavi', 'Karnataka', 'apmc', 'APMC Market Yard, Kangrali Road, Belagavi, Karnataka 590010', 15.8873, 74.5034, NULL, 'Potato, Onion, Sugarcane, Vegetables', ARRAY['Belgaum','Belagavi'], false),
  ('apmc-mangaluru', 'APMC Main Yard, Baikampady (Mangaluru)', 'Dakshina Kannada', 'Mangaluru', 'Karnataka', 'apmc', 'APMC Market Yard, Baikampady, Mangaluru, Dakshina Kannada, Karnataka 575011', 12.9141, 74.8560, NULL, 'Arecanut, Coconut, Banana, Cashew', ARRAY['Mangalore','Mangaluru','Baikampady'], false),
  ('apmc-chitradurga', 'APMC Main Yard, Chitradurga', 'Chitradurga', 'Chitradurga', 'Karnataka', 'apmc', 'APMC Yard, Chitradurga, Karnataka 577501', 14.2226, 76.3980, NULL, 'Onion, Groundnut, Maize, Tomato', ARRAY['Chitradurga'], false),
  ('apmc-ballari', 'APMC Main Yard, Ballari', 'Ballari', 'Ballari', 'Karnataka', 'apmc', 'APMC Yard, Ballari, Karnataka 583101', 15.1394, 76.9214, NULL, 'Chilli, Onion, Cotton, Paddy', ARRAY['Bellary','Ballari'], false),
  ('apmc-kalaburagi', 'APMC Main Yard, Kalaburagi', 'Kalaburagi', 'Kalaburagi', 'Karnataka', 'apmc', 'Nehru Gunj APMC Yard, Kalaburagi, Karnataka 585104', 17.3297, 76.8343, NULL, 'Tur Dal (Arhar), Jowar, Bengal Gram, Onion', ARRAY['Gulbarga','Kalaburagi'], false),
  ('apmc-vijayapura', 'APMC Main Yard, Vijayapura', 'Vijayapura', 'Vijayapura', 'Karnataka', 'apmc', 'APMC Yard, Vijayapura, Karnataka 586101', 16.8302, 75.7100, NULL, 'Grapes, Onion, Maize, Tur Dal, Pomegranate', ARRAY['Bijapur','Vijayapura'], false),
  ('apmc-raichur', 'APMC Main Yard, Raichur', 'Raichur', 'Raichur', 'Karnataka', 'apmc', 'Rajendra Gunj APMC Yard, Raichur, Karnataka 584101', 16.2076, 77.3463, NULL, 'Paddy, Cotton, Tur Dal, Sunflower', ARRAY['Raichur'], false)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  district = EXCLUDED.district,
  taluk = EXCLUDED.taluk,
  state = EXCLUDED.state,
  market_type = EXCLUDED.market_type,
  address = EXCLUDED.address,
  lat = EXCLUDED.lat,
  lng = EXCLUDED.lng,
  website = COALESCE(EXCLUDED.website, public.markets.website),
  demand_note = EXCLUDED.demand_note,
  agmarknet_aliases = EXCLUDED.agmarknet_aliases,
  is_demo = false;

-- 2. Extend public.market_prices for official AGMARKNET daily records & history
ALTER TABLE public.market_prices
  ADD COLUMN IF NOT EXISTS state text NOT NULL DEFAULT 'Karnataka',
  ADD COLUMN IF NOT EXISTS district text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS market_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS commodity text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS variety text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS grade text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS min_price_per_kg numeric,
  ADD COLUMN IF NOT EXISTS max_price_per_kg numeric,
  ADD COLUMN IF NOT EXISTS modal_price_per_kg numeric,
  ADD COLUMN IF NOT EXISTS dataset_id text,
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS last_updated_at timestamptz NOT NULL DEFAULT now();

UPDATE public.market_prices p
SET
  modal_price_per_kg = COALESCE(p.modal_price_per_kg, p.price_per_kg),
  commodity = CASE WHEN p.commodity = '' THEN p.crop_name ELSE p.commodity END,
  district = CASE WHEN p.district = '' THEN COALESCE(m.district, '') ELSE p.district END,
  market_name = CASE WHEN p.market_name = '' THEN COALESCE(m.name, '') ELSE p.market_name END
FROM public.markets m
WHERE m.id = p.market_id;

-- Deduplicate before creating unique index (keeps newest row if any duplicates exist)
DELETE FROM public.market_prices a
USING public.market_prices b
WHERE a.ctid < b.ctid
  AND a.market_id = b.market_id
  AND lower(a.crop_name) = lower(b.crop_name)
  AND lower(coalesce(a.variety, '')) = lower(coalesce(b.variety, ''))
  AND lower(coalesce(a.grade, '')) = lower(coalesce(b.grade, ''))
  AND a.price_date = b.price_date
  AND a.is_demo = b.is_demo;

CREATE UNIQUE INDEX IF NOT EXISTS market_prices_dedup_idx
  ON public.market_prices (market_id, lower(crop_name), lower(coalesce(variety, '')), lower(coalesce(grade, '')), price_date, is_demo);

CREATE INDEX IF NOT EXISTS market_prices_lookup_idx
  ON public.market_prices (is_demo, price_date DESC, market_id);

-- Atomic upsert RPC for official daily AGMARKNET sync (service_role only)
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
      (_r->>'price_date')::date,
      coalesce(nullif(trim(_r->>'source'), ''), 'AGMARKNET · data.gov.in'),
      nullif(trim(_r->>'dataset_id'), ''),
      nullif(trim(_r->>'source_url'), ''),
      false,
      coalesce((_r->>'last_updated_at')::timestamptz, now())
    )
    ON CONFLICT (market_id, lower(crop_name), lower(coalesce(variety, '')), lower(coalesce(grade, '')), price_date, is_demo)
    DO UPDATE SET
      price_per_kg = EXCLUDED.price_per_kg,
      modal_price_per_kg = EXCLUDED.modal_price_per_kg,
      min_price_per_kg = EXCLUDED.min_price_per_kg,
      max_price_per_kg = EXCLUDED.max_price_per_kg,
      commodity = EXCLUDED.commodity,
      district = EXCLUDED.district,
      market_name = EXCLUDED.market_name,
      source = EXCLUDED.source,
      dataset_id = EXCLUDED.dataset_id,
      source_url = EXCLUDED.source_url,
      last_updated_at = EXCLUDED.last_updated_at;
    _cnt := _cnt + 1;
  END LOOP;
  RETURN _cnt;
END $$;

REVOKE EXECUTE ON FUNCTION public.upsert_official_market_prices(jsonb) FROM anon, public, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_official_market_prices(jsonb) TO service_role;

-- 3. Official sync logs table
CREATE TABLE IF NOT EXISTS public.market_price_sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_id text NOT NULL,
  source_url text NOT NULL,
  status text NOT NULL CHECK (status IN ('success', 'partial', 'skipped_cached', 'missing_key', 'error')),
  records_fetched integer NOT NULL DEFAULT 0,
  records_upserted integer NOT NULL DEFAULT 0,
  unmatched_markets text[] NOT NULL DEFAULT '{}',
  latest_arrival_date date,
  error_message text,
  synced_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.market_price_sync_logs TO authenticated;
GRANT ALL ON public.market_price_sync_logs TO service_role;
ALTER TABLE public.market_price_sync_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sync logs readable" ON public.market_price_sync_logs;
CREATE POLICY "sync logs readable" ON public.market_price_sync_logs FOR SELECT TO authenticated USING (true);

-- 4. Audit columns on public.crops for reference pricing
ALTER TABLE public.crops
  ADD COLUMN IF NOT EXISTS reference_max_price_per_kg numeric,
  ADD COLUMN IF NOT EXISTS reference_market_id uuid REFERENCES public.markets(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reference_market_name text;

-- 5. Deterministic single-market official reference lookup (no arbitrary district average, no demo fallback)
DROP FUNCTION IF EXISTS public.crop_reference_price(text, text);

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
      (_preferred_market_id IS NOT NULL AND m.id = _preferred_market_id) AS preferred_match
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
      WHEN _preferred_market_id IS NOT NULL THEN 'Selected market modal price at ' || matched.m_name
      ELSE 'Latest valid official modal price at ' || matched.m_name || ' (' || matched.m_district || ')'
    END AS selection_reason
  FROM matched, cnt
  ORDER BY
    matched.preferred_match DESC,
    matched.price_date DESC,
    matched.exact_crop DESC,
    CASE WHEN matched.market_type = 'apmc' THEN 0 ELSE 1 END ASC,
    matched.m_name ASC
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.crop_reference_price(text, text, uuid) TO authenticated;

-- 6. Strict backend enforcement: modal + ₹2/kg max, reject missing/stale official reference
DROP TRIGGER IF EXISTS crops_price_floor ON public.crops;
DROP TRIGGER IF EXISTS crops_price_limit ON public.crops;
DROP FUNCTION IF EXISTS public.enforce_crop_price_floor();

CREATE OR REPLACE FUNCTION public.enforce_crop_price_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM public.crop_reference_price(NEW.name, NEW.district, NEW.reference_market_id);

  IF r.price_per_kg IS NULL THEN
    RAISE EXCEPTION 'Official reference price unavailable for % in %. A valid recent official AGMARKNET modal price (within 7 days) is required before publishing.', NEW.name, coalesce(nullif(trim(NEW.district), ''), 'selected district');
  END IF;

  IF NEW.price_per_kg IS NULL OR NEW.price_per_kg <= 0 THEN
    RAISE EXCEPTION 'Listing price must be greater than ₹0/kg.';
  END IF;

  IF NEW.price_per_kg > r.max_permitted_price_per_kg THEN
    RAISE EXCEPTION 'Listing price ₹%/kg exceeds maximum permitted ₹%/kg (official modal ₹%/kg + ₹2/kg at % on %).',
      NEW.price_per_kg, r.max_permitted_price_per_kg, r.price_per_kg, r.market_name, r.price_date;
  END IF;

  NEW.reference_price_per_kg := r.price_per_kg;
  NEW.reference_max_price_per_kg := r.max_permitted_price_per_kg;
  NEW.reference_market_id := r.market_id;
  NEW.reference_market_name := r.market_name;
  NEW.reference_source := r.source;
  NEW.reference_date := r.price_date;
  NEW.reference_is_demo := false;
  RETURN NEW;
END $$;

CREATE TRIGGER crops_price_limit
  BEFORE INSERT OR UPDATE OF price_per_kg, name, district ON public.crops
  FOR EACH ROW EXECUTE FUNCTION public.enforce_crop_price_limit();

-- Update publish_crop_listing to accept optional reference_market_id
CREATE OR REPLACE FUNCTION public.publish_crop_listing(_crop jsonb, _evidence jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _id uuid := (_crop->>'id')::uuid; _ev jsonb;
BEGIN
  IF NOT has_role(auth.uid(),'farmer') THEN RAISE EXCEPTION 'only farmers can list crops'; END IF;
  IF _id IS NULL THEN RAISE EXCEPTION 'missing listing id'; END IF;
  INSERT INTO crops (
    id, farmer_id, name, quantity_kg, price_per_kg, quality, location, district,
    available_from, harvest_date, lat, lng, location_precision, notes, reference_market_id
  )
  VALUES (
    _id,
    auth.uid(),
    trim(_crop->>'name'),
    (_crop->>'quantity_kg')::numeric,
    (_crop->>'price_per_kg')::numeric,
    coalesce(nullif(trim(_crop->>'quality'),''),'Grade A'),
    coalesce(trim(_crop->>'location'),''),
    nullif(trim(_crop->>'district'),''),
    coalesce((_crop->>'available_from')::date, current_date),
    nullif(_crop->>'harvest_date','')::date,
    (_crop->>'lat')::double precision,
    (_crop->>'lng')::double precision,
    nullif(_crop->>'location_precision',''),
    nullif(trim(_crop->>'notes'),''),
    nullif(_crop->>'reference_market_id','')::uuid
  );
  FOR _ev IN SELECT * FROM jsonb_array_elements(coalesce(_evidence, '[]'::jsonb)) LOOP
    PERFORM _attach_crop_evidence(_id, _ev->>'kind', _ev->>'path', (_ev->>'duration_seconds')::numeric);
  END LOOP;
  RETURN _id;
END $$;

-- Update buyer propose_order check so offers remain positive and cannot undercut modal price unfairly
CREATE OR REPLACE FUNCTION public.propose_order(_crop_name text, _delivery_location text, _demand_id uuid, _items jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
    IF _c.reference_price_per_kg IS NOT NULL AND _price < least(_c.price_per_kg, _c.reference_price_per_kg) THEN
      RAISE EXCEPTION 'Offer ₹%/kg for % is below the allowed floor ₹%/kg', _price, _c.name, least(_c.price_per_kg, _c.reference_price_per_kg);
    END IF;
    IF _price <= 0 THEN RAISE EXCEPTION 'offer price must be positive'; END IF;
    INSERT INTO order_items (order_id, crop_id, farmer_id, quantity_kg, price_per_kg)
    VALUES (_oid, _c.id, _c.farmer_id, (_it->>'quantity_kg')::numeric, _price);
  END LOOP;
  RETURN _oid;
END $$;
