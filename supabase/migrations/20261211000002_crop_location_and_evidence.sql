-- Listing location (village/district level, never a home address) and harvest info
alter table public.crops
  add column district text,
  add column lat double precision check (lat is null or (lat between -90 and 90)),
  add column lng double precision check (lng is null or (lng between -180 and 180)),
  add column location_precision text check (location_precision is null or location_precision in ('farm_approx','village','district','area')),
  add column harvest_date date;

-- Photo / video evidence attached to a crop listing
create table public.crop_evidence (
  id uuid primary key default gen_random_uuid(),
  crop_id uuid not null references public.crops(id) on delete cascade,
  farmer_id uuid not null,
  kind text not null check (kind in ('photo','video')),
  storage_path text not null unique,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  duration_seconds numeric,
  status text not null default 'uploaded' check (status in ('uploaded','verification_pending','verified')),
  created_at timestamptz not null default now(),
  unique (crop_id, kind)
);
grant select on public.crop_evidence to authenticated;
grant all on public.crop_evidence to service_role;
alter table public.crop_evidence enable row level security;
create policy "evidence readable by signed in" on public.crop_evidence for select to authenticated using (true);
create index crop_evidence_crop_idx on public.crop_evidence(crop_id);

-- Storage access rules for the private crop-evidence bucket
create policy "farmers upload evidence to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'crop-evidence' and (storage.foldername(name))[1] = auth.uid()::text and public.has_role(auth.uid(),'farmer'));
create policy "evidence readable when attached or own" on storage.objects for select to authenticated
  using (bucket_id = 'crop-evidence' and ((storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.crop_evidence e where e.storage_path = name)));
create policy "farmers delete own evidence files" on storage.objects for delete to authenticated
  using (bucket_id = 'crop-evidence' and (storage.foldername(name))[1] = auth.uid()::text);

-- Internal: validate an uploaded object and attach it to the caller's listing
create or replace function public._attach_crop_evidence(_crop_id uuid, _kind text, _path text, _duration numeric)
returns uuid language plpgsql security definer set search_path = public as $$
declare _mime text; _size bigint; _id uuid;
begin
  if not exists (select 1 from crops where id = _crop_id and farmer_id = auth.uid()) then
    raise exception 'you can only add evidence to your own listing'; end if;
  if _kind not in ('photo','video') then raise exception 'invalid evidence type'; end if;
  if _path is null or _path not like auth.uid()::text || '/' || _crop_id::text || '/%' then
    raise exception 'invalid evidence path'; end if;
  select split_part(o.metadata->>'mimetype', ';', 1), (o.metadata->>'size')::bigint into _mime, _size
    from storage.objects o where o.bucket_id = 'crop-evidence' and o.name = _path;
  if _mime is null then raise exception 'upload not found — please upload the file again'; end if;
  if _kind = 'video' then
    if _mime not in ('video/mp4','video/webm','video/quicktime') then raise exception 'unsupported video format'; end if;
    if _duration is null or _duration < 15 or _duration > 61 then raise exception 'video must be between 15 and 60 seconds'; end if;
  else
    if _mime not in ('image/jpeg','image/png','image/webp') then raise exception 'unsupported image format'; end if;
    _duration := null;
  end if;
  if exists (select 1 from crop_evidence where crop_id = _crop_id and kind = _kind) then
    raise exception 'this listing already has a %; remove it first', _kind; end if;
  insert into crop_evidence (crop_id, farmer_id, kind, storage_path, mime_type, size_bytes, duration_seconds, status)
  values (_crop_id, auth.uid(), _kind, _path, _mime, greatest(coalesce(_size, 1), 1), _duration, 'uploaded')
  returning id into _id;
  return _id;
end $$;
revoke execute on function public._attach_crop_evidence from anon, public, authenticated;

-- Create a listing and attach its already-uploaded evidence in one transaction
create or replace function public.publish_crop_listing(_crop jsonb, _evidence jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare _id uuid := (_crop->>'id')::uuid; _ev jsonb;
begin
  if not has_role(auth.uid(),'farmer') then raise exception 'only farmers can list crops'; end if;
  if _id is null then raise exception 'missing listing id'; end if;
  insert into crops (id, farmer_id, name, quantity_kg, price_per_kg, quality, location, district, available_from, harvest_date, lat, lng, location_precision, notes)
  values (_id, auth.uid(), trim(_crop->>'name'), (_crop->>'quantity_kg')::numeric, (_crop->>'price_per_kg')::numeric,
    coalesce(nullif(trim(_crop->>'quality'),''),'Grade A'), coalesce(trim(_crop->>'location'),''), nullif(trim(_crop->>'district'),''),
    coalesce((_crop->>'available_from')::date, current_date), nullif(_crop->>'harvest_date','')::date,
    (_crop->>'lat')::double precision, (_crop->>'lng')::double precision, nullif(_crop->>'location_precision',''), nullif(trim(_crop->>'notes'),''));
  for _ev in select * from jsonb_array_elements(coalesce(_evidence, '[]'::jsonb)) loop
    perform _attach_crop_evidence(_id, _ev->>'kind', _ev->>'path', (_ev->>'duration_seconds')::numeric);
  end loop;
  return _id;
end $$;

create or replace function public.add_crop_evidence(_crop_id uuid, _kind text, _path text, _duration numeric)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  return _attach_crop_evidence(_crop_id, _kind, _path, _duration);
end $$;

-- Detach evidence; returns the storage path so the owner can delete the file
create or replace function public.remove_crop_evidence(_evidence_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare _path text;
begin
  delete from crop_evidence where id = _evidence_id and farmer_id = auth.uid() returning storage_path into _path;
  if _path is null then raise exception 'evidence not found'; end if;
  return _path;
end $$;

revoke execute on function public.publish_crop_listing, public.add_crop_evidence, public.remove_crop_evidence from anon, public;
grant execute on function public.publish_crop_listing, public.add_crop_evidence, public.remove_crop_evidence to authenticated;

alter publication supabase_realtime add table public.crop_evidence;