# Trackstar plan

## Stack

TypeScript throughout: React + Vite, Fastify, SQLite (`better-sqlite3`).

- **One language.** A module definition drives both the form in the browser and validation on the server. With a Python backend, every module would be described twice.
- **SQLite.** One user, one file, easy to back up. Every table is keyed by user, so moving to Postgres for accounts would be a contained job.
- **No server build step.** Node 24 runs the TypeScript directly.

## Module interface

The contract is [`src/shared/module.ts`](../src/shared/module.ts). [`bodyweight`](../src/modules/bodyweight/index.ts) is the simplest example.

```
src/modules/<id>/
  index.ts          fields, questions, widgets, targets, options (required)
  migrations/*.sql  the module's own tables, if it needs any
  widgets.tsx       custom dashboard components, if it needs any (not wired up yet)
```

Both client and server find modules by scanning the folder. To add one, create `src/modules/<id>/index.ts` and restart the server. Most modules need no new tables.

## Data model

| Table | Holds |
| --- | --- |
| `users` | One row for now |
| `module_settings` | On/off and options per module |
| `targets` | Target values with a start date, so changing one doesn't alter past weeks |
| `daily_values` | One value per field per day, measured or estimated |
| `records` | Several entries per day: meals, purchases |
| `training_*` | Exercise library, sessions, sets, split |

Rules:

- **Missing is never zero.** No row means never answered. A row with a null value means skipped. Averages ignore both; the Today status only lists the first as unanswered.
- **Dates are your local calendar date**, sent by the browser. A night's sleep belongs to the day you woke up.
- **Calculated numbers are not stored**: 1RM, records, rolling averages, plateaus. Editing an old entry then corrects everything. Sleep hours are the exception, because you can override them.
- **Weight is stored as entered** for its load type. Lifts are compared only within the same load type.
- **The split is a repeating cycle** from a start date, so it can be 7 days or any other length.

## Pages

| Route | Page | Status |
| --- | --- | --- |
| `/` | Today: status and check-in button | Lists enabled modules |
| `/check-in/:date?` | Guided check-in; a date backfills | Placeholder |
| `/workout/:id?` | Log or edit a gym session | Placeholder |
| `/spending` | Add purchases | Placeholder |
| `/dashboard` | Cards and charts | Placeholder |
| `/strength/:exerciseId?` | Progress per exercise | Placeholder |
| `/calendar` | Gym and check-in heatmap; opens past days | Placeholder |
| `/weekly` | Weekly summary | Placeholder |
| `/settings` | Modules, targets, options, reminder, theme | Module on/off works |
| `/data` | Import and export | Placeholder |

## Build order

1. **Structure**: module system, schema, page routes. *Done.*
2. **Check-in**: save and read daily values, inputs, skip, same as yesterday, backfill, Today status, module options and targets in Settings.
3. **Workout flow**: exercise library, sets, prefill from the last session, split.
4. **Dashboard**: cards, charts, date range, include or exclude estimates.
5. **Strength, calendar, weekly summary.**
6. **Import, export, reminder.**

## Open questions

1. **Where will it run?** Using it on a phone needs either a home computer that stays on or a hosted server. Hosting it publicly would need a login first.
2. **Reminders.** A notification while the app is closed needs HTTPS and push support, and on iPhone the app must be added to the Home Screen. This depends on question 1.
3. **Meals and daily totals.** If a day has both, which counts? Suggested: the meal sum fills in the total, and you can override it.
4. **Plateau rule.** Suggested: no new best estimated 1RM in the last 3 sessions of that exercise.
5. **"Close to" kcal target.** How near counts as a hit? Suggested: within 5%.
