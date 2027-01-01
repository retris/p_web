# Lähin apteekki / Nearest pharmacy

A web app that finds the nearest pharmacies in Finland and shows which are open. In Finnish and English.

<!-- Live link goes here after the first deployment. -->

<p>
  <img src="docs/list.png" width="300" alt="The ten nearest pharmacies as a list, with distance and today's hours">
  <img src="docs/map.png" width="300" alt="The same pharmacies as numbered pins on a map">
</p>

## Run it

Needs Node 22.19 or newer.

```sh
npm install
npm run dev
```

Everything except address search works without setup. For that, get a free [Digitransit key](https://digitransit.fi/en/developers/api-registration/), put `DIGITRANSIT_KEY=...` in a file called `.dev.vars` and restart `npm run dev`.

| Command | What it does |
|---|---|
| `npm test` | Unit tests |
| `npm run build && npm run test:e2e` | Browser tests against the built app (first run `npx playwright install chromium`) |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm run data` | Downloads a new pharmacy snapshot |
| `npm run deploy` | Builds and deploys to Cloudflare; set the key first with `npx wrangler secret put DIGITRANSIT_KEY` |

## How it works

The app downloads one file with every pharmacy in Finland and does the rest on the device: sorting by distance, working out opening hours and filtering. The only server code is a small Cloudflare Worker that forwards address searches.

## Trade-offs

### Straight line, not walking distance

"Nearest" is the straight-line distance, and the app says so. It is instant, works offline and needs no routing service, so the user's coordinates stay on the device. The cost is accuracy: across a bay, lake or railway, the nearest pharmacy by line may not be the quickest to reach. Showing ten results and a directions link softens that. The next step would be optional walking distances for the top few, with clear consent.

### OpenStreetMap, not an official register

I found no downloadable official list of pharmacies with locations. OpenStreetMap had 785 on 1 January 2027: 97% with a name, 92% with a street and 79% with opening hours. I haven't been able to check that total against an official count, so some pharmacies may be missing or out of date.

### A snapshot, not live queries

Shipping the data makes the app fast, usable offline and independent of a public API at run time. It can be up to a week old, or older if a refresh isn't merged. A weekly GitHub Action opens a pull request with changes, and the script refuses a snapshot that has lost more than 5% of pharmacies.

### "Not known" over a guess

Sending someone to a closed pharmacy is the worst thing this app can do. Missing or unreadable hours show as "Hours not known". On public holidays, Christmas Eve and Midsummer Eve, the app won't say "open" or "closed" unless that pharmacy's data covers the day. A public holiday is covered by 24/7, by holiday hours that apply on that date, or by the date itself; the two eves only by 24/7 or the date itself. A month or a range of dates isn't enough. If the hours end in a comment that could limit any of them, such as "on odd weeks", they are never shown as known. Hours always use Helsinki time, even if the device doesn't.

## Privacy

Looking for a pharmacy can reveal something about a person's health, so the app shares as little as it can. There are no accounts, cookies or analytics, and the only thing stored is the language choice.

| Who | What they see |
|---|---|
| This app's server | IP address, as with any website, and the text of address searches. Never coordinates from the device. Request logging is turned off in the Worker. |
| Digitransit | Address search text, including unfinished text while typing. Not the user's IP address. |
| OpenFreeMap | IP address and the map area viewed, which hints at the location. On phones, only after the map is opened. |
| Google Maps | Only the pharmacy's position, when the user taps Directions. |

Address searches use `POST`, so they don't end up in this app's URLs. Digitransit's API itself takes the text in a URL. Browser tests check that coordinates never appear in requests, links or storage.

## Accessibility

The target is WCAG 2.2 AA. The list holds everything the map shows, address search works by keyboard, and results and errors are announced to screen readers. Automated axe checks cover the main states on mobile and desktop sizes; they can't prove full conformance.

## Left out on purpose

Swedish (the translations are typed, so adding a language means adding one file), walking routes, favourites, accounts, medicine availability and native apps.

## Built with an AI agent

I built this with Claude Code. I set the scope and chose the stack, distance measure, data services and languages; the agent researched sources, proposed the plan I approved, and wrote the code and tests.

The checks mattered more than the code generation. Some things they caught:

- The opening hours library reports ordinary weekday hours as "open" on New Year's Day. Hence the holiday rule above.
- The first version of that rule then marked a 24/7 pharmacy as unknown on holidays.
- A later version only looked for "PH", "Jun" or "Dec" somewhere in the hours, so it said "open" on Midsummer Eve because of summer hours, and on holidays in weeks the holiday hours didn't apply to. It also ignored comments that limit all the hours. Found while building the iOS app.
- The "Try again" button in address search removed itself before the click registered.

`CLAUDE.md` holds the rules the agent has to follow in this repo.

## Licences

Code: [MIT](LICENSE). Pharmacy data: © OpenStreetMap contributors, [ODbL](public/data/LICENSE.txt). Address search: Digitransit, CC BY 4.0. Map: OpenFreeMap, © OpenMapTiles, data from OpenStreetMap. Opening hours are parsed with [opening_hours.js](https://github.com/opening-hours/opening_hours.js) (LGPL-3.0).
