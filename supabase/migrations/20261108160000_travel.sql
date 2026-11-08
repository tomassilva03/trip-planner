-- Travel: structured flights, shared checklists for before and after the flights, and a
-- cover photo per trip. Same access as every other table: signed-in users only.

create table public.flights (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips on delete cascade,
  leg text not null default 'other' check (leg in ('outbound', 'return', 'other')),
  flight_date date not null,                 -- local date of departure
  airline text check (length(airline) <= 60),
  flight_number text check (length(flight_number) <= 12),
  from_code text not null check (from_code ~ '^[A-Z]{3}$'),
  from_name text check (length(from_name) <= 80),
  depart_time time not null,                 -- local time at the departure airport
  to_code text not null check (to_code ~ '^[A-Z]{3}$'),
  to_name text check (length(to_name) <= 80),
  arrive_time time not null,                 -- local time at the arrival airport
  arrive_day_offset smallint not null default 0 check (arrive_day_offset between 0 and 2),
  stops text check (length(stops) <= 120),   -- e.g. '1 stop, Lisbon'; null = direct
  booking_ref text check (length(booking_ref) <= 20),
  note text check (length(note) <= 500),
  created_at timestamptz not null default now()
);
create index flights_trip_idx on public.flights (trip_id, flight_date, depart_time);

create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips on delete cascade,
  stage text not null check (stage in ('before', 'outbound', 'arrival', 'return')),
  text text not null check (length(text) between 1 and 300),
  done boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index checklist_items_trip_idx on public.checklist_items (trip_id, stage, position);

-- The photo at the top of the trip: one of its own places. Null = picked automatically.
alter table public.trips
  add column cover_place_id uuid references public.places on delete set null;

-- A cover must be a place of the same trip.
create function public.check_trip_cover() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.cover_place_id is not null and not exists (
    select 1 from public.places p where p.id = new.cover_place_id and p.trip_id = new.id
  ) then
    raise exception 'the cover photo must be a place of this trip';
  end if;
  return new;
end $$;

create trigger trips_cover_check before insert or update of cover_place_id on public.trips
  for each row execute function public.check_trip_cover();

alter table public.flights enable row level security;
alter table public.checklist_items enable row level security;
create policy "signed in" on public.flights for all to authenticated using (true) with check (true);
create policy "signed in" on public.checklist_items for all to authenticated
  using (true) with check (true);

revoke all on public.flights, public.checklist_items from anon;
revoke execute on function public.check_trip_cover() from anon, public;
