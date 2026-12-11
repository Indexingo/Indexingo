-- Reserve first-level application routes so public member URLs never collide with pages.
alter table public.profiles
  drop constraint if exists profiles_username_not_reserved_check;
alter table public.profiles
  add constraint profiles_username_not_reserved_check
  check (
    username is null or lower(username) <> all (array[
      'api','account','admin','about','auth','backlinks','backlink-listings',
      'backlink-submit','contact','faq','indexing-guide','indexnow','integrations',
      'privacy','robots','services','site-map','sitemap','terms','u','workspace',
      'login','signup','settings','help','support','search','create','dashboard',
      'profile','root','administrator','favicon.ico','sitemap.xml','robots.txt',
      'icon','opengraph-image','error','not-found','global-error','layout','page'
    ]::text[])
  ) not valid;
alter table public.profiles validate constraint profiles_username_not_reserved_check;

create or replace function public.is_indexingo_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select case
    when p_username is null or lower(btrim(p_username)) !~ '^[a-z0-9][a-z0-9_]{2,29}$' then false
    when lower(btrim(p_username)) = any (array[
      'api','account','admin','about','auth','backlinks','backlink-listings',
      'backlink-submit','contact','faq','indexing-guide','indexnow','integrations',
      'privacy','robots','services','site-map','sitemap','terms','u','workspace',
      'login','signup','settings','help','support','search','create','dashboard',
      'profile','root','administrator','favicon.ico','sitemap.xml','robots.txt',
      'icon','opengraph-image','error','not-found','global-error','layout','page'
    ]) then false
    else not exists (
      select 1 from public.profiles p
      where lower(p.username) = lower(btrim(p_username))
    )
  end;
$$;
revoke all on function public.is_indexingo_username_available(text) from public;
grant execute on function public.is_indexingo_username_available(text) to anon, authenticated;

create or replace function public.handle_indexingo_user_profile()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_name text;
  v_username text;
begin
  v_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Indexingo member'
  );
  v_username := nullif(lower(btrim(new.raw_user_meta_data ->> 'username')), '');
  if v_username !~ '^[a-z0-9][a-z0-9_]{2,29}$'
     or v_username = any (array[
      'api','account','admin','about','auth','backlinks','backlink-listings',
      'backlink-submit','contact','faq','indexing-guide','indexnow','integrations',
      'privacy','robots','services','site-map','sitemap','terms','u','workspace',
      'login','signup','settings','help','support','search','create','dashboard',
      'profile','root','administrator','favicon.ico','sitemap.xml','robots.txt',
      'icon','opengraph-image','error','not-found','global-error','layout','page'
     ]) then
    v_username := null;
  end if;

  insert into public.profiles (id, full_name, username)
  values (new.id, v_name, v_username)
  on conflict (id) do update
    set full_name = coalesce(nullif(public.profiles.full_name, ''), excluded.full_name),
        username = coalesce(public.profiles.username, excluded.username);
  return new;
end;
$$;
revoke all on function public.handle_indexingo_user_profile() from public, anon, authenticated;
