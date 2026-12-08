# NFL Pick’em selection review

The NFL weekly page retains its existing one-pick-at-a-time server writes, paid-week/player access checks, per-game kickoff locks, shared commissioner deadlines, tiebreakers, voluntary card confirmation, score grading and saved-pick hydration. No production pool data or settings are changed by this release.

Selected teams now use a scoped metallic gold gradient, a soft moving shine, a visible checkmark, and aria-pressed. Selected locked teams remain fully readable. Existing green/red final-result classes keep their result colors. Reduced-motion settings disable the shine and transition. Other sports and action buttons are outside the stylesheet scope.

During a slow selection save, the previous confirmed pick remains highlighted. The matchup indicates Saving and blocks duplicate selection requests; the card cannot be confirmed while a pick is in flight. A failure preserves the last confirmed choice and reports that the saved picks have not changed. Success copy distinguishes server-saved pool picks from device-only practice.

The progress panel remains read-only. Once open games are picked, Review tiebreakers & lock in focuses the next empty score input or the existing confirmation button. It never submits anything or bypasses access/lock checks. Existing next-unpicked-game behavior remains available.

NFL navigation now includes the selected week in its links and refreshes it at click time, preserving pool, history, and tool context even when the week selector changed after the navigation mounted.

Validation: gold text contrast at every gradient stop, 320/390/1280px browser layouts, accessible pressed state, equal-height choices, delayed and failed receipts, no premature confirmation, server selection persistence, voluntary lock/reload, historical/current-week navigation, paid-week access, per-game kickoff and shared deadlines, player/pool isolation, selected week hydration, tiebreakers, read-only progress, print controls, moneylines, and reduced motion. All writes in tests are intercepted or use isolated databases.
