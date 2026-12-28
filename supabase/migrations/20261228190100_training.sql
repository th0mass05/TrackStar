-- Tables for the training module. Foreign keys include user_id so a row can
-- never point at another user's session, exercise or split.

create table public.training_exercises (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (name = btrim(name) and name <> ''),
  main_muscle text not null,
  default_load_type text not null
    check (default_load_type in ('barbell', 'per_dumbbell', 'per_side', 'stack', 'bodyweight')),
  archived boolean not null default false,
  unique (user_id, id)
);
create unique index training_exercises_name on public.training_exercises (user_id, lower(name));

create table public.training_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  session_type text not null,
  start_time time,
  duration_min integer check (duration_min > 0),
  notes text,
  source text not null default 'measured' check (source in ('measured', 'estimated')),
  unique (user_id, id)
);
create index training_sessions_by_day on public.training_sessions (user_id, date);

create table public.training_session_exercises (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id bigint not null,
  exercise_id bigint not null,
  position integer not null,
  load_type text not null
    check (load_type in ('barbell', 'per_dumbbell', 'per_side', 'stack', 'bodyweight')),
  notes text,
  unique (user_id, id),
  unique (user_id, session_id, position),
  foreign key (user_id, session_id) references public.training_sessions (user_id, id) on delete cascade,
  foreign key (user_id, exercise_id) references public.training_exercises (user_id, id)
);
create index training_session_exercises_by_exercise
  on public.training_session_exercises (user_id, exercise_id);

-- One row per set, so best sets and records don't have to be unpacked from "3 x 8".
create table public.training_sets (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_exercise_id bigint not null,
  position integer not null,
  reps integer not null check (reps > 0),
  weight_kg double precision, -- as entered for the load type; for bodyweight, the added load
  rpe double precision check (rpe between 1 and 10),
  is_warmup boolean not null default false,
  unique (user_id, session_exercise_id, position),
  foreign key (user_id, session_exercise_id)
    references public.training_session_exercises (user_id, id) on delete cascade
);

-- A repeating cycle of any length, starting on starts_on.
create table public.training_splits (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  starts_on date not null,
  unique (user_id, id),
  unique (user_id, starts_on)
);
create table public.training_split_days (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  split_id bigint not null,
  position integer not null,
  session_type text, -- null = rest
  primary key (user_id, split_id, position),
  foreign key (user_id, split_id) references public.training_splits (user_id, id) on delete cascade
);

do $$
declare t text;
begin
  foreach t in array array[
    'training_exercises', 'training_sessions', 'training_session_exercises',
    'training_sets', 'training_splits', 'training_split_days'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "Own rows" on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
