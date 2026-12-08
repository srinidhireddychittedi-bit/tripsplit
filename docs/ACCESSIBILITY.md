# Accessibility

This records what is in the code and what was checked. It is not a WCAG conformance claim: no
automated accessibility scanner (such as axe) and no screen-reader pass has been run.

## Verified from the code

| Area | What is there | Where |
|---|---|---|
| Semantic HTML | `<html lang="en">`; `header`, `nav` and `main` landmarks (`main` comes from `PageContainer`); `h1` and `h2` headings; lists for lists; `details`/`summary` for disclosures | `app/layout.tsx`, `app/(app)/layout.tsx`, `components/app-nav.tsx`, `components/page-container.tsx` |
| Native controls | Actions are `<button>` and links are `<a>` (`next/link`). No clickable `div` or `span` was found | search for `onClick` across `src` |
| Form labels | The main forms (sign-in, trip, expense, stop, membership) give each visible input a `<Label htmlFor>` or wrap it in `<label>`. Not checked field by field across every page | feature forms |
| Error messages | Errors use `role="alert"` (10 places) and status messages `role="status"` (8); password fields use `aria-invalid` and `aria-describedby` to tie the message to the field | auth forms, `ActionForm`, page notices |
| Place field | A combobox with `aria-expanded`, `aria-activedescendant`, and arrow keys, Enter and Escape | `features/map/place-field.tsx` |
| Decorative art | Illustrations are `aria-hidden` (55 uses). The two canvases that carry meaning have `role="img"` and a text label, for example "Map of the route: Delhi, then Jaipur…" | `components/travel`, `features/map/globe.tsx` |
| Current page and step | `aria-current` on navigation and settlement steps | `app-nav.tsx`, `balances/steps.tsx` |
| Focus visibility | Buttons and inputs show a focus ring on keyboard focus (`focus-visible:ring`) | `components/ui/button.tsx`, `input.tsx` |
| Zoom | The viewport setting does not block pinch zoom | `app/layout.tsx` |
| Reduced motion | Decorative animation only under `prefers-reduced-motion: no-preference`; the globe draws the finished route without animation when motion is reduced | `app/globals.css`, `globe.tsx` |
| Not colour alone | Payment status is a text badge ("Paid", "Not paid"); balances say "gets back", "owes" or "square" | `features/balances` |

## Colour contrast

Calculated with the WCAG 2 formula from the theme tokens in `src/app/globals.css`.

| Pair | Ratio | AA (4.5:1 for normal text) |
|---|---|---|
| Light: text on page | 16.37 | Pass |
| Light: secondary text on page / on card | 6.65 / 7.05 | Pass |
| Light: error text on card | 6.57 | Pass |
| Light: button text (white on near-black) | 17.36 | Pass |
| Dark: text on page | 21.00 | Pass |
| Dark: secondary text on card | 9.08 | Pass |
| Dark: gold accent on page / on card | 11.06 / 9.85 | Pass |
| Dark: button text on gold | 10.43 | Pass |
| Dark: error text on page / on card | 5.59 / 4.98 | Pass |
| Dark: delete-button text on red | was **3.76** with white text; now **5.27** with near-black (4.47 on hover) | Fixed in this change; hover is just under 4.5 |

Text placed over illustrations, and the faded (50%) disabled states, were not measured.

## Responsive behaviour

- Checked in headless Chrome at 360, 390 and 414 px wide in light and dark ([QA_REPORT.md](QA_REPORT.md)):
  12 pages, no sideways scrolling.
- The main navigation is fixed to the bottom of the screen on phones and sits inline on wider screens.

## Not verified

- A complete keyboard-only walkthrough of every page (only the place field's keyboard handling was
  reviewed in code).
- Screen readers (VoiceOver, NVDA, TalkBack).
- An automated scan with axe or Lighthouse.
- Touch target sizes, and focus order inside dialogs and menus.
