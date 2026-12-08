/* Курсор: одна точка (только мышь). По умолчанию голубая; над тёмным (dark) — белая;
   над кликабельным — увеличивается; над полями ввода — скрыта (остаётся текстовый курсор). */
let topDot = null;
/* поднять точку над только что открытым модальным окном (верхний слой — порядок открытия) */
export function cursorToTop() {
  if (!topDot) return;
  try { topDot.hidePopover(); topDot.showPopover(); } catch (e) {}
}

export function initCursor(dark, light = '.btn--outline-light:hover, :is(.hero, .e404) .btn--primary:hover, .pp > *') {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const dot = document.createElement('div');
  dot.className = 'cur is-off';
  dot.innerHTML = '<i></i>';
  document.body.append(dot);
  // точка живёт в «верхнем слое» (popover), поэтому видна поверх модальных окон <dialog>
  if (typeof dot.showPopover === 'function') { dot.popover = 'manual'; try { dot.showPopover(); topDot = dot; } catch (e) {} }
  document.documentElement.classList.add('has-cur');
  const HOT = 'a, button, summary, label, [role="button"], .card, .chip';
  // над полями ввода и встроенными плеерами (iframe) точку прячем: внутри iframe события мыши до страницы не доходят
  const TEXT = 'input:not([type="checkbox"]):not([type="radio"]), textarea, select, iframe';
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    dot.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    const t = e.target.closest ? e.target : null;
    const text = !!t?.closest(TEXT);
    // белая кнопка на тёмном (например, обводка на hover) — точка снова голубая
    const onLight = !!t?.closest(light);
    dot.classList.toggle('is-dark', !onLight && !!t?.closest(dark));
    dot.classList.toggle('is-hot', !!t?.closest(HOT) && !text);
    dot.classList.toggle('is-off', text);
  }, { passive: true });
  document.addEventListener('mouseleave', () => dot.classList.add('is-off'));
  addEventListener('pointerdown', () => dot.classList.add('is-down'));
  addEventListener('pointerup', () => dot.classList.remove('is-down'));
}
