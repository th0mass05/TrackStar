CREATE TABLE training_exercises (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL COLLATE NOCASE,
  main_muscle TEXT NOT NULL,
  default_load_type TEXT NOT NULL
    CHECK (default_load_type IN ('barbell', 'per_dumbbell', 'per_side', 'stack', 'bodyweight')),
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
  UNIQUE (user_id, name)
);

CREATE TABLE training_sessions (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  date TEXT NOT NULL CHECK (date IS date(date)),
  session_type TEXT NOT NULL,
  start_time TEXT,
  duration_min INTEGER,
  notes TEXT,
  source TEXT NOT NULL DEFAULT 'measured' CHECK (source IN ('measured', 'estimated'))
);
CREATE INDEX training_sessions_by_day ON training_sessions (user_id, date);

CREATE TABLE training_session_exercises (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES training_sessions(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES training_exercises(id),
  position INTEGER NOT NULL,
  load_type TEXT NOT NULL
    CHECK (load_type IN ('barbell', 'per_dumbbell', 'per_side', 'stack', 'bodyweight')),
  notes TEXT,
  UNIQUE (session_id, position)
);
CREATE INDEX training_session_exercises_by_exercise ON training_session_exercises (exercise_id);

-- One row per set, so best sets and records don't have to be unpacked from "3 x 8".
CREATE TABLE training_sets (
  id INTEGER PRIMARY KEY,
  session_exercise_id INTEGER NOT NULL
    REFERENCES training_session_exercises(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  reps INTEGER NOT NULL CHECK (reps > 0),
  weight_kg REAL, -- as entered for the load type; for bodyweight, the added load
  rpe REAL CHECK (rpe BETWEEN 1 AND 10),
  is_warmup INTEGER NOT NULL DEFAULT 0 CHECK (is_warmup IN (0, 1)),
  UNIQUE (session_exercise_id, position)
);

-- A repeating cycle of any length, starting on starts_on.
CREATE TABLE training_splits (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  starts_on TEXT NOT NULL CHECK (starts_on IS date(starts_on)),
  UNIQUE (user_id, starts_on)
);
CREATE TABLE training_split_days (
  split_id INTEGER NOT NULL REFERENCES training_splits(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  session_type TEXT, -- NULL = rest
  PRIMARY KEY (split_id, position)
);
