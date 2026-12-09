# Game image headers

Active game entry pages use the NFL Pick’em layout: full-width existing game artwork, a dark overlay, a gold game-center label, and a readable title and short description. NFL Pick’em remains the reference page. The shared presentation is in `game-headers.css`, `game-headers.mjs`, and `game-headers-config.mjs`.

Existing forms, IDs, pool return links, sign-out controls and game state remain in place. Artwork changes from the college playoff field updater and hosted March page are followed automatically. Arcade headers hide with their lobby when play starts. Private pools do not acquire hosted-event or sponsor panels.

Run `node tests/game-headers-browser.mjs` with Playwright available to check all 28 entry pages at phone and desktop widths, preservation of controls, image changes and lobby visibility. Also run affected bracket and gameplay browser suites; the header-only test deliberately isolates presentation and does not exercise those games.
