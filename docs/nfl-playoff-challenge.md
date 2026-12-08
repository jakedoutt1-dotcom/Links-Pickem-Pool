# NFL Playoff Challenge review

The existing game remains a private pool and uses four round cards: Wild Card (6), Divisional (4), Conference Championships (2), Super Bowl (1). Existing round weights and saved picks are preserved. The commissioner can use the existing 1/2/4/8 preset before entries freeze scoring. NFL Divisional matchups depend on the remaining seeds, so the overview does not invent fixed Wild Card feeder lines or offer an all-round predictive entry.

The player hub has My round picks, Playoff bracket, Live scores, Leaderboard, Everyone’s picks and Refresh. Pool and player identity remain visible. Commissioners also have the existing admin controls plus game-specific Share pool & QR. The approved existing artwork is displayed compactly, with blue/green/purple/gold round accents and corresponding selected-team highlights. Rules sit below the game, saves stay stationary, and all tabs fit on a phone.

The overview includes all 13 slots across the AFC and NFC, with the Super Bowl in the middle and controls to pan to either side. Team names, records, logos and scores come from confirmed matchups; unknown teams use placeholders and absent scores never become fabricated 0–0 results. Future matchups are filled only after confirmation. An unexpected conference assignment is displayed separately rather than dropped or falsely placed.

One state response includes all four postseason slates and server time. Initial NFL requests use week=auto: the server chooses the first incomplete round, or Super Bowl when all rounds are final. The separate blocking browser scoreboard lookup is removed for NFL; Squares keeps its existing behavior. Explicit round URLs still work, and overview links preserve the chosen round on reload.

Everyone’s picks returns only the requested round after its first valid kickoff. Before kickoff, all roles—including commissioner—receive no comparison rows. Other rounds and other pools remain private. Missing kickoff data fails closed. Cards are still editable until the round’s first kickoff; server enforcement remains authoritative. Existing total-score / winning-team-score / most-correct-picks tiebreakers and shared exact ties are unchanged. Predictions stay private until Super Bowl kickoff.

Validation covers all 13 overview slots, both conferences, current-round selection, all four entry cards, save and reload, failed-save recovery, dirty navigation, kickoff locks, invalid score guesses, tiebreak ranking, pre/post-kickoff comparison, cross-pool isolation, HTML escaping, phone/desktop layouts, game-specific invitations, and shared Squares/Props flows. These are isolated tests; they do not place entries in production or certify traffic capacity.

References: [NFL 2026 schedule and postseason format](https://media.nfl.com/football-information/2026/news/2026-nfl-schedule-announced) and [NFL Record & Fact Book playoff seeding rules](https://static.clubs.nfl.com/image/upload/saints/bvaqvsl0fwdhlxu6wnw2.pdf).
