# LINKS website review — December 9, 2026

This review covers accounts and verification, connected pools and return navigation, private and hosted brackets, daily sports picks, commissioner setup, Squares, NASCAR/Golf, arcade/trivia entry and venue controls. Existing pool ownership, entries, scoring, deadlines, payment links and availability gates are preserved. No production entries, roles, emails, sponsors or rooms were created for the review.

## Confirmed problems and repairs

- Shared Back to Locker Room controls discarded explicit pool context. The shared return now carries the selected pool or practice return pool, follows a board’s explicit pool return after loading, and ignores unrelated cached memberships. Hosted events stay separate. Browser regression reproduced the original failure and checks multiple pools at phone and desktop widths.
- Private March refresh could retain unsaved choices while accepting a different player identity. It now keeps the original draft and identity, pauses saves on a changed/signed-out login, and restores editing only after the original account returns. Current clients bind saves to the expected player; the API rejects a mismatched identity. Hosted permissions and older client compatibility are preserved.
- NBA/NHL/MLB date navigation now survives reload/share and validates calendar dates. Failed day changes remove old matchup controls; failed same-day refreshes remain unavailable across rerenders until a successful retry, including already-visible access controls.
- Account confirmation verifies that the browser retained its new session. Code screens show the entered email, support correcting it, and accept common formatted pastes. Old-pool reset uses the actual submit button for its in-flight guard. Phone sign-in requires less scrolling while keeping large inputs.
- Game Room now provides a direct game-shelf shortcut and a room-code entry for six active multiplayer games. Putt Club Create/Join shares an in-flight guard; failed requests restore the controls. Circuit Rush’s description matches its six boards.
- Recovery now uses matching normal response messages and resend cooldowns for missing accounts. Inert challenges send no mail and cannot create or reset accounts; existing provider-error and timing behavior remains outside that guarantee.

## Verification

The baseline maintained reliability run passed 123/123 suites before the fixes. The final combined local run passed 125/125 suites, including the new duplicate room-entry and recovery-privacy regressions.

Source inspection checked 97 HTML pages and 1,408 local page/asset references: no missing targets and no duplicate document IDs. Low-concurrency public reads returned HTML successfully for all 97 routes, including intentional Coming Soon pages.

Browser checks cover phone and desktop pool-context navigation, private March identity changes, all 63 March games and 62 connectors, all 13 NFL playoff games, account/recovery flows, selected sports dates, setup and save/reload, Squares schedules and stable selection scrolling, and Game Room joining. The sub-review notes list the exact suites:

- [Accounts](review-dec9-accounts.md)
- [Pools](review-dec9-pools.md)
- [Games and venues](review-dec9-games.md)

A local concurrent-handler simulation completed 14,400 requests across 105 synthetic rooms and 1,800 players at concurrency 100. All returned 200; all 1,800 answers were saved and scored once. Its report is in `output/scale-readiness/concurrent-games.json`. This used in-memory SQLite and serialized database work while browser tests shared the Windows machine; it is correctness evidence, not production capacity or latency certification.

## Limits

Real email inbox delivery, Google ad approval/fill, external sports-provider uptime and physical phone/TV casting behavior are not established by local fixtures. Production traffic was not load-tested; staging still requires a proven separate database before traffic testing. The public route audit and post-release checks are read-only. Existing mixed legacy and modern sessions retain their established sign-out boundaries.
