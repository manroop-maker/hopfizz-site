// Puts the games on this site: docs/play/<game>/, one page each, with "Play another" in it (tools/play.js).
// Usage: node tools/play.mjs <the games' project>
// Which games: the links on the home page that start with /play/. data-from says where each is built:
// data-tip is the itch.io page its "Leave us a tip" goes to (a game in a pack there: the pack's). None, no tip link.
//   a game: dist-site/<name>   (node scripts/build.mjs <name> --site)      a pack: pack:<name>   (node shared/pack/build.mjs <name> --site)
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
const root = new URL('..', import.meta.url).pathname, docs = join(root, 'docs'), games = process.argv[2] && resolve(process.argv[2]);
if (!games || !existsSync(join(games, 'dist-site'))) { console.error('Where are the built games? node tools/play.mjs <the games\' project>'); process.exit(1); }
const read = (f) => readFileSync(f, 'utf8'), attr = (s, n) => (s.match(new RegExp(`${n}="([^"]*)"`)) ?? [])[1] ?? '';
const list = [...read(join(docs, 'index.html')).matchAll(/<li[^>]*>\s*<a ([^>]*href="\/play\/([^"\/]+)\/"[^>]*)>([^<]+)<\/a>/g)].map(([, a, slug, name]) => ({ slug, name: name.replaceAll('&amp;', '&'), clip: attr(a, 'data-clip'), focus: +attr(a, 'data-focus') || 50, from: attr(a, 'data-from'), tip: attr(a, 'data-tip') && `https://hopfizz.itch.io/${attr(a, 'data-tip')}/donate` }));
if (!list.length) throw new Error('No games to play here on the home page');
const js = read(join(root, 'tools', 'play.js')).replace('__GAMES__', () => JSON.stringify(list.map(({ from, ...g }) => g))).replace('__CSS__', () => JSON.stringify(read(join(root, 'tools', 'play.css')).replace(/\n/g, '')));
const out = join(docs, 'play'); rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const file = `play.${createHash('sha256').update(js).digest('hex').slice(0, 8)}.js`; writeFileSync(join(out, file), js);
writeFileSync(join(out, 'index.html'), '<!doctype html><meta charset="utf-8"><title>Hop Fizz</title><meta http-equiv="refresh" content="0;url=/"><a href="/">All the games</a>\n');
const line = `<script src="/play/${file}"></script>`;
/** Our script goes just before the page's own first one. */
const add = (f, more = '') => { const s = read(f), i = s.lastIndexOf('<script', s.indexOf('</script>')); if (i < 0) throw new Error(`${f}: no script in it`); writeFileSync(f, s.slice(0, i).replace('</title>', `</title>\n${more}<link rel="icon" href="/favicon.ico" sizes="32x32">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">`) + line + '\n' + s.slice(i)); };
for (const g of list) {
  const [, pack] = g.from.match(/^pack:(.+)/) ?? [], src = pack ? join(games, 'packs', pack, 'dist', 'site') : join(games, 'dist-site', g.from), to = join(out, g.slug);
  if (!existsSync(join(src, 'index.html'))) throw new Error(`${g.name}: not built (${src})`);
  cpSync(src, to, { recursive: true });
  const q = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;'), at = `https://hopfizz.com/play/${g.slug}/`, words = attr(read(join(to, 'index.html')).match(/<meta name="description"[^>]*>/)?.[0] ?? '', 'content');
  add(join(to, 'index.html'), `<link rel="canonical" href="${at}">\n<meta property="og:type" content="website">\n<meta property="og:site_name" content="Hop Fizz">\n<meta property="og:title" content="${q(g.name)}">\n<meta property="og:description" content="${words}">\n<meta property="og:url" content="${at}">\n<meta property="og:image" content="https://hopfizz.com/media/${g.clip}.webp">\n`);
  if (pack) for (const d of readdirSync(to, { withFileTypes: true })) if (d.isDirectory()) add(join(to, d.name, 'index.html'));
  console.log(`${g.name} → /play/${g.slug}/`);
}
/* Packs that used to be here, and are now a page for each game. An old link still gets there: a game's goes to that game, and the
   pack's own goes to the front page with its kind of game picked out. What was saved is kept under each game's own name, so it's all still there. */
const OPENED = {
  'sports-day-sort-of': ['sport', { flick: 'flick-sports', pool: 'pool-fizz', sweep: 'sweep-panic', bin: 'nothing-but-bin', hockey: 'air-hockey-blitz', ski: 'slalom-dash', chariots: 'chariots-mostly' }],
  'rainy-day-cupboard': ['table', { ladders: 'snakes-and-ladders-fizz', four: 'four-in-a-row', bunk: 'top-bunk', borrowed: 'have-you-got-my-ladder', bunty: 'sorry-bro', solitaire: 'hop-fizz-solitaire' }],
  'while-the-kettles-on': ['silly', { flop: 'who-emptied-the-pool', maureen: 'steady-karen', conkers: 'last-conker-standing', bridge: 'creaky-bridge', conga: 'conga-ring', swings: 'swing-song' }],
};
const moved = (dir, to) => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><title>Hop Fizz</title><meta name="robots" content="noindex"><link rel="canonical" href="https://hopfizz.com${to.split('#')[0]}"><script>location.replace(${JSON.stringify(to)})</script><noscript><meta http-equiv="refresh" content="0;url=${to}"></noscript><a href="${to}">Over here now</a></html>\n`); };
for (const [pack, [kind, inside]] of Object.entries(OPENED)) {
  moved(join(out, pack), `/#${kind}`);
  for (const [name, slug] of Object.entries(inside)) { if (!list.some((g) => g.slug === slug)) throw new Error(`${pack}/${name}: ${slug} isn't on the home page`); moved(join(out, pack, name), `/play/${slug}/`); }
}
