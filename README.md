# hopfizz-site

The public holding page and privacy page for hopfizz.com, served by GitHub Pages from `docs/`. DNS is at Namecheap.

## The games
`docs/play/<game>/` is made, never edited by hand: `node tools/play.mjs <the games' project>`. The list of games is the one on the home page (`data-from` says where each is built). `tools/play.js` and `play.css` are the "Play another" screen. Check with `tools/play-test.mjs` (how to run it is at its top).

## The front page's list

One `<li>` a game in `docs/index.html`, and everything reads from it. `data-kind` is its ring and its button (wheels, sport, table, action, silly). `data-size` is how big its bubble is: make it bigger for whatever you want to show off. `data-new` is the day it went up, and its New tag goes by itself. `data-tip` is the itch.io page its "Leave us a tip" goes to (for a game in a pack there, the pack's). The game of the day picks itself. `/#sport` (or any kind) opens the page with that button pressed.

Three packs were opened up in January 2027, so each game has its own page. Their old addresses still work: a link to a game inside one goes to that game, and a link to the pack goes to its kind of game here (`OPENED` in `tools/play.mjs`). Saved progress carries over, as the games keep the same names for it.
