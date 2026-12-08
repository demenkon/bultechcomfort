// Формула подбора (ТЗ 4.4). Чистые функции — без DOM.

/**
 * @param {{S:number, sun:string, building:string, extras:string[]}} a
 * @param {object} cfg calcConfig
 */
export function compute(a, cfg) {
  const sun = cfg.sun.find((x) => x.id === a.sun);
  const bld = cfg.building.find((x) => x.id === a.building);
  const ex = new Set(a.extras || []);
  const pick = (id, key, def) => (ex.has(id) ? cfg.extras.find((x) => x.id === id)[key] : def);

  const h = pick('ceiling', 'h', cfg.h);
  const Kst = pick('corner', 'Kst', 1);
  const Ket = pick('top', 'Ket', 1);
  const Qglass = pick('windows', 'Qglass', 0);
  const Kglass = pick('windows', 'Kglass', 1);
  const Qkitchen = pick('kitchen', 'Qkitchen', 0);

  const qCool =
    ((a.S * h * sun.q) / 1000 + Qglass + cfg.people + cfg.appliances + Qkitchen) * Kst * Ket * bld.Kiz;
  const qHeat = ((a.S * h * bld.G * cfg.dT) / 1000) * Kst * Ket * Kglass;

  const Q = cfg.mode === 'cool' ? qCool : Math.max(qCool, qHeat);
  const tooBig = Q > cfg.maxSingle;
  const cls = tooBig ? null : cfg.classes.find((c) => c.kw >= cfg.tolerance * Q) || null;
  const classIndex = cls ? cfg.classes.indexOf(cls) : cfg.classes.length;

  return {
    qCool: round2(qCool),
    qHeat: round2(qHeat),
    Q: round2(Q),
    cls,
    classIndex,
    tooBig,
  };
}

const round2 = (n) => Math.round(n * 100) / 100;

// «9 000», «12 000» — с неразрывным пробелом (bg-BG не делит 4-значные числа)
export const fmtBtu = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export const fmtKw = (n) => n.toFixed(1).replace('.', ',');
export const fmtKw2 = (n) => n.toFixed(2).replace('.', ',');
