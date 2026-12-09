# Pools and commissioner review — December 9, 2026

## Changes

NBA, NHL and MLB now keep the selected date in the page URL. Previous/next, the date picker and Today preserve the pool, other query options and the fragment. Refreshing or sharing a selected slate opens that same day. Malformed calendar dates fall back to the current sports day rather than causing invalid date navigation.

When a player changes days, the prior slate clears while the new schedule loads. If that request fails, the page keeps the chosen date, removes the old matchup controls and offers a clear Refresh retry. A failed new-day request cannot expose the previous day's pick buttons under the new date. After a same-day refresh failure, retained picks and results remain visible, but a durable unavailable flag keeps pick and access mutations blocked across tab changes until a successful refresh. The status strip explains that Refresh is needed to resume picking.

The Squares layout regression now measures its existing non-hero control budget separately from the intentionally larger NFL-style image header. Board-first placement, winners/pot below the grid, actual venue offers below the game, empty-offer suppression and stable selection scrolling remain covered. Its existing controls already use 44px minimum targets and a 48px save action; no layout was distorted to match the old thumbnail-era height limit.

## Reviewed flows and validation

- Real Golf/NASCAR fixture-browser test: upcoming-only race import, setup/publishing, player entry, reload and phone layout passed.
- Squares schedule fixture-browser test at 390/1280: automatic load, inline retry, preserved form, stale-response protection, matching game/week creation, empty-week guard passed.
- NBA/NHL/MLB date navigation regression passed at 390/1280. It uses local API fixtures and checks the selected date in save requests, per-day picks after reload, query/fragment preservation, malformed dates, failed-date recovery, durable same-day read-only state across tab changes, guarded access mutations and absence of navigation-generated pick writes.
- Squares layout browser test passed at 390/1280, including stable scroll on selection, board-first layout, actual/empty venue offer handling and live score updates.
- College weekly navigation already persists its week and view in the URL; no duplicate change was needed.

## Scope and limits

The review uses isolated fixture accounts and databases. No live entries, administrators, access settings, scores, payouts, hosted events or payment links were changed. Availability restrictions remain in place. External schedule and score provider availability still depends on their services; no real load test or live pool edits were performed in this sub-review. The parent review runs the broader API reliability checks and publishes the combined fixes.
