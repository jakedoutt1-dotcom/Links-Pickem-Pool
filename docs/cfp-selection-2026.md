# Official 2026–27 field

On December 6, ESPN published the selected twelve schools in its separate `tournament` poll named `College Football Playoff Seedings`. The existing importer looked only for the weekly `cfp` poll and resolved first-round scoreboard participants. The scoreboard still contained TBD teams when the final seeding table was available.

The importer now accepts that explicitly named twelve-row seeding table after Selection Sunday's 11 a.m. Central start, with matching season, valid publication date, unique seeds 1–12 and unique team IDs. Four dated first-round schedule entries are still required for the real entry deadline. Any resolved matchup or explicit schedule seed must corroborate the table. Weekly AP/CFP rankings, projections, duplicates, missing schools and missing deadlines do not qualify. Seed numbers are not presented as invented top-25 rankings.

Confirmed seeds: Georgia, Utah, Notre Dame, Wake Forest, Texas, Tennessee, Miami, BYU, Indiana, Texas Tech, Iowa and Boise State. The first kickoff is December 18, 2026 at 7 p.m. Central (December 19 at 01:00 UTC). Individual schedule entries remain provider-owned and are not assigned guessed opponents or kickoff times.

The official-field graphic is shared by the playoff hero, Locker Room card, pool catalog card and college-playoff invitation preview. The finished field-reveal countdown is removed. Existing practice data remains separate. Existing pool configurations and entries are preserved; commissioner unlocks, private picks, scoring and tiebreakers are unchanged.

Verification used ESPN's live CFP Seedings table and matching individual team endpoints and logo files, with AP's announcement report corroborating all twelve seeds. The CFP website's old rankings and placeholder bracket were not substituted for the final field. Tests include the captured public seeding format, TBD schedule import, rejection rules, actual-team mobile/desktop rendering, full bracket saves and private-pool access.

Sources: [ESPN CFP data](https://site.api.espn.com/apis/site/v2/sports/football/college-football/rankings), [AP announcement](https://apnews.com/article/b75f0708891943f090ef52d01bd226d0), [CFP fixed bracket paths and schedule](https://collegefootballplayoff.com/sports/2026/8/9/bracket-place-holder).
