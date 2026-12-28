# Trackstar

Tracks fitness and lifestyle habits during a lean bulk. See [docs/PLAN.md](docs/PLAN.md) for the design and what is built so far.

Needs Node 24 or later, and a Supabase project.

## Set up

Put these in `.env.local`, which git ignores. Vercel's Supabase integration provides all three.

| Variable | Used for |
| --- | --- |
| `SUPABASE_URL` | The app |
| `SUPABASE_PUBLISHABLE_KEY` | The app. Safe to expose |
| `POSTGRES_URL_NON_POOLING` | `npm run db:push` only. Secret |

```
npm install
npm run db:push -- --dry-run   # list database changes
npm run db:push                # apply them
npm run dev                    # then open http://localhost:5173
```

Create your login in the Supabase dashboard under Authentication, then Users. The app has no sign-up page.

## Check

```
npm test
npm run typecheck
```

## Deploy

Vercel builds every push to `main`. It needs `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Database changes are separate: run `npm run db:push`.
