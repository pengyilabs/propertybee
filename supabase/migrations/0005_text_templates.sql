-- Saved caption templates. One row is a reusable brief the writer model follows:
-- voice, structure and length rules for a given channel. Design/layout templates
-- stay in the client because they are rendering choices, not data.

create table if not exists public.text_templates (
  id text primary key,
  company_id text not null references public.companies(id) on delete cascade,
  name text not null,
  channel text,
  body text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists text_templates_company_idx on public.text_templates (company_id);

alter table public.text_templates enable row level security;

drop policy if exists text_templates_read on public.text_templates;
create policy text_templates_read on public.text_templates
  for select using (company_id = public.current_company_id());

drop policy if exists text_templates_write on public.text_templates;
create policy text_templates_write on public.text_templates
  for all using (company_id = public.current_company_id() and public.is_company_owner())
  with check (company_id = public.current_company_id() and public.is_company_owner());

grant select, insert, update, delete on public.text_templates to authenticated;
