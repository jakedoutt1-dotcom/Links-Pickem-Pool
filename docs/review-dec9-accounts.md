# Accounts and sign-in review — 9 December 2026

Reviewed LINKS login, new-account confirmation, account and old-pool password recovery, connected-pool visibility, active-pool profile context, and the welcome-mail path. Tests use isolated account/database/browser fixtures; no live accounts, pool memberships, roles or email messages were changed.

## Fixes

- Email confirmation previously redirected immediately after consuming the one-use code. A browser that rejected the session cookie could bounce back to login without knowing the account had been created. Confirmation now verifies the session before redirecting. If the cookie was blocked or the session check failed, login explains that the account is ready and gives the next step, without replaying the consumed code.
- Confirmation and recovery screens identify the email address entered by the player. A “Use a different email” action allows correction; signup keeps the username and display name but clears password fields. Recovery retains generic wording for unknown addresses.
- A shared code-input helper accepts common spaced/hyphenated six-digit pastes. Server code validity, expiration, single use, rate limits and membership proofs remain unchanged. Old-pool recovery uses the same helper and identifies the address entered.
- Old-pool password recovery now disables the actual submit button during a reset. The previous first-button selector could target an injected Show/Hide control and leave Save enabled.
- Phone account sign-in now uses smaller introduction text and removes duplicate label/input margins. Input height and touch targets remain large.

## Recovery privacy follow-up

The unauthenticated recovery endpoint previously returned different success text for existing and missing emails. Missing emails also received an unrecorded challenge, causing immediate resend to return a different status from a real recovery challenge. These response differences exposed whether an address was registered.

Recovery now returns the same generic wording and production response shape. Unknown addresses receive an inert `reset-missing` challenge in the existing challenge table. It stores no email, sends no email, never exposes a preview code, follows the same ten-minute lifetime, one-minute resend cooldown and existing resend grace period, and cannot create, reset or sign into an account even if its code is forced valid in a local fixture. Normal registration and confirmation behavior is preserved; no schema migration or existing account changes are required.

## Validation

Passed database/security checks: `login-email-recovery.mjs`, `selective-pool-connect.mjs`, `pool-password-recovery.mjs`, and `account-welcome.mjs`.

Passed the new `account-verification-browser.cjs` at 390px and 1280px: corrected signup email, cleared password prefills, formatted code paste, retry after resend cooldown, March return-link preservation, confirmation-cookie recovery, and generic password-reset guidance. Existing `login-email-recovery-browser.cjs`, `login-cookie-recovery.cjs`, and `profile-pool-context.cjs` also passed their assertions.

Final `login-transition-browser.cjs` passed at 390px and 1440px, including the reachable phone Continue action, 48px password control, legacy-login setup, email screen and completed-rollout UI. The compact phone screenshot is `output/login-transition/main-login-390.png`.

`pool-password-recovery-browser.cjs` passed the old-pool flow through recovery, formatted code paste, visible password toggles, a delayed pending reset, duplicate-submit prevention and return to the same player/pool. Its navigation budget was increased from five seconds to 45 seconds for the shared browser runner; the prior five-second navigation timeout was rerun successfully.

`account-recovery-privacy.mjs` passed using a production-style origin, in-memory database and stubbed email provider. It covers matching known/missing public response wording/shape, normal real recovery, one-minute resend cooldown, rotation and replacement of challenges, expired-challenge grace behavior, no dummy preview codes, forced-valid dummy-code rejection, forty-request rate limits and unchanged accounts/memberships/sessions for missing addresses. Registration, confirmation, welcome-mail behavior and linked-pool recovery were rerun after the backend edit and passed.

The backend remains valid UTF-8: both HEAD and working `player-identity.js` contain zero U+FFFD replacement characters and retain the original five en dashes in validation messages.

Live inbox delivery is outside these isolated checks. Existing welcome-mail delivery behavior and provider configuration were preserved. Real email-provider failures continue to return their existing delivery error; this change standardizes the normal recovery/resend protocol responses rather than redesigning email delivery or its timing.
