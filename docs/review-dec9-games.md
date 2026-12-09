# Games and venue review — December 9, 2026

## Changes

- Game Room previously explained invitations without offering a room-code entry. Added an expandable guest join form near the top, supporting Poker Night, Putt Club, Trivia Rally, Million Point Challenge, Challenge a Friend Trivia and Hosted Trivia Night. Codes accept lowercase and spacing, normalize to 10 uppercase hexadecimal characters, and reject invalid input. The form only opens the existing join screen; the player chooses their name and joins there.
- Added direct Game Room shortcuts to the game shelf, code entry and scoreboard, so players can bypass the two daily promotion panels.
- Corrected Circuit Rush’s card from three boards to six, matching its current game and rules.
- Putt Club could send multiple room-creation or competing create/join requests before the first response. Both entry buttons now share an in-flight guard and recover after a failed request. Existing room, score, host and round logic is unchanged.
- Bumped affected client asset versions. No retired or Coming Soon games were activated.

## Verification

- `node tests/game-room-browser.cjs`: account display, active recent rooms, host library, shelf arrows, phone width and reciprocal Locker Room link.
- `node tests/game-room-join-browser.mjs`: 320, 390 and 1280px; six existing join destinations, lowercase/spaced code normalization, malformed-code rejection and focus, no overflow, shortcuts, account-service failure and no game-state requests. The destination navigation portion intentionally uses small guest-screen fixtures rather than creating live games.
- `node tests/mini-golf-room-entry.mjs`: one create request under rapid duplicate clicks; competing join blocked; controls recover after failure; retry joins and persists one room.
- `node tests/mini-golf-room-recovery.mjs`: rejected room/solo score handling, offline score retry and hung-request recovery.
- Syntax checks for modified client modules and `git diff --check`.

## Boundaries

Existing arcade/trivia entry links, guest join formats and Putt Club lobby behavior were inspected. Venue setup’s loading, retry, logo upload, location and save recovery paths were reviewed without changing venue/account data. Mixed legacy/modern logout behavior on the venue page was referred to the root/accounts review. No production rooms, accounts, emails, payments or sponsor details were created or changed. No gameplay or scoring rules changed.

Live email/provider delivery, Google advertising approval/fill, and physical TV, AirPlay/Cast or device behavior are not established by the fixture tests. Venue sign-out remains scoped to its existing player-account session; legacy pool sessions are separate and no wrong-access regression was demonstrated.
