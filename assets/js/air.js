// Hero: потоки воздуха из кондиционера. Canvas 2D, без библиотек.
// Зима — тёплые потоки, лето — холодные. Курсор/палец раздвигает поток.
// Пауза вне экрана и в фоне; при prefers-reduced-motion не запускается.

const PALETTE = {
  winter: [[255, 140, 60], [240, 108, 48], [255, 184, 112]],
  summer: [[40, 172, 232], [11, 140, 200], [125, 212, 246]],
};

export function initAir(canvas, emitterEl, hero) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return { setSeason() {} };
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  const small = matchMedia('(max-width: 767px)').matches;
  const MAX = small ? 120 : 260;
  let W = 0, H = 0, em = { x: 0, y: 0, w: 0 };
  let season = document.documentElement.dataset.season || 'winter';
  let running = false, raf = 0, t = 0;
  const ps = [];
  const ptr = { x: -9999, y: -9999, active: false };

  function measure() {
    const r = hero.getBoundingClientRect();
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const e = emitterEl.getBoundingClientRect();
    em = { x: e.left - r.left, y: e.bottom - r.top - e.height * 0.18, w: e.width };
  }

  function spawn() {
    const c = PALETTE[season][(Math.random() * 3) | 0];
    const life = 220 + Math.random() * 200;
    const u = Math.random();
    ps.push({
      x: em.x + em.w * (0.06 + u * 0.88),
      y: em.y + Math.random() * 4,
      u,                       // позиция по ширине жалюзи → своя струя веера
      vx: 0, vy: 0,
      life, max: life, c, w: 1 + Math.random() * 1.6,
      sp: 1.6 + Math.random() * 1.2,
    });
  }

  // Плавное поле течения: веер вниз-влево от жалюзи + медленная волна
  function flowAngle(p) {
    const base = Math.PI * (0.8 - p.u * 0.3);                // веер: левый край жалюзи → влево (144°), правый → вниз (90°)
    const wave = Math.sin(p.x * 0.0045 + t * 0.012) * 0.22 + Math.cos(p.y * 0.006 - t * 0.009) * 0.16;
    return base + wave;
  }

  function step() {
    t += 1;
    // кадр чистый: каждая частица — короткий «огонёк» с хвостом, следов на фото не остаётся
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';

    for (let i = 0; i < 3 && ps.length < MAX; i++) spawn();

    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      const a0 = flowAngle(p);
      // скорость тянется к полю (инерция → плавные дуги)
      p.vx += (Math.cos(a0) * p.sp - p.vx) * 0.08;
      p.vy += (Math.sin(a0) * p.sp - p.vy) * 0.08;
      // курсор раздвигает воздух
      if (ptr.active) {
        const dx = p.x - ptr.x, dy = p.y - ptr.y;
        const d2 = dx * dx + dy * dy, R = 160;
        if (d2 < R * R) {
          const d = Math.sqrt(d2) || 1, f = ((R - d) / R) * 1.1;
          p.vx += (dx / d) * f; p.vy += (dy / d) * f;
        }
      }
      p.x += p.vx; p.y += p.vy;
      p.life -= 1;
      const k = p.life / p.max;
      const a = Math.min(1, (1 - k) * 8) * k * 0.85;
      ctx.strokeStyle = `rgba(${p.c[0]},${p.c[1]},${p.c[2]},${a})`;
      ctx.lineWidth = p.w;
      ctx.beginPath(); ctx.moveTo(p.x - p.vx * 9, p.y - p.vy * 9); ctx.lineTo(p.x, p.y); ctx.stroke();
      if (p.life <= 0 || p.x < -40 || p.y > H + 40) ps.splice(i, 1);
    }
    raf = requestAnimationFrame(step);
  }

  const start = () => { if (!running && !document.hidden) { running = true; raf = requestAnimationFrame(step); } };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(hero);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : visible && start()));

  const setPtr = (x, y) => { const r = hero.getBoundingClientRect(); ptr.x = x - r.left; ptr.y = y - r.top; ptr.active = true; };
  hero.addEventListener('pointermove', (e) => setPtr(e.clientX, e.clientY), { passive: true });
  hero.addEventListener('pointerleave', () => (ptr.active = false));
  hero.addEventListener('touchend', () => (ptr.active = false), { passive: true });

  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(measure, 150); });
  measure();
  setTimeout(measure, 1600); // после появления климатика
  start();

  return {
    setSeason(s) { season = s; },
  };
}
