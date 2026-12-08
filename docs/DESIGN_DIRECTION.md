# TripSplit design direction

**Status:** third version built on 8 December 2026. The sections below record the original wish;
"Current design system" says what was built and replaces them where they differ (the original
pastel brief became ivory and gold by day, black and gold by night, chosen by the owner from
fourteen palettes shown on the real pages).

## Current design system

Two themes from one set of tokens in `src/app/globals.css`. The site follows the device setting;
the sun and moon button in the header overrides it and is remembered. A script in `<head>` sets
the theme before first paint, so there is no flash.

| Token | Light: ivory and gold | Dark: obsidian and gold | Use |
|---|---|---|---|
| Background | `#FBF8F1` | `#000000` | page |
| Card | `#FFFFFF` | `#121214` | cards |
| Foreground | `#1C1A17` (16.4:1) | `#FFFFFF` (21:1) | text, headings |
| Muted text | `#5E584D` (7.1:1 on card) | `#B4B4BB` (9.1:1 on card) | secondary text |
| Primary | `#1C1A17`, white text | `#E8B44A`, black text (10.4:1) | buttons |
| Gold text (`coral`) | `#8E6210` (5.1:1) | `#F0C064` (12.4:1) | accent text, eyebrows, pins |
| Sun | `#E8B44A` | `#E8B44A` | sun, stamp, highlights |
| Chart | ink `#1C1A17`, gold `#B8862B` | white `#F5F1E8`, gold `#E8B44A` | summary bars; checked for colour-vision separation |

Illustrations use `--art-*` variables (sky, sun, mountains, dunes, trail, paper, ink, stars,
clouds), so every SVG switches with the theme; stars appear only at night. The canvas globe and
map read the same palette from `src/features/map/art-theme.ts` and repaint when it changes.

- Two fonts: Playfair Display (headings, 500 and 600, with italics) and Inter (interface and all
  money). Chosen by comparing six pairings on the same page; both draw the ₹ sign themselves.
- The illustration set lives in `src/components/travel/` and is shown, with where each piece is
  used, at `/illustrations`: companion (monkey), plane through clouds, bus, train, suitcase with
  passport and tag, destination stamp, postmark, folded map, trip card scenes, horizon.
- Motion is slow and small (clouds drift, the tag swings, the train puffs, the route draws in),
  CSS only, and stops entirely under reduced motion. Pages rise in over 0.4 s; buttons lift on
  hover and press on tap; a new trip gets a stamp and a short burst of confetti.

## The idea: a dreamy, Pinterest-inspired travel experience

TripSplit should feel like a beautiful travel journal, not a conventional expense-management
dashboard.

## Visual identity

- Warm ivory and cream backgrounds.
- Muted sage green, powder blue, dusty peach and soft lavender accents.
- Subtle gradients, soft shadows and gentle depth.
- Light, blurred travel illustrations in the background: mountains, clouds, airplanes, buses and
  landscapes.
- Beautiful typography, generous whitespace and carefully balanced layouts.
- Rounded cards and elegant, restrained details.
- Avoid excessive gradients, excessive glassmorphism, clutter and generic dashboard styling.

## Signature feature: animated destination discovery

When a user enters a recognised origin and destination:

1. Show a beautifully animated globe.
2. Highlight the origin and destination.
3. Animate a curved route connecting them.
4. If intermediate stops exist, reveal them one after another along the route.
5. Display the resulting route in an attractive map preview.

Requirements:

- Smooth, relatively lightweight and responsive.
- Use reliable geocoding and map data where necessary.
- Handle unknown locations gracefully.
- **Never make up coordinates or destinations.**

## Whimsical details: the travelling monkey

A small, cute monkey mascot with a backpack, used sparingly:

- Empty states.
- Loading animations.
- Successful trip creation.
- Small celebratory interactions.

It adds personality without distracting. The mascot and illustrations are original artwork (or
assets with a licence that allows this use), not an existing character.

## Design principles

- Beautiful but not messy.
- Creative but still highly usable.
- Mobile first.
- Fast loading.
- Animations respect reduced-motion preferences.
- Expense, balance and settlement information stays easy to read.

## What a redesign must not change

- Money, splitting, balance and settlement logic (`src/domain`).
- Database functions, access rules and who may do what.
- Loading, empty, error and confirmation states: they are restyled, not removed.

## How the open questions were settled

| Question | Answer |
|---|---|
| Provider | OpenStreetMap Nominatim, no key; its usage policy limits traffic, so a larger audience needs another provider. |
| What is sent | The place name only, from the server. |
| Coordinates | Not saved. No migration. |
| Several matches | The best is shown with its region; the new-trip form offers the others, and a stop can be renamed with a region. Unknown names are listed, not drawn. |
| Globe | Canvas with d3-geo, land only, loaded on request. Reduced motion draws the finished route once. |
| Close-up | An illustrated map: coastlines and places are real; trees, hills, flowers, waves and boats are decoration and say nothing about the area. |

## Not built

- Suggestions of sights along the way: this needs a trustworthy source of places.
- Saving a chosen map position per stop (needs a reviewed migration).
