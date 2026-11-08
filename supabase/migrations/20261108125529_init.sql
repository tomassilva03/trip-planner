-- Trip planner schema. One shared login: every signed-in user can read and write
-- everything; anonymous requests see nothing.
--
-- To add per-person accounts later: create trip_members(trip_id, user_id) and replace
-- each "using (true)" below with
--   exists (select 1 from trip_members m where m.trip_id = <table>.trip_id and m.user_id = auth.uid())

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  start_date date not null,
  end_date date not null,
  timezone text not null default 'America/New_York',
  travelers text[] not null default '{Tomás,Inês}',
  hotel_name text,
  hotel_address text,
  hotel_lat double precision check (hotel_lat between -90 and 90),
  hotel_lng double precision check (hotel_lng between -180 and 180),
  hotel_notes text,
  hotel_check_in text,
  hotel_check_out text,
  flights text,
  usd_to_eur numeric not null default 0.90 check (usd_to_eur > 0 and usd_to_eur <= 10),
  gbp_to_eur numeric not null default 1.19 check (gbp_to_eur > 0 and gbp_to_eur <= 10),
  buffer_pct numeric not null default 10 check (buffer_pct between 0 and 100),
  food_usd_per_person_day numeric not null default 70 check (food_usd_per_person_day between 0 and 10000),
  created_at timestamptz not null default now(),
  constraint trips_dates check (end_date >= start_date and end_date - start_date <= 60),
  constraint trips_travelers check (cardinality(travelers) between 1 and 8)
);

create table public.places (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips on delete cascade,
  slug text,
  name text not null check (length(name) between 1 and 200),
  category text not null check (category in (
    'Views & landmarks', 'Parks & walks', 'Museums', 'Food',
    'Shopping', 'Nightlife', 'Games & shows', 'Activities')),
  description text check (length(description) <= 2000),
  cost_usd_pp numeric check (cost_usd_pp >= 0),            -- null = price not checked, 0 = free
  cost_override_usd_pp numeric check (cost_override_usd_pp >= 0), -- the couple's own price; wins
  cost_note text check (length(cost_note) <= 1000),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  off_map boolean not null default false,
  fixed_date date,
  photo_path text,
  photo_credit text,
  photo_source_url text,
  photo_license text,
  created_at timestamptz not null default now(),
  constraint places_slug_unique unique (trip_id, slug),
  constraint places_latlng_both check ((lat is null) = (lng is null))
);
create index places_trip_idx on public.places (trip_id);

create table public.plan_items (            -- a place can be on at most one day
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips on delete cascade,
  place_id uuid not null unique references public.places on delete cascade,
  day_date date not null,
  position int not null default 0
);
create index plan_items_trip_idx on public.plan_items (trip_id, day_date, position);

create table public.votes (
  place_id uuid not null references public.places on delete cascade,
  person text not null check (length(person) between 1 and 60),
  value smallint not null default 0 check (value between 0 and 3),  -- 0 none, 1 yes, 2 maybe, 3 no
  primary key (place_id, person)
);

create table public.budget_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips on delete cascade,
  name text not null check (length(name) between 1 and 200),
  currency text not null check (currency in ('EUR', 'USD', 'GBP')),
  unit numeric not null check (unit >= 0),
  qty numeric not null default 1 check (qty >= 0),
  checked boolean not null default false,   -- true = a real quoted price, false = an estimate
  note text check (length(note) <= 1000),
  -- 'meals': unit comes from trips.food_usd_per_person_day and qty from travellers x days
  kind text not null default 'fixed' check (kind in ('fixed', 'meals')),
  position int not null default 0
);
create index budget_items_trip_idx on public.budget_items (trip_id, position);

create table public.route_cache (
  key text primary key check (length(key) <= 200),  -- e.g. 'walk:lat,lng:lat,lng'
  geojson jsonb not null,
  distance_m int,
  duration_s int,
  created_at timestamptz not null default now()
);

-- Plan items must stay inside their trip: same trip as the place, a date within the
-- trip, and the event's own date for places with a fixed date.
create function public.check_plan_item() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  p record;
  t record;
begin
  select trip_id, fixed_date into p from public.places where id = new.place_id;
  if p.trip_id is distinct from new.trip_id then
    raise exception 'place belongs to another trip';
  end if;
  select start_date, end_date into t from public.trips where id = new.trip_id;
  if new.day_date < t.start_date or new.day_date > t.end_date then
    raise exception 'day is outside the trip dates';
  end if;
  if p.fixed_date is not null and p.fixed_date <> new.day_date then
    raise exception 'this event can only be on %', p.fixed_date;
  end if;
  return new;
end $$;

create trigger plan_items_check before insert or update on public.plan_items
  for each row execute function public.check_plan_item();

-- Row Level Security: signed-in users only.
alter table public.trips enable row level security;
alter table public.places enable row level security;
alter table public.plan_items enable row level security;
alter table public.votes enable row level security;
alter table public.budget_items enable row level security;
alter table public.route_cache enable row level security;

create policy "signed in" on public.trips for all to authenticated using (true) with check (true);
create policy "signed in" on public.places for all to authenticated using (true) with check (true);
create policy "signed in" on public.plan_items for all to authenticated using (true) with check (true);
create policy "signed in" on public.votes for all to authenticated using (true) with check (true);
create policy "signed in" on public.budget_items for all to authenticated using (true) with check (true);
create policy "signed in" on public.route_cache for all to authenticated using (true) with check (true);

-- Belt and braces: the anon role gets no table privileges at all.
revoke all on public.trips, public.places, public.plan_items, public.votes,
  public.budget_items, public.route_cache from anon;
revoke execute on function public.check_plan_item() from anon, public;

-- Storage: private bucket for place photos. Read through signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('place-photos', 'place-photos', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "place photos read" on storage.objects for select to authenticated
  using (bucket_id = 'place-photos');
create policy "place photos insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'place-photos');
create policy "place photos update" on storage.objects for update to authenticated
  using (bucket_id = 'place-photos') with check (bucket_id = 'place-photos');
create policy "place photos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'place-photos');
