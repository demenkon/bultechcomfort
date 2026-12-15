// Подбор климатика по площади комнаты. Чистые функции — без DOM.
// Таблица порогов — в config.js → calcConfig.classes (maxS, м²).
// Ответы про солнце, здание и «Нещо друго?» на мощность не влияют: они уходят в заявку.

/**
 * @param {{S:number}} a
 * @param {object} cfg calcConfig
 */
export function compute(a, cfg) {
  const cls = cfg.classes.find((c) => a.S <= c.maxS) || null;
  const tooBig = !cls;
  const classIndex = cls ? cfg.classes.indexOf(cls) : cfg.classes.length;
  return { cls, classIndex, tooBig };
}

// «9 000», «12 000» — с неразрывным пробелом (bg-BG не делит 4-значные числа)
export const fmtBtu = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export const fmtKw = (n) => n.toFixed(1).replace('.', ',');
export const fmtKw2 = (n) => n.toFixed(2).replace('.', ',');
