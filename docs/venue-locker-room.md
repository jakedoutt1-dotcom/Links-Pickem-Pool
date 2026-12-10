# Venue discovery and the personal Locker Room

The personal Locker Room remains the signed-in home. Its existing connected-pool shelf, original commissioners, membership operations, game routes, jerseys, profile and hide/leave behavior remain in place. The shelf is labeled **Your connected pools**. Confirmed venue competition memberships appear under **My Venues**, with a contextual hub link retained in the connected-memberships list.

Two accessible tabs provide **My Pools & Games** and **My Venues**, with a persistent **Find a Venue** action. My Venues reads the cookie-authenticated `venue-hubs?mine=1` endpoint independently. It shows only managed/followed/joined lists, never the general directory list. Joined venues include verified account-specific `competitionPools`; these immutable new-pool mappings classify the shelf without guessing from pool names or games. Entered venues remain visible after unfollowing or service pause. A venue API failure keeps the existing shelf usable until classification is available. Venue failures, guest/legacy identity and retries do not redirect, sign out or block personal pools. Managed venues link to their dashboard and hub; following is separate from entering a competition. Unfollow changes the followed shortcut, is reversible, and keeps joined competition/history shortcuts. Initial `#venues` links open that tab; keyboard navigation is supported; returning to the pool shelf recomputes its arrows.

The homepage keeps its two established Pool Games/Game Room destinations and adds a compact venue discovery band. The existing venue branding editor links to games/prizes and, after verified ownership loads, its own hub and admin page. These links do not claim venues or change roles.

New fixed login return routes support `next=venue` (also `venue-hub`), `venue-admin`, and `venues`, with an optional safe `venue` identifier. Existing March, poker, Game Room and other login destinations remain unchanged. No query value can select a foreign origin. Signup and normal login use the same return choice.

## Validation

- `node tests/venue-login-return.mjs`: fixed-route allowlist, valid IDs, malformed/hostile values and unchanged non-venue returns.
- `node tests/locker-venues-browser.mjs`: 390/1280px, LINKS and legacy accounts, venue failure/retry independent of private pool loading, scoped managed/followed/joined cards, confirmed competition separation and hub routing, failed/unfollow recovery, retained commissioner access, no implicit follows/entries or membership changes, keyboard tabs, initial venue-tab shelf arrows, original NFL pool navigation and no horizontal overflow.
- `node tests/venue-login-return-browser.mjs`: actual login module returns to the requested venue, venue admin, directory and existing hosted March destination.
- `node tests/login-transition-browser.cjs`: existing setup/rollout account flow and phone/desktop fit.
- `node tests/locker-identity-recovery.cjs`: existing player, commissioner and multiple-pool recovery at phone/desktop widths.
- `node tests/venue-manager-browser.mjs`: existing public signup/QR, signed-in form, GPS, upload previews, publish/reload and 320/390/1280 layouts passed.
- `node tests/home-hub-browser.mjs`: existing two destinations, 15-demo shelf, unchanged NFL demo behavior, sample pick/lock/results and 320/390/1280 fit passed with the new discovery band.

Browser tests use isolated fixtures. No production accounts, roles, pool entries or messages are created. Graphics use existing approved LINKS logos, lounge art and pool artwork. Screenshots are in `output/venue-locker/`.
