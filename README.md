# Trackstar

Tracks fitness and lifestyle habits during a lean bulk. See [docs/PLAN.md](docs/PLAN.md) for the design and what is built so far.

Needs Node 24 or later.

```
npm install
npm run dev        # then open http://localhost:5173
npm test
npm run typecheck
```

To run the built app on one port (http://localhost:3001): `npm run build`, then `npm start`.

Your data is in `data/trackstar.db`, which git ignores. `PORT`, `HOST` and `TRACKSTAR_DB` override the defaults. There is no login, so don't set `HOST` to a public address.
