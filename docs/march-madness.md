# March Madness bracket challenge

The March Madness page now uses a complete men's 64-team / 63-game bracket. Region and round navigation replaces the old daily-game picker. Players save drafts, predict the championship's combined score, and submit a complete bracket before the first Round of 64 tip-off.

## Open it

- Practice: /new-build/march-madness.html?demo=1
- Pool: /new-build/march-madness.html?pool=POOL_ID
- Admin invitations: Share pool opens the QR code, Copy Invite, and the phone share menu.
- Season: use the tournament-year selector or season=2027.

Without a pool parameter the page is explicitly a practice bracket; practice storage is separate from real entries. Its sample field is not a published upcoming tournament.

## Automatic tournament setup

No commissioner import, seed entry, pairing selection, or publish action is needed. An authenticated visit opens the tournament once ESPN provides all 32 resolved Round of 64 matchups (the 2027 Opening Round is excluded) and the NCAA publishes the official regional paths for that tournament year. The waiting page retries every minute while visible. Unresolved play-in placeholders keep entries closed until the field is complete.

NCAA bracket links determine which regional champions meet in each semifinal; pairings are never guessed or copied from a previous year. The first confirmed import is persisted with its first Round of 64 deadline. Manual field/pairing replacements are disabled. Existing saved tournaments and entries remain intact.

Admins can use Share pool before the field opens as well as afterward. It reuses the existing authenticated invitation service: a scannable QR code, Copy Invite, and Share Invite. Each invitee creates their own player name and password. Group invitations expire in seven days and can be turned off from the popup. The same shortcut is available on College Playoff.

## Scoring and storage

Round values are 10, 20, 40, 80, 160, 320 (1,920 total). Maximum possible removes future points for eliminated teams. After all games are final, equal points use closest championship combined score, then closest winning-team score, then most correct picks. Overtime counts, over and under count equally, and remaining exact ties share rank.

Every region displays its connected path through the Final Four and championship. All six round shortcuts remain visible; on phones they form two rows. The national view places the championship between the two semifinals. Completed regions lead to the next unfinished region, then the Final Four. Regional labels distinguish the advancing teams, including identical seed placeholders in practice. Eliminated picks remain visibly red in later rounds.

The authenticated /new-build/api/march endpoint derives the player from the pool session, verifies roster membership and the enabled game, validates every bracket path, and enforces the deadline server-side. Whole-bracket saves use optimistic versions. Opponents' entries are returned only after the deadline, and only submitted entries count.

Two isolated tables are created idempotently through the existing DB binding: links_march_tournaments and links_march_entries. No NFL, college football, or legacy March picks are migrated or modified.

ESPN's public basketball scoreboard is queried by individual calendar dates. Tournament notes, rounds, regions, seeds, and team identities drive the import; regular-season, NIT, and Opening Round games are excluded. Completed results are matched to bracket paths, not feed order. Results refresh on page load or Refresh with a two-minute server cache. Confirmed score snapshots are persisted without changing the entry revision, field or deadline. On feed failure the response labels the latest saved snapshot as stale, preserving those scores and standings. Official corrections in the ESPN feed are reflected on the next successful refresh.

## Verification

Run node --test tests/march.test.mjs with Node 24+ (built-in SQLite). The suite covers advancement, elimination, scoring, tiebreakers, feed mapping, authentication, privacy, full submission, concurrent versions, automatic official pairings, and deadline enforcement.

Run node tests/march-browser.mjs with Playwright available to Node (installed normally or via NODE_PATH). On Windows it uses installed Edge; elsewhere it uses Playwright Chromium. PLAYWRIGHT_CHROMIUM_EXECUTABLE optionally supplies an executable. MARCH_SCREENSHOT_DIR optionally chooses the screenshot directory; otherwise it writes output/march-madness in the repository. Pool APIs in browser tests are mocked, so tests do not touch production.

The 2026 ESPN feed was also checked directly: 32 opening matchups, all 63 games, and correct matching for East–South / West–Midwest national semifinals. Desktop and 390px phone screens were checked, including all 63 selections, draft reload, submission, sample results, read-only bracket comparison, and save-conflict recovery.

## References

- [ESPN bracket flow and result indicators](https://support.espn.com/hc/en-us/articles/360040324812-Your-Bracket-Explained)
- [ESPN round scoring and leaderboard](https://support.espn.com/hc/en-us/articles/360040752191-What-s-my-ranking-Leaderboard-Explanation)

Deployment uses the repository's existing Cloudflare Pages flow. Deploy public assets and functions together. Local verification does not establish that production has been deployed.

Before the field is confirmed, the game page shows a colored bracket with seed placeholders and disabled entry controls. Practice fields contain no school identities. College Playoff follows the same rule, and the dated weekly top-12 panel is hidden until an official field exists. Evergreen game cards use blank colored brackets without team logos or helmets.

## LINKS-hosted challenge and restaurant events

The homepage opens the hosted bracket directly. Existing `/new-build/march-challenge.html` links redirect to the same hub while preserving season and owner-preview context. The hosted bracket is `/new-build/march-madness.html?event=links&season=2027`. Owner management is `/new-build/march-challenge-admin.html`, linked from LINKS Admin. A public GET does not provision a pool. Save draft branding first, preview it, then explicitly open registration to create the dedicated hosted pool.

The campaign has Hosted by and Presented by name/logo/link slots, supporting sponsors, and gold/silver/bronze prize cards. Unknown details say To be announced. The existing image-upload service stores logos; rendered URLs are HTTPS and text is escaped. Sponsor settings use optimistic versions.

Only verified LINKS accounts join the hosted event, once per account. Joining links the dedicated pool into the Locker Room and enables that player's bracket. Private pool sessions cannot impersonate hosted members. Owner preview is read only. A hosted save includes the loaded canonical player and is rejected if the account has changed, even at the same entry version. Leaving and explicitly rejoining restores the original canonical entry without duplicating membership.

Restaurant host, sponsor and prize displays belong to the separate LINKS-hosted challenge. Regular March and NFL Playoff pool pages do not mount those displays or expose host setup controls. Existing pool identities, memberships and entries remain independent.

The NCAA's 2027 field contains 76 teams and 12 Opening Round games. LINKS retains the main 64-team / 63-game competition. Registration may open early; picks wait for the 32 resolved main-round matchups and official regional paths. The main bracket locks at its actual first Round of 64 tip-off, not a guessed time. See the [official NCAA 2027 schedule](https://www.ncaa.com/news/basketball-men/article/2026-05-07/2027-march-madness-mens-ncaa-tournament-schedule-dates).

## December 8 launch checks

- March API/core: partial-feed result preservation with completed corrections; scoring, privacy, three tiebreakers; actual competing saves and deadline crossing; roster rename/removal ownership.
- Hosted event: owner-only publish/config, no GET provisioning, account-only membership, CAS, repeated/concurrent joins, rejoin, suspended/expired accounts, read-only owner, stale-account save rejection, and generic pool deletion.
- Browser: all 63 hosted selections, both championship score predictions, submission/reload, failed Join retry, owner preview, account-switch freeze, phone and desktop, game-specific QR/share/preview. Private March navigation covers Elite Eight, both Final Four games and championship. Save controls stay stationary.
- Restaurant branding: scoped pool/game/year settings; owner/commissioner authorization, safe logos, multiline prizes, preview, invite permissions and phone/desktop graphics.
- Synthetic load: 150 verified-account workflows, 100 concurrent, 1,350 successful requests, 150 drafts and complete submissions. Real email and sports services were mocked, data was in-memory, and there were no real emails or production load requests. This does not certify live Cloudflare D1 or email-provider capacity. The runnable check is `tests/load/signup-hosted-march.mjs`; local report is `output/scale-readiness/signup-hosted-march.json`.

Actual 2027 team identities and provider payloads must still be checked when the field is announced. Until then, official pages retain placeholders and the importer fails closed. No fictitious teams, sponsor commitments or prize values are published.

## Bracket-first challenge hub

The hosted hub displays a read-only connected bracket even while registration is a draft. It does not create an event, join a player, fabricate official teams, or call the private March API for a visitor. Registration/signup controls stay above the bracket; counts, sharing, host/sponsor logos, and prizes sit below. The approved homepage hero links directly to this hub, and its hub artwork jumps to the bracket. Practice is an optional link below the official waiting bracket.

March now defaults to the connected bracket at phone and desktop widths, with all four regions, Final Four, Championship, and six round shortcuts available. Round by round remains optional. Match cards use the College Playoff blue/green/purple/gold palette with teal for Elite Eight; only the picked team receives the round-colored highlight. Final result win/loss colors are retained. Existing private-pool sessions, entries, scoring, deadlines, and save access are unchanged.

## Complete tournament bracket

Full bracket is the initial March view, with all 63 games: 32 / 16 / 8 / 4 / 2 / 1. The four regions form two mirrored sides and their published semifinal source games determine placement, so it does not assume a fixed East/West pairing. Both semifinals flank the championship. Left side / Championship / Right side controls pan to the corresponding path; Fit whole bracket shows an overview and Readable size restores full-size cards. Round shortcuts in the complete view pan to a real matchup instead of hiding the other regions. Focused region and round-by-round views remain available. All game IDs, picks, scoring, entry access and lock times remain unchanged.

March player pages show only the active tournament year as a static label. Past-year choices are removed, and old year links keep their pool/event context while opening the active tournament. Stored historical brackets and the historical API remain intact.
