-- Connect IQ can only read a JSON object back, so these wrap the existing watch functions.
create or replace function public.garmin_sync(c text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g jsonb; k text := c;
begin
  if coalesce(k, '') <> '' then g := to_jsonb(public.watch_get(k)); end if;
  if g is null or g = 'null'::jsonb then
    k := public.watch_new();
    g := jsonb_build_object('runner', '', 'courses', '[]'::jsonb, 'linked', false);
  end if;
  return g || jsonb_build_object('code', k);
end $$;
revoke all on function public.garmin_sync(text) from public;
grant execute on function public.garmin_sync(text) to anon, authenticated;
