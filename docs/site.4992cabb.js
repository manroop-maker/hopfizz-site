/* Hop Fizz: the toy box (home) and the reel (one game fills the screen).
   The one list of games is the <ul id="games"> in the page. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var stage = doc.getElementById('stage'), list = doc.getElementById('games');
  if (!stage || !list) return;
  root.classList.remove('no-js');
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PLAY = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 2.500v15a1 1 0 0 0 1.500.9l13-7.500a1 1 0 0 0 0-1.800l-13-7.500A1 1 0 0 0 4 2.500z" fill="#101010"/></svg>';
  function el(tag, cls, html) { var e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ================= the games, read from the list in the page ================= */
  function twoLines(name) {
    var w = name.split(' '), best = 1, diff = 1e9;
    if (w.length < 2) return [name];
    for (var i = 1; i < w.length; i++) {
      var a = w.slice(0, i).join(' ').length, b = w.slice(i).join(' ').length;
      if (Math.abs(a - b) < diff) { diff = Math.abs(a - b); best = i; }
    }
    return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
  }
  /* data-new is the day a game went up. Its New tag goes away by itself after three weeks. */
  function isNew(day) { var t = day ? Date.parse(day + 'T00:00:00') : NaN, age = Date.now() - t; return age >= 0 && age < 21 * 864e5; }
  var all = [].map.call(list.children, function (li) {
    var a = li.querySelector('a'), d = (a || li).dataset;
    var name = (a ? a.textContent : li.firstChild.textContent).trim();
    var href = a ? a.getAttribute('href') : '';
    var lines = twoLines(name);
    return {
      name: name, lines: lines, len: Math.max.apply(null, lines.map(function (s) { return s.length; })),
      href: href, slug: a ? href.replace(/\/+$/, '').split(/[\/#]/).pop() : '',
      clip: d.clip || '', focus: (d.focus ? +d.focus : 50) / 100, whole: d.phone === 'whole', bg: d.bg || '#101010',
      was: d.was || '', inside: d['in'] ? d['in'].split('|') : [], soon: li.hasAttribute('data-soon'), waiting: 'waiting' in d, fresh: isNew(d['new'])
    };
  });
  var games = all.filter(function (g) { return !g.soon && g.slug; });      /* the ones you can open */
  games.forEach(function (g, i) { g.i = i; });
  function nameHTML(g) { return g.lines.map(function (s) { return '<b data-t="' + esc(s) + '">' + esc(s) + '</b>'; }).join(''); }
  function pos(focus, shown) { return shown >= 1 ? 50 : clamp((focus - shown / 2) / (1 - shown), 0, 1) * 100; }   /* object-position that centres `focus` */

  /* ================= the toy box ================= */
  var head = el('div', 'head');
  var hop = el('button', 'hop', '<img src="media/logo.74149a37.svg" alt="" width="649" height="242">');
  hop.type = 'button'; hop.setAttribute('aria-label', 'Hop Fizz. Press to make the games hop.');
  var h1 = stage.querySelector('h1'); if (h1) h1.className = 'sr';
  var HINT = 'Free games. Tap one to play.';
  var hint = el('p', 'hint', HINT);
  head.appendChild(hop); head.appendChild(hint);
  /* the base of the box: which lot you are on, and Find. Only there when there is more than one lot, or enough games to search. */
  var base = el('div', 'base');
  var chev = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '" fill="none" stroke="#101010" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>'; };
  var lots = el('div', 'lots'), prevBtn = el('button', 'tool sq', chev('M14 5l-7 7 7 7')), lotEl = el('span', 'lot'), nextBtn = el('button', 'tool sq', chev('M10 5l7 7-7 7'));
  prevBtn.type = nextBtn.type = 'button'; prevBtn.setAttribute('aria-label', 'The games before'); nextBtn.setAttribute('aria-label', 'More games');
  lots.appendChild(prevBtn); lots.appendChild(lotEl); lots.appendChild(nextBtn);
  var findBtn = el('button', 'tool find', '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500" fill="none" stroke="#101010" stroke-width="3.500"/><path d="M15.500 15.500L21 21" stroke="#101010" stroke-width="3.500" stroke-linecap="round"/></svg>Find');
  findBtn.type = 'button'; findBtn.setAttribute('aria-label', 'Find a game by name');
  base.appendChild(lots); base.appendChild(findBtn);
  /* the hoop: drawn in two halves so a ball goes behind the front of the rim and the net */
  var hoopBack = el('div', 'hoop rear'), hoopFront = el('div', 'hoop front');
  hoopBack.setAttribute('aria-hidden', 'true'); hoopFront.setAttribute('aria-hidden', 'true');
  stage.insertBefore(hoopFront, stage.firstChild); stage.insertBefore(hoopBack, stage.firstChild);
  stage.insertBefore(base, stage.firstChild); stage.insertBefore(head, stage.firstChild);

  var W, H, boxH, R, PAD, FLOOR = 20, pages = 1, per = 1, page = 0, balls = [], running = false, last = 0, acc = 0, calm = 0;
  var G = 2600, E = .52, FILL = .58;
  var reelOpen = false;
  var hoop = { on: false, cx: 0, x: 0, y: 0, hw: 0, ry: 0, nh: 0, range: 0, amp: 0, ph: 0, sway: 0, sv: 0, st: 0, stv: 0, streak: 0, best: 0, prev: 0, lastShot: -1e9, moved: false };

  /* where the hoop hangs for balls of radius r: beside the logo when there is sky there, otherwise just under the words */
  function hoopAt(r, top) {
    var hw = Math.min(r * 1.5, W / 2 - 24), ry = hw * .2, nh = r * .85, low = stage.clientHeight < 500, lr = Math.max(hop.getBoundingClientRect().right, low ? hint.getBoundingClientRect().right : 0) - stage.getBoundingClientRect().left;       /* low: a phone on its side */
    var side = (W >= 860 || low) && W - lr >= hw * 2 + 60;
    var cx = side ? (W + lr) / 2 : W / 2, y = side ? Math.max(ry + 40, top * .55) : top + 8 + ry;
    return { cx: cx, y: y, hw: hw, ry: ry, nh: nh, bottom: y + ry * .5 + nh, range: Math.max(0, (side ? (W - lr) / 2 : W / 2) - hw - 16) };
  }
  /* How many lots, and how big the balls are. The pile must fit at a readable size and stay clear of the hoop. */
  function plan() {
    var n = all.length, sh = stage.clientHeight, top = head.getBoundingClientRect().bottom - stage.getBoundingClientRect().top;
    W = stage.clientWidth; boxH = sh;
    findBtn.hidden = games.length < 10;
    function work(floor, extraPages) {
      var h = sh - floor, rMin = clamp(W * .15, 50, 78), rMax = Math.min(W * .225, h * .2, 160), few = n <= 10;       /* a handful of games never splits */
      var room = W * Math.max(160, h - top), cap = Math.max(4, Math.floor(room * FILL / (Math.PI * rMin * rMin) - 1.8));
      var pg = few ? 1 : Math.ceil(n / cap) + extraPages, pp = Math.ceil(n / pg), extra = .4 + (pg > 1 ? 1.3 : 0), low = few ? 34 : rMin;
      var r = clamp(Math.sqrt(room * FILL / (Math.PI * (Math.min(pp, n) + extra))), low, Math.max(low, rMax)), ok = true;
      if (!still) for (; ;) {                       /* shrink until the top of the pile sits under the net */
        var hp = hoopAt(r, top), across = Math.min(pp, n) + .62 + (pg > 1 ? 1.15 : 0), rows = Math.ceil(across * 2 * r / ((W - r * .2) * .84));       /* piles are never tidy, so guess tall */
        ok = h - (2 * r + (rows - 1) * 1.85 * r) >= hp.bottom + r * .3;
        if (ok || r - 2 < low) break; r -= 2;
      }
      return { h: h, pages: pg, per: pp, r: Math.round(r), ok: ok };
    }
    var bar = (parseFloat(getComputedStyle(stage, '::after').height) || 10) - 10;          /* the iPhone's home bar: the balls rest above it */
    var low = 20 + bar, floor = findBtn.hidden ? low : 66 + bar, p = work(floor, 0);
    if (p.pages > 1 && floor === low) { floor = 66 + bar; p = work(floor, 0); }
    for (var x = 1; x < 4 && !p.ok && p.pages > 1; x++) p = work(floor, x);          /* still too tall: one more lot */
    FLOOR = floor; H = p.h; pages = p.pages; per = p.per; R = p.r; PAD = Math.round(R * .1);
    page = clamp(page, 0, pages - 1);
    base.hidden = floor === low; lots.hidden = pages < 2; stage.classList.toggle('has-base', !base.hidden);
    lotEl.textContent = (page + 1) + ' of ' + pages; prevBtn.disabled = page === 0; nextBtn.disabled = page === pages - 1;
    var hp = hoopAt(R, top); hoop.cx = hp.cx; hoop.y = hp.y; hoop.hw = hp.hw; hoop.ry = hp.ry; hoop.nh = hp.nh; hoop.range = hp.range;
    if (!hoop.moved) hoop.x = hoop.cx;
    drawHoop();
  }
  function pageOf(g) { return Math.floor(all.indexOf(g) / per); }
  function left() { return Math.max(0, all.length - (page + 1) * per); }        /* games in the lots still to come */

  function makeBall(kind, g, i, n) {
    var b = el('button', 'ball' + (kind === 'game' ? '' : ' ' + kind)); b.type = 'button';
    var r = Math.round(kind === 'more' ? Math.min(R * 1.15, hoop.hw - 14) : R * (kind === 'about' ? .62 : kind === 'soon' ? .84 : 1)), d = r * 2;
    b.style.setProperty('--d', d + 'px');
    if (kind === 'game') {
      b.style.setProperty('--f', Math.min(d * .175, d * 1.04 / (g.len * .6)).toFixed(1) + 'px');
      b.setAttribute('aria-label', g.name + (g.fresh ? ', new' : '') + ': watch and play');
      b.innerHTML = '<span class="pic">' + (g.clip ? '<img src="media/' + g.clip + '.webp" alt="" draggable="false" style="object-position:' + pos(g.focus, 9 / 16).toFixed(1) + '% 50%">' : '') + '</span><span class="name">' + nameHTML(g) + '</span>' + (g.fresh ? '<span class="fresh">New</span>' : '');
    } else if (kind === 'soon') {
      b.style.setProperty('--f', Math.min(d * .22, d * .8 / (g.len * .6)).toFixed(1) + 'px');
      b.setAttribute('aria-label', g.name + ': coming soon'); b.setAttribute('aria-disabled', 'true');
      b.innerHTML = '<span class="pic"></span><span class="name">' + nameHTML(g) + '</span><small>Coming soon</small>';
    } else if (kind === 'more') {
      /* the way to the next lot: the biggest ball, black, with the number still waiting. On the last lot it takes you back to the start. */
      var m = left(), marks = '<svg class="marks" viewBox="0 0 40 40" aria-hidden="true"><path d="M10 26L4 8M22 22L30 4M30 32L39 26" stroke="#101010" stroke-width="5.500" stroke-linecap="round"/></svg>';
      b.setAttribute('aria-label', m ? m + ' more games. Press to see the next ones.' : 'Back to the first games');
      b.innerHTML = '<span class="pic"></span>' + marks + (m ? '<span class="big">+' + m + '</span><span class="sub">more games</span>'
        : '<span class="big"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.600-5.900M4 4v5h5" fill="none" stroke="#FFC83A" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="sub">back to start</span>');
    } else {
      b.style.setProperty('--f', (d * .2).toFixed(1) + 'px');
      b.setAttribute('aria-label', 'About Hop Fizz, contact and privacy');
      b.innerHTML = '<span class="pic"><img src="media/icon.7c0c88dc.svg" alt="" draggable="false"></span><span class="name"><b data-t="About">About</b></span>';
    }
    stage.appendChild(b);
    var o = { kind: kind, g: g, el: b, r: r, x: kind === 'more' ? W / 2 : W * (.14 + .72 * ((i * 37) % 100) / 100), y: -r - i * Math.min(R * 2.3, 1500 / n), vx: kind === 'more' ? 0 : (i % 2 ? -1 : 1) * (60 + (i % 6) * 25), vy: 0, held: false, carried: true };          /* poured in from above: falling through the hoop on the way in is not a score */
    grab(o);
    return o;
  }
  function fill(k) {
    var set = all.slice(k * per, k * per + per), out = [], n = set.length + 2;
    set.forEach(function (g, i) { out.push(makeBall(g.soon || !g.slug ? 'soon' : 'game', g, i, n)); });
    out.push(makeBall('about', null, set.length, n));
    if (pages > 1) out.push(makeBall('more', null, set.length + 1, n));        /* last in, so it lands on top */
    return out;
  }
  function clearBalls(arr) { arr.forEach(function (b) { stopClip(b); b.el.remove(); }); }
  /* tip the box out and pour the next lot in; "now" swaps without the show */
  function showPage(k, now) {
    page = (k + pages) % pages; plan();
    touched = null; turn = null; nudged = 0;
    if (now || still) {
      clearBalls(balls); balls = fill(page); settle();
    } else {
      balls.forEach(function (b) { b.leaving = true; b.held = false; b.shot = false; b.el.tabIndex = -1; b.el.style.pointerEvents = 'none'; b.vy = -500 - Math.random() * 400; b.vx += (Math.random() - .5) * 500; stopClip(b); });
      balls = balls.concat(fill(page)); wake();
    }
  }
  prevBtn.addEventListener('click', function () { showPage(page - 1); (prevBtn.disabled ? nextBtn : prevBtn).focus(); });
  nextBtn.addEventListener('click', function () { showPage(page + 1); (nextBtn.disabled ? prevBtn : nextBtn).focus(); });

  /* ---- little physics: gravity, walls, balls knocking into each other, and the two ends of the hoop's rim ---- */
  function step(dt) {
    var i, j, a, b, n = balls.length, hy = hoop.y;
    for (i = 0; i < n; i++) {
      a = balls[i]; if (a.held) continue; var py = a.y; a.vy += G * dt; a.x += a.vx * dt; a.y += a.vy * dt;
      if (hoop.on && !a.carried && py < hy && a.y >= hy && Math.abs(a.x - hoop.x) < hoop.hw) a.through = true;        /* dropped through the hoop from above */
    }
    for (var k = 0; k < 3; k++) {
      for (i = 0; i < n; i++) {
        a = balls[i]; if (a.leaving) continue;
        for (j = i + 1; j < n; j++) {
          b = balls[j]; if (b.leaving) continue;
          var dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
          if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
          var d = Math.sqrt(dx * dx + dy * dy) || .01, o = rr - d;
          if (o <= 0) continue;
          var nx = dx / d, ny = dy / d, ma = a.held ? 0 : 1, mb = b.held ? 0 : 1, m = ma + mb; if (!m) continue;
          a.x -= nx * o * ma / m; a.y -= ny * o * ma / m; b.x += nx * o * mb / m; b.y += ny * o * mb / m;
          var vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (vn < 0) { var jn = -(1 + (vn > -90 ? 0 : E)) * vn / m; if (ma) { a.vx -= jn * nx; a.vy -= jn * ny; } if (mb) { b.vx += jn * nx; b.vy += jn * ny; } }
        }
      }
      for (i = 0; i < n; i++) {
        a = balls[i]; if (a.held || a.leaving) continue;
        if (hoop.on && !a.ghost && a.y - a.r < hy + 9 && a.y + a.r > hy - 9) {
          for (var s = -1; s < 2; s += 2) {
            var ex = a.x - (hoop.x + s * hoop.hw), ey = a.y - hy, rr2 = a.r + 7;
            if (ey > 0 || ex > rr2 || ex < -rr2) continue;          /* only from above: a ball on its way up goes past the rim */
            var ed = Math.sqrt(ex * ex + ey * ey) || .01; if (ed >= rr2) continue;
            var ux = ex / ed, uy = ey / ed, en = a.vx * ux + a.vy * uy;
            a.x += ux * (rr2 - ed); a.y += uy * (rr2 - ed); a.rim = true;
            if (en < 0) { a.vx -= 1.45 * en * ux; a.vy -= 1.45 * en * uy; }
          }
        }
        if (a.x < a.r + PAD) { a.x = a.r + PAD; if (a.vx < 0) a.vx = -a.vx * E; }
        if (a.x > W - a.r - PAD) { a.x = W - a.r - PAD; if (a.vx > 0) a.vx = -a.vx * E; }
        if (a.y > H - a.r) { a.y = H - a.r; if (a.vy > 0) { a.vy = -a.vy * E; if (a.vy > -90) a.vy = 0; } a.vx *= .985; a.down = true; }
      }
    }
  }
  function draw() { for (var i = 0; i < balls.length; i++) { var b = balls[i]; b.el.style.transform = 'translate3d(' + b.x.toFixed(1) + 'px,' + b.y.toFixed(1) + 'px,0)'; } }
  /* quiet = nobody is held or leaving, and no ball has really gone anywhere since the last look.
     (Speeds alone never settle in a tall pile: resting balls keep nudging each other.) */
  function quiet() {
    var ok = true;
    for (var i = 0; i < balls.length; i++) {
      var b = balls[i];
      if (b.held || b.leaving) ok = false;
      if (b.sx === undefined || Math.abs(b.x - b.sx) > 1.5 || Math.abs(b.y - b.sy) > 1.5) { b.sx = b.x; b.sy = b.y; ok = false; }
    }
    return ok;
  }
  function frame(t) {
    if (!running) return;
    var dt = Math.min(.05, (t - last) / 1000); last = t; acc += dt;
    var n = 0; while (acc > 1 / 120 && n++ < 6) { step(1 / 120); acc -= 1 / 120; }
    if (acc > 1 / 120) acc = 0;
    var gone = balls.filter(function (b) { return b.leaving && b.y - b.r > H + FLOOR + 40; });
    if (gone.length) { clearBalls(gone); balls = balls.filter(function (b) { return gone.indexOf(b) < 0; }); }
    var lively = hoop.on && playHoop(dt, t);
    draw();
    calm = quiet() && !lively ? calm + dt : 0;
    if (calm > .6 || reelOpen) {                       /* everything has settled: sleep until someone pokes it */
      running = false; balls.forEach(function (b) { b.vx = b.vy = 0; if (b.shot && !reelOpen) miss(b); });
      return;
    }
    requestAnimationFrame(frame);
  }
  function wake() { calm = 0; if (running || still || reelOpen) return; running = true; last = performance.now(); acc = 0; requestAnimationFrame(frame); }
  function settle() {
    var gone = balls.filter(function (b) { return b.leaving; }); clearBalls(gone);
    balls = balls.filter(function (b) { return !b.leaving; });
    balls.forEach(function (b) { b.shot = false; b.ghost = true; });           /* nothing scores, and nothing catches on the rim, while the pile is put straight */
    for (var i = 0, still2 = 0; i < 1400; i++) { step(1 / 120); if (i % 12 === 11) { still2 = quiet() ? still2 + 1 : 0; if (still2 > 5) break; } }      /* stop as soon as nothing is moving */
    balls.forEach(function (b) { b.vx = b.vy = 0; }); draw();
  }

  /* ---- the hoop game. It starts by itself the first time a ball is really thrown. Nothing is stored. ---- */
  var NS = 'http://www.w3.org/2000/svg', netA, netB, bestTag;
  function drawHoop() {
    var hw = hoop.hw, ry = hoop.ry, w = hw * 2 + 44, h = ry * 2 + hoop.nh + 60, vb = 'viewBox="' + (-hw - 22) + ' ' + (-ry - 22) + ' ' + w + ' ' + h + '" width="' + w + '" height="' + h + '"';
    hoopBack.innerHTML = '<svg ' + vb + '><path d="M' + (-hw) + ' 0A' + hw + ' ' + ry + ' 0 0 1 ' + hw + ' 0" fill="none" stroke="#101010" stroke-width="13" stroke-linecap="round"/><path d="M' + (-hw) + ' 0A' + hw + ' ' + ry + ' 0 0 1 ' + hw + ' 0" fill="none" stroke="#FFC83A" stroke-width="5" stroke-linecap="round"/></svg>';
    hoopFront.innerHTML = '<svg ' + vb + '><path class="na" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path class="nb" fill="none" stroke="#101010" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M' + (-hw) + ' 0A' + hw + ' ' + ry + ' 0 0 0 ' + hw + ' 0" fill="none" stroke="#101010" stroke-width="15" stroke-linecap="round"/><path d="M' + (-hw) + ' 0A' + hw + ' ' + ry + ' 0 0 0 ' + hw + ' 0" fill="none" stroke="#FFC83A" stroke-width="7" stroke-linecap="round"/></svg><span class="best"></span>';
    netA = hoopFront.querySelector('.na'); netB = hoopFront.querySelector('.nb'); bestTag = hoopFront.querySelector('.best');
    bestTag.style.left = (hw + 22) + 'px'; bestTag.style.top = (ry + 22 + hoop.nh + 14) + 'px';
    drawNet(); placeHoop(); showBest();
  }
  function drawNet() {
    if (!netA) return;
    var hw = hoop.hw, ry = hoop.ry, nh = hoop.nh + hoop.st, T = [], M = [], B = [], d = '', i;
    for (i = 0; i <= 6; i++) {
      var x = -hw + i * hw / 3, u = 1 - (x / hw) * (x / hw), ty = ry * Math.sqrt(Math.max(0, u));
      T.push([x, ty]); M.push([x * .8 + hoop.sway * .45, ty + (nh - ty) * .5]); B.push([x * .6 + hoop.sway, nh + 7 * u]);
    }
    function L(a, b) { d += 'M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + 'L' + b[0].toFixed(1) + ' ' + b[1].toFixed(1); }
    for (i = 0; i < 6; i++) { L(T[i], M[i + 1]); L(T[i + 1], M[i]); L(M[i], B[i + 1]); L(M[i + 1], B[i]); L(B[i], B[i + 1]); }
    L(T[0], M[0]); L(M[0], B[0]); L(T[6], M[6]); L(M[6], B[6]);
    netA.setAttribute('d', d); netB.setAttribute('d', d);
  }
  function placeHoop() { var t = 'translate3d(' + (hoop.x - hoop.hw - 22).toFixed(1) + 'px,' + (hoop.y - hoop.ry - 22).toFixed(1) + 'px,0)'; hoopBack.style.transform = t; hoopFront.style.transform = t; }
  function showBest() { if (bestTag) { bestTag.textContent = hoop.best ? 'best ' + hoop.best : ''; bestTag.hidden = !hoop.best; } }
  function hoopOn() {
    if (hoop.on || still) return; hoop.on = true;
    balls.forEach(function (b) { b.ghost = true; });           /* balls already sitting where the rim appears are let through */
    stage.classList.add('hooped');
  }
  var boardT;
  function board(mode) {
    clearTimeout(boardT);
    if (mode === 'hint') { hint.className = 'hint'; hint.textContent = HINT; return; }
    hint.className = 'hint score' + (mode === 'best' ? ' best' : '') + (mode === 'miss' ? ' miss' : '');
    hint.innerHTML = '<b>' + hoop.streak + '</b><span>' + (mode === 'best' ? 'new best!' : hoop.streak === 1 ? 'in!' : 'in a row') + '</span>';
    void hint.offsetWidth; hint.classList.add('pop');
    boardT = setTimeout(function () { board('hint'); }, mode === 'miss' ? 1300 : 7000);          /* small again once you stop playing */
  }
  function sparks(x, y, n, len) {
    var box = el('div', 'sparks'); box.style.left = x + 'px'; box.style.top = y + 'px'; box.style.setProperty('--len', len + 'px');
    for (var i = 0; i < n; i++) { var s = el('i'); s.style.setProperty('--a', (i * 360 / n + Math.random() * 20 - 100) + 'deg'); if (i % 2) s.className = 'y'; box.appendChild(s); }
    stage.appendChild(box); setTimeout(function () { box.remove(); }, 700);
  }
  function scored(b) {
    b.through = false; b.shot = false;
    hoop.streak++; var isBest = hoop.prev >= 3 && hoop.streak === hoop.prev + 1; hoop.best = Math.max(hoop.best, hoop.streak);       /* the moment you pass your earlier best */
    hoop.sv += clamp(b.vx * .3, -320, 320); hoop.stv += 420; b.vx *= .35; b.vy *= .6;
    hoopFront.classList.remove('hit'); void hoopFront.offsetWidth; hoopFront.classList.add('hit');
    sparks(hoop.x, hoop.y, 10, hoop.hw * .9);
    board(isBest ? 'best' : 'score'); showBest();
    if (isBest || hoop.streak % 5 === 0) {                 /* a great score: the logo joins in */
      hop.classList.remove('go'); void hop.offsetWidth; hop.classList.add('go');
      var lr = hop.getBoundingClientRect(), sr = stage.getBoundingClientRect();
      sparks(lr.left - sr.left + lr.width * .5, lr.top - sr.top + lr.height * .5, 14, lr.width * .55);
    }
  }
  function miss(b) {
    b.shot = false; b.through = false;
    if (hoop.streak > 0) { hoop.prev = hoop.best; hoop.streak = 0; board('miss'); }
  }
  /* once a frame while the box is awake: score, misses, the net's wobble, and the hoop sliding about once you are good */
  function playHoop(dt, t) {
    var i, b, lively = false, hx = hoop.x, hy = hoop.y;
    for (i = 0; i < balls.length; i++) {
      b = balls[i];
      var near = Math.abs(b.x - hx) < hoop.hw + b.r + 8 && Math.abs(b.y - hy) < b.r + 12;
      if (b.ghost && !near) b.ghost = false;
      if (near && !b.held && !b.ghost && b.rim && Math.abs(b.vx) + Math.abs(b.vy) < 150) { b.jam = (b.jam || 0) + dt; if (b.jam > .45) { b.ghost = true; b.jam = 0; } } else b.jam = 0;      /* resting on the rim: let it drop */
      b.rim = false;
      /* nothing is left sitting in the net: after a second it is rolled off to the side */
      if (near && !b.held && Math.abs(b.vx) + Math.abs(b.vy) < 120) { b.sit = (b.sit || 0) + dt; if (b.sit > 1) { b.sit = 0; b.ghost = true; b.vx = (b.x < hx ? -1 : 1) * 520; b.vy = -420; lively = true; } } else b.sit = 0;
      /* a thrown ball scores, and so does one it knocks in. One carried over the top and dropped in does not. */
      if (b.through) { if (b.shot || t - hoop.lastShot < 5000) scored(b); b.through = false; }
      else if (b.shot && (b.down || t - b.shotT > 4500)) miss(b);
      if (b.carried && (b.down || b.y > hy + hoop.nh + b.r)) b.carried = false;       /* once it is down below the net it is an ordinary ball again */
      b.down = false;
    }
    var want = hoop.streak >= 3 && t - hoop.lastShot < 9000 ? Math.min(hoop.range, 30 + 16 * (hoop.streak - 3)) : 0;
    hoop.amp += (want - hoop.amp) * Math.min(1, dt * 2.5);
    if (hoop.amp > .6 || want) { hoop.ph += dt * (1 + .09 * Math.min(hoop.streak, 14)); hoop.x = hoop.cx + hoop.amp * Math.sin(hoop.ph); hoop.moved = true; placeHoop(); lively = true; }
    else if (hoop.moved) { hoop.x = hoop.cx; hoop.moved = false; hoop.ph = 0; placeHoop(); }
    if (Math.abs(hoop.sway) + Math.abs(hoop.sv) + Math.abs(hoop.st) + Math.abs(hoop.stv) > .4) {
      hoop.sv += (-230 * hoop.sway - 9 * hoop.sv) * dt; hoop.sway += hoop.sv * dt;
      hoop.stv += (-300 * hoop.st - 11 * hoop.stv) * dt; hoop.st += hoop.stv * dt;
      drawNet(); lively = true;
    } else if (hoop.sway || hoop.st) { hoop.sway = hoop.sv = hoop.st = hoop.stv = 0; drawNet(); }
    return lively;
  }

  /* ---- grab and throw, or tap to open. A throw never counts as a tap. ---- */
  function grab(b) {
    var e1 = b.el, id = null, sx, sy, ox, oy, moved, hist, tt;
    e1.addEventListener('pointerdown', function (e) {
      if (id !== null || b.leaving) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; ox = b.x - e.clientX; oy = b.y - e.clientY; moved = false; b.dragged = false; hist = [[e.clientX, e.clientY, e.timeStamp]];
      try { e1.setPointerCapture(id); } catch (_) { }
      if (!still) { if (b.shot) miss(b); b.held = true; b.vx = b.vy = 0; e1.classList.add('held'); e1.style.zIndex = 3; wake(); }
      clearTimeout(tt); tt = setTimeout(function () { if (!moved && id !== null) touch(b); }, 220);       /* a finger resting on a ball wakes its clip; a throw does not */
    });
    e1.addEventListener('pointermove', function (e) {
      if (e.pointerId !== id) return;
      if (!moved && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 10) {
        moved = true; clearTimeout(tt);
        if (b.v) { stopClip(b); if (touched === b) touched = null; if (turn === b) turn = null; }       /* a ball in flight shows its still: a clip in a moving ball halves the frame rate */
      }
      if (still) return;
      b.x = clamp(e.clientX + ox, b.r, W - b.r); b.y = Math.min(H - b.r, e.clientY + oy);
      hist.push([e.clientX, e.clientY, e.timeStamp]); if (hist.length > 5) hist.shift();
      wake();
    });
    function up(e) {
      if (e.pointerId !== id) return; id = null;
      b.held = false; e1.classList.remove('held'); e1.style.zIndex = '';
      if (moved && !still && hist.length > 1) {
        var a = hist[0], z = hist[hist.length - 1], dt = Math.max(16, z[2] - a[2]) / 1000;
        b.vx = clamp((z[0] - a[0]) / dt, -3200, 3200); b.vy = clamp((z[1] - a[1]) / dt, -3200, 3200);
        if (b.vy < -450 || Math.abs(b.vx) > 900) hoopOn();                       /* a real throw: the hoop comes out */
        /* a shot is a ball let go below the rim and heading up. Carrying one over the top and dropping it in does not count. */
        b.through = false; b.down = false; b.shot = hoop.on && b.vy < -450 && b.y > hoop.y + 4; b.carried = !b.shot && b.y < hoop.y + b.r;
        if (b.shot) { b.shotT = performance.now(); hoop.lastShot = b.shotT; }
        wake();
      }
      b.dragged = moved;
    }
    e1.addEventListener('pointerup', up); e1.addEventListener('pointercancel', up);
    e1.addEventListener('click', function () {
      if (b.dragged) { b.dragged = false; return; }
      if (b.kind === 'game') openGame(b.g, 'ball');
      else if (b.kind === 'more') { showPage(page + 1); var nb = balls.filter(function (x) { return x.kind === 'more' && !x.leaving; })[0]; if (nb) nb.el.focus({ preventScroll: true }); }
      else if (b.kind === 'about') { var t = doc.getElementById('about'); t.scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); t.focus({ preventScroll: true }); }
      else { e1.classList.remove('nope'); void e1.offsetWidth; e1.classList.add('nope'); if (!still) { b.vy = -600; wake(); } }
    });
    e1.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') touch(b); });
    e1.addEventListener('focus', function () { touch(b); });
  }
  hop.addEventListener('click', function () {
    hop.classList.remove('go'); void hop.offsetWidth; hop.classList.add('go');
    if (still) return;
    balls.forEach(function (b) { if (b.held || b.leaving) return; b.vy = -(900 + Math.random() * 900); b.vx += (Math.random() - .5) * 900; });
    wake();
  });

  /* ---- clips in the box: never more than two. The ball you touch, and one other taking turns. ---- */
  var touched = null, turn = null, nudged = 0;
  function startClip(b, at) {
    if (still || !b || b.kind !== 'game' || !b.g.clip || b.v || b.leaving) return;
    var v = b.v = el('video'); v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
    v.style.objectPosition = pos(b.g.focus, 9 / 16).toFixed(1) + '% 50%';
    v.src = 'media/' + b.g.clip + '-s.mp4'; v.onplaying = function () { v.classList.add('on'); };
    if (at) v.addEventListener('loadedmetadata', function () { try { v.currentTime = at % v.duration; } catch (_) { } }, { once: true });
    b.el.firstChild.appendChild(v); var p = v.play(); if (p && p.catch) p.catch(function (e) { if (e.name === 'NotAllowedError' && b.v === v) stopClip(b); });          /* Low Power Mode: keep the still, and fetch no more of the clip */
  }
  function stopClip(b) { if (!b || !b.v) return; var v = b.v; b.v = null; v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
  function touch(b, at) { if (b === touched) return; if (touched && touched !== turn) stopClip(touched); touched = b; startClip(b, at); }
  function nextTurn() {
    if (still || doc.hidden || reelOpen) return;
    var c = balls.filter(function (b) { return b.kind === 'game' && b.g.clip && !b.leaving && !b.held && !b.shot && b !== touched && b !== turn; });
    if (turn && turn !== touched) stopClip(turn);
    turn = c.length ? c[Math.floor(Math.random() * c.length)] : null; startClip(turn);
  }
  function hushBox() { balls.forEach(stopClip); touched = turn = null; }

  /* ================= the reel ================= */
  var reel = el('div', 'reel'); reel.hidden = true; reel.setAttribute('role', 'dialog'); reel.setAttribute('aria-modal', 'true'); reel.setAttribute('aria-label', 'Games, one at a time');
  var scroller = el('div', 'scroller'); scroller.tabIndex = -1;
  /* the portal is only on screen while a ball grows or shrinks: a round window (lens) onto the picture (inner) */
  var portal = el('div', 'portal'), lens = el('div', 'lens'), inner = el('div', 'inner'), pfill = el('canvas', 'pfill'), pband = el('div', 'pband'), pat = el('div', 'at'), pimg = el('img');
  portal.hidden = true; pimg.alt = ''; pfill.width = 10; pfill.height = 6; pat.appendChild(pimg); inner.appendChild(pfill); inner.appendChild(pband); inner.appendChild(pat); lens.appendChild(inner); portal.appendChild(lens);
  var back = el('button', 'back', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>All games'); back.type = 'button'; back.setAttribute('aria-label', 'Back to all the games');
  var pager = el('nav', 'pager'); pager.setAttribute('aria-label', 'Other games');
  reel.appendChild(back); reel.appendChild(scroller); reel.appendChild(pager); doc.body.appendChild(reel); doc.body.appendChild(portal);
  var secs = games.map(function (g) {
    var s = el('section', 'g' + (g.whole ? ' whole' : '')); s.id = 'g-' + g.slug; s.setAttribute('aria-label', g.name);
    s.style.setProperty('--bg', g.bg); s.style.setProperty('--len', g.len);
    s.innerHTML = '<div class="pic"><canvas class="fill" width="10" height="6" aria-hidden="true"></canvas><div class="screen"><img class="shot" alt="' + esc(g.name) + ' being played" data-src="media/' + g.clip + '.webp"></div></div>' +
      '<div class="band"><h2 class="name">' + nameHTML(g) + '</h2>' +
      (g.waiting ? '<span class="play notyet" role="link" aria-disabled="true">Not out yet</span>' : '<a class="play" href="' + esc(g.href) + '" aria-label="Play ' + esc(g.name) + '">' + PLAY + 'Play</a>') + '</div>';
    scroller.appendChild(s); return s;
  });
  /* moving between games: dots on a wide screen while there are few enough, otherwise before / count / next */
  var arrow = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>'; };
  var dots = el('div', 'dots'), steps = el('div', 'steps');
  var upBtn = el('button', 'step', arrow('M5 15l7-7 7 7')); upBtn.type = 'button'; upBtn.setAttribute('aria-label', 'Game before'); upBtn.onclick = function () { go(cur - 1); };
  var countEl = el('span', 'count');
  var downBtn = el('button', 'step', arrow('M5 9l7 7 7-7')); downBtn.type = 'button'; downBtn.setAttribute('aria-label', 'Next game'); downBtn.onclick = function () { go(cur + 1); };
  steps.appendChild(upBtn); steps.appendChild(countEl); steps.appendChild(downBtn); pager.appendChild(steps);
  if (games.length <= 8) {
    pager.classList.add('few');
    games.forEach(function (g, i) { var b = el('button', 'dot', '<i></i>'); b.type = 'button'; b.setAttribute('aria-label', g.name); b.onclick = function () { go(i); }; dots.appendChild(b); });
    pager.appendChild(dots);
  }

  var cur = -1, pushed = false, busy = false, vid = null;
  function soft(im, cv) {          /* a tiny, soft copy of the still: the game's own colours, used to fill round a whole clip */
    try { var t = doc.createElement('canvas'); t.width = 96; t.height = 54; t.getContext('2d').drawImage(im, 0, 0, 96, 54); cv.getContext('2d').drawImage(t, 0, 0, cv.width, cv.height); } catch (_) { }
  }
  function loadShot(i) {
    var s = secs[i]; if (!s) return; var im = s.querySelector('img[data-src]'); if (!im) return;
    im.addEventListener('load', function () { soft(im, s.querySelector('.fill')); }, { once: true });
    im.src = im.dataset.src; im.removeAttribute('data-src');
  }
  function cropFor(i) {            /* where the clip's picture sits on the screen, in page pixels */
    var s = secs[i], box = s.querySelector('.screen'), w = box.clientWidth, h = box.clientHeight, g = games[i], r = box.getBoundingClientRect();
    var k = Math.max(w / 16, h / 9), iw = 16 * k, ih = 9 * k, p = pos(g.focus, w / iw) / 100;
    s.style.setProperty('--px', (p * 100).toFixed(1) + '%');
    return { x: r.left + box.clientLeft + (w - iw) * p, y: r.top + box.clientTop + (h - ih) / 2, w: iw, h: ih };
  }
  function setCur(i, quietly) {
    if (i === cur) return; cur = i;
    loadShot(i); loadShot(i + 1); loadShot(i - 1); cropFor(i);
    secs.forEach(function (s, k) {
      s.classList.toggle('now', k === i && !quietly);
      var f = s.querySelector('.play'); if (f) f.tabIndex = k === i ? 0 : -1;
    });
    [].forEach.call(dots.children, function (b, k) { b.setAttribute('aria-current', k === i); });
    countEl.textContent = (i + 1) + ' / ' + games.length; upBtn.disabled = i === 0; downBtn.disabled = i === games.length - 1;
    if (vid) { vid.pause(); vid.removeAttribute('src'); vid.load(); vid.remove(); vid = null; }
    if (!still) {                                      /* only ever one clip running in the reel */
      var v = vid = el('video'); v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
      v.src = 'media/' + games[i].clip + '.mp4'; v.onplaying = function () { v.classList.add('on'); };
      secs[i].querySelector('.screen').appendChild(v); var p = v.play(); if (p && p.catch) p.catch(function () { });
    }
    if (reelOpen && location.hash !== '#' + games[i].slug) setHash(games[i].slug, true);
    var ae = doc.activeElement;                       /* if the keyboard was on the last game's Play, keep it on Play */
    if (reelOpen && !busy && ae && ae.classList.contains('play') && !secs[i].contains(ae)) (secs[i].querySelector('a.play') || back).focus({ preventScroll: true });
  }
  function setHash(slug, replace) {
    var url = slug ? '#' + slug : location.pathname + location.search;
    try { history[replace ? 'replaceState' : 'pushState'](history.state, '', url); }
    catch (_) { if (slug) location.hash = slug; }
  }
  function go(i) { i = clamp(i, 0, secs.length - 1); scroller.scrollTo({ top: i * scroller.clientHeight, behavior: still ? 'auto' : 'smooth' }); }
  var io = new IntersectionObserver(function (es) { if (!reelOpen || busy) return; es.forEach(function (e) { if (e.isIntersecting && e.intersectionRatio > .55) setCur(secs.indexOf(e.target)); }); }, { root: scroller, threshold: [.55, .9] });
  secs.forEach(function (s) { io.observe(s); });
  var st;          /* a safety net for a busy phone that misses the observer: once scrolling stops, the game showing is the current one */
  scroller.addEventListener('scroll', function () { clearTimeout(st); st = setTimeout(function () { if (reelOpen && !busy && scroller.clientHeight) setCur(clamp(Math.round(scroller.scrollTop / scroller.clientHeight), 0, secs.length - 1)); }, 160); });

  /* ---- the join: a ball grows until its picture is the whole screen, and shrinks back again ---- */
  function ballOf(g) { for (var i = 0; i < balls.length; i++) if (balls[i].g === g && !balls[i].leaving) return balls[i]; return null; }
  function geometry(b, i) {
    var vw = innerWidth, vh = innerHeight, sr = stage.getBoundingClientRect(), c = cropFor(i), g = games[i], s = secs[i];
    var bx = sr.left + b.x, by = sr.top + b.y, rb = b.r * .92, bh = rb * 2, bw = bh * 16 / 9;
    var s0 = bh / c.h, bl = bx - rb - (bw - bh) * pos(g.focus, 9 / 16) / 100, bt = by - rb;
    var q = { vw: vw, vh: vh, full: Math.sqrt(vw * vw + vh * vh) / 2 + 2, s0: s0, tx: bl - s0 * c.x, ty: bt - s0 * c.y, half: c.h / 2 };
    q.px = (bx - q.tx) / s0; q.py = (by - q.ty) / s0;          /* the spot of the finished picture that sits under the ball's middle */
    /* lay the portal out exactly as the reel will look once it has landed */
    lens.style.cssText = 'left:' + (vw / 2 - q.full) + 'px;top:' + (vh / 2 - q.full) + 'px;width:' + (q.full * 2) + 'px;height:' + (q.full * 2) + 'px';
    inner.style.cssText = 'left:' + (q.full - vw / 2) + 'px;top:' + (q.full - vh / 2) + 'px;width:' + vw + 'px;height:' + vh + 'px';
    pat.style.cssText = 'left:' + c.x + 'px;top:' + c.y + 'px;width:' + c.w + 'px;height:' + c.h + 'px';
    var fill = s.querySelector('.fill'), shown = getComputedStyle(fill).display !== 'none', pr = s.firstChild.getBoundingClientRect();
    var bim = b.el.querySelector('img');
    if (bim && bim.complete && bim.naturalWidth) { soft(bim, fill); soft(bim, pfill); }
    pfill.style.cssText = shown ? 'left:' + pr.left + 'px;top:' + pr.top + 'px;width:' + pr.width + 'px;height:' + pr.height + 'px' : 'display:none';
    inner.style.setProperty('--edge', shown ? g.bg : '#101010');      /* what shows round the picture while the window is still small */
    pband.style.cssText = 'left:' + (-vw) + 'px;width:' + (vw * 3) + 'px;top:' + pr.bottom + 'px;height:' + (vh * 2) + 'px';
    pimg.src = 'media/' + g.clip + '.webp';
    return q;
  }
  /* Two beats. First the picture grows with its round window still hugging it, top to bottom.
     Then the window opens out to the corners and shows the rest of the screen. Only transforms change. */
  function pose(q, e) {
    var a = Math.min(1, e / .6), o = Math.max(0, (e - .6) / .4), cx = q.vw / 2, cy = q.vh / 2;
    var s = q.s0 + (1 - q.s0) * a, tx = q.tx * (1 - a), ty = q.ty * (1 - a);
    var x = s * q.px + tx, y = s * q.py + ty, r = s * q.half;                 /* the window rides on the same spot of the picture */
    x += (cx - x) * o; y += (cy - y) * o; r += (q.full - r) * o;
    var k = r / q.full;
    lens.style.transform = 'translate(' + (x - cx).toFixed(2) + 'px,' + (y - cy).toFixed(2) + 'px) scale(' + k.toFixed(5) + ')';
    inner.style.transform = 'translate(' + ((tx - x) / k + cx).toFixed(2) + 'px,' + ((ty - y) / k + cy).toFixed(2) + 'px) scale(' + (s / k).toFixed(5) + ')';
  }
  function lend() { if (vid) { pat.appendChild(vid); var p = vid.play(); if (p && p.catch) p.catch(function () { }); } }      /* the running clip rides in the portal... */
  function giveBack() { if (vid && cur > -1) { secs[cur].querySelector('.screen').appendChild(vid); var p = vid.play(); if (p && p.catch) p.catch(function () { }); } }   /* ...and goes home when it lands */
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function run(q, from, to, ms, done) {
    var t0 = performance.now();
    (function tick(t) { var u = clamp((t - t0) / ms, 0, 1), e = from + (to - from) * ease(u); pose(q, e); if (u < 1) requestAnimationFrame(tick); else done(); })(t0);
  }
  function showReel(i) {
    reel.hidden = false; reelOpen = true; stage.inert = true; below.inert = true; root.style.overflow = 'hidden';
    scroller.scrollTop = i * scroller.clientHeight; setCur(i, true);
  }
  function landed() { busy = false; secs[cur].classList.add('now'); var f = secs[cur].querySelector('a.play') || back; f.focus({ preventScroll: true }); sync(); }          /* sync: Back may have been pressed while it was growing */
  function openGame(g, how) {
    if (busy || !g || g.soon) return;
    var i = g.i, b = how === 'direct' ? null : ballOf(g);
    if (how !== 'direct' && how !== 'pop') { setHash(g.slug, false); pushed = true; }
    if (reelOpen) { go(i); return; }
    closeFinder(); scrollTo(0, 0);
    var t = b && b.v ? b.v.currentTime : 0;
    hushBox(); busy = true; cur = -1; showReel(i);
    if (vid && t) vid.addEventListener('loadedmetadata', function () { try { this.currentTime = t % this.duration; } catch (_) { } }, { once: true });
    if (!b || still) { landed(); return; }
    var q = geometry(b, i); reel.style.visibility = 'hidden'; portal.hidden = false; pose(q, 0); lend(); b.el.classList.add('gone');
    run(q, 0, 1, 600, function () { reel.style.visibility = ''; giveBack(); portal.hidden = true; b.el.classList.remove('gone'); landed(); });
  }
  function closeReel() {
    if (!reelOpen || busy) return;
    var g = games[cur], i = cur;
    function finish(b, t) {
      reel.hidden = true; reel.style.visibility = ''; portal.hidden = true; reelOpen = false; busy = false; stage.inert = false; below.inert = false; root.style.overflow = '';
      if (vid) { vid.pause(); vid.removeAttribute('src'); vid.load(); vid.remove(); vid = null; }
      secs.forEach(function (s) { s.classList.remove('now'); }); cur = -1;
      if (b) { b.el.classList.remove('gone'); b.el.focus({ preventScroll: true }); touch(b, t); if (!still) { b.vy = -760; wake(); } }
      sync();
    }
    scrollTo(0, 0);
    if (pageOf(g) !== page) showPage(pageOf(g), true);     /* the box turns to the handful this game lives in */
    else settle();
    var b = ballOf(g);
    if (!b || still) { finish(b, 0); return; }
    busy = true; scroller.scrollTop = i * scroller.clientHeight;
    var q = geometry(b, i); pose(q, 1); portal.hidden = false; lend(); reel.style.visibility = 'hidden'; b.el.classList.add('gone');
    run(q, 1, 0, 480, function () { finish(b, vid ? vid.currentTime : 0); });
  }
  /* Back button, Escape and "All games" all end up here */
  function leave() { if (!reelOpen) return; if (pushed) { pushed = false; history.back(); } else { setHash('', true); closeReel(); } }
  function sync(how) {
    var slug = decodeURIComponent(location.hash.slice(1)), g = null;
    games.forEach(function (x) { if (x.slug === slug || (slug && x.was === slug)) g = x; });
    if (g) { if (!reelOpen) openGame(g, how || 'pop'); else if (g.i !== cur) go(g.i); }
    else if (reelOpen) { pushed = false; closeReel(); }
  }
  addEventListener('popstate', function () { sync('pop'); });
  addEventListener('hashchange', function () { sync('pop'); });
  back.addEventListener('click', leave);
  doc.addEventListener('keydown', function (e) {
    if (!finder.hidden) { if (e.key === 'Escape') { closeFinder(); findBtn.focus(); } return; }
    if (!reelOpen) return;
    if (e.key === 'Escape') { leave(); return; }
    if (e.key === 'Tab') {                                /* keep Tab inside the reel */
      var f = [back].concat([].slice.call(secs[cur].querySelectorAll('a.play')), [].filter.call(pager.querySelectorAll('button'), function (b) { return !b.disabled && b.offsetParent; }));
      var k = f.indexOf(doc.activeElement); e.preventDefault(); f[(k + (e.shiftKey ? f.length - 1 : 1) + f.length) % f.length].focus(); return;
    }
    if (e.target.closest && e.target.closest('a,button') && (e.key === ' ' || e.key === 'Enter')) return;
    if (['ArrowDown', 'PageDown', 'ArrowRight', ' '].indexOf(e.key) > -1) { e.preventDefault(); go(cur + 1); }
    else if (['ArrowUp', 'PageUp', 'ArrowLeft'].indexOf(e.key) > -1) { e.preventDefault(); go(cur - 1); }
    else if (e.key === 'Home') { e.preventDefault(); go(0); }
    else if (e.key === 'End') { e.preventDefault(); go(secs.length - 1); }
  });

  /* ================= find a game by name ================= */
  var finder = el('div', 'finder'); finder.hidden = true; finder.setAttribute('role', 'dialog'); finder.setAttribute('aria-modal', 'true'); finder.setAttribute('aria-label', 'Find a game');
  finder.innerHTML = '<div class="box"><div class="row"><input type="search" placeholder="Game name" aria-label="Game name" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="x" type="button" aria-label="Close"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="#101010" stroke-width="4" stroke-linecap="round"/></svg></button></div><ul></ul></div>';
  doc.body.appendChild(finder);
  var fin = finder.querySelector('input'), ful = finder.querySelector('ul');
  function listGames() {
    var q = fin.value.trim().toLowerCase(), hits = [];
    /* a pack is found by its own name, and by the name of any game inside it */
    games.forEach(function (g) { if (g.name.toLowerCase().indexOf(q) > -1) hits.push({ g: g, t: g.name }); else g.inside.forEach(function (n) { if (n.toLowerCase().indexOf(q) > -1) hits.push({ g: g, t: n + ', in ' + g.name }); }); });
    ful.innerHTML = hits.length ? '' : '<li class="none">No game called that.</li>';
    hits.forEach(function (h) { var li = el('li'), b = el('button', '', esc(h.t)); b.type = 'button'; b.onclick = function () { pick(h.g); }; li.appendChild(b); ful.appendChild(li); });
    return hits;
  }
  function pick(g) { closeFinder(); if (pageOf(g) !== page) showPage(pageOf(g), true); openGame(g, 'ball'); }
  function closeFinder() { if (finder.hidden) return; finder.hidden = true; stage.inert = reelOpen; }
  findBtn.addEventListener('click', function () { finder.hidden = false; stage.inert = true; fin.value = ''; listGames(); fin.focus(); });
  fin.addEventListener('input', listGames);
  fin.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var h = listGames(); if (h.length) pick(h[0].g); } });
  finder.querySelector('.x').addEventListener('click', function () { closeFinder(); findBtn.focus(); });
  finder.addEventListener('click', function (e) { if (e.target === finder) closeFinder(); });
  finder.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') return;
    var f = [].slice.call(finder.querySelectorAll('input,button')), k = f.indexOf(doc.activeElement);
    e.preventDefault(); f[(k + (e.shiftKey ? f.length - 1 : 1) + f.length) % f.length].focus();
  });

  /* ================= start ================= */
  var below = doc.getElementById('below');
  var rt;
  addEventListener('resize', function () {
    if (reelOpen && !busy && cur > -1) scroller.scrollTop = cur * scroller.clientHeight;          /* turned mid-game: stay on the same game */
    clearTimeout(rt); rt = setTimeout(function () {
      if (stage.clientWidth === W && stage.clientHeight === boxH) { if (reelOpen && cur > -1) cropFor(cur); return; }       /* only the browser's own bars moved */
      var first = balls.length && balls[0].g ? balls[0].g : null, oldR = R, oldPer = per;
      plan();
      if (R !== oldR || per !== oldPer) { if (first) page = clamp(pageOf(first), 0, pages - 1); showPage(page, true); }
      else { balls.forEach(function (b) { b.x = clamp(b.x, b.r, W - b.r); b.y = Math.min(H - b.r, b.y); }); if (still || reelOpen) settle(); else wake(); }
      if (reelOpen && cur > -1) { scroller.scrollTop = cur * scroller.clientHeight; cropFor(cur); }
    }, 120);
  });
  function comeBack() {          /* phones pause clips while you are away */
    if (doc.hidden) return; wake();
    [vid, touched && touched.v, turn && turn.v].forEach(function (v) { if (v && v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () { }); } });
  }
  doc.addEventListener('visibilitychange', comeBack); addEventListener('pageshow', comeBack);

  plan();
  var startSlug = decodeURIComponent(location.hash.slice(1)), startGame = null;
  games.forEach(function (g) { if (g.slug === startSlug || (startSlug && g.was === startSlug)) startGame = g; });
  if (startGame) page = pageOf(startGame);
  plan(); balls = fill(page);
  if (still || startGame) settle(); else wake();
  if (startGame) openGame(startGame, 'direct');
  if (!still) {
    setTimeout(nextTurn, 1500); setInterval(nextTurn, 5200);
    setInterval(function () {                     /* now and then one gives a little hop by itself; "more games" jumps highest until it is noticed */
      if (doc.hidden || reelOpen || running || !finder.hidden || !balls.length) return;
      var more = balls.filter(function (b) { return b.kind === 'more'; })[0], b = more && nudged++ % 3 < 2 ? more : balls[Math.floor(Math.random() * balls.length)];
      b.vy = -(b === more ? 860 : 520 + Math.random() * 320); b.vx = (Math.random() - .5) * 260; wake();
      if (b === more) { var sr = stage.getBoundingClientRect(); sparks(b.x, b.y - b.r, 7, b.r * 1.1); }
    }, 4200);
  }
})();
