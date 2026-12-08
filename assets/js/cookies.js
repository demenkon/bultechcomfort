/* Согласие на бисквитки (в духе Complianz): карточка слева внизу при первом визите,
   после выбора — маленький язычок «Бисквитки» у нижнего края, чтобы снова открыть настройки.
   Категории: необходимые (всегда), статистика, маркетинг. Выбор хранится 12 месяцев.
   Наружу: window.btcConsent = { stats, marketing }, событие 'btc:consent', Google Consent Mode v2,
   allowMarketing() — для кнопки «Покажи видеата» у роликов TikTok. */
const KEY = 'btc-consent';
let decideRef = null;
const TTL = 365 * 24 * 60 * 60 * 1000;

function read() {
  try {
    const c = JSON.parse(localStorage.getItem(KEY));
    if (c && c.v === 1 && Date.now() - c.ts < TTL) return c;
  } catch (e) {}
  return null;
}

function apply(c) {
  window.btcConsent = { stats: !!c.stats, marketing: !!c.marketing };
  const g = (v) => (v ? 'granted' : 'denied');
  if (typeof window.gtag === 'function') {
    window.gtag('consent', 'update', { analytics_storage: g(c.stats), ad_storage: g(c.marketing), ad_user_data: g(c.marketing), ad_personalization: g(c.marketing) });
  }
  (window.dataLayer = window.dataLayer || []).push({ event: 'consent_update', consent_stats: !!c.stats, consent_marketing: !!c.marketing });
  document.dispatchEvent(new CustomEvent('btc:consent', { detail: window.btcConsent }));
}

export function initConsent() {
  const box = document.querySelector('[data-cc]');
  if (!box) return;
  const card = box.querySelector('[data-cc-card]');
  const tab = box.querySelector('[data-cc-tab]');
  const prefs = box.querySelector('[data-cc-prefs]');
  const more = box.querySelector('[data-cc-more]');
  const save = box.querySelector('[data-cc-save]');
  const cats = [...box.querySelectorAll('[data-cc-cat]')];
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  const setToggles = (c) => cats.forEach((i) => (i.checked = !!(c && c[i.dataset.ccCat])));
  const showTab = () => { tab.hidden = false; requestAnimationFrame(() => tab.classList.add('is-on')); };
  const hideTab = () => { tab.classList.remove('is-on'); tab.hidden = true; };

  const open = (withPrefs = false) => {
    hideTab();
    setToggles(read());
    prefs.hidden = !withPrefs; more.setAttribute('aria-expanded', String(withPrefs)); save.hidden = !withPrefs;
    card.hidden = false;
    requestAnimationFrame(() => card.classList.add('is-on'));
  };
  const close = () => {
    card.classList.remove('is-on');
    setTimeout(() => { card.hidden = true; showTab(); }, reduce() ? 0 : 320);
  };
  const decide = (stats, marketing) => {
    const c = { v: 1, ts: Date.now(), stats, marketing };
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {}
    apply(c);
    close();
  };
  decideRef = decide;

  box.querySelector('[data-cc-accept]').addEventListener('click', () => decide(true, true));
  box.querySelector('[data-cc-reject]').addEventListener('click', () => decide(false, false));
  save.addEventListener('click', () => decide(...['stats', 'marketing'].map((k) => cats.find((i) => i.dataset.ccCat === k)?.checked || false)));
  more.addEventListener('click', () => {
    const on = prefs.hidden;
    prefs.hidden = !on; save.hidden = !on; more.setAttribute('aria-expanded', String(on));
  });
  tab.addEventListener('click', () => open(true));
  card.addEventListener('keydown', (e) => { if (e.key === 'Escape' && read()) close(); });

  const saved = read();
  if (saved) { apply(saved); showTab(); }
  else {
    // первый визит: показываем после появления сайта (прелоадер), без затемнения страницы
    const show = () => setTimeout(() => open(false), 900);
    if (document.documentElement.classList.contains('is-ready')) show();
    else new MutationObserver((m, o) => { if (document.documentElement.classList.contains('is-ready')) { o.disconnect(); show(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }
}

/* Разрешить «Маркетинг» (кнопка «Покажи видеата» у роликов TikTok); статистика остаётся как была. */
export function allowMarketing() {
  const c = read();
  if (decideRef) decideRef(!!(c && c.stats), true);
}
