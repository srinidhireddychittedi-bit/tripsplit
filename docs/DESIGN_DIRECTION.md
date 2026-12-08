# TripSplit design direction

**Status:** second version built on 8 December 2026. The sections below record the original wish;
"Current design system" says what was built and replaces them where they differ.

## Current design system

Palette "golden hour": a morning sky fading into sand, ocean teal and a sunset accent. Chosen over
"tropical lagoon" and "desert dusk" for feeling most like setting off on a trip.

| Token | Value | Use |
|---|---|---|
| Sand | `#FBF1DF` | page, under a sky-blue fade at the top |
| Card | `#FFFAF1` | cards |
| Deep sea ink | `#123F4A` | text (10.2:1 on sand) |
| Ocean teal | `#0E5E6F` | primary buttons, mountains (white text 7.4:1) |
| Sunset | `#B23D18` | accent text, routes, pins (5.2:1 on sand) |
| Sunset glow | `#F0784F` | arrows, route glow, light tints only |
| Sun | `#F4B544` | sun, stamp, highlights |
| Sky | `#A9D8E4` | sky, sea, tints |
| Dune | `#E9C98F` | land, hills |

- Two fonts: Cormorant Garamond (headings, 500 and 600, with italics) and Manrope (interface and all
  money). Chosen by comparing six pairings on the same page; both draw the ₹ sign themselves.
- Travel pieces, each with a job: postcard (route preview), postmark (trip start date), ticket (a
  payment), trail (order of steps), horizon (foot of home, dashboard and sign-in), vignette (trip card).
- The monkey appears on the home stamp, empty states, "trip ready" and not-found. It hops three
  times, then rests.
- No fixed or blurred background art, no looping decoration.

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
