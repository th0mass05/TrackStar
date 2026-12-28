-- Every table has user_id and row-level security: signed-in users reach only
-- their own rows, and signed-out visitors reach nothing.

create table public.module_settings (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  module_id text not null,
  enabled boolean not null,
  options jsonb not null default '{}' check (jsonb_typeof(options) = 'object'),
  primary key (user_id, module_id)
);

-- Dated, so changing a target doesn't rewrite which past days hit it.
create table public.targets (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  module_id text not null,
  target_id text not null,
  effective_from date not null,
  value double precision, -- null = target removed from this date
  primary key (user_id, module_id, target_id, effective_from)
);

-- One value per field per day.
-- No row = never answered. Row with a null value = asked and skipped.
create table public.daily_values (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  module_id text not null,
  field_id text not null,
  value jsonb check (jsonb_typeof(value) <> 'null'), -- SQL null only, never JSON null
  source text not null default 'measured' check (source in ('measured', 'estimated')),
  updated_at timestamptz not null default now(),
  primary key (user_id, date, module_id, field_id)
);
create index daily_values_by_field on public.daily_values (user_id, module_id, field_id, date);

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger daily_values_updated_at before update on public.daily_values
  for each row execute function public.set_updated_at();

-- Any number per day: meals, purchases.
create table public.records (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  module_id text not null,
  collection_id text not null,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  source text not null default 'measured' check (source in ('measured', 'estimated')),
  created_at timestamptz not null default now()
);
create index records_by_day on public.records (user_id, module_id, collection_id, date);

do $$
declare t text;
begin
  foreach t in array array['module_settings', 'targets', 'daily_values', 'records'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "Own rows" on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
