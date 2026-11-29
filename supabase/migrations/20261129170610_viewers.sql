-- View-only accounts. A login whose app_metadata has "role": "viewer" can read every
-- trip but change nothing. app_metadata is set only with the service-role key
-- (`npm run create-user -- --viewer`), so a viewer cannot promote itself.

create function public.can_edit() returns boolean
  language sql stable
  set search_path = ''
as $$
  select (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'viewer'
$$;
revoke execute on function public.can_edit() from anon, public;
grant execute on function public.can_edit() to authenticated;

-- Every trip table: anyone signed in reads; only editors write.
do $$
declare
  t text;
begin
  foreach t in array array['trips', 'places', 'plan_items', 'votes', 'budget_items',
                           'flights', 'checklist_items']
  loop
    execute format('drop policy "signed in" on public.%I', t);
    execute format(
      'create policy "signed in read" on public.%I for select to authenticated using (true)', t);
    execute format(
      'create policy "editors insert" on public.%I for insert to authenticated '
      'with check (public.can_edit())', t);
    execute format(
      'create policy "editors update" on public.%I for update to authenticated '
      'using (public.can_edit()) with check (public.can_edit())', t);
    execute format(
      'create policy "editors delete" on public.%I for delete to authenticated '
      'using (public.can_edit())', t);
  end loop;
end $$;

-- route_cache stays open to every signed-in user: viewers fetch walking routes too.

-- Place photos: everyone signed in sees them; only editors upload, replace or remove.
drop policy "place photos insert" on storage.objects;
drop policy "place photos update" on storage.objects;
drop policy "place photos delete" on storage.objects;
create policy "place photos insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'place-photos' and public.can_edit());
create policy "place photos update" on storage.objects for update to authenticated
  using (bucket_id = 'place-photos' and public.can_edit())
  with check (bucket_id = 'place-photos' and public.can_edit());
create policy "place photos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'place-photos' and public.can_edit());
