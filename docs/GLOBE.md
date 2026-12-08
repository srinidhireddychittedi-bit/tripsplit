# The destination globe: rendering choice

## Proposal

**2D canvas with d3-geo's orthographic projection**, not WebGL or a 3D library.

| Option | Extra download (gzip) | Notes |
|---|---|---|
| **Canvas + d3-geo + topojson (chosen)** | about 17 KB code, plus the land outline: 21 KB (110m) always, 174 KB (50m) only for close-up trips | Runs on every phone, no GPU needed, easy reduced-motion still frame |
| three.js + a globe texture | 150 KB+ code, plus 0.5–2 MB of earth textures | Photo-real, but heavy for a mobile-first app; needs a WebGL fallback anyway |
| globe.gl / react-globe.gl | 200 KB+ (three.js inside) | Fast to build, same weight and fallback problem |
| Mapbox GL / MapLibre | 200 KB+ plus tiles and a key (Mapbox) | Real tiles, but more than an illustration needs |

The sphere look comes from shading rather than textures: a golden atmosphere,
sunlight from the upper left, a darker limb and a rim light. In dark mode the
ocean is near-black and the coasts are traced in gold.

Sizes were measured from this build's chunks (`.next/static/chunks`), gzip -9.

## Loading

- `LazyGlobe` loads the globe with `next/dynamic` and `ssr: false`, so its
  code and the land outline download only on pages that show it (home after
  "Watch the journey", the new-trip form once a place is chosen).
- The detailed outline (50m) loads only when the route is small enough to
  zoom in past 3×; a world tour uses the 110m outline alone.

## Behaviour

1. Fades in while turning towards the route, then closes in.
2. Origin and destination pins appear first, with pulsing rings.
3. Each leg draws as a gold gradient line with light running along it, and
   intermediate stops appear one by one with their leg.
4. Names sit beside pins in boxes that avoid pins and each other.
5. A short trip opens from the round globe into a rounded illustrated map;
   a long trip stays a globe.
6. "Back to the drawing" returns to the static route sketch (server-rendered
   SVG), which is also what shows before the globe is asked for.

## Safety and performance

- Only coordinates returned by the place lookup are drawn. A place with none
  is left off the map; the text list still shows it.
- Reduced motion: one finished frame, no animation loop.
- About 30 frames a second, drawing pauses off screen (IntersectionObserver),
  and the finished ground is painted once and copied after that.
- If the outline fails to load, or the canvas cannot be created, the route
  sketch and text remain; trip creation never waits for the globe.
- Light and dark: the globe reads the theme and repaints when it changes.

## Checked

- `src/features/map/geometry.test.ts`: centre and zoom for one place, a short
  trip (close-up map), a cross-continent trip (stays a globe), a world tour and
  the date line.
- `src/features/map/places.test.ts`: ambiguous names keep every region,
  unknown names and odd replies give nothing, impossible coordinates are
  dropped rather than guessed.
- In headless Chrome on a 390 px phone screen: the five-stop demo route in
  light and dark, and with reduced motion (one still, finished frame).
