-- Only public placement identifiers belong here.
create table if not exists public.ad_settings (
  id integer primary key check (id = 1),
  enabled boolean not null default false,
  home text not null default '' check (home = '' or home ~ '^[0-9]{10}$'),
  listing text not null default '' check (listing = '' or listing ~ '^[0-9]{10}$'),
  detail text not null default '' check (detail = '' or detail ~ '^[0-9]{10}$'),
  check (not enabled or home <> '' or listing <> '' or detail <> '')
);
-- Start with one shared responsive unit. Keep all subsequent admin edits.
insert into public.ad_settings (id, home, listing, detail)
values (1, '6896566788', '6896566788', '6896566788')
on conflict (id) do nothing;
alter table public.ad_settings enable row level security;
revoke all on public.ad_settings from public, anon, authenticated;
grant select on public.ad_settings to anon, authenticated;
grant update (enabled, home, listing, detail) on public.ad_settings to authenticated;
drop policy if exists read_placements on public.ad_settings;
create policy read_placements on public.ad_settings for select to anon, authenticated using (true);
drop policy if exists configure_placements on public.ad_settings;
create policy configure_placements on public.ad_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
