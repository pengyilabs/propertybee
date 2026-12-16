-- Access control. The publishable key ships in the browser bundle, so every
-- rule that matters lives here. Helpers are SECURITY DEFINER so policies on
-- team_members do not recurse into themselves.

create or replace function public.current_member_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select id from public.team_members where user_id = auth.uid() limit 1;
$$;

create or replace function public.current_company_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select company_id from public.team_members where user_id = auth.uid() limit 1;
$$;

create or replace function public.is_company_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.team_members
    where user_id = auth.uid() and role = 'owner'
  );
$$;

create or replace function public.is_assigned_to_listing(p_listing_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.listing_agents la
    where la.listing_id = p_listing_id
      and la.member_id = public.current_member_id()
  );
$$;

alter table public.companies enable row level security;
alter table public.team_members enable row level security;
alter table public.buildings enable row level security;
alter table public.listings enable row level security;
alter table public.listing_agents enable row level security;
alter table public.posts enable row level security;

-- companies: read your own, edit it only as owner, never create from client.
drop policy if exists companies_read on public.companies;
create policy companies_read on public.companies
  for select to authenticated
  using (id = public.current_company_id());

drop policy if exists companies_owner_update on public.companies;
create policy companies_owner_update on public.companies
  for update to authenticated
  using (id = public.current_company_id() and public.is_company_owner())
  with check (id = public.current_company_id() and public.is_company_owner());

-- team_members: the team roster is readable internally, owner manages it.
drop policy if exists team_members_read on public.team_members;
create policy team_members_read on public.team_members
  for select to authenticated
  using (company_id = public.current_company_id());

drop policy if exists team_members_owner_insert on public.team_members;
create policy team_members_owner_insert on public.team_members
  for insert to authenticated
  with check (company_id = public.current_company_id() and public.is_company_owner());

drop policy if exists team_members_owner_update on public.team_members;
create policy team_members_owner_update on public.team_members
  for update to authenticated
  using (company_id = public.current_company_id() and public.is_company_owner())
  with check (company_id = public.current_company_id() and public.is_company_owner());

drop policy if exists team_members_owner_delete on public.team_members;
create policy team_members_owner_delete on public.team_members
  for delete to authenticated
  using (company_id = public.current_company_id() and public.is_company_owner());

-- buildings: whole company shares the amenity galleries.
drop policy if exists buildings_read on public.buildings;
create policy buildings_read on public.buildings
  for select to authenticated
  using (company_id = public.current_company_id());

drop policy if exists buildings_write on public.buildings;
create policy buildings_write on public.buildings
  for insert to authenticated
  with check (company_id = public.current_company_id());

drop policy if exists buildings_update on public.buildings;
create policy buildings_update on public.buildings
  for update to authenticated
  using (company_id = public.current_company_id())
  with check (company_id = public.current_company_id());

drop policy if exists buildings_delete on public.buildings;
create policy buildings_delete on public.buildings
  for delete to authenticated
  using (company_id = public.current_company_id() and public.is_company_owner());

-- listings: owner sees the book, agents see what they are assigned to.
drop policy if exists listings_read on public.listings;
create policy listings_read on public.listings
  for select to authenticated
  using (
    company_id = public.current_company_id()
    and (public.is_company_owner() or public.is_assigned_to_listing(id))
  );

drop policy if exists listings_insert on public.listings;
create policy listings_insert on public.listings
  for insert to authenticated
  with check (
    company_id = public.current_company_id()
    and (public.is_company_owner() or created_by = public.current_member_id())
  );

drop policy if exists listings_update on public.listings;
create policy listings_update on public.listings
  for update to authenticated
  using (
    company_id = public.current_company_id()
    and (public.is_company_owner() or public.is_assigned_to_listing(id))
  )
  with check (company_id = public.current_company_id());

drop policy if exists listings_delete on public.listings;
create policy listings_delete on public.listings
  for delete to authenticated
  using (company_id = public.current_company_id() and public.is_company_owner());

-- listing_agents: assignment table follows the listing it belongs to.
drop policy if exists listing_agents_read on public.listing_agents;
create policy listing_agents_read on public.listing_agents
  for select to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.company_id = public.current_company_id()
    )
  );

drop policy if exists listing_agents_write on public.listing_agents;
create policy listing_agents_write on public.listing_agents
  for insert to authenticated
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.company_id = public.current_company_id()
    )
  );

drop policy if exists listing_agents_delete on public.listing_agents;
create policy listing_agents_delete on public.listing_agents
  for delete to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.company_id = public.current_company_id()
    )
  );

-- posts: the feed is shared inside the company; authors own their own drafts.
drop policy if exists posts_read on public.posts;
create policy posts_read on public.posts
  for select to authenticated
  using (company_id = public.current_company_id());

drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts
  for insert to authenticated
  with check (
    company_id = public.current_company_id()
    and author_member_id = public.current_member_id()
  );

drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts
  for update to authenticated
  using (
    company_id = public.current_company_id()
    and (public.is_company_owner() or author_member_id = public.current_member_id())
  )
  with check (company_id = public.current_company_id());

drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts
  for delete to authenticated
  using (
    company_id = public.current_company_id()
    and (public.is_company_owner() or author_member_id = public.current_member_id())
  );
