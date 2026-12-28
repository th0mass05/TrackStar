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
  index.ts          parts, fields, questions, widgets, targets, options (required)
  widgets.tsx       its own dashboard boxes, if it needs any
```

The app finds modules by scanning the folder, so adding one means creating `src/modules/<id>/index.ts`. Most need no new tables. One that does also needs a file in `supabase/migrations`.

### Parts and packages

A module folder is split into **parts**. A part is what the user sees and switches on or off as one module, such as "Sleep quality". It names the package it comes in; the packages are listed in [`src/shared/packages.ts`](../src/shared/packages.ts). Splitting a folder into parts never changes the ids its data is stored under.

- **A new account has nothing on.** Accounts from before packages keep what they had (`LEGACY_*` in `src/client/catalogue.ts`).
- **Today is split by package.** A package the user made takes its modules out of the ready-made one. Modules in no package come under Other.
- **`afterYes`** holds a question back until a yes or no field is answered yes, such as sets after gym attendance.

## Data model

| Table | Holds |
| --- | --- |
| `module_settings` | Which parts are on and the options per module, plus the user's own modules, packages and goals (`custom-…`, `package-…`, `goal-…`) |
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
- **Totals from records are not stored** either. Meals add up to the day's calories and purchases to its spending, unless a total is typed. A day with an incomplete record has no total for that field.
- **A goal's daily amounts are rows in `targets`**, one per field, so two goals that use the same field share its number.
- **Modules you add yourself** are rows in `module_settings` (`custom-…`, with the title, value type and frequency under `options.custom`). `src/client/customModules.ts` turns them into ordinary modules.
- **The split is a repeating cycle** from a start date, so it can be 7 days or any other length.

## Pages

| Route | Page | Status |
| --- | --- | --- |
| `/`, `/day/:date` | Today: the check-in as one list of values; a date opens a past day | Works for daily answers; the chat at the bottom isn't connected to a model yet |
| `/workout/:id` | Log (`new`) or edit a gym session, prefilled from the last one of that type | Works; no RPE input or split yet |
| `/new`, `/new/:packageId` | Packages, then every module on its own; make your own of either | Works |
| `/goals`, `/goals/new/:preset`, `/goals/:id` | Goals: what to track, daily goals, future goals, progress | Works |
| `/dashboard` | Cards and charts | Works, with gym attendance, strength, logged sets, meals and spending |
| `/calendar` | Gym and check-in heatmap; opens past days | Placeholder |
| `/settings` | Theme, reminder, log out | Theme and log out work |
| `/data` | Import and export | Placeholder |

## Build order

1. **Structure**: module system, schema, page routes. *Done.*
2. **Check-in**: save and read daily values, inputs, skip, same as yesterday, backfill, Today status, module options. *Done, except the calorie buffer.*
3. **Workout flow**: exercise library, sets, prefill from the last session. *Done, except the split.*
4. **Dashboard**: cards, charts, date range, typing values straight into a chart.
5. **Packages and goals.** *Done.*
6. **Calendar.**
7. **Import, export, reminder.**

## Open questions

1. **Reminders.** A notification while the app is closed needs web push sent from a scheduled Supabase function, and on iPhone the app must be added to the Home Screen.
2. **Plateau rule.** Suggested: no new best estimated 1RM in the last 3 sessions of that exercise.
3. **"About" goals.** Within 5% counts as a hit for now.
