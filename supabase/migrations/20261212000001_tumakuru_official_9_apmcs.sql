-- Update Tumakuru district to reflect all 9 official APMCs from https://tumkur.nic.in/en/agricultural-marketing/
-- (Batavadi Main Yard, Tiptur, Gubbi, Turuvekere, Huliyar, Kunigal, Sira, Madhugiri, Pavagada) + Koratagere sub-yard.

INSERT INTO public.markets (slug, name, district, taluk, state, market_type, address, lat, lng, website, demand_note, agmarknet_aliases, is_demo)
VALUES
  ('apmc-tumakuru-batawadi', 'Tumkur Vegetables & Flower Market — Main Yard, Batavadi', 'Tumakuru', 'Tumakuru', 'Karnataka', 'apmc', 'B.H. Road, Batavadi, Tumakuru, Karnataka 572103', 13.3492, 77.1158, 'https://tumkur.nic.in/en/agricultural-marketing/', 'Arecanut, Coconut, Groundnut, Onion, Paddy, Potato, Ragi, Tamarind, Tomato, Vegetables · Trade days: Mon, Thu, Fri (Serves Tumakuru & Siragate corridor)', ARRAY['Tumkur','Tumakuru','Batavadi','Batawadi','Tumkur Vegetables & Flower Market'], false),
  ('apmc-tiptur', 'APMC Yard, Tiptur', 'Tumakuru', 'Tiptur', 'Karnataka', 'apmc', 'Y.T. Road, Tiptur, Tumakuru District, Karnataka 572201', 13.2542, 76.4771, 'https://tumkur.nic.in/en/agricultural-marketing/', 'Copra, Coconut, Ragi, Arecanut · Trade days: Wed, Sat', ARRAY['Tiptur'], false),
  ('apmc-gubbi', 'APMC Yard, Gubbi', 'Tumakuru', 'Gubbi', 'Karnataka', 'apmc', 'Near KSRTC Bus Stand, Gubbi, Tumakuru District, Karnataka 572216', 13.3122, 76.9410, 'https://tumkur.nic.in/en/agricultural-marketing/', 'Arecanut, Coconut, Copra, Paddy, Ragi · Trade days: Mon', ARRAY['Gubbi'], false),
  ('apmc-turuvekere', 'APMC Yard, Turuvekere', 'Tumakuru', 'Turuvekere', 'Karnataka', 'apmc', 'Dabegatta Road, Turuvekere, Tumakuru District, Karnataka 572227', 13.1637, 76.6664, 'https://tumkur.nic.in/en/agricultural-marketing/', 'Arecanut, Copra, Coconut, Paddy · Trade days: Mon, Thu', ARRAY['Turuvekere','Turvekere'], false),
  ('apmc-huliyar', 'APMC Yard, Huliyar', 'Tumakuru', 'Chikkanayakanahalli', 'Karnataka', 'apmc', 'B.H. Road, Huliyar, Chikkanayakanahalli Taluk, Tumakuru District, Karnataka 572218', 13.5828, 76.5361, 'https://tumkur.nic.in/en/agricultural-marketing/', 'Arecanut, Copra, Cowpea, Green Gram, Paddy, Ragi, Sesamum · Trade days: Thu', ARRAY['Huliyar','Huliyaru','Chikkanayakanahalli'], false),
  ('apmc-kunigal', 'APMC Yard, Kunigal', 'Tumakuru', 'Kunigal', 'Karnataka', 'apmc', 'B.M. Road, Kunigal, Tumakuru District, Karnataka 572130', 13.0232, 77.0252, 'https://tumkur.nic.in/en/agricultural-marketing/', 'Coconut, Copra, Paddy, Ragi · Trade days: Wed', ARRAY['Kunigal'], false),
  ('apmc-sira', 'APMC Yard, Sira', 'Tumakuru', 'Sira', 'Karnataka', 'apmc', 'NH-4 Road, Sira, Tumakuru District, Karnataka 572137', 13.7412, 76.9009, 'https://tumkur.nic.in/en/agricultural-marketing/', 'Arecanut, Coconut, Dry Chilli, Groundnut, Paddy, Ragi, Tamarind, Tur · Trade days: Tue', ARRAY['Sira'], false),
  ('apmc-madhugiri', 'APMC Yard, Madhugiri', 'Tumakuru', 'Madhugiri', 'Karnataka', 'apmc', 'GBN Road, Madhugiri, Tumakuru District, Karnataka 572132', 13.6600, 77.2100, 'https://tumkur.nic.in/en/agricultural-marketing/', 'Alsande Gram, Groundnut, Jaggery, Maize, Paddy, Ragi · Trade days: Everyday', ARRAY['Madhugiri'], false),
  ('apmc-pavagada', 'APMC Yard, Pavagada', 'Tumakuru', 'Pavagada', 'Karnataka', 'apmc', 'Bellary Road, Pavagada, Tumakuru District, Karnataka 561202', 14.1000, 77.2700, 'https://tumkur.nic.in/en/agricultural-marketing/', 'Groundnut, Paddy, Rice, Tur · Trade days: Mon', ARRAY['Pavagada'], false),
  ('apmc-koratagere', 'APMC Sub-Market Yard, Koratagere', 'Tumakuru', 'Koratagere', 'Karnataka', 'sub_market_yard', 'APMC Yard, Koratagere, Tumakuru District, Karnataka 572129', 13.5212, 77.2394, 'https://tumkur.nic.in/en/agricultural-marketing/', 'Groundnut, Maize, Ragi, Tamarind', ARRAY['Koratagere'], false)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  district = EXCLUDED.district,
  taluk = EXCLUDED.taluk,
  market_type = EXCLUDED.market_type,
  address = EXCLUDED.address,
  lat = EXCLUDED.lat,
  lng = EXCLUDED.lng,
  website = EXCLUDED.website,
  demand_note = EXCLUDED.demand_note,
  agmarknet_aliases = EXCLUDED.agmarknet_aliases,
  is_demo = false;
