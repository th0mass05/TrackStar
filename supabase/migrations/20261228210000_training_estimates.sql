-- Adds a load type for plate-loaded machines (total weight on the machine), and
-- marks each set as measured or estimated, e.g. when the reps were assumed.
alter table public.training_exercises drop constraint training_exercises_default_load_type_check,
  add constraint training_exercises_default_load_type_check
    check (default_load_type in ('barbell', 'per_dumbbell', 'per_side', 'stack', 'bodyweight', 'plate_loaded'));
alter table public.training_session_exercises drop constraint training_session_exercises_load_type_check,
  add constraint training_session_exercises_load_type_check
    check (load_type in ('barbell', 'per_dumbbell', 'per_side', 'stack', 'bodyweight', 'plate_loaded'));
alter table public.training_sets
  add column source text not null default 'measured' check (source in ('measured', 'estimated'));
