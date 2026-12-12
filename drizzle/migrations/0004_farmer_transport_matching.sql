-- Add optional base location coordinates on transporter vehicles for proximity matching
ALTER TABLE public.vehicles
  ADD COLUMN IF NOT EXISTS base_location text,
  ADD COLUMN IF NOT EXISTS base_district text,
  ADD COLUMN IF NOT EXISTS base_lat double precision CHECK (base_lat IS NULL OR (base_lat BETWEEN -90 AND 90)),
  ADD COLUMN IF NOT EXISTS base_lng double precision CHECK (base_lng IS NULL OR (base_lng BETWEEN -180 AND 180));

-- Direct farmer-to-transporter booking requests for a selected market
CREATE TABLE public.transport_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_no serial,
  farmer_id uuid NOT NULL,
  crop_id uuid REFERENCES public.crops(id) ON DELETE SET NULL,
  market_id uuid NOT NULL REFERENCES public.markets(id) ON DELETE CASCADE,
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  transporter_id uuid NOT NULL,
  crop_name text NOT NULL,
  quantity_kg numeric NOT NULL CHECK (quantity_kg > 0),
  pickup_location text NOT NULL DEFAULT '',
  pickup_lat double precision,
  pickup_lng double precision,
  preferred_date date NOT NULL DEFAULT current_date,
  estimated_distance_km numeric NOT NULL CHECK (estimated_distance_km >= 0),
  estimated_duration_min integer NOT NULL CHECK (estimated_duration_min >= 0),
  estimated_fare numeric NOT NULL CHECK (estimated_fare >= 0),
  is_fare_estimated boolean NOT NULL DEFAULT true,
  note text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'in_transit', 'delivered', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.transport_requests TO authenticated;
GRANT ALL ON public.transport_requests TO service_role;
ALTER TABLE public.transport_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "transport requests visible to participants"
  ON public.transport_requests
  FOR SELECT
  TO authenticated
  USING (farmer_id = auth.uid() OR transporter_id = auth.uid());

CREATE INDEX transport_requests_farmer_idx ON public.transport_requests(farmer_id);
CREATE INDEX transport_requests_transporter_idx ON public.transport_requests(transporter_id);

CREATE OR REPLACE FUNCTION public.request_vehicle_transport(
  _market_id uuid,
  _vehicle_id uuid,
  _crop_id uuid,
  _crop_name text,
  _quantity_kg numeric,
  _pickup_location text,
  _pickup_lat double precision,
  _pickup_lng double precision,
  _preferred_date date,
  _estimated_distance_km numeric,
  _estimated_duration_min integer,
  _estimated_fare numeric,
  _note text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _v vehicles;
  _rid uuid;
BEGIN
  IF NOT has_role(auth.uid(), 'farmer') THEN
    RAISE EXCEPTION 'only farmers can request transport';
  END IF;
  IF _quantity_kg IS NULL OR _quantity_kg <= 0 THEN
    RAISE EXCEPTION 'quantity must be positive';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM markets WHERE id = _market_id) THEN
    RAISE EXCEPTION 'market not found';
  END IF;
  SELECT * INTO _v FROM vehicles WHERE id = _vehicle_id;
  IF _v.id IS NULL OR NOT _v.available THEN
    RAISE EXCEPTION 'vehicle is not available';
  END IF;
  IF _preferred_date < current_date THEN
    RAISE EXCEPTION 'preferred date cannot be in the past';
  END IF;

  INSERT INTO transport_requests (
    farmer_id,
    crop_id,
    market_id,
    vehicle_id,
    transporter_id,
    crop_name,
    quantity_kg,
    pickup_location,
    pickup_lat,
    pickup_lng,
    preferred_date,
    estimated_distance_km,
    estimated_duration_min,
    estimated_fare,
    is_fare_estimated,
    note
  )
  VALUES (
    auth.uid(),
    _crop_id,
    _market_id,
    _v.id,
    _v.transporter_id,
    trim(_crop_name),
    _quantity_kg,
    coalesce(trim(_pickup_location), ''),
    _pickup_lat,
    _pickup_lng,
    coalesce(_preferred_date, current_date),
    greatest(coalesce(_estimated_distance_km, 0), 0),
    greatest(coalesce(_estimated_duration_min, 0), 0),
    greatest(coalesce(_estimated_fare, 0), 0),
    true,
    nullif(trim(_note), '')
  )
  RETURNING id INTO _rid;

  RETURN _rid;
END $$;

CREATE OR REPLACE FUNCTION public.respond_transport_request(_request_id uuid, _accept boolean, _note text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE transport_requests
  SET
    status = CASE WHEN _accept THEN 'accepted' ELSE 'declined' END,
    note = coalesce(nullif(trim(_note), ''), note),
    updated_at = now()
  WHERE id = _request_id
    AND transporter_id = auth.uid()
    AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'cannot respond to this transport request';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.advance_farmer_transport(_request_id uuid, _status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _status = 'in_transit' THEN
    UPDATE transport_requests
    SET status = 'in_transit', updated_at = now()
    WHERE id = _request_id AND transporter_id = auth.uid() AND status = 'accepted';
  ELSIF _status = 'delivered' THEN
    UPDATE transport_requests
    SET status = 'delivered', updated_at = now()
    WHERE id = _request_id AND (transporter_id = auth.uid() OR farmer_id = auth.uid()) AND status IN ('accepted', 'in_transit');
  ELSIF _status = 'cancelled' THEN
    UPDATE transport_requests
    SET status = 'cancelled', updated_at = now()
    WHERE id = _request_id AND farmer_id = auth.uid() AND status IN ('pending', 'accepted');
  ELSE
    RAISE EXCEPTION 'invalid transport status';
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'transport status change not allowed';
  END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.request_vehicle_transport, public.respond_transport_request, public.advance_farmer_transport FROM anon, public;
GRANT EXECUTE ON FUNCTION public.request_vehicle_transport, public.respond_transport_request, public.advance_farmer_transport TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.transport_requests;
