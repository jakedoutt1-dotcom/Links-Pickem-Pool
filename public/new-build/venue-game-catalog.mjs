// All available games share one venue service entitlement. New released games join this catalog.
export const VENUE_PAUSED_GAMES=new Set(['daily-shot','mini-golf','trivia-rally']);
export const VENUE_GAMES=Object.freeze([
  {
    "key": "nfl",
    "label": "NFL Pick’em",
    "kind": "pool",
    "image": "/new-build/assets/ChatGPT Image Sep 22, 2026, 06_30_15 PM.png",
    "href": "/new-build/nfl.html"
  },
  {
    "key": "college",
    "label": "College Pick’em",
    "kind": "pool",
    "image": "/new-build/assets/ChatGPT Image Sep 22, 2026, 06_30_10 PM.png",
    "href": "/new-build/college.html"
  },
  {
    "key": "survivor",
    "label": "Survivor",
    "kind": "pool",
    "image": "/new-build/assets/ChatGPT Image Sep 22, 2026, 06_29_27 PM.png",
    "href": "/new-build/survivor.html"
  },
  {
    "key": "confidence",
    "label": "Confidence",
    "kind": "pool",
    "image": "/new-build/assets/ChatGPT Image Sep 22, 2026, 06_29_45 PM.png",
    "href": "/new-build/confidence.html"
  },
  {
    "key": "squares",
    "label": "Football Squares",
    "kind": "pool",
    "image": "/new-build/assets/ChatGPT Image Sep 22, 2026, 06_29_20 PM.png",
    "href": "/new-build/squares.html"
  },
  {
    "key": "march",
    "label": "March Madness",
    "kind": "pool",
    "image": "/new-build/assets/march-bracket-card-v2.png",
    "href": "/new-build/march-madness.html"
  },
  {
    "key": "masters",
    "label": "Golf Pick’em",
    "kind": "pool",
    "image": "/new-build/assets/ChatGPT Image Sep 22, 2026, 06_30_00 PM.png",
    "href": "/new-build/golf.html"
  },
  {
    "key": "nascar",
    "label": "NASCAR Pick’em",
    "kind": "pool",
    "image": "/new-build/assets/ChatGPT Image Sep 22, 2026, 06_29_55 PM.png",
    "href": "/new-build/nascar.html"
  },
  {
    "key": "homerun",
    "label": "Home Run Club",
    "kind": "pool",
    "image": "/new-build/assets/home-run-club-card-v1.png",
    "href": "/new-build/home-run.html"
  },
  {
    "key": "nba",
    "label": "NBA Pick’em",
    "kind": "pool",
    "image": "/new-build/assets/nba-pickem-card-v1.png",
    "href": "/new-build/nba.html"
  },
  {
    "key": "nhl",
    "label": "NHL Pick’em",
    "kind": "pool",
    "image": "/new-build/assets/nhl-pickem-card-v2.png",
    "href": "/new-build/nhl.html"
  },
  {
    "key": "cfp",
    "label": "College Playoff Pick’em",
    "kind": "pool",
    "image": "/new-build/assets/cfp-official-field-2026-v1.png",
    "href": "/new-build/cfp.html"
  },
  {
    "key": "mlb",
    "label": "MLB Pick’em",
    "kind": "pool",
    "image": "/new-build/assets/mlb-pickem-card-v2.png",
    "href": "/new-build/mlb.html"
  },
  {
    "key": "props",
    "label": "Super Bowl Props",
    "kind": "pool",
    "image": "/super-bowl-props-logo-v102.jpg",
    "href": "/new-build/props.html"
  },
  {
    "key": "playoff",
    "label": "NFL Playoff Challenge",
    "kind": "pool",
    "image": "/nfl-playoff-challenge-logo-v102.jpg",
    "href": "/new-build/playoff.html"
  },
  {
    "key": "poker-night",
    "label": "Poker Night",
    "kind": "room",
    "image": "/new-build/assets/poker-night-card-v1.png",
    "href": "/new-build/poker-night.html"
  },
  {
    "key": "mini-golf",
    "label": "Putt Club",
    "kind": "room",
    "image": "/new-build/assets/putt-club-card-v1.png",
    "href": "/new-build/mini-golf.html"
  },
  {
    "key": "trivia-rally",
    "label": "Trivia Rally",
    "kind": "room",
    "image": "/new-build/assets/trivia-rally-cover-v1.png",
    "href": "/new-build/trivia-rally.html"
  },
  {
    "key": "million-point",
    "label": "Million Point Challenge",
    "kind": "room",
    "image": "/new-build/assets/million-point-studio-v1.png",
    "href": "/new-build/million-point.html"
  },
  {
    "key": "friend-challenge",
    "label": "Challenge a Friend Trivia",
    "kind": "room",
    "image": "/new-build/assets/challenge-friend-v3.png",
    "href": "/new-build/friend-challenge.html"
  },
  {
    "key": "trivia-night",
    "label": "Trivia Night",
    "kind": "room",
    "image": "/new-build/assets/trivia-night-card-v1.png",
    "href": "/new-build/trivia-night.html"
  },
  {
    "key": "daily-shot",
    "label": "Daily Shot",
    "kind": "solo",
    "image": "/new-build/assets/daily-shot-card-v2.png",
    "href": "/new-build/daily-shot.html"
  },
  {
    "key": "circuit-rush",
    "label": "Circuit Rush",
    "kind": "solo",
    "image": "/new-build/assets/circuit-rush-card-v1.svg",
    "href": "/new-build/circuit-rush.html"
  },
  {
    "key": "daily-challenge",
    "label": "Daily Challenge",
    "kind": "solo",
    "image": "/new-build/assets/daily-challenge-hero-v1.png",
    "href": "/new-build/daily-challenge.html"
  },
  {
    "key": "football-trivia",
    "label": "Two-Minute Drill",
    "kind": "solo",
    "image": "/new-build/assets/two-minute-drill-card-v2.png",
    "href": "/new-build/football-trivia.html"
  }
].filter(game=>!VENUE_PAUSED_GAMES.has(game.key)));
export const findVenueGame=key=>VENUE_GAMES.find(game=>game.key===String(key||'').trim().toLowerCase())||null;
