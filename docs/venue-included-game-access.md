# Included player access for venue competitions

Players in a newly created venue competition receive access from their verified LINKS identity and competition membership. The venue service is the entitlement. This integration does not create paid-week records, CFP unlock grants, co-admin records or cached staff roles. Existing personal pools retain their established access rules.

`sessionFor` supplies a server-derived `venueIncluded` actor flag via `venuePoolActor`. NFL pick guards carry that flag to the pick endpoint; weekly payment checks are skipped only for that verified actor. Client JSON cannot set it. A paused service/competition rejects writes while retaining read access to saved results.

Comparison, weekly standings and season standings (also used by year/trends screens) use the helper’s verified venue participant names for eligibility. Venue eligibility is exclusive to that membership list, so a legacy paid row cannot grant venue access. Ordinary pool grading continues to use its existing paid-week eligibility. Historical venue membership eligibility is independent of current billing status so pausing service does not rewrite standings.

College computes player cards and eligible standings from the included membership list without synthesizing payment rows. The existing private Active/Pending behavior remains. Venue manual access-toggle actions return a clear included-access response; venue moderation is managed through its scoped dashboard.

CFP returns `access.included:true` and `access.unlocked:true` for verified included actors without inserting `links_cfp_access`. Its normal private unlock checks remain in effect. Both bracket and legacy individual-pick writes use an atomic SQL guard covering venue competition membership, identity membership, roster presence, moderation state, active/trial service and expiry, and publication/current staff scope. Existing kickoff, revision and version checks remain in the same statement. A paused venue response marks the page unavailable for new entries while retaining saved results.

The narrowly scoped `venue-game-admin` adapter serves NFL admin, game settings and weekly-default endpoints. Mapped venue staff authority is checked from the current identity, venue role, service and Origin; ordinary private pools delegate to the unchanged `commissioner-auth` helper. Staff revocation takes effect on the next request, including an existing bridge.

## Validation

- `node tests/venue-pool-catalog.mjs`: every current pool catalog key is created via the venue API, joined through its hub and opened through the real account bridge. Each has an isolated active game and consumes no private commissioner slot. Actual middleware plus Golf/NASCAR handlers allow owner/current staff setup while their stored roles remain player; staff revocation removes configuration rights immediately while preserving their free player entry. Actual March waiting-field and Squares legacy-wrapper reads/free board creation pass. The initialized private financial/admin baseline remains unchanged.

- `node tests/venue-included-access.mjs`: actual in-memory venue identity/bridge actors and new competition pools; NFL, college and full CFP save without any venue payment/unlock rows; NFL comparison, weekly/season ranks and trends; included-access toggle rejection; private client-flag forgery rejected; original personal payment, CFP access and role rows unchanged. Direct CFP race checks reject a service pause, expiry, blocked membership, stale version and kickoff after the actor was captured.
- `node tests/reliability-suite.mjs nfl`: all 22 NFL suites passed. The mocked read fixtures explicitly return no venue mapping for ordinary pools; kickoff privacy and eligibility invariants are unchanged.
- `node tests/college-api.cjs`, `node tests/cfp-api.mjs`, `node tests/cfp-players.mjs`, and `node tests/cfp-bracket.mjs`: all passed.
- Syntax and whitespace checks passed. No production requests, pool data, payment data or account-role changes were made.
