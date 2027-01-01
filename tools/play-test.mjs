// Plays through hopfizz.com as a visitor would: ball or link, Play, "More games", another game, Back. Nothing leaves this computer:
// the pages are answered from docs/ under the site's real address, and anything meant for the play counter is caught and looked at.
// Usage: nice node --import <the games' project>/tests/tools/chrome.mjs tools/play-test.mjs <the games' project> [folder for pictures]
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
const docs = new URL('../docs/', import.meta.url).pathname, project = resolve(process.argv[2]), pics = process.argv[3];
const { chromium } = createRequire(join(project, 'package.json'))('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp4': 'video/mp4', '.ico': 'image/x-icon' };
const SIZES = { phone: [390, 844, 1], side: [844, 390, 1], small: [320, 568, 1], laptop: [1280, 800, 0] };
const slugs = readdirSync(join(docs, 'play'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).filter((n) => !/location\.replace/.test(readFileSync(join(docs, 'play', n, 'index.html'), 'utf8')));
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }); let bad = 0, good = 0;
const ok = (is, what) => { if (is) good++; else { bad++; console.log('  NOT OK:', what); } };
async function visit(size, host = 'hopfizz.com') {
  const [w, h, touch] = SIZES[size], c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch, reducedMotion: 'reduce' }), p = await c.newPage(); p.sent = []; p.bad = []; p.out = [];
  p.on('pageerror', (e) => p.bad.push(String(e)));
  await c.route('**/*', (r) => {
    const u = new URL(r.request().url()); if (u.hostname.endsWith('goatcounter.com')) { p.sent.push(u.searchParams.get('p')); return r.fulfill({ status: 200, body: '' }); }
    if (u.hostname !== host) { p.out.push(u.href); return r.abort(); }
    let f = join(docs, decodeURIComponent(u.pathname)); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (!existsSync(f)) { p.bad.push(`missing ${u.pathname}`); return r.fulfill({ status: 404, body: '' }); }
    return r.fulfill({ contentType: TYPES[extname(f)] ?? 'application/octet-stream', body: readFileSync(f) });
  });
  p.at = `https://${host}`; p.tapOn = (x, y) => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)); p.press = (l) => (touch ? l.tap() : l.click()); return p;
}
const ready = (p) => p.waitForFunction(() => window.__hopfizz?.scene || document.querySelector('a#more'), null, { timeout: 30000 });
/** Presses the game's own "More games", wherever it has put it. */
async function more(p) {
  if (await p.locator('#hf-turn').isVisible()) return p.press(p.locator('#hf-turn'));
  if (await p.locator('a#more').count()) return p.press(p.locator('a#more'));
  const at = await p.evaluate(() => { const touch = navigator.maxTouchPoints > 0, seen = []; const f = (n) => { for (const k of n.children ?? []) { if (k.visible === false) continue; if (k.fire && /window|open/.test('open') && (k.text?.text ?? '').replace('\n', ' ').startsWith('More games')) seen.push(k); f(k); } }; f(window.__hopfizz.app.stage); const b = seen[0]; if (b) { const r = b.getBounds(), c = window.__hopfizz.app.canvas.getBoundingClientRect(); return [c.x + r.x + r.width / 2, c.y + r.y + r.height / 2, b.text.text]; } return touch ? 'round' : null; });
  if (Array.isArray(at)) { ok(at[2].replace('\n', ' ') === 'More games', `no arrow: ${at[2]}`); return p.tapOn(at[0], at[1]); }
  /* on a touch screen it's a round button without words: the one that opens our address */
  const spot = await p.evaluate(() => { const e = window.__hopfizz, r = []; for (const h of e.input.hits) { try { if (h.active?.() && h.getBounds && h.w === 52 && h.priority === 20) { const b = h.getBounds(); r.push([b.x + b.width / 2, b.y + b.height / 2, String(h.onTap ?? h.o?.onTap ?? h.opts?.onTap ?? '')]); } } catch { /* gone */ } } return r; });
  for (const [x, y] of spot.sort((a, b) => a[0] - b[0])) { await p.tapOn(x, y); await p.waitForTimeout(250); if (await open(p)) return; }
}
const open = (p) => p.evaluate(() => [...document.querySelectorAll('body > div')].some((d) => d.shadowRoot?.querySelector('dialog')?.open));

const only = process.env.ONLY?.split(','), jobs = [];
for (const size of Object.keys(SIZES)) for (const slug of slugs) if (!only || only.includes(slug)) jobs.push(async () => {
  const p = await visit(size), name = `${slug} ${size}`;
  try {
    await p.goto(`${p.at}/#${slug}`); const play = p.locator(`#g-${slug} a.play`); await play.waitFor(); await p.press(play); await p.waitForURL(`**/play/${slug}/`); await ready(p); await p.waitForTimeout(900);
    ok(!(await open(p)), `${name}: the list isn't there until asked for`); if (pics) await p.screenshot({ path: join(pics, `${slug}-${size}-game.png`) });
    await more(p); await p.waitForTimeout(500); ok(await open(p), `${name}: More games opens the list`); if (pics) await p.screenshot({ path: join(pics, `${slug}-${size}-more.png`) });
    if (await open(p)) {
      const r = await p.evaluate(() => { const d = [...document.querySelectorAll('body > div')].map((x) => x.shadowRoot?.querySelector('dialog')).find(Boolean), a = [...d.querySelectorAll('li a')]; return { n: a.length, wide: d.scrollWidth <= d.clientWidth, self: a.some((x) => x.pathname === location.pathname), cut: a.filter((x) => { const b = x.querySelector('b'); return b.scrollWidth > b.clientWidth + 1; }).map((x) => x.textContent) }; });
      ok(r.n === slugs.length - 1 && r.wide && !r.self && !r.cut.length, `${name}: ${JSON.stringify(r)}`);
      await p.press(p.locator('dialog .x')); ok(!(await open(p)), `${name}: X goes back to the game`);
      await more(p); await p.waitForTimeout(500); const card = p.locator('dialog li a').first(), to = await card.getAttribute('href'); await p.press(card); await p.waitForURL(`**${to}`); await ready(p); ok(true, name);
      await p.goBack(); await p.waitForURL(`**/play/${slug}/`); await ready(p); ok(!(await open(p)), `${name}: Back comes back to the game`); await p.goBack(); await p.waitForURL(`**/#${slug}`); ok(await p.locator('.reel').isVisible(), `${name}: Back again is where they chose it`);
    }
  } catch (e) { ok(false, `${name}: ${String(e).split('\n')[0]}`); }
  ok(!p.bad.length, `${name}: ${p.bad.join(' | ')}`); ok(!p.sent.length, `${name}: opening pages is not a play (${p.sent})`); ok(!p.out.length, `${name}: asks nobody else (${p.out})`); await p.context().close();
});
/* counted under names of our own, only on hopfizz.com, and the switch is on the pause screen */
const round = (p) => p.evaluate(() => { const e = window.__hopfizz; e.app.ticker.stop(); e.scene.update = () => {}; e.setInRound(true); for (let i = 0; i < 360; i++) e.frame(1 / 60); });
for (const [host, want] of [['hopfizz.com', ['site/fizz-karts/started']], ['192.168.0.49', []]]) jobs.push(async () => { const p = await visit('laptop', host); p.at = `https://${host}`; await p.goto(`${p.at}/play/fizz-karts/`); await ready(p); await round(p); await p.waitForTimeout(200); ok(JSON.stringify(p.sent) === JSON.stringify(want), `counting on ${host}: ${p.sent}`); await p.context().close(); });
jobs.push(async () => { for (const [was, now] of [['flick-sports', 'flick-sports'], ['dont-be-the-bhabhi', 'whose-deal-is-it'], ['snakes-and-ladders-fizz', 'snakes-and-ladders-fizz']]) { const p = await visit('laptop'); await p.goto(`${p.at}/#${was}`); ok(await p.locator(`#g-${now} a.play`).isVisible() && await p.locator('.reel').isVisible(), `the old address #${was}`); await p.context().close(); } });
/* a game inside a pack: the list, the way back to the pack, and what's saved is still there next time */
jobs.push(async () => {
  const p = await visit('phone'); await p.goto(`${p.at}/play/whose-deal-is-it/whist/`); await ready(p); await p.waitForTimeout(900); await p.evaluate(() => localStorage.setItem('hopfizz.whist.kept', '1'));
  await more(p); await p.waitForTimeout(500); ok(await open(p), 'More games inside a pack'); ok(p.url().endsWith('/whist/'), 'the tap that opens the list doesn’t pick from it too'); ok(await p.locator('dialog li a[href="/play/whose-deal-is-it/"]').count() === 0, 'the pack itself is not on its own list');
  await p.press(p.locator('dialog .x')); await p.press(p.locator('#pack-back')); await p.waitForURL('**/play/whose-deal-is-it/index.html'); ok(await p.evaluate(() => localStorage.getItem('hopfizz.whist.kept')) === '1', 'kept'); await p.context().close();
});
/* the packs that were opened up: an old link to a game goes to that game, and to the pack, to its kind of game on the front page. Back doesn't bounce */
const old = readdirSync(join(docs, 'play'), { withFileTypes: true }).filter((d) => d.isDirectory() && !slugs.includes(d.name)).map((d) => d.name); ok(old.length === 3, `three old packs: ${old}`);
for (const pack of old) jobs.push(async () => {
  const p = await visit('phone'); await p.goto(`${p.at}/privacy/`); await p.goto(`${p.at}/play/${pack}/`).catch(() => {}); await p.waitForURL(/\/#(sport|table|silly)$/); await p.locator('.kind[aria-pressed=true]').waitFor(); const kind = new URL(p.url()).hash.slice(1);
  const r = await p.evaluate(() => ({ lit: document.querySelectorAll('.ball:not(.off)').length, off: document.querySelectorAll('.ball.off').length, on: document.querySelector('.kind[aria-pressed=true] .word').textContent })); ok(r.lit > 5 && r.off > 2 && r.on.toLowerCase() === kind, `${pack}: ${JSON.stringify(r)}`);
  await p.goBack(); ok(/\/privacy\/$/.test(p.url()), `${pack}: Back goes back`);
  for (const d of readdirSync(join(docs, 'play', pack), { withFileTypes: true })) if (d.isDirectory()) { await p.goto(`${p.at}/play/${pack}/${d.name}/`).catch(() => {}); await p.waitForURL((u) => slugs.some((s) => u.pathname === `/play/${s}/`)); ok(await p.locator('script[src="game.js"]').count() === 1, `${pack}/${d.name}`); }
  ok(!p.bad.length, `${pack}: ${p.bad}`); await p.context().close();
});
/* the picture you chose stays up while the game loads */
jobs.push(async () => { const p = await visit('side'); await p.route('**/game.js', () => {}); await p.goto(`${p.at}/play/open-road/`, { waitUntil: 'commit' }); await p.waitForTimeout(700); ok(await p.evaluate(() => getComputedStyle(document.getElementById('boot')).backgroundImage.includes('/media/road.')), 'loading picture'); if (pics) await p.screenshot({ path: join(pics, 'loading.png') }); await p.context().close(); });
let next = 0; await Promise.all(Array.from({ length: +(process.env.AT_ONCE ?? 6) }, async () => { while (next < jobs.length) await jobs[next++](); }));
await browser.close(); console.log(`${good} right, ${bad} wrong`); process.exit(bad ? 1 : 0);
