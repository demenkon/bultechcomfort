import { SITE, SEASON_TEXT, calcConfig } from './config.js';
import { compute, fmtBtu, fmtKw, fmtKw2 } from './calc.js';
import { initCursor, cursorToTop } from './cursor.js';
import { initConsent, allowMarketing } from './cookies.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
window.dataLayer = window.dataLayer || [];
const track = (event, data = {}) => window.dataLayer.push({ event, ...data });

/* ---------- контакты из конфига ---------- */
const telHref = 'tel:' + SITE.phoneIntl;
$$('[data-phone]').forEach((a) => { a.textContent = SITE.phone; a.href = telHref; });
$$('[data-phone-href]').forEach((a) => { a.href = telHref; });
$$('[data-phone-text]').forEach((b) => { b.textContent = SITE.phone; });
$$('a[href^="viber:"]').forEach((a) => { a.href = 'viber://chat?number=' + encodeURIComponent(SITE.viber); });
$$('[data-track]').forEach((a) => a.addEventListener('click', () => track(a.dataset.track, { source: a.dataset.source })));
$$('[data-year]').forEach((s) => (s.textContent = new Date().getFullYear()));

/* ---------- сезон: по дате + переключатель в hero ---------- */
const month = Number(new Intl.DateTimeFormat('en', { timeZone: SITE.timeZone, month: 'numeric' }).format(new Date()));
let air = null;
// Иллюстрация на hero: что делает климатик (значения — для примера, меняются с сезоном)
const TEMP = { winter: { out: -10, in: 24 }, summer: { out: 36, in: 22 } };
const tempOut = $('[data-temp-out]'), tempIn = $('[data-temp-in]');
const fmtT = (n) => (n < 0 ? '−' + Math.abs(n) : String(n));
function animateTemp(el, to) {
  const from = Number(el.dataset.v ?? to);
  el.dataset.v = to;
  if (reduceMotion() || from === to) { el.textContent = fmtT(to); return; }
  const t0 = performance.now(), dur = 700;
  const tick = (t) => { const k = Math.min(1, (t - t0) / dur); el.textContent = fmtT(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  setTimeout(() => (el.textContent = fmtT(to)), dur + 100);
}
function applySeason(s) {
  document.documentElement.dataset.season = s;
  animateTemp(tempOut, TEMP[s].out); animateTemp(tempIn, TEMP[s].in);
  $('[data-season-eyebrow]').textContent = SEASON_TEXT[s].eyebrow;
  $('[data-season-sub]').textContent = SEASON_TEXT[s].sub;
  $$('[data-season-btn]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.seasonBtn === s)));
  air?.setSeason(s);
}
applySeason(SITE.winterMonths.includes(month) ? 'winter' : 'summer');
$$('[data-season-btn]').forEach((b) => b.addEventListener('click', () => { applySeason(b.dataset.seasonBtn); track('season_toggle', { season: b.dataset.seasonBtn }); }));

/* ---------- hero: потоки воздуха (после загрузки, чтобы не мешать LCP) ---------- */
const hero = $('#start');
const startAir = () => matchMedia('(max-width: 599px)').matches ? null : import('./air.js').then((m) => { air = m.initAir($('[data-air]'), $('[data-ac]'), hero); air.setSeason(document.documentElement.dataset.season); });
if (document.readyState === 'complete') (window.requestIdleCallback || setTimeout)(startAir);
else addEventListener('load', () => (window.requestIdleCallback || setTimeout)(startAir), { once: true });

/* ---------- фон hero: фото «cover» над полосой фактов + климатик на чистой стене ----------
   Стена на фото — между картиной (правый край 33% ширины) и оливой (левый край 83%).
   На ≥1024 px фото прижато влево и при нужде чуть увеличено, чтобы климатик в своём размере
   поместился между текстом и оливой. Если и так не влезает — климатик немного уменьшается. */
const HERO_PHOTO = { w: 2000, h: 1116, wallL: 0.335, wallR: 0.825, posY: 0.4, gap: 32, maxZoom: 1.35, minAc: 300 };
const acUnit = $('.hero__unit'), heroFacts = $('.hero__facts'), heroImg = $('.hero__img');
const heroTextEls = [$('.hero__top'), $('#h1')].filter(Boolean);
function heroTextRight(top, bottom) {
  // правый край реальных строк текста, которые по высоте пересекаются с климатиком
  const hr = hero.getBoundingClientRect(); let right = 0;
  heroTextEls.forEach((el) => {
    const rg = document.createRange(); rg.selectNodeContents(el);
    [...rg.getClientRects()].forEach((r) => {
      const t = r.top - hr.top, btm = r.bottom - hr.top;
      if (r.width && btm > top && t < bottom) right = Math.max(right, r.right - hr.left);
    });
  });
  return right;
}
function fitHeroBg() {
  const fh = heroFacts?.offsetHeight || 0;
  hero.style.setProperty('--facts-h', fh + 'px');
  if (!acUnit || !heroImg) return;
  acUnit.style.right = ''; acUnit.style.width = '';
  if (!matchMedia('(min-width: 1024px)').matches) { heroImg.removeAttribute('style'); return; }
  const P = HERO_PHOTO, W = hero.clientWidth, H = hero.clientHeight - fh;
  let acW = acUnit.offsetWidth;
  const acR0 = acUnit.offsetLeft + acW, acTop = acUnit.offsetTop, acH = acUnit.offsetHeight;
  const minLeft = heroTextRight(acTop, acTop + acH) + P.gap;
  const cover = Math.max(W / P.w, H / P.h);
  // масштаб фото считаем с запасом под прежний размер климатика (он стал на 12% меньше и смещён вправо от текста)
  const need = (minLeft + acW / 0.88 + P.gap) / (P.wallR * P.w);
  const s = Math.min(Math.max(cover, need), cover * P.maxZoom);
  const dw = P.w * s, dh = P.h * s, oy = (H - dh) * P.posY;
  Object.assign(heroImg.style, { width: dw + 'px', height: dh + 'px', maxWidth: 'none', marginLeft: '0px', marginTop: oy + 'px' });
  const wallL = P.wallL * dw + P.gap, wallR = P.wallR * dw - P.gap;
  const left = Math.max(minLeft, wallL);
  const right = Math.min(acR0, wallR);
  if (right - left < acW) acW = Math.max(P.minAc, right - left);
  acUnit.style.width = acW + 'px';
  acUnit.style.right = W - right + 'px';
}
fitHeroBg();
document.fonts?.ready.then(fitHeroBg);
addEventListener('load', () => setTimeout(fitHeroBg, 300));
let fitRaf = 0;
addEventListener('resize', () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(fitHeroBg); });

/* ---------- рабочее время (Европа/София) ---------- */
function isWorkingNow() {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: SITE.timeZone, weekday: 'short', hour: 'numeric', hour12: false }).formatToParts(new Date());
  const wd = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[parts.find((p) => p.type === 'weekday').value];
  const h = Number(parts.find((p) => p.type === 'hour').value);
  return SITE.hours.days.includes(wd) && h >= SITE.hours.from && h < SITE.hours.to;
}
const working = isWorkingNow();
const whenText = working ? 'до 1 час' : 'в началото на следващия работен ден';
if (!working) {
  $$('[data-callback-line]').forEach((p) => (p.textContent = 'Ще ви се обадим в началото на следващия работен ден с 2–3 варианта във вашия бюджет. Без ангажимент.'));
  $$('[data-callback-short]').forEach((p) => (p.textContent = 'Обаждаме се в началото на следващия работен ден'));
  $$('[data-callback-main]').forEach((p) => (p.textContent = 'Обаждаме се в началото на следващия работен ден (ПН–ПТ: 9:00–18:00). Казваме ви точната цена преди покупка. Без изненади.'));
}

/* ---------- хедер ---------- */
const hdr = $('[data-hdr]');
let pastHero = false;
const burger = $('[data-burger]');
const mnav = $('#mnav');
const syncHdr = () => hdr.classList.toggle('is-solid', pastHero || burger.getAttribute('aria-expanded') === 'true');
const onScrollHdr = () => { const p = scrollY > hero.offsetHeight - 100; if (p !== pastHero) { pastHero = p; syncHdr(); } };
addEventListener('scroll', onScrollHdr, { passive: true });
onScrollHdr();
burger.addEventListener('click', () => {
  const open = burger.getAttribute('aria-expanded') !== 'true';
  burger.setAttribute('aria-expanded', String(open));
  mnav.hidden = !open;
  syncHdr();
});
mnav.addEventListener('click', (e) => { if (e.target.closest('a')) { burger.setAttribute('aria-expanded', 'false'); mnav.hidden = true; syncHdr(); } });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !mnav.hidden) { burger.click(); burger.focus(); } });

/* ---------- мобайл: нижняя панель ---------- */
const mbar = $('[data-mbar]');
mbar.hidden = false;
// панель появляется, когда hero ушёл с экрана, и дальше стоит на месте (без мигания у форм)
new IntersectionObserver(([e]) => mbar.classList.toggle('is-on', !e.isIntersecting), { threshold: 0.15 }).observe(hero);

/* ---------- появление блоков при скролле ---------- */
const revealIO = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  e.target.classList.add('is-in'); revealIO.unobserve(e.target);
  $$('[data-count]', e.target).forEach(countUp);
}), { rootMargin: '0px 0px -15% 0px' });
$$('[data-reveal]').forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 70}ms`; revealIO.observe(el); });

/* ---------- счётчики в плитках: стартуют вместе с проявлением плитки ---------- */
function countUp(el) {
  const to = Number(el.dataset.count);
  if (reduceMotion()) return;
  const dur = 1500, delay = 260;
  el.textContent = '0';
  setTimeout(() => {
    const t0 = performance.now();
    const tick = (t) => { const k = Math.min(1, (t - t0) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }, delay);
  setTimeout(() => (el.textContent = to), delay + dur + 200); // если вкладка в фоне
}

/* ---------- бегущие строки: дублируем для бесшовного цикла ---------- */
$$('.marquee__track').forEach((t) => {
  t.innerHTML += t.innerHTML;
  [...t.children].slice(t.children.length / 2).forEach((li) => li.setAttribute('aria-hidden', 'true'));
});

/* ---------- «Как става»: линия заполняется, шаги загораются ---------- */
const steps = $('[data-steps]');
const stepEls = $$('.step', steps);
function updSteps() {
  const mid = innerHeight * 0.55;
  stepEls.forEach((s) => {
    const r = s.getBoundingClientRect();
    const dot = s.firstElementChild.getBoundingClientRect();
    const c = dot.top + dot.height / 2;
    s.classList.toggle('is-on', c < mid);
    // линия под кругом заполняется до следующего круга
    const f = Math.min(1, Math.max(0, (mid - dot.bottom) / (r.bottom - dot.bottom)));
    s.style.setProperty('--f', f.toFixed(3));
  });
}
if (reduceMotion()) stepEls.forEach((s) => { s.classList.add('is-on'); s.style.setProperty('--f', 1); });
else {
  let ticking = false;
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { updSteps(); ticking = false; }); } }, { passive: true });
  updSteps();
}

/* ======================================================================
   ПОДБОР
   ====================================================================== */
const form = $('[data-calc]');
const order = ['room', 'sun', 'building'];
const state = { step: 0, S: null, roomId: null, sun: null, building: null, extras: [], budget: null };
const rooms = [];
let lastResult = null;

const qs = Object.fromEntries($$('[data-q]', form).map((el) => [el.dataset.q, el]));
const backBtn = $('[data-back]');
const stepNo = $('[data-step-no]');
const roomLabel = $('[data-room-label]');
const progress = $$('.quiz__progress li');
const resultEl = $('[data-result]');
const panel = $('[data-calc-panel]');

function showStep(i) {
  state.step = i;
  form.hidden = false; resultEl.hidden = true;
  Object.values(qs).forEach((el) => { el.hidden = true; el.classList.remove('is-active'); });
  const el = qs[order[i]];
  el.hidden = false;
  void el.offsetWidth; el.classList.add('is-active');
  backBtn.hidden = i === 0;
  stepNo.textContent = `Въпрос ${i + 1} от 3`;
  progress.forEach((li, k) => li.classList.toggle('is-on', k <= i));
  roomLabel.hidden = rooms.length === 0;
  roomLabel.textContent = `Стая ${rooms.length + 1}`;
}

function showResult() {
  form.hidden = true; resultEl.hidden = false;
  render();
  if (panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
}

function answer(name, value) {
  if (name === 'room') { const r = calcConfig.rooms.find((x) => x.id === value); state.S = r.S; state.roomId = value; }
  else state[name] = value;
  const next = order.indexOf(name) + 1;
  setTimeout(() => (next < 3 ? showStep(next) : showResult()), 200);
}

form.addEventListener('change', (e) => {
  const t = e.target;
  if (t.type === 'radio' && order.includes(t.name)) answer(t.name, t.value);
});
$$('input[name="extra"]').forEach((i) => i.addEventListener('change', () => { state.extras = $$('input[name="extra"]:checked').map((x) => x.value); render(); }));

$('[data-exact-go]').addEventListener('click', () => {
  const inp = $('#sqm');
  const v = parseFloat(String(inp.value).replace(',', '.'));
  if (!v || v < 5 || v > 150) { inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
  inp.removeAttribute('aria-invalid');
  $$('input[name="room"]', form).forEach((r) => (r.checked = false));
  state.S = v; state.roomId = 'exact';
  showStep(1);
});
$('#sqm').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('[data-exact-go]').click(); } });
backBtn.addEventListener('click', () => showStep(Math.max(0, state.step - 1)));
$('[data-edit]').addEventListener('click', () => showStep(0));

function resetRoom() {
  Object.assign(state, { S: null, roomId: null, sun: null, building: null, extras: [] });
  $$('input[type="radio"]', form).forEach((i) => (i.checked = false));
  $$('input[name="extra"]').forEach((i) => (i.checked = false));
  $('#sqm').value = '';
  showStep(0);
}

const btuEl = $('[data-btu]');
const rays = $$('[data-rays] .ray');
let btuShown = 0, btuTarget = 0, btuRaf = 0;
function animateBtu(to) {
  if (to === btuTarget && btuShown === to) return;
  btuTarget = to;
  cancelAnimationFrame(btuRaf);
  const from = btuShown;
  if (reduceMotion() || !from) { btuShown = to; btuEl.textContent = fmtBtu(to); return; }
  const t0 = performance.now(), dur = 600;
  const tick = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    btuShown = k < 1 ? Math.round((from + (to - from) * (1 - Math.pow(1 - k, 3))) / 100) * 100 : to;
    btuEl.textContent = fmtBtu(btuShown);
    if (k < 1) btuRaf = requestAnimationFrame(tick);
  };
  btuRaf = requestAnimationFrame(tick);
  setTimeout(() => { if (btuTarget === to && btuShown !== to) { cancelAnimationFrame(btuRaf); btuShown = to; btuEl.textContent = fmtBtu(to); } }, dur + 100);
}

function render() {
  if (state.S == null || !state.sun || !state.building) return;
  const r = compute(state, calcConfig);
  lastResult = r;
  $('[data-toobig]').hidden = !r.tooBig;
  $('[data-res-live]').hidden = r.tooBig;
  if (r.cls) {
    animateBtu(r.cls.btu);
    $('[data-kw]').textContent = fmtKw(r.cls.kw);
    $('[data-heat]').textContent = fmtKw(Math.ceil(r.qHeat * 10) / 10);
    $('[data-heat-line]').hidden = calcConfig.mode === 'cool';
  }
  const lit = Math.min(rays.length, 3 + r.classIndex + (r.tooBig ? 1 : 0));
  rays.forEach((p, i) => p.classList.toggle('is-lit', i < lit));
  track('calc_done', { btu: r.cls?.btu ?? 'oversize', qCool: r.qCool, qHeat: r.qHeat });
  persist();
}

function roomSummary(st, r) {
  const sun = calcConfig.sun.find((x) => x.id === st.sun).label;
  const bld = calcConfig.building.find((x) => x.id === st.building).label;
  const ex = st.extras.map((id) => calcConfig.extras.find((x) => x.id === id).label).join(', ');
  const res = r.tooBig ? '2 тела или канална система — оглед' : `${fmtBtu(r.cls.btu)} BTU (${fmtKw(r.cls.kw)} kW)`;
  return { text: `${st.S} м² · Слънце: ${sun} · ${bld}${ex ? ' · ' + ex : ''}`, result: `охл. ${fmtKw2(r.qCool)} kW · отопл. ${fmtKw2(r.qHeat)} kW → ${res}`, short: res };
}

$('[data-add-room]').addEventListener('click', () => {
  if (!lastResult) return;
  rooms.push(roomSummary(state, lastResult));
  const list = $('[data-rooms]');
  list.hidden = false;
  list.innerHTML = rooms.map((r, i) => `<li><b>Стая ${i + 1}:</b> ${r.text} → ${r.short}</li>`).join('');
  if (rooms.length >= calcConfig.maxRooms - 1) $('[data-add-room]').hidden = true;
  resetRoom();
  panel.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  persist();
});

$$('input[name="budget"]').forEach((i) => i.addEventListener('change', () => { state.budget = i.value; persist(); }));

function persist() { try { sessionStorage.setItem('btc-calc', JSON.stringify(calcPayload())); } catch {} }
function calcPayload() {
  const all = [...rooms];
  if (lastResult && state.sun && state.building) all.push(roomSummary(state, lastResult));
  if (!all.length) return null;
  const b = calcConfig.budgets.find((x) => x.id === state.budget);
  return { rooms: all, budget: b ? b.label : '—' };
}

/* ---------- услуги: одна открытая + фото за курсором + «Обадете ми се» ---------- */
const svcs = $$('details.svc');
/* плавные раскрывашки: высота анимируется, соседи из той же группы закрываются тоже плавно */
const ACC_EASE = 'cubic-bezier(0.4, 0, 0.2, 1)';
$$('details.svc, .faq__list details, details.disclose').forEach((d) => {
  const sum = $(':scope > summary', d);
  if (d.name) { d.dataset.group = d.name; d.removeAttribute('name'); }
  d.classList.toggle('is-open', d.open);
  let anim = null;
  const chrome = () => { const cs = getComputedStyle(d); return parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth) + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom); };
  const run = (from, to, openAtEnd) => {
    anim?.cancel();
    d.style.overflow = 'hidden';
    const dur = Math.min(650, 340 + Math.abs(to - from) * 0.3);
    if (Math.abs(to - from) < 2) { d.open = openAtEnd; d.style.overflow = ''; return; }
    anim = d.animate({ height: [from + 'px', to + 'px'] }, { duration: dur, easing: ACC_EASE });
    anim.onfinish = () => { anim = null; d.open = openAtEnd; d.style.overflow = ''; };
  };
  d._close = () => {
    if (!d.open) return;
    const from = d.offsetHeight;
    anim?.cancel();
    d.classList.remove('is-open');
    if (reduceMotion()) { d.open = false; return; }
    run(from, sum.offsetHeight + chrome(), false);
  };
  d._open = () => {
    if (d.dataset.group) $$(`details[data-group="${d.dataset.group}"]`).forEach((o) => { if (o !== d) o._close?.(); });
    const from = d.offsetHeight;
    anim?.cancel();
    d.classList.add('is-open');
    if (reduceMotion()) { d.open = true; return; }
    d.open = true;
    const to = d.offsetHeight;          // естественная высота открытого блока
    run(from, to, true);
  };
  sum.addEventListener('click', (e) => {
    e.preventDefault();
    (d.classList.contains('is-open') ? d._close : d._open)();
  });
});

const flt = $('[data-svc-float]');
const svcSec = $('#uslugi');
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reduceMotion()) {
  let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0, on = false;
  const loop = () => { cx += (tx - cx) * 0.16; cy += (ty - cy) * 0.16; flt.style.setProperty('--x', cx + 'px'); flt.style.setProperty('--y', cy + 'px'); if (on) raf = requestAnimationFrame(loop); };
  svcs.forEach((d) => {
    const s = $('summary', d);
    s.addEventListener('pointerenter', () => { if (d.open) return; $$('[data-k]', flt).forEach((i) => i.classList.toggle('is-cur', i.dataset.k === d.dataset.img)); flt.classList.add('is-on'); if (!on) { on = true; raf = requestAnimationFrame(loop); } });
    s.addEventListener('pointerleave', () => { flt.classList.remove('is-on'); on = false; cancelAnimationFrame(raf); });
    s.addEventListener('click', () => flt.classList.remove('is-on'));
  });
  svcSec.addEventListener('pointermove', (e) => {
    const r = svcSec.getBoundingClientRect();
    tx = e.clientX - r.left + 28; ty = e.clientY - r.top - 120;
    if (!on) { cx = tx; cy = ty; }
  }, { passive: true });
}

const NEED_MAP = { install: 'install', service: 'service', repair: 'repair', other: 'other' };
$$('[data-need]').forEach((a) => a.addEventListener('click', () => {
  const r = $(`input[name="need"][value="${NEED_MAP[a.dataset.need]}"]`);
  if (r) r.checked = true;
  if (a.dataset.comment) { $('[data-comment-box]').open = true; $('#m-comment').value = a.dataset.comment; }
  $('form[data-form="main"]').dataset.source = a.dataset.source;
  setTimeout(() => $('#m-name').focus({ preventScroll: true }), 700);
}));

/* ---------- соцсети: стрелки + прогресс ---------- */
const reels = $('[data-reels]');
const prev = $('[data-reels-prev]'), next = $('[data-reels-next]'), bar = $('[data-reels-bar]');
const stepW = () => (reels.firstElementChild?.getBoundingClientRect().width || 300) + parseFloat(getComputedStyle(reels).columnGap || 16);
function syncReels() {
  const max = reels.scrollWidth - reels.clientWidth;
  prev.disabled = reels.scrollLeft <= 2;
  next.disabled = reels.scrollLeft >= max - 2;
  const vis = reels.clientWidth / reels.scrollWidth;
  bar.style.setProperty('--p', Math.min(1, vis + (max > 0 ? (reels.scrollLeft / max) * (1 - vis) : 1)).toFixed(3));
}
prev.addEventListener('click', () => reels.scrollBy({ left: -stepW(), behavior: reduceMotion() ? 'auto' : 'smooth' }));
next.addEventListener('click', () => reels.scrollBy({ left: stepW(), behavior: reduceMotion() ? 'auto' : 'smooth' }));
reels.addEventListener('scroll', () => requestAnimationFrame(syncReels), { passive: true });
addEventListener('resize', syncReels);
syncReels();
// клики внутри плеера TikTok (iframe) не отслеживаются — это чужой домен

/* TikTok: плеер грузится только с согласием на «Маркетинг».
   Без согласия — заглушка со ссылкой на это видео в TikTok и кнопкой «Покажи видеата». */
const ttGate = (src) => {
  const id = (src.match(/player\/v1\/(\d+)/) || [])[1];
  const href = id ? `${SITE.social.tiktok}/video/${id}` : SITE.social.tiktok;
  const g = document.createElement('div');
  g.className = 'reel__gate';
  g.innerHTML = `<svg class="i" aria-hidden="true"><use href="#i-play"/></svg>
    <p class="reel__gate-h">Видеото е в TikTok</p>
    <p class="reel__gate-t">За да го гледате тук, разрешете бисквитките на TikTok.</p>
    <button class="btn btn--primary btn--sm" type="button" data-tt-allow>Покажи видеата</button>
    <a class="reel__gate-link" href="${href}" target="_blank" rel="noopener">Гледайте в TikTok</a>`;
  return g;
};
function syncTikTok(allowed) {
  $$('.reel--tt').forEach((box) => {
    const f = box.querySelector('iframe[data-src]');
    if (!f) return;
    const gate = box.querySelector('.reel__gate');
    if (allowed) {
      if (gate) gate.remove();
      if (!f.getAttribute('src')) f.setAttribute('src', f.dataset.src);
    } else {
      if (f.getAttribute('src')) { const c = f.cloneNode(); c.removeAttribute('src'); f.replaceWith(c); }
      if (!gate) box.append(ttGate(f.dataset.src));
    }
  });
}
syncTikTok(!!(window.btcConsent && window.btcConsent.marketing));
document.addEventListener('btc:consent', (e) => syncTikTok(!!e.detail.marketing));
reels.addEventListener('click', (e) => { if (e.target.closest('[data-tt-allow]')) allowMarketing(); });

/* ---------- формы ---------- */
const BG_PHONE = /^(?:\+?359|0)?8[789]\d{7}$|^(?:\+?359|0)[2-9]\d{6,8}$/;
const normPhone = (v) => v.replace(/[\s\-().]/g, '');
const startedAt = Date.now();
const NEED_LABEL = {
  'ac-install': 'Климатик с монтаж', 'ac-only': 'Само климатик, без монтаж', install: 'Монтаж на мой климатик',
  service: 'Профилактика', repair: 'Ремонт', other: 'Друго',
};

$$('form[data-form]').forEach((f) => f.addEventListener('submit', async (e) => {
  e.preventDefault();
  const status = $('.form__status', f);
  clearFormError(f, $('button[type="submit"]', f));
  const tel = $('input[type="tel"]', f);
  const err = $('#' + tel.getAttribute('aria-describedby'));
  const ok = BG_PHONE.test(normPhone(tel.value));
  tel.setAttribute('aria-invalid', String(!ok));
  err.hidden = ok;
  if (!ok) { tel.focus(); return; }
  const consent = $('input[name="consent"]', f);
  if (!consent.checked) { consent.focus(); status.classList.add('is-error'); status.textContent = 'Моля, потвърдете, че приемате политиката за поверителност.'; return; }
  if ($('.hp', f).value || Date.now() - startedAt < 3000) return;

  const fd = new FormData(f);
  const name = (fd.get('name') || '').toString().trim();
  const kind = f.dataset.form;
  const need = kind === 'main' ? NEED_LABEL[fd.get('need')] : 'Климатик';
  const params = new URLSearchParams(location.search);
  const payload = {
    subject: kind === 'main' ? `Нова заявка — ${need.toLowerCase()}` : 'Нова заявка — климатик',
    name, phone: tel.value.trim(), need, comment: fd.get('comment') || '',
    calc: calcPayload(), source: f.dataset.source, button: $('button[type="submit"]', f).textContent.trim(),
    time: new Date().toISOString(),
    utm: Object.fromEntries([...params].filter(([k]) => k.startsWith('utm_'))),
  };
  payload.text = managerText(payload);

  const btn = $('button[type="submit"]', f);
  btn.disabled = true;
  try {
    await sendLead(payload);
    track('form_submit', { source: payload.source });
    try { sessionStorage.setItem('btc-lead', JSON.stringify({ name, when: whenText })); } catch {}
    location.href = 'blagodarim.html';
  } catch (err) {
    showFormError(f, btn, err && err.reason);
    btn.disabled = false;
  }
}));

$$('input[type="tel"]').forEach((i) => i.addEventListener('input', () => {
  if (i.getAttribute('aria-invalid') === 'true' && BG_PHONE.test(normPhone(i.value))) {
    i.setAttribute('aria-invalid', 'false'); $('#' + i.getAttribute('aria-describedby')).hidden = true;
  }
}));

/* Отправка заявки: свой скрипт → Web3Forms → FormSubmit. Первый, кто ответил «ок», — заявка ушла. */
const postJSON = async (url, body) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok && data.ok !== false && String(data.success) !== 'false', status: res.status, error: data.error };
  } catch (e) { return { ok: false, status: 0, error: e.name === 'AbortError' ? 'timeout' : 'network' }; } finally { clearTimeout(timer); }
};
async function sendLead(p) {
  const F = SITE.forms || {};
  const fields = { 'Име': p.name || '—', 'Телефон': p.phone, 'Услуга': p.need, 'Коментар': p.comment || '—', 'Заявка (подробно)': p.text };
  const tries = [];
  if (F.php) tries.push(() => postJSON(F.php, {
    subject: p.subject, name: p.name, phone: p.phone, need: p.need, comment: p.comment, text: p.text, source: p.source, website: '',
  }));
  if (F.web3formsKey) tries.push(() => postJSON('https://api.web3forms.com/submit', {
    access_key: F.web3formsKey, subject: `${p.subject} — ${p.phone}`, from_name: 'Сайт BulTechComfort', botcheck: false, ...fields,
  }));
  if (F.formsubmit) tries.push(() => postJSON(F.formsubmit, {
    _subject: `${p.subject} — ${p.phone}`, _template: 'table', _captcha: 'false', ...fields,
  }));
  if (!tries.length) { console.info('[demo] адрес для заявок не задан:\n' + p.text); return; }
  const results = [];
  for (const t of tries) { const r = await t(); if (r.ok) return; results.push(r); }
  const e = new Error('send failed');
  e.reason = navigator.onLine === false ? 'offline'
    : results.some((r) => r.status === 429 || r.error === 'rate') ? 'rate'
    : results[0] && results[0].error === 'timeout' ? 'timeout'
    : 'server';
  throw e;
}

/* Ошибка отправки: кнопка → «Опитайте отново», под ней — причина и прямые контакты */
const FORM_ERR = {
  offline: 'Изглежда няма връзка с интернет. Проверете връзката и опитайте отново.',
  rate: 'Изпратихте няколко заявки за кратко време. Опитайте отново след 10 минути или се свържете с нас директно.',
  timeout: 'Сървърът не отговори навреме. Опитайте отново след минута или се свържете с нас директно.',
  server: 'Временен проблем от наша страна. Опитайте отново след малко или се свържете с нас директно — ще отговорим веднага.',
};
function showFormError(f, btn, reason) {
  const status = $('.form__status', f);
  if (!btn.dataset.label) btn.dataset.label = btn.textContent.trim();
  btn.textContent = 'Опитайте отново';
  const tel = 'tel:' + SITE.phoneIntl.replace(/[^\d+]/g, '');
  const viber = 'viber://chat?number=' + encodeURIComponent(SITE.viber);
  status.classList.add('is-error', 'is-box');
  status.setAttribute('role', 'alert');
  status.innerHTML = `<p class="form__err-title"><svg class="i" aria-hidden="true"><use href="#i-alert"/></svg>Заявката не беше изпратена</p>
    <p class="form__err-text">${FORM_ERR[reason] || FORM_ERR.server}</p>
    <div class="form__err-act">
      <a class="btn btn--primary btn--sm" href="${tel}" data-track="click_call" data-source="form-error"><svg class="i" aria-hidden="true"><use href="#i-phone"/></svg>${SITE.phone}</a>
      <a class="btn btn--viber btn--sm" href="${viber}" data-track="click_viber" data-source="form-error"><svg class="i" aria-hidden="true"><use href="#i-viber"/></svg>Viber</a>
    </div>`;
  status.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
}
function clearFormError(f, btn) {
  const status = $('.form__status', f);
  status.classList.remove('is-error', 'is-box');
  status.setAttribute('role', 'status');
  status.textContent = '';
  if (btn.dataset.label) btn.textContent = btn.dataset.label;
}

function managerText(p) {
  const lines = [p.subject, `Име: ${p.name || '—'} · Тел.: ${p.phone}`];
  if (p.calc) {
    p.calc.rooms.forEach((r, i) => lines.push(`Помещение ${i + 1}: ${r.text}`, `  Резултат: ${r.result}`));
    lines.push(`Бюджет: ${p.calc.budget}`);
  }
  lines.push(`Услуга: ${p.need}`);
  if (p.comment) lines.push(`Коментар: ${p.comment}`);
  lines.push(`Източник: ${p.source} · бутон «${p.button}» · ${new Date(p.time).toLocaleString('bg-BG', { timeZone: SITE.timeZone })}${Object.keys(p.utm).length ? ' · ' + new URLSearchParams(p.utm) : ''}`);
  return lines.join('\n');
}

showStep(0);

/* ---------- прелоадер (один раз за сессию) ---------- */
const root = document.documentElement;
const pl = $('[data-pl]');
const reveal = () => root.classList.add('is-ready');
if (!pl || root.classList.contains('pl-skip')) { pl?.remove(); reveal(); }
else {
  root.classList.add('pl-on');
  const bar = $('[data-pl-bar]');
  const t0 = performance.now(), MIN = 1700, MAX = 4000;
  const tasks = [document.fonts?.ready || Promise.resolve(), ...$$('.hero img').map((i) => (i.complete ? Promise.resolve() : new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); })))];
  let done = 0;
  const setP = (v) => bar.style.setProperty('--p', Math.max(0.04, Math.min(1, v)).toFixed(3));
  tasks.forEach((t) => t.then(() => { done += 1; setP(0.15 + (done / tasks.length) * 0.75); }));
  const finish = () => {
    if (pl.classList.contains('is-out')) return;
    setP(1);
    setTimeout(() => {
      pl.classList.add('is-out');
      root.classList.remove('pl-on');
      reveal();
      try { sessionStorage.setItem('btc-pl', '1'); } catch (e) {}
      setTimeout(() => pl.remove(), 1000);
    }, 450);
  };
  Promise.all(tasks).then(() => setTimeout(finish, Math.max(0, MIN - (performance.now() - t0))));
  setTimeout(finish, MAX);
}

/* ---------- курсор: одна точка (только мышь) ---------- */
initCursor('.hero, .cta-band, .ftr, .contact__card, .tile--a, .tile--b, .tile--c, .svc-float, .btn--primary, .btn--dark, .btn--ghost:hover, .cbtn--viber, .cbtn__ico, .season__btn[aria-pressed="true"], .svc.is-open .svc__ico, .step.is-on .step__dot, .pl, .hdr:not(.is-solid) .hdr__bar, .mbar__btn, .fab__btn, .pp, .chip:has(input:checked), .card:has(input:checked) .card__ill');

/* ---------- политика за поверителност: поп-ап ---------- */
const pp = $('#poveritelnost');
if (pp) {
  let lastFocus = null;
  const openPP = (section) => {
    if (pp.open) return;
    lastFocus = document.activeElement;
    pp.classList.remove('is-closing');
    pp.showModal();
    cursorToTop();
    root.classList.add('pp-open');
    const body = $('.pp__body', pp), target = section ? $('#pp-' + section, pp) : null;
    body.scrollTop = target ? target.offsetTop - body.offsetTop - 16 : 0;
    $('.pp__body', pp).focus({ preventScroll: true });
    track('privacy_open');
  };
  const closePP = () => {
    if (!pp.open || pp.classList.contains('is-closing')) return;
    if (reduceMotion()) { pp.close(); return; }
    pp.classList.add('is-closing');
    setTimeout(() => { pp.classList.remove('is-closing'); pp.close(); }, 240);
  };
  pp.addEventListener('close', () => { root.classList.remove('pp-open'); if (location.hash === '#poveritelnost') history.replaceState(null, '', location.pathname + location.search); lastFocus?.focus?.({ preventScroll: true }); });
  pp.addEventListener('cancel', (e) => { e.preventDefault(); closePP(); });      // Esc — с анимацией
  pp.addEventListener('click', (e) => {                                          // клик по затемнению
    if (e.target !== pp) return;
    const r = pp.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closePP();
  });
  $$('[data-pp-close]', pp).forEach((b) => b.addEventListener('click', closePP));
  document.addEventListener('click', (e) => { const a = e.target.closest('[data-pp]'); if (!a) return; e.preventDefault(); openPP(a.dataset.pp); });
  if (location.hash === '#poveritelnost') openPP();
}

/* ---------- согласие на бисквитки ---------- */
initConsent();
