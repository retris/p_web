# Working on this repo

React + Vite app in `src/`, served with one API route by the Cloudflare Worker in `worker/`.

## Rules that must hold

- The user's coordinates stay in memory. Never put them in a URL, request, storage or log.
- Address text goes only in the POST body to `/api/geocode`. Never log or echo it.
- Never show "open" or "closed" unless the data supports it. When unsure, show "hours not known".
- Opening hours are worked out in Helsinki time, whatever the device's time zone.
- The list must work without the map. Every state needs text, not only colour.
- All user-facing text lives in `src/i18n`, in both Finnish and English.

## Checks

`npm run typecheck`, `npm run lint`, `npm test`, then `npm run build && npm run test:e2e`.
End-to-end tests run the built app on the real Worker; Digitransit and map tiles are always mocked.
`npm run data` downloads from Overpass. Don't run it in a loop; pass a saved response file instead.
