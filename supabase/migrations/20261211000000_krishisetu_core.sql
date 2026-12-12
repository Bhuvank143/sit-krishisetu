create type public.app_role as enum ('farmer','buyer','transporter');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  business_name text,
  location text,
  phone text,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "profiles readable by signed in" on public.profiles for select to authenticated using (true);
create policy "own profile insert" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid());

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "roles readable" on public.user_roles for select to authenticated using (true);

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id=_user_id and role=_role) $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email,'@',1)))
  on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.complete_onboarding(_role app_role, _display_name text, _business text, _location text, _phone text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists (select 1 from user_roles where user_id = auth.uid()) then raise exception 'role already chosen'; end if;
  insert into user_roles (user_id, role) values (auth.uid(), _role);
  insert into profiles (id, display_name, business_name, location, phone)
  values (auth.uid(), _display_name, _business, _location, _phone)
  on conflict (id) do update set display_name=excluded.display_name, business_name=excluded.business_name, location=excluded.location, phone=excluded.phone;
end $$;

create table public.crops (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null,
  name text not null,
  quantity_kg numeric not null check (quantity_kg > 0),
  price_per_kg numeric not null check (price_per_kg >= 0),
  quality text not null default 'Grade A',
  location text not null default '',
  available_from date not null default current_date,
  status text not null default 'listed' check (status in ('listed','sold','withdrawn')),
  notes text,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.crops to authenticated;
grant all on public.crops to service_role;
alter table public.crops enable row level security;
create policy "crops readable" on public.crops for select to authenticated using (true);
create policy "farmer inserts own crops" on public.crops for insert to authenticated with check (farmer_id = auth.uid() and public.has_role(auth.uid(),'farmer'));
create policy "farmer updates own crops" on public.crops for update to authenticated using (farmer_id = auth.uid());
create policy "farmer deletes own crops" on public.crops for delete to authenticated using (farmer_id = auth.uid());

create table public.demands (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null,
  crop_name text not null,
  quantity_kg numeric not null check (quantity_kg > 0),
  target_price_per_kg numeric not null check (target_price_per_kg >= 0),
  delivery_location text not null default '',
  needed_by date,
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.demands to authenticated;
grant all on public.demands to service_role;
alter table public.demands enable row level security;
create policy "demands readable" on public.demands for select to authenticated using (true);
create policy "buyer inserts demand" on public.demands for insert to authenticated with check (buyer_id = auth.uid() and public.has_role(auth.uid(),'buyer'));
create policy "buyer updates demand" on public.demands for update to authenticated using (buyer_id = auth.uid());
create policy "buyer deletes demand" on public.demands for delete to authenticated using (buyer_id = auth.uid());

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  transporter_id uuid not null,
  vehicle_type text not null,
  registration text,
  capacity_kg numeric not null check (capacity_kg > 0),
  rate_per_km numeric not null check (rate_per_km >= 0),
  available boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.vehicles to authenticated;
grant all on public.vehicles to service_role;
alter table public.vehicles enable row level security;
create policy "vehicles readable" on public.vehicles for select to authenticated using (true);
create policy "transporter inserts vehicle" on public.vehicles for insert to authenticated with check (transporter_id = auth.uid() and public.has_role(auth.uid(),'transporter'));
create policy "transporter updates vehicle" on public.vehicles for update to authenticated using (transporter_id = auth.uid());
create policy "transporter deletes vehicle" on public.vehicles for delete to authenticated using (transporter_id = auth.uid());

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no serial,
  buyer_id uuid not null,
  demand_id uuid references public.demands(id) on delete set null,
  crop_name text not null,
  delivery_location text not null default '',
  status text not null default 'aggregating' check (status in ('aggregating','confirmed','in_transit','arrived','delivered','cancelled')),
  transporter_id uuid,
  accepted_fare numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  crop_id uuid not null references public.crops(id) on delete cascade,
  farmer_id uuid not null,
  quantity_kg numeric not null check (quantity_kg > 0),
  price_per_kg numeric not null,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now()
);
create table public.transport_quotes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  transporter_id uuid not null,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  fare numeric not null check (fare >= 0),
  note text,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now(),
  unique (order_id, transporter_id)
);
grant select on public.orders, public.order_items, public.transport_quotes to authenticated;
grant all on public.orders, public.order_items, public.transport_quotes to service_role;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.transport_quotes enable row level security;

create or replace function public.can_view_order(_order_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from orders o where o.id=_order_id and (o.buyer_id=auth.uid() or o.transporter_id=auth.uid()))
    or exists (select 1 from order_items i where i.order_id=_order_id and i.farmer_id=auth.uid())
    or (public.has_role(auth.uid(),'transporter') and exists (
      select 1 from orders o where o.id=_order_id and o.status='aggregating'
        and exists (select 1 from order_items i where i.order_id=o.id and i.status='accepted')))
$$;
create policy "order visible to participants" on public.orders for select to authenticated using (public.can_view_order(id));
create policy "items visible to participants" on public.order_items for select to authenticated using (public.can_view_order(order_id));
create policy "quotes visible to buyer or owner" on public.transport_quotes for select to authenticated using (
  transporter_id = auth.uid() or exists (select 1 from orders o where o.id=order_id and o.buyer_id=auth.uid()));

-- Workflow RPCs
create or replace function public.propose_order(_crop_name text, _delivery_location text, _demand_id uuid, _items jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare _oid uuid; _it jsonb; _c crops;
begin
  if not has_role(auth.uid(),'buyer') then raise exception 'only buyers can propose orders'; end if;
  if jsonb_array_length(_items) = 0 then raise exception 'select at least one listing'; end if;
  insert into orders (buyer_id, demand_id, crop_name, delivery_location) values (auth.uid(), _demand_id, _crop_name, _delivery_location) returning id into _oid;
  for _it in select * from jsonb_array_elements(_items) loop
    select * into _c from crops where id = (_it->>'crop_id')::uuid and status='listed';
    if _c.id is null then raise exception 'listing unavailable'; end if;
    if (_it->>'quantity_kg')::numeric > _c.quantity_kg then raise exception 'quantity exceeds available for %', _c.name; end if;
    insert into order_items (order_id, crop_id, farmer_id, quantity_kg, price_per_kg)
    values (_oid, _c.id, _c.farmer_id, (_it->>'quantity_kg')::numeric, _c.price_per_kg);
  end loop;
  return _oid;
end $$;

create or replace function public.respond_order_item(_item_id uuid, _accept boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update order_items set status = case when _accept then 'accepted' else 'rejected' end
  where id=_item_id and farmer_id=auth.uid() and status='pending'
    and exists (select 1 from orders o where o.id=order_id and o.status='aggregating');
  if not found then raise exception 'cannot respond to this request'; end if;
end $$;

create or replace function public.submit_quote(_order_id uuid, _fare numeric, _vehicle_id uuid, _note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not has_role(auth.uid(),'transporter') then raise exception 'only transporters can quote'; end if;
  if not exists (select 1 from orders o where o.id=_order_id and o.status='aggregating'
     and exists (select 1 from order_items i where i.order_id=o.id and i.status='accepted')) then
    raise exception 'shipment not open for quotes'; end if;
  insert into transport_quotes (order_id, transporter_id, vehicle_id, fare, note)
  values (_order_id, auth.uid(), _vehicle_id, _fare, _note)
  on conflict (order_id, transporter_id) do update set fare=excluded.fare, vehicle_id=excluded.vehicle_id, note=excluded.note, status='pending';
end $$;

create or replace function public.accept_quote(_quote_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _q transport_quotes;
begin
  select * into _q from transport_quotes where id=_quote_id;
  if not exists (select 1 from orders where id=_q.order_id and buyer_id=auth.uid() and status='aggregating') then
    raise exception 'cannot confirm this order'; end if;
  update transport_quotes set status = case when id=_quote_id then 'accepted' else 'rejected' end where order_id=_q.order_id;
  update order_items set status='rejected' where order_id=_q.order_id and status='pending';
  update orders set status='confirmed', transporter_id=_q.transporter_id, accepted_fare=_q.fare, updated_at=now() where id=_q.order_id;
  update crops c set quantity_kg = c.quantity_kg - i.quantity_kg,
    status = case when c.quantity_kg - i.quantity_kg <= 0 then 'sold' else c.status end
  from order_items i where i.order_id=_q.order_id and i.status='accepted' and i.crop_id=c.id and c.quantity_kg - i.quantity_kg >= 0;
end $$;

create or replace function public.advance_shipment(_order_id uuid, _status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if _status = 'in_transit' then
    update orders set status='in_transit', updated_at=now() where id=_order_id and transporter_id=auth.uid() and status='confirmed';
  elsif _status = 'arrived' then
    update orders set status='arrived', updated_at=now() where id=_order_id and transporter_id=auth.uid() and status='in_transit';
  elsif _status = 'delivered' then
    update orders set status='delivered', updated_at=now() where id=_order_id and buyer_id=auth.uid() and status in ('arrived','in_transit');
  elsif _status = 'cancelled' then
    update orders set status='cancelled', updated_at=now() where id=_order_id and buyer_id=auth.uid() and status='aggregating';
  else raise exception 'invalid status'; end if;
  if not found then raise exception 'status change not allowed'; end if;
end $$;

revoke execute on function public.propose_order, public.respond_order_item, public.submit_quote, public.accept_quote, public.advance_shipment, public.complete_onboarding from anon, public;
grant execute on function public.propose_order, public.respond_order_item, public.submit_quote, public.accept_quote, public.advance_shipment, public.complete_onboarding to authenticated;

alter publication supabase_realtime add table public.crops, public.demands, public.orders, public.order_items, public.transport_quotes, public.vehicles;