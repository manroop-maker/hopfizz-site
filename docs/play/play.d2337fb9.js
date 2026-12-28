/* Playing on hopfizz.com: "More games", on every game's first screen, opens "Play another" over the game.
   tools/play.mjs puts this in each game's page, with the list of games (GAMES) read from the home page. */
(function () {
  'use strict';
  var GAMES = [{"slug":"last-pizza-in-space","name":"Last Pizza in Space","clip":"orbit.99f7a18c","focus":50,"tip":"https://hopfizz.itch.io/last-pizza-in-space/donate"},{"slug":"hook-line-and-ferry","name":"Hook, Line and Ferry","clip":"ferry.0a9bb745","focus":50,"tip":"https://hopfizz.itch.io/hook-line-and-ferry/donate"},{"slug":"while-the-kettles-on","name":"While the Kettle's On","clip":"kettle.b60b7652","focus":50,"tip":"https://hopfizz.itch.io/while-the-kettles-on/donate"},{"slug":"open-road","name":"Open Road","clip":"road.1e4b5720","focus":50,"tip":"https://hopfizz.itch.io/open-road/donate"},{"slug":"whose-deal-is-it","name":"Whose Deal Is It?","clip":"cards.4e4b6142","focus":50,"tip":"https://hopfizz.itch.io/dont-be-the-bhabhi/donate"},{"slug":"sports-day-sort-of","name":"Sports Day, Sort Of","clip":"sports.0160729f","focus":50,"tip":"https://hopfizz.itch.io/flick-sports/donate"},{"slug":"fizz-karts","name":"Fizz Karts","clip":"karts.c1fbb2c3","focus":50,"tip":"https://hopfizz.itch.io/fizz-karts/donate"},{"slug":"rainy-day-cupboard","name":"Rainy Day Cupboard","clip":"cupboard.a787c941","focus":50,"tip":"https://hopfizz.itch.io/snakes-and-ladders-fizz/donate"},{"slug":"pyjama-dash","name":"Pyjama Dash","clip":"late.b3e3af9a","focus":50,"tip":"https://hopfizz.itch.io/pyjama-dash/donate"},{"slug":"taxi-dash","name":"Taxi Dash","clip":"taxi.a44d90a2","focus":63,"tip":"https://hopfizz.itch.io/taxi-dash/donate"},{"slug":"need-for-sun","name":"Need for Sun","clip":"line.00a18161","focus":50,"tip":"https://hopfizz.itch.io/need-for-sun/donate"},{"slug":"jinks-fizz","name":"Jinks Fizz","clip":"jinks.24e965c6","focus":50,"tip":"https://hopfizz.itch.io/jinks-fizz/donate"},{"slug":"lantern-storm","name":"Lantern Storm","clip":"moths.d5713f8e","focus":50,"tip":"https://hopfizz.itch.io/lantern-storm/donate"},{"slug":"robot-fighters","name":"Robot Fighters","clip":"robot.af95c745","focus":47,"tip":"https://hopfizz.itch.io/robot-fighters/donate"}], doc = document;
  var here = (location.pathname.match(/\/play\/([^\/]+)\//) || [])[1], at = GAMES.map(function (g) { return g.slug; }).indexOf(here);
  /* the still you were just looking at stays up while the game loads */
  var boot = doc.getElementById('boot'), top = /\/play\/[^\/]+\/(index\.html)?$/.test(location.pathname);
  if (boot && top && at > -1) { boot.style.cssText = 'background:#101010 url("/media/' + GAMES[at].clip + '.webp") ' + GAMES[at].focus + '% 50%/cover'; boot.innerHTML = '<span style="background:#101010;color:#fff;border-radius:99px;padding:10px 22px;font:800 20px ui-rounded,system-ui,sans-serif">Loading…</span>'; }

  var dlg = null, from = null;
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function make() {
    var host = doc.createElement('div'), root = host.attachShadow({ mode: 'open' });
    /* the next ones along come first, so going from game to game shows you all of them */
    var next = GAMES.slice(at + 1).concat(GAMES.slice(0, Math.max(at, 0)));
    root.innerHTML = '<style>' + "*{box-sizing:border-box;margin:0}dialog{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;border:0;padding:calc(14px + env(safe-area-inset-top)) calc(18px + env(safe-area-inset-right)) calc(26px + env(safe-area-inset-bottom)) calc(18px + env(safe-area-inset-left));background:#fff;color:#101010;font:800 18px/1.15 ui-rounded,\"SF Pro Rounded\",\"Arial Rounded MT Bold\",\"Nunito\",system-ui,sans-serif;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-tap-highlight-color:transparent}dialog:focus,dialog:focus-visible{outline:none!important;border-radius:0!important}dialog[open]{animation:up .22s cubic-bezier(.2,.8,.3,1)}@keyframes up{0%{transform:translateY(40px);opacity:0}}.top,ul,p{max-width:1160px;margin-left:auto;margin-right:auto}.top{position:sticky;top:0;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}h1{font-size:clamp(32px,8vw,52px);line-height:1;font-weight:900}.x{flex:0 0 auto;width:54px;height:54px;border-radius:50%;border:4px solid #101010;background:#fff;box-shadow:3px 4px 0 #101010;display:grid;place-items:center;cursor:pointer;padding:0}.x:active{transform:translate(3px,4px);box-shadow:none}ul{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:20px 16px}li a{display:block;color:inherit;text-decoration:none}img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:20px;border:4px solid #101010;box-shadow:4px 5px 0 #101010;background:#101010;transition:transform .12s,box-shadow .12s}li a:hover img{transform:translate(-2px,-2px);box-shadow:6px 7px 0 #101010}li a:active img{transform:translate(4px,5px);box-shadow:none}b{display:block;margin:12px 2px 0;font-size:19px;font-weight:900}p{display:flex;flex-wrap:wrap;align-items:center;gap:14px 24px;margin-top:34px}.all{display:inline-flex;align-items:center;min-height:58px;padding:0 28px;border-radius:99px;border:4px solid #101010;background:#FFC83A;box-shadow:4px 5px 0 #101010;color:#101010;font-size:21px;font-weight:900;text-decoration:none}.all:active{transform:translate(4px,5px);box-shadow:none}.tip{display:inline-flex;align-items:center;min-height:48px;color:#101010;font-size:17px;text-decoration-thickness:3px;text-underline-offset:3px}:focus-visible{outline:4px solid #101010;outline-offset:4px;border-radius:22px}@media (min-width:760px){ul{grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:28px 26px}b{font-size:22px}}@media (max-height:499px) and (min-aspect-ratio:1/1){h1{font-size:30px}.top{margin-bottom:10px}ul{grid-template-columns:repeat(4,1fr);gap:16px}b{font-size:16px;margin-top:9px}}@media (prefers-reduced-motion:reduce){dialog[open]{animation:none}img{transition:none}}" + '</style><dialog aria-labelledby="t" tabindex="-1" autofocus><div class="top"><h1 id="t">Play another</h1><button class="x" type="button" aria-label="Back to this game"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="#101010" stroke-width="4" stroke-linecap="round"/></svg></button></div><ul>' +
      next.map(function (g) { return '<li><a href="/play/' + g.slug + '/"><img src="/media/' + g.clip + '.webp" alt="" style="object-position:' + g.focus + '% 50%"><b>' + esc(g.name) + '</b></a></li>'; }).join('') +
      '</ul><p><a class="all" href="/">All the games</a>' + (at > -1 ? '<a class="tip" href="' + GAMES[at].tip + '" target="_blank" rel="noopener">Leave us a tip</a>' : '') + '</p></dialog>';
    doc.body.appendChild(host); dlg = root.querySelector('dialog');
    dlg.querySelector('.x').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('close', function () { if (from && from.focus) from.focus({ preventScroll: true }); else window.focus(); });
    /* the game underneath listens to the whole window: none of this is meant for it */
    ['keydown', 'keyup', 'wheel', 'pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup'].forEach(function (n) { dlg.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
  }
  function show() {
    if (!dlg) make();
    if (dlg.open) return;
    from = doc.activeElement; dlg.showModal(); dlg.focus({ preventScroll: true }); dlg.scrollTop = 0;
  }
  /* the games' own button opens hopfizz.com in a new tab; here it opens the list instead */
  var open = window.open;
  window.open = function (url) { if (/^https:\/\/hopfizz\.com\/?$/.test(String(url))) { show(); return null; } return open.apply(window, arguments); };
  doc.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a#more'); if (a) { e.preventDefault(); show(); } });
  /* a game that is waiting for the phone to be turned has no buttons of its own: a way on for anyone who would rather not */
  var turn = null;
  setInterval(function () {
    var e = window.__hopfizz, on = !!(e && e.upright);
    if (on && !turn) {
      turn = doc.createElement('button'); turn.type = 'button'; turn.id = 'hf-turn'; turn.textContent = 'Play another instead'; turn.addEventListener('click', show);
      turn.style.cssText = 'position:fixed;z-index:20;left:50%;bottom:calc(34px + env(safe-area-inset-bottom));transform:translateX(-50%);white-space:nowrap;min-height:54px;padding:0 26px;border-radius:99px;border:3px solid #fff;background:#101010;color:#fff;font:800 19px ui-rounded,system-ui,sans-serif;touch-action:manipulation';
      doc.body.appendChild(turn);
    }
    if (turn) turn.style.display = on ? '' : 'none';
  }, 300);
  addEventListener('pageshow', function (e) { if (e.persisted && dlg && dlg.open) dlg.close(); });      /* back again from the next game: straight to the game */
})();
