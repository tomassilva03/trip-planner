-- A free Supabase project pauses after a week without use. A daily scheduled job on
-- Vercel (src/app/api/keepalive) calls this with the anon key so the database sees
-- activity. It reads no data and returns only the database time.
create function public.keepalive() returns timestamptz
  language sql stable
  set search_path = ''
as $$
  select now()
$$;
revoke execute on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;
