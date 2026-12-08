// BulTechComfort — единый конфиг: контакты, сезон, прайс, подбор.
// Всё, что заказчик меняет без правки вёрстки, живёт здесь.

export const SITE = {
  phone: '+359878787991',
  phoneIntl: '+359878787991',
  viber: '+359878787991',
  // Куда уходят заявки (все на bultechcomfort@gmail.com). Пробуем по порядку, пока один не примет.
  forms: {
    php: 'https://bultechcomfort.eu/form/send.php',                // свой скрипт на хостинге → Gmail
    web3formsKey: '',                                              // запасной: ключ Web3Forms (пусто = пропускаем)
    formsubmit: 'https://formsubmit.co/ajax/bultechcomfort@gmail.com', // последний запасной
  },
  timeZone: 'Europe/Sofia',
  hours: { days: [1, 2, 3, 4, 5], from: 9, to: 18 }, // ПН–ПТ 9:00–18:00
  social: {
    tiktok: 'https://www.tiktok.com/@bultechcomfort',
    facebook: 'https://www.facebook.com/profile.php?id=100010390771411',
    instagram: '',                // пусто = кнопку не показываем
  },
  // Сезон первого экрана: месяцы 1–12
  winterMonths: [10, 11, 12, 1, 2, 3],
};

export const SEASON_TEXT = {
  winter: {
    eyebrow: 'Топло вкъщи тази зима',
    sub: 'Отговорете на 3 лесни въпроса — ще ви кажем кой климатик ще стопли стаята ви през зимата и ще ви предложим варианти във вашия бюджет.',
  },
  summer: {
    eyebrow: 'Прохлада вкъщи това лято',
    sub: 'Отговорете на 3 лесни въпроса — ще ви кажем кой климатик ще охлади стаята ви през лятото и ще ви предложим варианти във вашия бюджет.',
  },
};

// Подбор: коэффициенты, классы, бюджеты (ТЗ 4.2–4.4)
export const calcConfig = {
  h: 2.6,              // высота потолка по умолчанию, м
  hHigh: 3.0,          // «Висок таван»
  people: 0.2,         // 2 человека × 0,1 kW
  appliances: 0.2,     // техника, kW
  dT: 33,              // 21 − (−12)
  tolerance: 0.95,     // класс ≥ 0,95 × Q
  maxSingle: 7.4,      // выше — 2 тела или канальная
  kwPerKbtu: 0.293,
  mode: 'both',        // 'both' | 'cool'

  rooms: [
    { id: 'xs', label: 'Малка спалня', hint: '~12 м²', S: 12 },
    { id: 'm',  label: 'Средна стая',  hint: '~20 м²', S: 20 },
    { id: 'l',  label: 'Голям хол',    hint: '~30 м²', S: 30 },
    { id: 'xl', label: 'Много голяма', hint: '~45 м²', S: 45 },
  ],
  sun: [
    { id: 'low',  label: 'Почти не',              q: 30 },
    { id: 'part', label: 'Само сутрин или вечер', q: 35 },
    { id: 'all',  label: 'Цял ден',               q: 40 },
    { id: 'na',   label: 'Не знам',               q: 35 },
  ],
  building: [
    { id: 'new', label: 'Нова сграда',                          Kiz: 0.9, G: 0.6 },
    { id: 'ins', label: 'Стара, но с изолация',                 Kiz: 1.0, G: 0.9 },
    { id: 'old', label: 'Стара панелка или тухла без изолация', Kiz: 1.1, G: 1.4 },
    { id: 'na',  label: 'Не знам',                              Kiz: 1.0, G: 0.9 },
  ],
  extras: [
    { id: 'corner',  label: 'Стаята е на ъгъл',     Kst: 1.1 },
    { id: 'top',     label: 'Последен етаж',        Ket: 1.15 },
    { id: 'windows', label: 'Много големи прозорци', Qglass: 0.3, Kglass: 1.2 },
    { id: 'kitchen', label: 'Това е кухня',          Qkitchen: 1.0 },
    { id: 'ceiling', label: 'Висок таван',           h: 3.0 },
  ],
  classes: [
    { btu: 7000,  kw: 2.0 },
    { btu: 9000,  kw: 2.5 },
    { btu: 12000, kw: 3.5 },
    { btu: 18000, kw: 5.0 },
    { btu: 24000, kw: 7.0 },
  ],
  budgets: [
    { id: 'b1', label: 'До 500 €' },
    { id: 'b2', label: '500–800 €' },
    { id: 'b3', label: '800–1200 €' },
    { id: 'b4', label: 'Над 1200 €' },
    { id: 'na', label: 'Не знам — покажете ми варианти' },
  ],
  maxRooms: 5,
};

// Прайс услуг (ТЗ 4.1). Только реальные цены, без зачёркнутых «старых» (правила ЕС о скидках).
export const PRICES = {
  columns: ['7–14k BTU', '15–24k BTU', '30–55k BTU'],
  montazh:     { label: 'Монтаж (до 3 м трасе)',      price: [190, 210, 220] },
  demontazh:   { label: 'Демонтаж на цялата система', price: [60, 70, 100] },
  metar:       { label: 'Допълнителен метър трасе',   price: [35, 40, 45] },
  profilaktika:{ label: 'Профилактика (стенен / подов)', price: [45, 50, 60] },
  diagnostika: { label: 'Диагностика с посещение',    price: [38, 48, 58] },
  ogled:       { label: 'Оглед / посещение на адрес', price: [25, 25, 25] },
};
