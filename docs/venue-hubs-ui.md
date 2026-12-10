# Venue hubs: customer and staff interface

The new UI uses existing LINKS navy/gold artwork, the approved lounge hero, existing game cards and the LINKS logo. Each venue’s own logo, cover, name and accent frame its hub. No new generated artwork or independent website copy is required.

## Pages and ownership

- `venues.html` / `venue-directory.mjs`: public search by venue/town and game; direct venue links plus a signed-in manager shortcut. Following and entering are separate actions.
- `venue-hub.html` / `venue-hub.mjs`: compact venue identity followed by its own competitions. Each card has its own join mode, prize disclosure and venue collection instructions. QR/share uses the canonical hub link. A draft or inactive hub cannot be shared as if it were live.
- `venue-admin.html` / `venue-admin.mjs`: owner/staff branding, direct optimized logo/cover upload, hub visibility, competition editor, first/second/third prizes plus up to ten prize entries, image uploads, redemption instructions, preview and draft/publish/pause controls. Existing entry-code hashes are preserved when only prizes change. Room codes require host-device proof when changed. Only owners see staff management and advanced legacy location settings.
- `venue-hub-client.mjs` / `venue-hubs.css`: safe API, URL and DOM helpers; bounded requests, same-origin game navigation, QR copy/download, image optimization, prize cards and shared responsive styling.

The venue API is the authority for permissions, subscription entitlement and cross-venue isolation. Hidden UI controls do not replace server authorization. A venue join uses the existing `player-account` open action and `savePool` rather than minting tokens in the venue UI. Missing game-catalog entries disable joining while a game is being updated.

## User-friendly failure handling

Search errors preserve search fields and show Retry. Admin saves retain field values after failures. Venue loading is inert/busy; a failed venue switch restores the prior venue selector and clearly names the still-selected venue. Unsaved edits are confirmed before switching editors/venues or reloading. Form sections cannot silently overwrite other unsaved sections. Competition creation carries one stable request ID through retries, so the backend can avoid duplicate competitions/pools.

Subscription pricing/provider setup is explicitly pending. Staff can prepare branding and draft prizes, but the UI does not invent a price, start charges or offer a player checkout. All players enter free; publication depends on the server’s active venue service state. Future supported games come from the central catalog rather than a separate UI list.

## Verification

`node tests/venue-hubs-browser.mjs` uses isolated API and account-open fixtures at 320, 390 and 1280px. It covers directory filtering/retry, following versus joining, signed-out return links, entry-code validation, standard account bridge, QR copy, owner/staff controls, direct optimized image upload, branding save, failed venue switch, preserved entry codes, prize preview and persistence, duplicate prize-place rejection, failed-save recovery, stable create request IDs and pending-service drafts. The test asserts no page errors or horizontal overflow. Review PNGs are under `output/venue-hubs-ui`.

`node tests/venue-ui-safety.mjs` checks HTTPS asset rules, rejected executable/credential URLs and site-local game navigation. The browser tests do not create live accounts, venues, rooms, charges or prizes; real server authorization/lifecycle coverage is maintained separately by the backend review.

The backend reviewer also ran `tests/venue-hubs-integration-browser.mjs` at 390px against real local API handlers and SQLite: venue owner branding and NFL competition/prize publishing, separate-player prize visibility, and account-backed join/open all passed. This complements the multi-width fixture UI checks.


Saved competitions expose Open game setup / Open host tools only after saving. The action joins the precise saved competition through the existing account-open bridge, confirms unsaved edits before leaving, and preserves those edits if opening fails. The 390px browser workflow verifies draft setup, the correct pool ID, cancellation and failure recovery.

`tests/venue-trivia-host-browser.mjs` verifies that a fresh cookie-backed LINKS account can open venue Trivia Night setup and load question sets without a legacy pool token. `tests/venue-ad-context-browser.mjs` verifies explicit venue competition lookup outages do not fall back to another venue’s ads; unconfirmed contexts never gain venue branding, and private Mike controls remain intact. These are isolated local fixtures and make no production writes.
