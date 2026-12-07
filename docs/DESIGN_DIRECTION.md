# TripSplit design direction

**Status:** first version built on 8 December 2026: pastels, background art, monkey mascot, place
lookup and the animated globe. [ARCHITECTURE.md](ARCHITECTURE.md#pages-and-design) says where each
part lives.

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
| Globe | Canvas with d3-geo, land only. Reduced motion draws the finished route once. |
| Close-up | An illustrated map: coastlines and places are real; trees, hills, flowers, waves and boats are decoration and say nothing about the area. |

## Not built

- Suggestions of sights along the way: this needs a trustworthy source of places.
- Saving a chosen map position per stop (needs a reviewed migration).
