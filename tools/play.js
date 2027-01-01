/* Playing on hopfizz.com: "More games", on every game's first screen, opens "Play another" over the game.
   tools/play.mjs puts this in each game's page, with the list of games (GAMES) read from the home page. */
(function () {
  'use strict';
  var GAMES = __GAMES__, doc = document;
  var here = (location.pathname.match(/\/play\/([^\/]+)\//) || [])[1], at = GAMES.map(function (g) { return g.slug; }).indexOf(here);
  /* the still you were just looking at stays up while the game loads */
  var boot = doc.getElementById('boot'), top = /\/play\/[^\/]+\/(index\.html)?$/.test(location.pathname);
  if (boot && top && at > -1) { boot.style.cssText = 'background:#101010 url("/media/' + GAMES[at].clip + '.webp") ' + GAMES[at].focus + '% 50%/cover'; boot.innerHTML = '<span style="background:#101010;color:#fff;border-radius:99px;padding:10px 22px;font:800 20px ui-rounded,system-ui,sans-serif">Loading…</span>'; }

  var dlg = null, from = null, opened = 0;
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function make() {
    var host = doc.createElement('div'), root = host.attachShadow({ mode: 'open' });
    /* the next ones along come first, so going from game to game shows you all of them */
    var next = GAMES.slice(at + 1).concat(GAMES.slice(0, Math.max(at, 0)));
    root.innerHTML = '<style>' + __CSS__ + '</style><dialog aria-labelledby="t" tabindex="-1" autofocus><div class="top"><h1 id="t">Play another</h1><button class="x" type="button" aria-label="Back to this game"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="#101010" stroke-width="4" stroke-linecap="round"/></svg></button></div><ul>' +
      next.map(function (g) { return '<li><a href="/play/' + g.slug + '/"><img src="/media/' + g.clip + '.webp" alt="" loading="lazy" style="object-position:' + g.focus + '% 50%"><b>' + esc(g.name) + '</b></a></li>'; }).join('') +
      '</ul><p><a class="all" href="/">All the games</a>' + (at > -1 && GAMES[at].tip ? '<a class="tip" href="' + GAMES[at].tip + '" target="_blank" rel="noopener">Leave us a tip</a>' : '') + '</p></dialog>';
    doc.body.appendChild(host); dlg = root.querySelector('dialog');
    dlg.querySelector('.x').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('close', function () { if (from && from.focus) from.focus({ preventScroll: true }); else window.focus(); });
    /* the tap that opened the list ends as a click on whatever is now under the finger: that one is nobody's choice */
    dlg.addEventListener('click', function (e) { if (e.detail > 0 && Date.now() - opened < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
    /* the game underneath listens to the whole window: none of this is meant for it */
    ['keydown', 'keyup', 'wheel', 'pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup'].forEach(function (n) { dlg.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
  }
  function show() {
    if (!dlg) make();
    if (dlg.open) return;
    opened = Date.now();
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
