# Performance

Measured on 8 December 2026 on a local production build (`next start`) in headless Chrome: 390 px
phone viewport, CPU slowed 4×, about 1.6 Mbps with 150 ms latency, empty browser cache. One run per
page, so treat small differences as noise. Database and (on Vercel) functions are both in Mumbai.

## Causes found

1. The canvas globe animated from page load on the home and trip pages, redrawing a detailed world
   map every frame, and downloaded 174 KB of map data to do it.
2. Place lookups queued 1.1 s apart even when the answer was already cached.
3. No loading state inside a trip, so a tab press showed nothing until the page arrived.
4. Two client forms bundled the validation library; three pages fetched data in sequence.
5. Full-screen blurred, endlessly animated background art under blurred cards (read from the code,
   not measured on its own).

## Before and after

| Page | First paint | Main thread blocked | Busy after settling | Transferred |
|---|---|---|---|---|
| Home | 1.57 → 0.68 s | 5.5 → 0.01 s | 100% → 0% | 443 → 258 KB |
| Trip (route), first visit | 0.62 → 0.64 s | 1.9 → 0 s | 78% → 0% | 461 → 271 KB |
| Login | 0.90 → 0.63 s | 0 → 0 s | 0% | 280 → 251 KB |
| Dashboard | 0.65 → 0.62 s | 0 → 0 s | 0% | 256 → 244 KB |
| Expenses | 0.63 → 0.60 s | 0 → 0 s | 0% | 288 → 269 KB |
| Balances | 0.62 → 0.64 s | 0 → 0 s | 0% | 284 → 263 KB |

- Tab press to visible response: 222–688 ms → 3–21 ms. Content arrives in 314–397 ms.
- Trip page, repeat visit: the document completes in 0.9 s.
- Globe after tapping **Watch the journey**: 0.08 s blocked, about 24% busy while flying, 0% after.

## Remaining bottlenecks

- **First lookup of new place names** keeps the trip page's response open about 8 s for five stops
  (one request a second, as the lookup service requires). The page is usable meanwhile and shows a
  placeholder for the map. Saving coordinates with each stop would remove it; that needs a migration.
- **Framework script** is about 160 KB compressed on every page (Next.js and React).
- **Globe data:** about 190 KB more the first time the globe is opened.
- Not measured: a real phone, and the deployed site with these changes.
