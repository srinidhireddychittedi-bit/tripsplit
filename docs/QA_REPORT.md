# End-to-end QA report

8 December 2026. Branch `design-performance`. Nothing in the application was changed
while testing; findings are listed for approval before any fix.

## How it was tested

| Layer | How | Accounts |
|---|---|---|
| Database rules | `tests/db/journey.test.ts` on the real migrations (embedded Postgres), each step as the user who would do it | Aman (admin), Riya, Karan, Neha (members), Mallory (never invited), plus owners and guests for invitation and concurrency cases |
| Existing suites | `npm test`: domain, database, app tests | many per suite |
| Browser | Headless Chrome against a local production build and the live site, on 360, 390 and 414 px wide screens, light and dark, reduced motion | the anonymous demo account and its private sample trip |

No production user or real trip was used. The browser runs used throwaway demo accounts,
each with its own private sample trip; one demo trip had its stops edited and its
expenses deleted to test those paths.

Not run, and why: a browser session with two registered accounts. Creating them needs
passwords entered into the hosted sign-up, which only the owner may do. The same
journey runs at the database layer above, where every permission and money rule lives;
the browser layer was checked with the demo account.

## Scenarios

| # | Scenario | Result | Evidence |
|---|---|---|---|
| 1 | User A creates a trip | Pass | journey 1 |
| 2–3 | A invites B; B previews and joins; joining twice is harmless | Pass | journey 2–3 |
| 4 | Both see the same trip and route; an outsider sees nothing | Pass | journey 4, 4b |
| 5–6 | B adds an expense; A sees it and the same balances | Pass | journey 5–6 |
| 7–8 | A edits and deletes B's expense; B sees it; B cannot touch A's | Pass | journey 7–8 |
| 9 | Late joiner charged only from day 4; early leaver not charged after leaving | Pass | journey 9a, 9b; `tests/db/members.test.ts` |
| 10 | Equal splits exact to the paisa; exact splits must add up | Pass | journey 10; domain tests |
| 11 | Payments confirmed once, by the right people; all balances reach zero | Pass | journey 11b; `tests/db/route-close.test.ts` |
| 12 | Admin and member permissions | Pass | journey 12; `tests/db/security.test.ts` |
| 13 | Closing freezes expenses, route and deletions | Pass | journey 13a |
| 14 | History stays readable, also for the member who left | Pass | journey 14 |
| — | Expired, revoked and replaced invitations refused | Pass | journey "invitations that should not work" |
| — | Invalid input (zero, negative, blank title, unknown payer) refused | Pass | journey 11 |
| — | Duplicate submissions | Pass | retried expense create keeps one row; double join is idempotent; a payment cannot be confirmed twice; submit buttons disable while pending |
| — | Concurrent updates | Pass (see note) | two route edits from one version: one wins, one gets `version_conflict` |
| — | Refresh during an operation | Pass by design | expense ids are made in the browser before saving, so a resubmitted create is idempotent; other edits carry a version and a repeat is refused, never applied twice |
| — | Network failure | Pass by design | actions return a message on failure; the place lookup and the map fall back to text; nothing is half-written because each change is one database function |
| — | Mobile viewports | Pass | 12 pages × 2 themes × 360 and 414 px: no sideways scrolling |

Note on concurrency: the embedded database runs one statement at a time, so the two
edits are serialised rather than truly simultaneous. The protection relies on the
version check and `select … for update` on the trip row, which hold in both cases.

## Findings

| ID | Severity | Finding | Steps | Expected | Actual |
|---|---|---|---|---|---|
| QA-1 | Low | An invitation can be created with an expiry that has already passed | `create_invitation(trip, now() - interval '1 day')` as admin | Refused | Created, and immediately unusable (the old one is revoked) |
| QA-2 | Medium | Other people's changes appear only after a reload | A adds an expense while B has the trip open | B's page updates | B sees it on next navigation or reload (realtime is not built; documented in CLAUDE.md) |
| QA-3 | Low | Summary says "0 expense(s)" / "3 expense(s)" | Open Summary | "3 expenses", "No expenses yet" | Parenthesised plural |
| QA-4 | Low | A stop typed before the place picker existed under an alias (e.g. "Bombay") now shows as a custom place | Old stop named "Bombay" | On the map as Mumbai | Listed under "Not on the map" until edited and picked from the list |
| QA-5 | Info | Invitations have no default expiry | Create an invitation without a date | Expires after a set time | Valid until revoked or replaced |

No issue was found in money, splitting, eligibility, settlement, closing or permissions.
