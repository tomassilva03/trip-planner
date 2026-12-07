-- A Spotify playlist for the trip, shown as a small player on the overview.
alter table public.trips add column playlist_url text check (length(playlist_url) <= 300);
