# Venue hub backend

The new `venue-admin` and `venue-hubs` endpoints use the existing verified LINKS identity cookie. Venue ownership is anchored to the existing `links_venue_managers` relationship. Posted names, partner IDs, pool IDs, branding fields and room codes never establish ownership.

## Boundaries and data

Additive `links_venue_hubs`, `links_venue_staff`, `links_venue_competitions`, `links_venue_followers` and `links_venue_competition_members` tables keep venue state separate. Hubs start unpublished with service `pending`; checkout is unconfigured. Only a future billing flow or explicit LINKS-controlled pilot activation can make the service active. No real billing, grant or production fixture is performed by these changes.

Managers and authorized staff edit branding and each competition's prizes. Owners alone add/remove staff by an existing LINKS username; the original venue owner cannot be removed through this API. Public data excludes staff accounts, account emails, entry-code hashes and host proof tokens. Blank prize places are omitted; numbered places are unique and images must use safe image URLs. Existing partner GPS, radius, house-pool assignment and ownership remain intact.

Each pool competition creates one new isolated pool. Attaching an existing personal pool is rejected. Create requests accept a stable `requestId`: identical retries and concurrent copies return the same competition without duplicate pools. A changed body with the same key returns a clear conflict rather than silently acknowledging different content. Hub and competition updates use version guards; partner branding updates share the same atomic guard as the hub record.

Remote players explicitly join a competition with their LINKS identity. Invite/in-venue entry codes are hashed and checked server-side. Multiplayer room codes additionally require actual host proof through `venue-room-claim`; knowing a code does not authorize attaching another host's room. A host who has not posted a room code receives setup access; guests get a clear waiting message.

Joining repeats live service, publication/staff, competition version, hub version and blocked-member checks inside the membership transaction. A concurrent pause or invitation change cannot create a late membership. No `newbuild_player_access` active/unlock rows are provisioned. Explicit moderation records remain respected.

## Safe existing-game integration

An early proposed implementation that would write paid/unlock flags and cached commissioner/co-admin roles was rejected by automatic review and was not applied. The final implementation only inserts player membership into the newly isolated venue competition. It does not write payment records, CFP unlock rows, cached role promotions or custom legacy sessions. The join response supplies `poolId` and `needsPoolOpen`; the frontend uses the existing supported player-account `open` action to obtain its normal identity bridge.

`venuePoolActor(request, db, poolId, session?)` reads venue mapping first and does not initialize schema for ordinary pools. A scoped actor requires the current identity cookie, its standard bridge, and the matching unblocked competition/identity member. Staff game authority is derived fresh from venue ownership/staff on every request. The root integration uses the resulting `venueIncluded` and `canWrite` values for scoped free entry and game authorization, without changing personal-pool access.

`includedVenuePlayers(db, poolId)` supplies verified canonical player names for scoring. Historical inclusion remains stable when service pauses. `venueWriteGuardSQL` performs an atomic current membership/service/competition check with parameters `(poolId, player, actor.venueAccountId)` for saves that require a final write-time check. Paused or expired service blocks changes and new entry while preserving stored picks and results.

`venueHostAccess(request, db, expectedGame?)` resolves `x-links-venue-competition` against an exact available room game, current identity and fresh venue owner/staff role. Active venue service includes room hosting without a personal pass, even after promotional free hosting ends. The context header alone grants nothing. Room attachment separately checks the real host credential: current Poker uses its dedicated host token rather than a player-seat token; Hosted Trivia uses the matching verified host identity. Started, expired and practice Poker rooms cannot be newly attached.

Directory responses include a private `joined` list with immutable `competitionPools`, separate from followed venues. Unfollowing or service pause does not erase joined history. Published/paused mapped-pool prize metadata remains available to verified participant bridges after service pause; drafts remain staff-only. Paused catalog games cannot create or publish new competitions.

## Verification

- `node tests/venue-hubs-api.mjs`: real local SQLite lifecycle, separate venue ownership/staff, branding/prize validation, service gates, pool isolation, immutable pool mapping, create retry/concurrency, hashed codes, joins without payment/role writes, fresh staff removal, paused history and blocked member rejoin.
- `node tests/venue-hubs-integration-browser.mjs`: actual 390px venue admin UI against actual local handlers, publishing branding and an NFL competition/prize, then a separate signed-in player's public prize view and standard account bridge. The game landing is a small fixture; gameplay/auth/score handlers are verified by the parent review's dedicated suites.
- `node tests/venue-room-claim.mjs`: real Poker host versus seat credentials, other-venue ownership, room-state race, expiry, practice/paused gates and matching verified Hosted Trivia host.
- `node tests/venue-service.mjs`: LINKS owner-only pilot/pause, Origin, input/version/CAS validation, unconfigured PayPal and preserved history without charges.
- `node tests/venue-host-access.mjs`: both free promotions disabled; real identity-only venue Poker tournament and Hosted Trivia creation, staff scope, exact game, Origin, revocation/expiry/pause and no provider/payment calls.
- `node tests/venue-cold-start.mjs`: complete initialization, publish, join and actual account-open bridge on both an empty DB and the exact root production schema; repeated initialization and missing/deleted venue mapping fail safely. Venue APIs use the existing `DB` root-pool binding, not the separate legacy New Build `LINKS_DB` schema.

These tests use isolated fixture databases and cookies, not production accounts, emails, pools or rooms. Automatic recurring PayPal billing remains unconfigured until pricing and business-account settings are supplied.
