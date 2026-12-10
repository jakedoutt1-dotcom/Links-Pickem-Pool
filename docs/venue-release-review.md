# Venue platform release review

## Product boundary

Players create or use a LINKS account and play free. A venue's service includes its own hub, logo, cover, accent, competitions and venue-provided prizes. New competitions get new isolated pool IDs; existing personal pools, memberships, administrators, picks and histories are not reassigned. My Venues and My Pools & Games remain separate destinations in the personal Locker Room.

Daily Shot, Putt Club and Trivia Rally are Coming Soon. They do not appear as available venue games and new runs/rooms are blocked by middleware. Existing results remain available as history; the game engines are retained for future work.

## Customer and staff paths

1. A venue owner uses the existing venue-profile setup, then opens Manage Venue to prepare branding and draft competitions.
2. An active venue service permits publishing the hub and competitions. Public games can be joined remotely; invitation and in-venue competitions require the venue's chosen entry code.
3. Following a venue saves a shortcut. Joining a pool competition separately creates a player-only membership and uses the existing identity-to-pool bridge. Following alone does not enter a bracket.
4. Competition pages retain the existing game artwork and controls, add the venue identity and a return link, and put venue prize cards below the game. View prizes is available near the top. Personal pool payment/contact controls are unchanged; venue players are not sent to player checkout.
5. Venue staff edit prizes and branding themselves. Only the venue owner manages staff. Staff roles are checked from current ownership/staff records on every game request, rather than copied into permanent private-pool roles.
6. Room games need the actual host device to connect a room before it starts. A room code alone cannot claim somebody else's room. Host credentials stay in browser storage and request bodies, never in share URLs or page text.

## Service and billing

PayPal is the intended monthly billing provider. Reusing the Cabinet Studio receiving business account is still pending confirmation; no account credentials have been copied. The monthly price has not been selected.

No live checkout, PayPal subscription plan, recurring charge or payment webhook is enabled in this release. Venue dashboards clearly show subscription setup pending. LINKS owner-only Venue Services can start an explicitly confirmed, time-limited free pilot (1–90 days) or pause service. It never charges the venue. This is a pilot tool, not a substitute for the deferred automatic monthly billing.

The later billing connector must use a separate LINKS product/plan and verified lifecycle events. Subscription status/period must come from validated server records; a checkout return URL must never activate service. Define price, receiving account, cancellation/expiry handling, payment-failure behavior and signing configuration before enabling checkout.

Pausing or expiring a venue blocks new entries and configuration mutations; saved entries and results remain. Historical membership eligibility is retained so standings do not change merely because service paused.

## Release verification

Final release verification runs 139 isolated suites across accounts, NFL, other pools, game engines and venues. The venue suite registers 12 checks in CI. New venue tests cover identity-backed joins, isolation, codes, duplicate creation, version conflicts, role removal, included player access, service expiry, room-host proof and user-interface failure recovery. Browser checks exercise 320, 390 and 1280 pixel widths. The final real API/UI flow at 390 pixels passed owner branding, isolated competition publishing, prizes, remote entry and the standard account bridge. Additional checks passed for game prize placement, private Mike-button preservation, ad isolation and fresh-account Trivia hosting. No live venue, player account, charge, prize or existing private pool was mutated by these tests.

The user authorized publishing after this final review. Release marker v786 unifies the site update and game-shell version values. Production email delivery, PayPal checkout and sustained production capacity are outside this local verification.
