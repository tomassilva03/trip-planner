-- City name used for "See photos" and "Google Maps" search links.
alter table public.trips add column city text check (length(city) <= 120);
