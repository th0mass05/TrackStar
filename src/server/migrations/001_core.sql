CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT INTO users (id, name) VALUES (1, 'Me');

-- No row means the module's defaults apply.
CREATE TABLE module_settings (
  user_id INTEGER NOT NULL REFERENCES users(id),
  module_id TEXT NOT NULL,
  enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
  options TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(options)),
  PRIMARY KEY (user_id, module_id)
);

-- Dated, so changing a target doesn't rewrite which past days hit it.
CREATE TABLE targets (
  user_id INTEGER NOT NULL REFERENCES users(id),
  module_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  effective_from TEXT NOT NULL CHECK (effective_from IS date(effective_from)),
  value REAL, -- NULL = target removed from this date
  PRIMARY KEY (user_id, module_id, target_id, effective_from)
);

-- One value per field per day.
-- No row = never answered. Row with NULL value = asked and skipped.
CREATE TABLE daily_values (
  user_id INTEGER NOT NULL REFERENCES users(id),
  date TEXT NOT NULL CHECK (date IS date(date)),
  module_id TEXT NOT NULL,
  field_id TEXT NOT NULL,
  value TEXT CHECK (value IS NULL OR json_valid(value)),
  source TEXT NOT NULL DEFAULT 'measured' CHECK (source IN ('measured', 'estimated')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, date, module_id, field_id)
);
CREATE INDEX daily_values_by_field ON daily_values (user_id, module_id, field_id, date);

-- Any number per day: meals, purchases.
CREATE TABLE records (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  date TEXT NOT NULL CHECK (date IS date(date)),
  module_id TEXT NOT NULL,
  collection_id TEXT NOT NULL,
  data TEXT NOT NULL CHECK (json_valid(data)),
  source TEXT NOT NULL DEFAULT 'measured' CHECK (source IN ('measured', 'estimated')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX records_by_day ON records (user_id, module_id, collection_id, date);
