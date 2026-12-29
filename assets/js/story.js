/* Research figure: one real CT slice, shown at five steps. The outlines come with the public dataset;
   the shifted "earlier contour" and the heat map are drawn for illustration. */
(function () {
  'use strict';
  var cv = document.getElementById('story'), list = document.getElementById('steps');
  if (!cv || !list) return;
  var g = cv.getContext('2d'), base = cv.getAttribute('data-src'), items = [].slice.call(list.children);
  var box = document.getElementById('trust'), range = document.getElementById('trustShift'), say = document.getElementById('trustText'), ask = document.getElementById('ask'), show = document.getElementById('askShow'), question = ask.innerHTML;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, W = 1440, H = 1000;
  var COL = { liver: '#ff7657', spleen: '#c07ac3', kidneys: '#ffb443', stomach: '#ff9db0', pancreas: '#f3d14f', colon: '#4fc4b8', bowel: '#9ae0cf', arteries: '#ff5a50', veins: '#6d95f2', adrenals: '#dd9850', spine: '#e6dcc6', ribs: '#e6dcc6' };
  var NAME = { liver: 'Liver', spleen: 'Spleen', kidneys: 'Kidney', pancreas: 'Pancreas', arteries: 'Aorta', colon: 'Colon', stomach: 'Stomach' };
  var ORDER = ['prior', 'check', 'segment', 'explain', 'review'], AMBER = '#ffc247';
  var img, parts, kid, heat, w = { ct: 1, prior: 1, find: 0, check: 0, seg: 0, fill: 0, heat: 0, tag: 0 }, goal, cam = { x: 720, y: 510, s: 1 }, camGoal, step = 'prior', t0 = 0, auto = !still, timer, shift = { x: 0, y: 0 }, asking = false, reveal, drag, raf, last = 0, seen = false, held = /[?&]step=/.test(location.search);

  function smooth(p) { // closed curve through edge midpoints
    var q = new Path2D(), n = p.length / 2;
    for (var i = 0; i <= n; i++) { var a = (i % n) * 2, b = ((i + 1) % n) * 2, mx = (p[a] + p[b]) / 2, my = (p[a + 1] + p[b + 1]) / 2; if (!i) q.moveTo(mx, my); else q.quadraticCurveTo(p[a], p[a + 1], mx, my); }
    q.closePath(); return q;
  }
  function dense(p, d) { var o = [], n = p.length; for (var i = 0; i < n; i += 2) { var x = p[i], y = p[i + 1], X = p[(i + 2) % n], Y = p[(i + 3) % n], k = Math.max(1, Math.round(Math.hypot(X - x, Y - y) / d)); for (var j = 0; j < k; j++) o.push(x + (X - x) * j / k, y + (Y - y) * j / k); } return o; }
  function centre(p) { var x = 0, y = 0, n = p.length / 2; for (var i = 0; i < p.length; i += 2) { x += p[i]; y += p[i + 1]; } return [x / n, y / n]; }
  function earlier(p, k) { // a plausible contour from an earlier day: moved, turned and slightly resized
    var c = centre(p), a = Math.sin(k * 7.3) * .11, s = 1 + Math.sin(k * 3.1) * .07, dx = 16 + Math.cos(k * 5.7) * 17, dy = 13 + Math.sin(k * 4.3) * 15, o = [];
    for (var i = 0; i < p.length; i += 2) { var x = (p[i] - c[0]) * s, y = (p[i + 1] - c[1]) * s; o.push(c[0] + x * Math.cos(a) - y * Math.sin(a) + dx, c[1] + x * Math.sin(a) + y * Math.cos(a) + dy); }
    return o;
  }
  function edge(p, x, y) { var m = 1e9; for (var i = 0; i < p.length; i += 2) m = Math.min(m, Math.hypot(p[i] - x, p[i + 1] - y)); return m; }

  function inside(p, x, y) { var c = false; for (var i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > y) !== (p[j + 1] > y) && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }
  function hit(p, x, y) { return inside(p, x, y) || edge(p, x, y) < 26; }

  // Step 2 first asks the reader to find the contour that no longer fits, then opens it up to be moved.
  function set(name, user, found) {
    asking = name === 'check' && !found; clearTimeout(reveal); if (asking) { ask.innerHTML = question; move(60); if (!user && auto && seen) reveal = setTimeout(function () { set('check', false, true); }, 4200); }
    box.classList.toggle('is-ask', asking); box.hidden = name !== 'check';
    step = name; if (!held) t0 = performance.now(); held = false;
    items.forEach(function (li) { var on = li.getAttribute('data-step') === name; li.classList.toggle('is-on', on); var b = li.querySelector('button'); if (on) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    goal = { ct: asking ? .95 : name === 'check' ? .8 : name === 'explain' ? .72 : .92, prior: name === 'prior' ? 1 : 0, find: asking ? 1 : 0, check: found ? 1 : 0, seg: name === 'segment' || name === 'review' ? 1 : name === 'explain' ? .75 : 0, fill: name === 'segment' ? .5 : name === 'review' ? .3 : 0, heat: name === 'explain' ? 1 : 0, tag: name === 'review' ? 1 : 0 };
    // while asking, the scan moves aside so that the question box covers as little of it as possible (on phones the box is below)
    camGoal = asking && getComputedStyle(box).position === 'absolute' ? { x: 545, y: 604, s: .88 } : found ? { x: 900, y: 715, s: 2.2 } : { x: 720, y: 510, s: 1 };
    if (user) auto = false;
    list.classList.toggle('is-auto', auto && seen);
    clearTimeout(timer); if (auto && seen) timer = setTimeout(function () { set(ORDER[(ORDER.indexOf(name) + 1) % 5]); }, 6500);
    if (still) { w = goal; cam = camGoal; }
    wake();
  }
  function move(v) { range.value = v; shift = { x: v * .9, y: v * .55 }; trust(); }
  function trust() {
    var d = Math.hypot(shift.x, shift.y); say.textContent = d < 14 ? 'The contour matches today’s kidney, so all of it is used.' : d < 75 ? 'Yellow parts match today’s kidney and are used. Gray parts do not match and are ignored.' : 'The contour no longer matches, so it is ignored and only today’s scan is used.';
  }

  function stroke(path, col, lw, a) { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = lw / cam.s; g.stroke(path); }
  function draw(now) {
    var d = Math.min(devicePixelRatio || 1, 2), r = cv.clientWidth, pw = Math.round(r * d), ph = Math.round(pw * .7167); if (cv.width !== pw) { cv.width = pw; cv.height = ph; }
    var k = cv.width / W * cam.s; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(k, 0, 0, k, cv.width / 2 - cam.x * k, cv.height / 2 - cam.y * k); g.lineJoin = g.lineCap = 'round';
    // the scan is dimmed inside the body only, so it looks the same on a light and on a dark panel
    g.drawImage(img, 0, 0, W, H); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 1 - w.ct; g.fillStyle = '#10171b'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    var age = still ? 9 : (now - t0) / 1000;
    if (w.fill > .01) parts.forEach(function (p) { g.globalAlpha = w.fill * (p.bone ? .35 : 1) * Math.min(1, Math.max(0, age - .4 - p.k * .05)); g.fillStyle = p.col; g.fill(p.path); });
    if (w.seg > .01) parts.forEach(function (p) {
      var f = step === 'segment' ? Math.min(1, Math.max(0, age * .9 - p.k * .05)) : 1; if (!f) return;
      g.setLineDash([p.len * f, p.len]); stroke(p.path, p.col, p.bone ? 2.5 : 4.5, w.seg * (p.bone ? .55 : 1)); g.setLineDash([]);
    });
    g.globalCompositeOperation = 'source-atop'; // the heat map stays inside the body
    if (w.heat > .01) heat.forEach(function (c) { var q = Math.min(1, Math.max(0, age * 1.6 - c.d * .0016)); g.globalAlpha = w.heat * q * c.v * .82; g.fillStyle = c.c; g.fillRect(c.x + 1.5, c.y + 1.5, 33, 33); });
    g.globalCompositeOperation = 'source-over';
    if (w.prior > .01) { g.setLineDash([15 / cam.s, 11 / cam.s]); g.lineDashOffset = still ? 0 : -now * .012; parts.forEach(function (p) { if (!p.bone) stroke(p.old, AMBER, 4.5, w.prior); }); g.setLineDash([]); }
    if (w.find > .01) { g.setLineDash([15 / cam.s, 11 / cam.s]); parts.forEach(function (p) { if (p.bone || p.a < 2600) return; if (p === kid) { g.save(); g.translate(shift.x, shift.y); } stroke(p.path, AMBER, 4.5, w.find); if (p === kid) g.restore(); }); g.setLineDash([]); }
    if (w.check > .01) {
      g.globalAlpha = w.check * .16; g.fillStyle = kid.col; g.fill(kid.path); stroke(kid.path, '#ffffff', 4, w.check * .95);
      var q = kid.dense; g.lineWidth = 8 / cam.s;
      for (var i = 0; i < q.length; i += 4) { var x = q[i] + shift.x, y = q[i + 1] + shift.y, ok = Math.exp(-Math.pow(edge(kid.dense, x, y) / 17, 2)), j = (i + 2) % q.length; g.globalAlpha = w.check * (.45 + .55 * ok); g.strokeStyle = ok > .5 ? AMBER : '#93a1a7'; g.beginPath(); g.moveTo(x, y); g.lineTo(q[j] + shift.x, q[j + 1] + shift.y); g.stroke(); }
    }
    if (w.tag > .01) {
      g.font = '600 ' + Math.max(25, 13 * W / Math.max(r, 1)) + 'px "Instrument Sans",sans-serif'; g.textBaseline = 'middle'; var done = {}, put = [];
      parts.forEach(function (p) {
        var n = NAME[p.n]; if (!n || p.a < 5000 || (done[p.n] && p.n !== 'kidneys')) return; done[p.n] = 1; var a = w.tag * Math.min(1, Math.max(0, age * 1.4 - .3 - p.k * .06)), x = p.c[0], y = p.c[1], tw = g.measureText(n).width, fs = parseFloat(g.font.slice(4)), bh = fs * 1.55, bw = tw + fs * 2.1; if (p.n === 'arteries') y -= 78;
        // when a name would cover another one (on phones), only the check mark is drawn, on the organ itself
        var clash = put.some(function (o) { return Math.abs(o.x - x) < (o.w + bw) / 2 - fs * .9 && Math.abs(o.y - y) < bh * .7; });
        if (clash) { x = p.c[0]; y = p.c[1]; bw = bh; } put.push({ x: x, y: y, w: bw });
        g.globalAlpha = a; g.fillStyle = 'rgba(8,13,15,.86)'; g.beginPath(); g.roundRect(x - bw / 2, y - bh / 2, bw, bh, bh / 2); g.fill();
        g.strokeStyle = '#7fe0a4'; g.lineWidth = fs * .13; g.beginPath(); var cx = clash ? x - fs * .05 : x - bw / 2 + fs * .72; g.moveTo(cx - fs * .2, y); g.lineTo(cx - fs * .02, y + fs * .19); g.lineTo(cx + fs * .3, y - fs * .22); g.stroke();
        g.fillStyle = '#fff'; if (!clash) g.fillText(n, x - bw / 2 + fs * 1.32, y + fs * .04);
      });
    }
    g.globalAlpha = 1;
  }
  function frame(now) {
    raf = 0; var dt = Math.min(.05, (now - last) / 1000 || .016); last = now; var f = 1 - Math.exp(-dt * 6), m = 0;
    Object.keys(w).forEach(function (k) { w[k] += (goal[k] - w[k]) * f; m = Math.max(m, Math.abs(goal[k] - w[k])); });
    ['x', 'y', 's'].forEach(function (k) { cam[k] += (camGoal[k] - cam[k]) * f; }); m = Math.max(m, Math.abs(cam.s - camGoal.s));
    draw(now); if (seen && !still && (m > .003 || step === 'prior' || drag || now - t0 < 3200)) wake();
  }
  function wake() { if (!raf && img && goal) raf = requestAnimationFrame(frame); }
  function at(e) { var b = cv.getBoundingClientRect(), k = b.width / W * cam.s; return { x: cam.x + (e.clientX - b.left - b.width / 2) / k, y: cam.y + (e.clientY - b.top - b.height / 2) / k }; }

  list.classList.add('is-live');
  // the figure is below the first screen, so its picture loads when the reader comes near, or a moment after the page is ready
  new Promise(function (go) { if (/[?&]step=/.test(location.search)) return go(); var near = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { near.disconnect(); go(); } }, { rootMargin: '1200px' }); near.observe(cv); var soon = function () { setTimeout(go, 1500); }; if (document.readyState === 'complete') soon(); else addEventListener('load', soon); }).then(function () { return Promise.all([fetch(base + 'slice.json').then(function (r) { return r.json(); }), new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = base + 'slice.webp'; })]); }).then(function (r) {
    img = r[1];
    parts = r[0].parts.map(function (p, k) { var c = centre(p.p), len = 0; for (var i = 0; i < p.p.length; i += 2) len += Math.hypot(p.p[(i + 2) % p.p.length] - p.p[i], p.p[(i + 3) % p.p.length] - p.p[i + 1]); return { n: p.n, a: p.a, k: k, c: c, len: len, col: COL[p.n] || '#ccc', bone: p.n === 'spine' || p.n === 'ribs', path: smooth(p.p), old: smooth(earlier(p.p, k + 1)), raw: p.p }; });
    kid = parts.filter(function (p) { return p.n === 'kidneys'; }).sort(function (a, b) { return b.c[0] - a.c[0]; })[0]; kid.dense = dense(kid.raw, 7);
    // attention-like patches: strongest along the liver and kidney edges
    var focus = parts.filter(function (p) { return p.n === 'liver' || p.n === 'kidneys'; }); focus.forEach(function (p) { p.dense = p.dense || dense(p.raw, 14); }); heat = [];
    for (var y = 72; y < 970; y += 36) for (var x = 108; x < 1310; x += 36) { var m = 1e9; focus.forEach(function (p) { m = Math.min(m, edge(p.dense, x + 18, y + 18)); }); var n = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453 % 1), v = Math.exp(-Math.pow(m / 34, 2)) * (.62 + .38 * n) + .10 * n; if (v > .05) heat.push({ x: x, y: y, v: v, d: Math.hypot(x - 330, y - 560), c: v > .72 ? '#ffe27a' : v > .5 ? '#ffab45' : v > .28 ? '#f2653f' : '#8d3f8f' }); }
    move(60);
    items.forEach(function (li) { li.addEventListener('click', function (e) { if (!e.target.closest('a')) set(li.getAttribute('data-step'), true); }); });
    range.addEventListener('input', function () { auto = false; clearTimeout(timer); list.classList.remove('is-auto'); move(range.value); wake(); });
    show.addEventListener('click', function () { set('check', true, true); range.focus({ preventScroll: true }); });
    cv.addEventListener('click', function (e) {
      if (!asking) return; var p = at(e), x = p.x, y = p.y; auto = false; clearTimeout(timer); clearTimeout(reveal); list.classList.remove('is-auto');
      if (hit(kid.raw, x - shift.x, y - shift.y) || hit(kid.raw, x, y)) return set('check', true, true);
      var o = parts.filter(function (q) { return !q.bone && q.a >= 2600 && hit(q.raw, x, y); })[0]; ask.innerHTML = o ? 'That contour still matches. <b>Try another.</b>' : 'Select one of the <b>yellow contours</b>.';
    });
    cv.addEventListener('pointerdown', function (e) { if (step !== 'check' || asking) return; auto = false; clearTimeout(timer); list.classList.remove('is-auto'); drag = at(e); drag.sx = shift.x; drag.sy = shift.y; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
    cv.addEventListener('pointermove', function (e) { if (asking) cv.style.cursor = 'pointer'; else if (step === 'check') cv.style.cursor = drag ? 'grabbing' : 'grab'; else cv.style.cursor = ''; if (!drag) return; var p = at(e); shift = { x: Math.max(-150, Math.min(150, drag.sx + p.x - drag.x)), y: Math.max(-130, Math.min(130, drag.sy + p.y - drag.y)) }; trust(); wake(); });
    ['pointerup', 'pointercancel'].forEach(function (k) { cv.addEventListener(k, function () { drag = null; cv.style.cursor = ''; }); });
    addEventListener('resize', wake);
    new IntersectionObserver(function (e) { var on = e[0].isIntersecting; if (on === seen) return; seen = on; if (on) set(step, false, step === 'check' && !asking); else { clearTimeout(timer); clearTimeout(reveal); list.classList.remove('is-auto'); } }, { threshold: .25 }).observe(cv);
    var q = /[?&]step=(\w+)/.exec(location.search); set(q ? q[1] : 'prior', !!q, !!q && q[1] === 'check'); if (q) { w = JSON.parse(JSON.stringify(goal)); cam = { x: camGoal.x, y: camGoal.y, s: camGoal.s }; t0 = -1e5; held = true; } draw(performance.now()); if (document.fonts) document.fonts.ready.then(wake);
  }).catch(function (e) { list.classList.remove('is-live'); if (window.console) console.warn('Research figure not available', e); });
})();
