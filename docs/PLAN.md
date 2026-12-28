# Trackstar plan

## Stack

React + Vite + TypeScript, hosted on Vercel as a static site. The app talks directly to Supabase, which provides Postgres and login.

- **No server of our own.** Nothing to run or keep online.
- **Row-level security is the access control.** Every table has a `user_id`, and each user reaches only their own rows. Every new table needs the same rules; `tests/schema.test.ts` fails if one is missing row-level security.
- **Validation** happens in the app from the module definitions, backed by database constraints.

## Module interface

The contract is [`src/shared/module.ts`](../src/shared/module.ts). [`bodyweight`](../src/modules/bodyweight/index.ts) is the simplest example.

```
src/modules/<id>/
  index.ts          fields, questions, widgets, targets, options (required)
  widgets.tsx       custom dashboard components, if it needs any (not wired up yet)
```

The app finds modules by scanning the folder, so adding one means creating `src/modules/<id>/index.ts`. Most need no new tables. One that does also needs a file in `supabase/migrations`.

## Data model

| Table | Holds |
| --- | --- |
| `module_settings` | On/off and options per module |
| `targets` | Target values with a start date, so changing one doesn't alter past weeks |
| `daily_values` | One value per field per day, measured or estimated |
| `records` | Several entries per day: meals, purchases |
| `dashboards` | Your dashboard boxes: order, graph type, colour, name |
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
| `/dashboard` | Cards and charts | Works for daily numbers and scores; training and spending still to come |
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

1. **Reminders.** A notification while the app is closed needs web push sent from a scheduled Supabase function, and on iPhone the app must be added to the Home Screen.
2. **Meals and daily totals.** If a day has both, which counts? Suggested: the meal sum fills in the total, and you can override it.
3. **Plateau rule.** Suggested: no new best estimated 1RM in the last 3 sessions of that exercise.
4. **"Close to" kcal target.** How near counts as a hit? Suggested: within 5%.
