-- Property Bee core schema.
-- Single-company today, multi-tenant seam tomorrow: every operational row
-- carries company_id, so adding a second company never needs a migration.

create table if not exists public.companies (
  id text primary key,
  name text not null,
  name_zh text,
  slug text unique,
  logo_url text,
  phone text,
  wechat text,
  city text,
  country text,
  currency text not null default 'USD',
  created_at timestamptz not null default now()
);

-- One row per person who can sign in. user_id is null until an invite is
-- accepted; role decides what they may change.
create table if not exists public.team_members (
  id text primary key,
  company_id text not null references public.companies (id) on delete cascade,
  user_id uuid unique references auth.users (id) on delete set null,
  display_name text not null,
  phone text,
  email text,
  role text not null default 'agent' check (role in ('owner', 'agent')),
  created_at timestamptz not null default now()
);

create table if not exists public.buildings (
  id text primary key,
  company_id text not null references public.companies (id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Columns duplicated out of payload are the ones we filter and sort on.
create table if not exists public.listings (
  id text primary key,
  company_id text not null references public.companies (id) on delete cascade,
  created_by text references public.team_members (id) on delete set null,
  status text,
  type text,
  price numeric,
  currency text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.listing_agents (
  listing_id text not null references public.listings (id) on delete cascade,
  member_id text not null references public.team_members (id) on delete cascade,
  primary key (listing_id, member_id)
);

create table if not exists public.posts (
  id text primary key,
  company_id text not null references public.companies (id) on delete cascade,
  listing_id text references public.listings (id) on delete set null,
  author_member_id text references public.team_members (id) on delete set null,
  status text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists listings_company_idx on public.listings (company_id, updated_at desc);
create index if not exists posts_company_idx on public.posts (company_id, created_at desc);
create index if not exists buildings_company_idx on public.buildings (company_id);
create index if not exists team_members_company_idx on public.team_members (company_id);
create index if not exists listing_agents_member_idx on public.listing_agents (member_id);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists listings_touch on public.listings;
create trigger listings_touch before update on public.listings
  for each row execute function public.touch_updated_at();

drop trigger if exists posts_touch on public.posts;
create trigger posts_touch before update on public.posts
  for each row execute function public.touch_updated_at();

drop trigger if exists buildings_touch on public.buildings;
create trigger buildings_touch before update on public.buildings
  for each row execute function public.touch_updated_at();
