/** Owner-written loading lines. The real stage stays in the progress bar's
 * aria-valuetext; only the visible caption changes. Stages are listed in the
 * order they appear at startup (16 stages + the final line). */
export const LOADING_STAGES=[
  'Загружаем карту города','Загружаем рельеф','Загружаем модели и текстуры','Готовим город',
  'Подготавливаем город','Прокладываем дороги и тротуары','Соединяем дороги и тротуары','Создаём рельеф',
  'Оформляем дороги и газоны','Строим дома','Добавляем деревья и сады','Расставляем фонари и автомобили',
  'Город готов','Готовим персонажа','Открываем прогулку','Подготавливаем изображение',
] as const;

/** Owner phrases (2026-12-08). Until there is one per stage they repeat in order. */
export const LOADING_LINES=[
  'Готовим концерт в ЦМД.',
  'Репетируем театральную постановку.',
  'Измеряем расстояние от Троицка до Парижа…',
  'Реконструируем Сиреневый бульвар…',
  'Выбираем Совет депутатов…',
  'Кормим белок в лесу…',
  'Проверяем дорогу до родника…',
  'Читаем архив troitsk.org…',
  'Подбираем музыку для дискотеки на площади…',
];

/** Visible caption for a stage message; unknown/functional messages pass through. */
export function loadingLine(message:string){
  const stage=LOADING_STAGES.findIndex(s=>message.startsWith(s));
  return stage<0||!LOADING_LINES.length?message:LOADING_LINES[stage%LOADING_LINES.length];
}
