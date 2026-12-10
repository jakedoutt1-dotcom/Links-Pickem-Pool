# Final game integration review

The final pass found and fixed two venue-only issues: legacy weekly activation policies could create unnecessary paid-week rows, and NFL helper endpoints relied on a stored admin role that venue staff intentionally do not have. Venue weekly defaults are now unavailable and the initializer skips mapped competition pools. A scoped game-admin adapter verifies current venue staff for NFL admin/settings; private pools still use their original unchanged commissioner authorization.

## Browser checks

- March full bracket: all 63 games, 62 connectors, eight Sweet 16 and four Elite Eight games, both mirrored sides and centered championship at 390/1280.
- College playoffs: round shortcuts, advancing-team cascade, highlights, missing picks, stationary save, failed-save recovery and resubmission at 320/390/1280. Results stay private until lock, exclude drafts and show correct/incorrect/pending states at 390/1280.
- NFL: chosen-team gold shine/pressed states, server save confirmation/failure, kickoff lock guard, reload and reduced motion at 320/390/1280.
- NFL playoffs: 13 matchups, score predictions, unsaved-navigation protection, save failure recovery and final winners at 320/390/1280.
- Squares: compact board-first layout, live scores, preserved selection scroll and real offers below at 390/1280.

## Integration checks

Real isolated SQLite tests cover every venue pool catalog game creating its own active pool, hub joining, account bridge creation, free saves/ranking and no private slot consumption. Fresh owners and current staff can use actual Golf/NASCAR and NFL setup handlers; revoking staff removes authority immediately without changing stored player roles. Actual March and free Squares wrapper/legacy paths work. Venue access/Origin/game-match guards, private weekly defaults, NFL admin API/email, invite metadata and navigation-race checks passed.

## Local concurrency checks

- `tests/load/cfp-pools.mjs`: 250 synthetic players in 10 pools, concurrency 100; 250 brackets saved, stale-tab conflicts and cross-pool access rejected, private reads protected, final 280-point scoring and late-save rejection verified (1,850 requests).
- `tests/load/concurrent-games.mjs`: 640 synthetic players in 32 seeded rooms, concurrency 50; 3,200 polls and 640 each of initial answers, answer retries and scoring reads succeeded. All 640 answers persisted and each score applied exactly once.

These are local queued in-memory SQLite handler exercises with mocked feeds. They establish behavior under interleaving, not Cloudflare D1 capacity or live traffic throughput. No production load, accounts, email, entries or payments were changed. Reports are in `output/scale-readiness/`.
