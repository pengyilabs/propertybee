-- Table privileges. RLS decides which rows are visible; these grants decide
-- whether the authenticated role may touch the table at all. Both are needed.

grant usage on schema public to authenticated;

grant select, insert, update, delete on public.companies to authenticated;
grant select, insert, update, delete on public.team_members to authenticated;
grant select, insert, update, delete on public.buildings to authenticated;
grant select, insert, update, delete on public.listings to authenticated;
grant select, insert, update, delete on public.listing_agents to authenticated;
grant select, insert, update, delete on public.posts to authenticated;
