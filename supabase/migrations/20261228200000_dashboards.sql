-- One dashboard per user: an ordered list of boxes. No row = the default layout.
create table public.dashboards (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  boxes jsonb not null check (jsonb_typeof(boxes) = 'array'),
  updated_at timestamptz not null default now()
);
create trigger dashboards_updated_at before update on public.dashboards
  for each row execute function public.set_updated_at();

alter table public.dashboards enable row level security;
revoke all on public.dashboards from anon, authenticated;
grant select, insert, update, delete on public.dashboards to authenticated;
create policy "Own rows" on public.dashboards for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
