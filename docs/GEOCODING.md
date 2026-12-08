# Place search and maps: provider choice

TripSplit turns a typed place name into coordinates, lets the person pick the
right match, and draws the route. This note compares providers and records the
choice. Free-tier figures change often: they are as the providers published
them when this was written (December 2026) and must be re-checked before any
production scale-up.

## What is sent

Only the typed place name, from the server (`src/features/map/lookup.ts`). No
account, trip, member or expense data, no user identifier and no browser
request: the person's IP address never reaches the provider. The lookup action
requires a signed-in user so the app is not an open relay.

## Comparison

| Provider | Key | Free use | Rate limit | Attribution | Terms worth noting | Privacy |
|---|---|---|---|---|---|---|
| **Nominatim (OpenStreetMap Foundation)** | None | Free, fair use, no SLA | 1 request a second | "© OpenStreetMap contributors" (ODbL) | Cache results; identify the app; no search-as-you-type; no heavy or bulk use | Non-profit, EU-hosted; server-side calls hide users |
| Photon (komoot public instance) | None | Free, fair use, no SLA | Not published; throttles heavy use | OSM attribution | Built for type-ahead; public instance may change | Same OSM data; third party sees queries |
| LocationIQ | Yes | Free tier with a daily cap | About 2 a second on free | OSM attribution and LocationIQ link | Commercial; key must stay server-side | Commercial processor |
| OpenCage | Yes | Free trial tier with a daily cap | 1 a second on free | OSM and others | Results may be stored | GDPR-focused, EU |
| Geoapify | Yes | Free daily credit allowance | Per-second cap | OSM attribution | Commercial | EU company |
| Mapbox | Yes | Monthly free requests | Per-minute cap | Mapbox and OSM | Temporary results may not be stored; storing needs the paid permanent API | Commercial, US |
| Google Places / Geocoding | Yes + billing account | Monthly free usage per product | Per-minute cap | Google attribution | Results should be shown on Google maps; storage limited | Commercial, ad company |

## Recommendation: Nominatim, behind the server, with a planned swap point

- **No key, no billing, no secret to leak.** A hackathon app has nothing to
  rotate or protect, and no card on file.
- **Storage is allowed.** ODbL lets us keep chosen coordinates (see the
  proposed migration), which Mapbox's free tier and Google's terms restrict.
- **Good place names for India and worldwide**, with state and country, which
  is exactly what disambiguation needs ("Aurangabad, Maharashtra" vs
  "Aurangabad, Bihar").
- **Privacy:** a non-profit sees only a place name, from our server.

Its limits shape the design rather than block it:

- **One request a second, no type-ahead.** Names are looked up when the field
  is left or Enter is pressed, queued one at a time 1.1 s apart, and cached
  (in memory and with `unstable_cache` for 30 days). Failures are not cached.
- **No SLA.** Every failure falls back to text: the trip and its stops are
  saved with the typed name, and maps simply skip places without coordinates.

If traffic grows past fair use, swap `request()` in `lookup.ts` for LocationIQ
or a self-hosted Photon (both return OSM data in a similar shape, so
`parsePlaces` changes little), with the key kept server-side.

The globe's land outline comes from Natural Earth (public domain) via the
`world-atlas` package, bundled with the app, so drawing maps calls no provider.

## Choosing a place

`src/features/map/place-field.tsx` is used for the trip's start and end and for
every stop. It lists matches with region and country and uses none until the
person picks one; an unknown name or a lookup failure says so and keeps the
typed text. The new-trip globe draws only picked places, never a guess.

## Saving coordinates (proposed, not applied)

`route_stops.latitude/longitude` exist but no write function sets them.
`supabase/proposed/20261208000008_stop_coordinates.sql` adds one additive
function, `set_stop_coordinates`, with the same lock, version check and audit
log as the other route functions. Until it is reviewed and applied, maps look
chosen names up again (from cache), which is why the picker writes the precise
name ("Jaipur, Rajasthan") into the field.

## Suggestions while typing (December 2026)

Nominatim's policy forbids autocomplete, so suggestions while typing come from
LocationIQ's autocomplete API when `LOCATIONIQ_API_KEY` is set (server only).

- Free plan: 5,000 requests a day, 2 a second; free-plan answers may be cached
  up to 48 hours; a visible "Search by LocationIQ.com" link is required.
- The browser calls a server action; only the typed text is sent, never the key.
- 350 ms pause before asking; late answers to older text are ignored; one request
  per 550 ms per server instance; answers cached 47 hours.
- Nothing is chosen until the person picks a suggestion or keeps the text as a
  custom place. Without a key, or when the service fails, the field falls back to
  the Nominatim lookup when it is left.
- The map itself still uses Nominatim, as before.
