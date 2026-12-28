// Home: a handful of slowly turning towers, each drawn as a stack of thin floor plates.
{
const cv = document.getElementById('towers');
if (cv) {
  const ctx = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  // x and z place the tower, h is height, w width, twist in turns, taper at the top
  const T = [
    { x: -.36, z: -.9, h: 1.05, w: .10, twist: .22, taper: .5 },
    { x: .40, z: -.6, h: .86, w: .12, twist: -.18, taper: .62 },
    { x: .02, z: 0, h: 1.75, w: .16, twist: .42, taper: .3 },
    { x: -.24, z: .55, h: .58, w: .13, twist: -.3, taper: .75 },
    { x: .33, z: .7, h: .4, w: .15, twist: .2, taper: .85 },
  ];
  const N = 40, lerp = (a, b, t) => a + (b - a) * t;
  let W, H, S, cx, by, sky;
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    const phone = W < 760;
    S = phone ? Math.min(H * .22, W * .62) : Math.min(H * .43, W * .3);
    cx = phone ? W * .54 : W * .7; by = phone ? H * .54 : H * .84;
    sky = ctx.createRadialGradient(cx, by, 0, cx, by, S * 1.7);
    sky.addColorStop(0, 'rgba(112,58,196,.34)'); sky.addColorStop(1, 'rgba(112,58,196,0)');
  };
  const draw = t => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const spin = still ? .6 : t / 26000;
    for (const b of T) {
      const floors = Math.round(b.h * S / 6.5), bx = cx + b.x * S * 1.25, y0 = by + b.z * S * .16;
      for (let f = 0; f <= floors; f++) {
        const k = f / floors, r = b.w * S * lerp(1, b.taper, k * k) * (1 + .12 * Math.sin(k * 5 + b.x * 9));
        const a = spin * Math.sign(b.twist) + b.x * 7 + b.twist * k * Math.PI * 2, y = y0 - k * b.h * S;
        ctx.beginPath();
        for (let i = 0; i < N; i++) {
          const q = i / N * Math.PI * 2, c = Math.cos(q), s = Math.sin(q);
          const m = r / Math.pow(c ** 4 + (s / .62) ** 4, .25);           // rounded rectangle
          const X = m * Math.cos(q + a), Y = m * Math.sin(q + a) * .3;
          i ? ctx.lineTo(bx + X, y + Y) : ctx.moveTo(bx + X, y + Y);
        }
        ctx.closePath();
        ctx.fillStyle = '#0d0816'; ctx.fill();
        ctx.strokeStyle = `rgba(${lerp(110, 214, k) | 0},${lerp(62, 178, k) | 0},${lerp(200, 255, k) | 0},${lerp(.35, .95, k)})`;
        ctx.lineWidth = 1; ctx.stroke();
      }
    }
  };
  size();
  const ro = new ResizeObserver(() => { size(); if (still) draw(0); }); ro.observe(cv);
  const loop = t => { draw(t); if (!still) requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}

// Research: arrow keys move between projects, and each has its own link (#phantom-cities).
const tabs = [...document.querySelectorAll('[role=tab]')];
if (tabs.length) {
  const show = tab => tabs.forEach(x => {
    const on = x === tab;
    x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
    document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
  });
  const fromHash = () => { const x = tabs.find(x => '#' + x.dataset.slug === location.hash); if (x) show(x); };
  tabs.forEach((x, n) => {
    x.addEventListener('click', () => { show(x); history.replaceState(null, '', '#' + x.dataset.slug); });
    x.addEventListener('keydown', e => {
      const to = { ArrowDown: n + 1, ArrowRight: n + 1, ArrowUp: n - 1, ArrowLeft: n - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault(); const y = tabs[(to + tabs.length) % tabs.length]; y.click(); y.focus();
    });
  });
  addEventListener('hashchange', fromHash); fromHash();
}
}
