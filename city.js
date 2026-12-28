// Draws the axonometric city. <canvas data-city="home|air|capital|phantom|mirror">
// Solid buildings are drawn once; the outlined "phantom" layer moves over them.
{
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rand = (i, j, k = 0) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };

function city(cv) {
  const mode = cv.dataset.city, ctx = cv.getContext('2d'), base = document.createElement('canvas');
  let W, H, u, lots = [], ptr = null, visible = false, raf = 0;

  const P = (x, y, z) => [W * .5 + (x - y) * u, H * .56 + (x + y) * u * .5 - z * u];
  const poly = (c, pts) => { c.beginPath(); pts.forEach((p, n) => n ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); };

  function build() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    if (!W || !H) return;
    for (const c of [cv, base]) { c.width = W * d; c.height = H * d; c.getContext('2d').setTransform(d, 0, 0, d, 0, 0); }
    u = Math.max(13, Math.min(21, W / 62));
    const n = Math.ceil(W / u / 2 + H / u) + 4;
    lots = [];
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      if (((i % 5) + 5) % 5 === 0 || ((j % 4) + 4) % 4 === 0) continue;       // streets
      const river = Math.abs(j - 5 - 4 * Math.sin(i / 7));
      if (river < 2) continue;
      if (Math.hypot(i + 9, j + 7) < 4) continue;                             // round park
      const [sx, sy] = P(i, j, 0);
      if (sx < -60 || sx > W + 60 || sy < -40 || sy > H + 240) continue;
      const core = Math.exp(-(((i - 4) ** 2 + (j + 4) ** 2) / 90));
      let h = .35 + rand(i, j) * 1.1 + core * rand(i, j, 1) * 7;
      if (mode === 'capital') h = .3 + rand(i, j) * .5;
      if (mode === 'phantom') h = .15 + rand(i, j) * .45;
      if (mode === 'mirror') h *= .7;
      const g = .08 + rand(i, j, 2) * .1;
      lots.push({ i, j, h, g, sx, sy, r: rand(i, j, 3), ph: 2 + rand(i, j, 4) * 6 });
    }
    lots.sort((a, b) => a.i + a.j - b.i - b.j);
    const c = base.getContext('2d');
    c.clearRect(0, 0, W, H);
    // river
    c.beginPath();
    for (let i = -n; i <= n; i += .5) c.lineTo(...P(i, 5 + 4 * Math.sin(i / 7), 0));
    c.strokeStyle = '#0f1a86'; c.lineWidth = u * 2.3; c.stroke();
    // park
    c.beginPath();
    for (let a = 0; a < 6.3; a += .1) c.lineTo(...P(-9 + 3.5 * Math.cos(a), -7 + 3.5 * Math.sin(a), 0));
    c.closePath(); c.fillStyle = '#ffe14a'; c.fill();
    for (const l of lots) {
      const mega = mode === 'capital' && l.i % 5 === 2 && l.j % 4 === 2 && l.r > .45;
      if (mega) { for (let k = 0; k < 5; k++) box(c, l, k * 1.7, 1.45, -.5, k % 2 ? 1 : 0); continue; }
      box(c, l, 0, l.h, l.g, l.r > .965 ? 1 : 0);
    }
  }

  function box(c, l, z, h, g, hot) {
    const a = l.i - .5 + g, b = l.i + .5 - g, e = l.j - .5 + g, f = l.j + .5 - g, t = z + h;
    poly(c, [P(a, f, z), P(b, f, z), P(b, f, t), P(a, f, t)]); c.fillStyle = hot ? '#e0bd1f' : '#98a2f2'; c.fill();
    poly(c, [P(b, f, z), P(b, e, z), P(b, e, t), P(b, f, t)]); c.fillStyle = hot ? '#b99508' : '#4d5be0'; c.fill();
    poly(c, [P(a, e, t), P(b, e, t), P(b, f, t), P(a, f, t)]); c.fillStyle = hot ? '#ffe14a' : '#fff'; c.fill();
  }

  function wire(l, z0, z1) {
    const a = l.i - .4, b = l.i + .4, e = l.j - .4, f = l.j + .4;
    ctx.beginPath();
    for (const [x, y] of [[a, f], [b, f], [b, e]]) { ctx.moveTo(...P(x, y, z0)); ctx.lineTo(...P(x, y, z1)); }
    const s = z1 > z0 ? 1 : -1;
    for (let z = z0 + s; (z1 - z) * s > 0; z += s) { ctx.moveTo(...P(a, f, z)); ctx.lineTo(...P(b, f, z)); ctx.lineTo(...P(b, e, z)); }
    ctx.moveTo(...P(a, e, z1)); ctx.lineTo(...P(b, e, z1)); ctx.lineTo(...P(b, f, z1)); ctx.lineTo(...P(a, f, z1)); ctx.closePath();
    ctx.stroke();
  }

  function draw(t) {
    if (!W) return;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(base, 0, 0, W, H);
    const T = still ? 9 : t / 1000;
    ctx.lineWidth = 1;
    if (mode === 'air') {
      ctx.lineCap = 'round'; ctx.strokeStyle = '#ffe14a'; ctx.lineWidth = 2;
      for (let k = 0; k < 26; k++) {
        const y0 = H * (k + .5) / 26, len = W * (.16 + rand(k, 2) * .2), x0 = ((rand(k, 1) * W * 1.4 + T * (22 + 26 * rand(k, 3))) % (W * 1.5)) - len;
        ctx.beginPath();
        for (let x = 0; x <= len; x += 8) { const X = x0 + x; ctx.lineTo(X, y0 + 20 * Math.sin(X / 130 + k * .35) + 8 * Math.sin(X / 47 + k)); }
        ctx.stroke();
      }
      return;
    }
    if (mode === 'capital') return;
    const R = mode === 'home' ? Math.min(210, W * .24) : Math.min(300, W * .45);
    const cx = ptr ? ptr[0] : W * (.62 + .26 * Math.sin(T * .22)), cy = ptr ? ptr[1] : H * (.55 + .12 * Math.cos(T * .31));
    ctx.strokeStyle = mode === 'mirror' ? '#ffe14a' : '#fff';
    for (const l of lots) {
      if (l.r < .5) continue;
      const q = 1 - Math.hypot(l.sx - cx, (l.sy - cy) * 1.5) / R;
      const k = mode === 'phantom' || mode === 'mirror' ? Math.max(.28, q) : q;
      if (k <= .05 || (l.r < .74 && mode !== 'home')) continue;
      ctx.globalAlpha = Math.min(1, k * 1.8);
      if (mode === 'mirror') wire(l, 0, -l.ph * k * 1.2); else wire(l, l.h, l.h + l.ph * Math.min(1, k * 1.5));
    }
    ctx.globalAlpha = 1;
  }

  const loop = t => { draw(t); raf = visible && !still ? requestAnimationFrame(loop) : 0; };
  const wake = () => { if (!raf) raf = requestAnimationFrame(loop); };
  const size = new ResizeObserver(() => { build(); wake(); }); size.observe(cv);
  const seen = new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) wake(); }); seen.observe(cv);
  cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); ptr = [e.clientX - r.left, e.clientY - r.top]; if (still) wake(); });
  cv.addEventListener('pointerleave', () => { ptr = null; });
}
document.querySelectorAll('canvas[data-city]').forEach(city);

// Research tabs: arrow keys move between them, and each has its own link (#phantom-cities).
const tabs = [...document.querySelectorAll('[role=tab]')];
if (tabs.length) {
  const show = (tab, focus) => {
    for (const x of tabs) {
      const on = x === tab;
      x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
    }
    if (focus) tab.focus();
  };
  const fromHash = () => { const x = tabs.find(x => '#' + x.dataset.slug === location.hash); if (x) show(x); };
  tabs.forEach((x, n) => {
    x.addEventListener('click', () => { show(x); history.replaceState(null, '', '#' + x.dataset.slug); });
    x.addEventListener('keydown', e => {
      const to = { ArrowRight: n + 1, ArrowLeft: n - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); tabs[(to + tabs.length) % tabs.length].click(); tabs[(to + tabs.length) % tabs.length].focus(); }
    });
  });
  addEventListener('hashchange', fromHash); fromHash();
}

// Meridian: put the hosted model's address in data-src and it replaces the drawing.
const model = document.querySelector('.model[data-src]');
if (model && model.dataset.src) {
  const f = document.createElement('iframe');
  f.src = model.dataset.src; f.title = 'Meridian GIS model'; f.allowFullscreen = true;
  model.replaceChildren(f);
}
}
