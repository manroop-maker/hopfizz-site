# hopfizz-site

The public holding page and privacy page for hopfizz.com, served by GitHub Pages from `docs/`. DNS is at Namecheap.

## The games
`docs/play/<game>/` is made, never edited by hand: `node tools/play.mjs <the games' project>`. The list of games is the one on the home page (`data-from` says where each is built). `tools/play.js` and `play.css` are the "Play another" screen. Check with `tools/play-test.mjs` (how to run it is at its top).
