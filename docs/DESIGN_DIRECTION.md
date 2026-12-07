# TripSplit design direction

**Status:** agreed direction, **not implemented**. The app still uses the navy and coral look
described in [ARCHITECTURE.md](ARCHITECTURE.md#pages-and-design). This document replaces that look
once the redesign is built.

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

## To settle before building

These are open questions, not decisions.

| Question | Why it matters |
|---|---|
| Which geocoding and map provider? | Terms of use, rate limits, attribution, cost and whether a key is needed. Any secret key stays on the server. |
| What is sent to the provider? | Typed place names leave the app. Send the place name only, and say so in the README. |
| Where are coordinates kept? | `route_stops` already has `latitude` and `longitude`, but no function writes them. Saving them needs a new, reviewed migration. |
| What if a name matches several places? | The user picks; the app does not guess. An unmatched stop is listed but not drawn. |
| How is the globe drawn? | Load it only where used, with a static fallback for reduced motion, slow devices and failures. |
| Do the pastels pass contrast checks? | Text and money figures use dark ink; pastels are for surfaces and accents. Recheck chart colours. |

## Suggested order

Each step can ship on its own:

1. Colours, type, spacing and cards.
2. Background illustrations and the mascot in empty and loading states.
3. Place lookup and a static map preview.
4. The animated globe.
