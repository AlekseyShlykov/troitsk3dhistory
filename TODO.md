# Work queue

## 31 декабря 2026 года · Юбилейная 7 (ИЗМИРАН)

- [x] Лес на всей площадке во всех трёх годах.
- [ ] Корпус в 1985 году: на снимках 1975 и 1985 годов он уже стоит, на карте его ещё нет.
- [ ] Уличная ограда 1985 года: на тех же снимках низкие бетонные столбы с пролётами между ними, на карте плиты ПО-2 (указание автора проекта, для этой стороны нужно его решение).
- [ ] Ворота: по панораме 2015 года они около точки (464, 619), на карте проём у (435, 644). Проезда к корпусу на карте нет.

## 31 декабря 2026 года · Замечания на GitHub

- [x] № 2: Центральная, 5 в 1985 году.
- [x] № 1: забор детского сада № 6 у Белого дома и белый сарай за ним.
- [ ] Найти снимок Центральной, 5 за 1980-е годы: он подтвердит цвет стен и трубы.
- [ ] Детский сад № 6: на панорамах 2024 и 2025 годов есть ворота и проезд со стороны Центральной, 14А. На карте их пока нет, время появления неизвестно.

## 31 декабря 2026 года · Музыка на радио

- [x] Проверить и принять 44 трека группы «Унганга».
- [x] Случайный порядок без повторов, новый трек при каждом включении.
- [ ] Радио: кнопка «следующий трек», одинаковая громкость (сейчас треки различаются на 13 дБ).
- [ ] Проверить на iPhone, включается ли следующий трек сам.

## 31 декабря 2026 года · Счётчик заходов

- [x] Считать заходы и время на своём сервере без cookie.
- [x] Обновить сервер на Railway, затем опубликовать сайт и сверить цифры.
- [ ] Обновлять сервер каждый раз, когда на карте появляются новые дома или сдвигаются границы.

## 30 декабря 2026 года · Телефон

- [x] Управление одним джойстиком, бег, велосипед и полёт, годы вверху, остальное в меню, облегчённая картинка.
- [ ] Проверить на настоящих телефонах: iPhone в Safari, недорогой Android в Chrome. Записать модель, число кадров, нагрев и то, не закрывает ли браузер страницу из-за памяти.
- [ ] Если на слабых телефонах не хватает кадров, объединить дома и мелочи дальше 100 м в общие сетки. Это нужно и очкам VR.

## 28 декабря 2026 года · Фотографии для карты

- [x] Свести адресные ссылки, номера из отчётов и диапазоны PastVu в [общий реестр](reports/photo-references-2026-12-28.csv). Разделить точку съёмки, метку карточки и ориентир на карте. Отдельно сохранить локальный архив владельца и открытые материалы.
- [ ] Найти подтверждение даты съёмки девяти фотографий Артёма Светлова и уточнить место для двух кадров cdexsw на ФотоГорода. Дата публикации даёт только верхнюю границу.

## 26 декабря 2026 года · VR

- [x] Страница `/vr/` на тех же файлах города, что и обычная прогулка.
- [ ] Проверить в настоящих очках: кадры в секунду на Октябрьском и Школьной, размер и высоту меню, скорость шага, дугу прыжка, щипок без контроллеров.
- [ ] Если в очках не хватает кадров, объединить дома и мелочи дальше 100 м в общие сетки.
- [ ] Радио и комментарии к местам есть только на обычной странице.

## 25 декабря 2026 года · Ровная загрузка, езда, бордюры, леса

- [x] Ровная полоса при запуске и смене года, плавная езда по Сиреневому, ограда ТРИНИТИ до конца, тёмные окна днём, бордюры по эпохам, леса трёх институтов.
- [ ] Сократить число предметов в кадре: на Сиреневом их около 900, больше половины дальше 250 м. Объединить дальние дома и деревья.
- [x] Обновить `scripts/validation/loading.mjs`: ровный ход, смена года, черновик правок карты, сбой загрузки.
- [x] Не отвергать готовый город из-за черновика правок карты в браузере.
- [ ] Найти наземные снимки краёв шоссе и дорог институтов 1985 и 2005 годов: камень вровень с асфальтом там поставлен по правилу.

## 25 декабря 2026 года · Быстрый старт

- [x] Начинать прогулку с ближайших 250 м, собирать дома при сборке сайта, снижать чёткость на слабых видеокартах, сжать текстуры и отделить заметки от данных города.
- [x] Не открывать повторно уже распакованные файлы земли (`World.focus`).
- [ ] Объединить стены с одинаковым материалом, чтобы сократить вызовы отрисовки.

## 25 декабря 2026 года · Ночной свет

- [x] Вернуть горящие окна и пятна света под фонарями, дать каждому окну свой час.
- [ ] Свет витрин и подъездов: сейчас их стёкла живут по расписанию квартир.

## 24 декабря 2026 года · Городская, ТРИНИТИ, «Заречье», скорость

- [x] Застроить место между городом и Калужским шоссе и «Заречье» для трёх эпох, записать [источники и неизвестные](reports/gorodskaya-2026-12-24.md).
- [x] Ограничить карту гаражами, убрать «Изумрудный» и провода.
- [x] Ускорить загрузку и кадр: земля и дома по квадратам, общие углы, скрытые вдали мелочи.
- [ ] Найти наземные снимки 1985 и 2005 годов: Городская, сады «Заречья», корпуса ТРИНИТИ. Сейчас эти эпохи держатся на снимках сверху.
- [ ] Показать мост нового шоссе у проспекта Славского: игра не умеет ставить улицу под улицей.
- [ ] Обновить пляж «Заречья» после реконструкции августа 2026 года, когда появятся панорамы.

## 24 декабря 2026 года · Микрорайон В, фабрика, шоссе, институты, лес до «Лесной»

- [x] Собрать дома, дороги, тротуары, тропы, ограды, стоянки, разметку и фонари для 1985, 2005 и 2025 годов, записать источники и неизвестные: [город и шоссе](reports/mkr-v-fabrika-2026-12-23.md), [институты и лес](reports/institutes-2026-12-24.md).
- [ ] Найти дома В‑4, 26, 59, 61 и 61с1: их нет ни в OSM, ни на просмотренных снимках.
- [ ] Найти снимки 1985 и 2005 годов для Физической, Научных и проходных ФИАНа и ИЯИ. Сейчас эти эпохи держатся на космоснимках.
- [ ] Проверить фасады внутренних корпусов институтов, взятые предположительно.
- [ ] Изучить улицу Зелёную.
- [x] Ускорить тяжёлые виды 2025 года (Академическая площадь, Черенкова, Нагорная) и сократить загрузку.

## 23 декабря 2026 года · Академическая площадь, микрорайон В, Летохова

- [x] Собрать дома и территорию между ними для 1985, 2005 и 2025 годов, записать [источники и неизвестные](reports/academic-quarter-2026-12-23.md).
- [x] Исправить освещение стен, зеркальные вывески и вид голой земли во всём городе.
- [ ] Найти снимки 2003–2007 годов: стройка дома 4, пруд у Курочкина, 19, гаражи на месте Летохова, рынок «СКИД».
- [ ] Узнать, где стоял дом В‑19А и существовал ли он.
- [ ] Набрать 10 снимков на эпоху для башен В‑16–В‑21, В‑39 и Курочкина, 15–19.
- [ ] Ускорить вид у башен в 2025 году: 30 кадров/с, раньше 44. Кадр ограничен числом вызовов отрисовки (около 590).

## 22 декабря 2026 года · Повороты и выбор года

- [x] Вернуть повороты A/D и осмотр при удержании кнопки мыши. Проверить отпускание кнопки и точку поворота.
- [x] Добавить подсказку 1, 2 и 3 под годами, обновить справку и браузерные проверки.
- [ ] Разобрать по этапам медленный первый запуск в Chrome на устройстве с 8 ГБ памяти. Сравнить повторные прогоны без одновременного запуска других задач.

## 22 декабря 2026 года · Октябрьский и дворы

- [x] Сверить основания площадок, ограды и остановки, поправить пешеходные стыки, развилку и пандус. Проверить маршруты в браузере.
- [x] Развести по эпохам дворец спорта и автобазу, дополнить застройку и подходы к Академической площади. Записать [источники и оговорки](reports/district-2026-12-22.md).
- [x] Добавить боковой шаг, свободный обзор мышью и значок вкладки.
- [ ] Найти план автобазы 1985 года, дворовые снимки Октябрьского, 4 и 8 за 2005 год и ранние виды развилки у Солнечной, 14. Уточнить положение киосков.
- [ ] При отдельной работе с новым участком проверить четыре возможных наложения покрытий из отчёта. Измерить время первого запуска и тяжёлые ракурсы на том же устройстве без параллельной нагрузки.

## 22 декабря 2026 года · Доступность карты и лес у микрорайона В

- [x] Сделать доступными все дома, дворы и лес: контур доступной территории по содержимому карты, калитки в замкнутых оградах, тесты достижимости для трёх эпох.
- [x] Добавить лес между микрорайоном В и старой частью карты с грунтовыми и асфальтовыми тропами, лыжной базой и гаражами по эпохам.
- [ ] Найти фото калиток и проходов, заменить предположительные калитки на подтверждённые.
- [ ] Набрать 10+ снимков леса в 1985 и 2005 годах. Уточнить путь освещённой лыжной трассы, мостки через ручей Троицкий и просеку ЛЭП в 1985 году.
- [ ] Найти этажность и годы постройки домов мкр В, 13, 54Б, ДЮСШ № 2 и здания 376687916: сейчас они пятиэтажные по умолчанию и показаны только в 2025 году.

## 22 декабря 2026 года · Курочкина, Текстильщиков и дорога к Десне

- [x] Изучить клин между Курочкина и Большой Октябрьской, Текстильщиков и дорогу до Десны в трёх эпохах. Добавить здания, дороги, тропы, ограды, парковки, лес и памятник.
- [x] Поставить бетонный забор ТРИНИТИ, заменить ограду ИЗМИРАН на актуальную, воссоздать ограду школы № 5 (1985 = 2005), сделать гаражи между Юбилейной, 5 и 7 в два ряда.
- [ ] Набрать 10+ снимков на дом в каждой эпохе, найти кадры 2001–2009 годов. Уточнить стадию 2005 года у «Дикси», дома 55, АЗС, манежа 83А и Заречной, 1. Найти фото ЦКИТ и восточной стороны ТРИНИТИ за 1985 год (PastVu 660139).
- [ ] Отрисовывать Десну и водоёмы. Добавить опоры ЛЭП, остановки, бюст «Афина». Выделить западное крыло школы № 2 в 1985 году и стройку В-41.
- [ ] Проверить память при смене эпох: в Chrome на 8 ГБ вкладка выгружается после 2025 → 1985 → 2005.

## 22 декабря 2026 года · Троицкий лес и Школьная

- [x] Продлить лесные маршруты за Октябрьским проспектом. Сверить по карте и панорамам дворы, парковки, спортивную и детские площадки. Добавить детский сад на Октябрьском проспекте, 33 и исправить корпус у дома 21.
- [x] Привязать покрытие и ограду к общей оси у Пионерской, 1. Проверить приоритет проезда при ошибочном наложении площадки, профиль всех пешеходных путей и проходы с клавиатуры. [Разбор](reports/forest-2026-12-22.md).
- [ ] Найти планы лесных просек за 1980-е и 2000-е, уточнить мелкие ответвления. Проверить назначение и высоту корпуса в точке 55.47955° с. ш., 37.29854° в. д. Нужны привязанные к месту снимки двора у дома 21 и площадок детсада.

## 21 декабря 2026 года · Дворы и проходы

- [x] Сопоставить планы «Книжника», старые фотографии и панорамы. Проверить с клавиатуры центральный проход, обе стороны ряда колонн на площади и проход через Сиреневый, 6 во всех эпохах.
- [x] Перенести лестницу «Детского мира» и три боковых спуска, уточнить дворы Солнечной и Центральной, горку у дома 13, корт, тропы и парковку 2005 года. Сверить 44 контура Октябрьского. [Отчёт и источники](reports/sites-2026-12-21.md).
- [x] Объединить первые два шага вступления и объяснить привязку фотографии к ракурсу и эпохе.
- [ ] Найти привязанный к местности кадр корта напротив Центральной, 14 и двора с горкой у Сиреневого, 13 за 2001–2009 годы. Уточнить границы катка и его наличие до 1985 года.
- [ ] Сверить готовность лестницы «Детского мира» в 1985 году, скрытые секции дома 6, обратные фасады и дворовые входы Октябрьского по дополнительным ракурсам.

## 19 декабря 2026 года · Спортивная, Пушковых, Школьная, Лесная и Пионерская

- [x] Разобрать забор у Спортивной, 7 и Центральной, 10 (ограда стройки реновации 2023–2025 годов) и убрать его из всех эпох.
- [x] Сверить дома, дорожки, ограды, парковки, площадки и посадки пяти улиц по [снимкам](data/raw/research/streets-2026-12-19/) в 1985, 2005 и 2025 годах.
- [ ] Набрать 10+ снимков 1985 года для Пионерской, Лесной и Пушковых. Найти уличные кадры 2001–2009 годов для всех пяти улиц. Уточнить цвета 1985 года, известные только по чёрно-белым фото.
- [ ] Найти контуры магазина «Хозтовары» (Пушковых, 1985), финских домиков на месте Школьной, 1 и построек на участке Лесной, 4 / 4А / 4Б в 1985 году. Найти форму детского сада на Лесной, 2 до перестройки.
- [ ] Установить дату надстройки второго этажа Школьной, 6А. Пересмотреть Пушковых, 1, 10, 10с2 и 12с49 и Лесную, 4Б.
- [ ] Добавить типы объектов для скульптур (сфинкс М. Н. Лялько у Школьной, 9/11, памятник Н. В. Пушкову), шлагбаума и горки. Добавить окна и наличники деревянному музею 1947/49 года.
- [ ] Задать изгородям вдоль Школьной высоту 0,5–0,8 м по фото 1979–1986 годов (сейчас обобщённая высота).

## 18 декабря 2026 года · Октябрьский проспект и озеленение 2005 года

- [x] Выровнять ширину ветвей развилки Солнечной и Центральной в 1985 и 2005 годах.
- [x] Собрать Октябрьский проспект 1985 года по фото 1984–1986 годов, достроить его до Академической площади во всех эпохах, задать дома, лес, кусты, ограды и остановки.
- [x] Добавить озеленение 2005 года по снимкам 1998–2000 годов, аэрофото 2005 года и панорамам 2010–2012 годов. Продлить рельеф FABDEM.
- [ ] Найти дату расширения проспекта до четырёх полос и разрешить противоречие ширины (по фото около 7,5 м, по аэрофото около 14 м).
- [ ] Найти остановки 1985 года и проверить стороны фонарей и тротуаров между сфотографированными точками. Добавить тротуары вдоль северо-восточного участка в 2005 году.
- [ ] Найти уличные снимки 2001–2009 годов (архивы газет, частные альбомы). Сверить кусты 2005 года по панорамам 2010 года. Проверить зоны, построенные по снимкам 2011 и 2024 годов, и возможную просеку ИФВД.
- [ ] Проверить фасад 19А (уверенность низкая) и окна АТС (на фото они парные и узкие). Набрать 10+ уличных кадров 2025 года для 19А, 17Б, 23А и 31.

## 17 декабря 2026 года · Озеленение и проходы в 1985 году

- [x] Сверить уличные посадки, просеки и проходы по [каталогу из 119 кадров](data/processed/evidence/greenery-1985-2026-12-17.json), подготовить [разбор по улицам](reports/greenery-1985.md).
- [x] Проверить примыкания 359 пешеходных линий, ограды и сквозные проходы. Проверить надпись детской поликлиники в 2005 и 2025 годах со стороны входа.
- [ ] Найти близкие уличные кадры 1980-х для 1-й Научной, Академика Черенкова, Лесхозной и Индустриальной. Уточнить границы зелёных участков к востоку от вырезки Landsat.
- [ ] Сверить по планам детсада дальний поворот за верандой на Юбилейной и место двери Пушковых, 3. Проверить, куда могли вести три [исключённых ответвления](data/overrides/walks-1985.json). Уточнить трассы лесных проходов по крупномасштабным схемам.

## 17 декабря 2026 года · Центральная улица и Сиреневый бульвар

- [x] Сопоставить 13 адресов и обе стороны улицы с [каталогом снимков](data/processed/evidence/central-courts-2026-12-17.json), разделить состояния площади у ЗАГСа, магазинов и дворов, проверить три года в браузере.
- [ ] Найти обмеры кирпичной площадки между № 28 и 30, уточнить её дальний край, высоту и дату устройства. Проверить расположение оборудования старой детской площадки и дату появления цветника у Сиреневого, 11.
- [ ] Проверить номера дверей по крупным снимкам длинного фасада № 26. Найти планы «Ромашки» и «Продуктов» до перестройки и фотографии павильонов 2005 года с обеих сторон улицы.
- [ ] Уточнить позиции и типы остановок на старых маршрутных схемах и проверить участки лесной кромки, закрытые кронами.
- [ ] Сравнить стоимость отрисовки листвы и оград при проезде между № 28 и 30 и у башен № 20 и 22. В первом проходе по 41 ракурсу минимум составил 25,6 кадра/с. Во второй выборке минимум снизился до 17 кадров/с на фоне генерации данных. Повторить замер без фоновых задач.

## 17 декабря 2026 года · Солнечная, 2, 4, 6, 8 и 14

- [x] Сверить дворы по [фотографиям и панорамам](data/processed/evidence/sun-courts-2026-12-17.json), выровнять подходы, разнести парковки и тротуары и проверить три эпохи.
- [ ] Проверить отсечение скрытых объектов при взгляде вдоль проезда и на фасад № 14. В [повторной выборке](reports/sun-courts-2026-12-17.md) для проезда получено 36,7 кадра/с против прежних 41,3.
- [ ] Найти планы дворов и снимки летнего покрытия в 1980-е и 2000-е, уточнить сроки устройства карманов, ширину дорожек у домов № 4 и 8 и датировку оград.
- [ ] Уточнить реальные отметки проезда между домами № 6 и 8 и у поворота к № 4 при появлении геодезических данных.

## 16 декабря 2026 года · Южная развилка и дворы

- [x] Сверить даты изменения схемы у Солнечной, выровнять стыки, пересмотреть дворы, гаражи и дома по [каталогу источников](data/processed/evidence/district-review-2026-12-16.json).
- [ ] Найти полный план развилки до 1990 года, уточнить полосы и точные позиции поста и фигуры в 2005 году.
- [ ] Уточнить дату ввода Солнечной, 13, высоты крыльев больницы и очерёдность стройки. Найти датированные кадры старых гаражей и оборудования двора у Сиреневого, 6.
- [ ] Проверить невидимые на панорамах дворовые фасады и даты ремонта подъездов. Сравнить дополнительные косые примыкания после будущих изменений сети.

## Сиреневый 1 / 1с1 / 1В / 1Б, фонтан, проход гимназии №5 — 2026-12-16

- [x] Изучить по фото Сиреневый 1, 1с1, 1В и 1Б по эпохам и исправить здания, проходы, лестницы, парковки и деревья ([отчёт](reports/sirenevy1_square_eras.md)).
- [x] Фонтан на площади по эпохам; сквозной проход и пандус гимназии №5; убрать стенку у Сиреневого 15.
- [ ] Набрать хотя бы по 10 ракурсов:
  - фонтан: 2005 год (сейчас 3);
  - двор гимназии: 1985 год (6), 2005 год (4), 2025 год (0, нужна съёмка во дворе).
- [ ] Уточнить год перестройки «Продуктов» в двухэтажный корпус (между 1999 и 2010 годами) и год закладки колоннады Дома учёных.
- [ ] Смоделировать остеклённую ротонду «Перекрёстка», двор 2025 года с зелёными воротами за 1В и 1Б, киоск «ТАБАК».
- [ ] Поддержать несколько проходов в одном здании, чтобы показать колоннаду Дома учёных как настоящую утопленную галерею.
- [ ] Перемерить FPS на ненагруженной машине.

## Детские сады, бассейн и Сиреневый 11А/11Б — 2026-12-16

- [x] Изучить фото по эпохам и исправить модели, территории, заборы, ворота, площадки, дорожки и деревья детских садов на Сиреневом 9, Сиреневом 4 и Юбилейной 1, а также бассейна, 11А, киоска и 11Б ([отчёт](reports/kindergartens_pool_eras.md)).
- [ ] Набрать хотя бы по 10 датированных ракурсов там, где их меньше:
  - Сиреневый 9: 1985 и 2005 годы;
  - Сиреневый 4, Юбилейная 1 и бассейн: 2005 год;
  - 11Б: 1985 и 2005 годы.
- [ ] Уточнить годы перелицовки: Сиреневый 4 (2012–2021) и Сиреневый 9 (2018–2024).
- [ ] Уточнить положения отдельных веранд и навесов (±3–5 м) и входы под верандами Сиреневого 4.
- [ ] Сделать полусферу для лазалок-«глобусов» 1985 года; сейчас они показаны лазалкой-лесенкой.
- [ ] Найти виды бассейна с запада и юго-запада (стороны e1 и e4).

## Поликлиника, детская поликлиника, «Белый дом», Сиреневый 8 и котельная — 2026-12-16

- [x] Найти фото по эпохам, сделать модели, отделку, дворы, заборы, дорожки и деревья ([отчёт](reports/civic_boiler_eras.md)).
- [ ] Набрать хотя бы по 10 датированных ракурсов там, где их меньше:
  - поликлиника: 1985 и 2005 годы;
  - «Белый дом» и Сиреневый 8: 1985 год;
  - детская поликлиника: 1985 год (наземных снимков нет).
- [ ] Добавить волейбольную площадку поликлиники 1986 года. Нужен новый вид спортплощадки.
- [ ] Смоделировать будку, колючую проволоку и кран на стройке 5А, а также водонапорную башню котельной.
- [ ] Перенести доску «ПАРИКМАХЕРСКАЯ» 1985 года на восточный парапет Сиреневого 8. Проверить, были ли его башни в 1985 году.
- [ ] Уточнить дату северо-восточного блока поликлиники и высоту берёз на бульваре у Сиреневого 8.

## Баня, рынок, школы №1, №3 и №5 — 2026-12-15

- [x] Изучить фото и панорамы по годам, исправить модели, текстуры, территории, заборы, спортплощадки и дорожки ([отчёт](reports/schools_market_eras.md)).
- [x] Довести оборванные дорожки до ближайшей дорожки, дома или дороги и проверить, что ни одна не проходит сквозь здание, забор или изгородь.
- [ ] Уточнить год постройки рынка (около 1989–1997) и вид автобазы в 1985 году.
- [ ] Найти расположение спортзалов школ №1 и №5. Уточнить годы облицовки и замены окон: школа №1 около 2014–16, школа №3 около 2010–15, южный блок школы №5 не позже 2021.
- [ ] Купол обсерватории школы №5 показан шатром. Сделать полусферу, если понадобится такой примитив.
- [ ] Перепроверить 3 тупика 1985 года и 5–6 тупиков 2005 и 2025 годов на краю карты.

## Солнечная, 10, 12 и 14 и общая сборка с Центральной, 28 — 2026-12-15

- [x] Сопоставить обе стороны башен, виды у дома № 14, фото Дома быта и панорамы дворов. Записать [ограничения реконструкции](reports/solnechnaya-yards.md).
- [x] Связать оси лестниц с подходами, проложить отдельные дорожки у № 12, открыть борта у въездов, отвести машины и кусты от маршрутов.
- [x] Включить изменения Центральной, 28 из `1a465b7`, убрать дублирующие окна и проверить доступность площадок.
- [ ] Повторить длинные замеры у каркаса и над дворами в 1985 году. В двух коротких пробах получено 10,5 и 12,9 кадра/с.
- [ ] Сверить стадию строительства Солнечной, 10 и 12 в 1985 году по датированному виду самих корпусов. Для 2005 года нужны крупные планы восточных дверей и сведения о времени появления пандусов.
- [ ] Если появятся более чёткие виды, уточнить сохранность надписи «Дом быта» и различия трёх палисадников дома № 14.

## Центральная 28 по эпохам — 2026-12-15

- [x] Собраны 23 карточки PastVu 1978–2000 у дома и панорамы 2010–2025; выводы и источники — reports/central28_eras.md.
- [x] Дом в 1985 строится (каркас), с 1987 — кирпичное основание, арочные окна, галерея ЗАГСа (кирпич → камень в 2025), западный навес, северное крыльцо, южная лестница, торцы «мраморная крошка» с красными колоннами окон.
- [x] Окрестности: лес вокруг во всех эпохах, асфальт у Сиреневого 1 в 1985, киоск 1999 в 2005, южная пристройка Сиреневого 1 в 2005/2025.
- [ ] Уточнить у владельца или по фото 1985–86 стадию стройки (каркас или уже облицовка) и вид двора с воротами до пристройки.

## Рельеф, персонаж и Сиреневый бульвар, 15 — 2026-12-15

- [x] Убрать торцы газонных полос, закрыть просветы, выровнять освещение у въездов и сохранить высоту фундаментов. Сверить стыки со стенками у Октябрьского, 4 и Сиреневого, 15.
- [x] Убрать рюкзак и лямки, сменить одежду и причёску. Проверить посадку на велосипеде и позу в полёте после экспорта.
- [x] Сопоставить фотографии почты, витражи и лоджии, двор и подъёмы с панорамами 2025 года. Сохранить [источники и оговорки](reports/sirenevy15_site_model.md).
- [ ] При появлении датированного снимка входа за 2005 год сверить вывеску и срок появления пандуса. Нужен также незакрытый листвой вид со стороны бульвара за 2025 год.

## Загрузка и переключение между годами — 2026-12-15

- [x] Сравнить холодный запуск и четыре последовательных перехода в одинаковых условиях, сохранить [результаты](reports/era-speed.json).
- [x] Вынести расчёт рельефа и покрытий в сборку. Сохранить исходную детализацию, выбор года по ссылке, движение и расчёт поверхностей для правок редактора.
- [x] Переиспользовать данные посещённых эпох и часть текстур. Проверить возврат к 2025 и 2005 годам без повторной загрузки и без увеличения числа текстур и сеток.
- [ ] Измерить время запуска и расход памяти на физических телефонах при разных скоростях мобильной сети. Проверить, как влияет кеш трёх эпох на устройства с малым объёмом ОЗУ.

## Сиреневый бульвар, время и персонаж — 2026-12-15

- [x] Сопоставить исторические снимки и панорамы. Разделить покрытие, посадки, светильники и малые формы. Сохранить даты источников и ограничения восстановления в [обзоре](reports/sirenevy_boulevard.md).
- [x] Исправить круглое окно рядом с лестницей у Книжника для пролёта персонажа и камеры. Проверить столкновения с краями.
- [x] Добавить паузу и свободный ход времени, ночное угасание и утреннее включение света в окнах. Проверить кнопки и экраны шириной 390 и 1440 пикселей.
- [x] Обновить героя, смоделировать велосипед, привязать подошвы и руки, доработать взлёт и крен. Проверить 32 фазы оборота педалей, полёт через проём и возврат к ходьбе.
- [x] Обновить русское руководство и добавить [памятку для нейросетей](AI.md).
- [ ] При появлении новых датированных снимков проверить северный конец аллеи именно за 1985 год, сроки смены облицовки горки и городка и расстановку фонарей в 2005 году.

## Площадь у Книжника — 2026-12-14

- [x] Сопоставить публикацию 1985 года с архивными снимками, найти фотографии 2005 и 2025 годов и проверить стыки мощения по панорамам. Сохранить [выводы и ссылки](reports/bookshop_square_review.md).
- [x] Восстановить общие уровни двора, подъёмы и ступени у фасадов. Разделить старые плиты, выщербленные плиты 2005 года и современное мощение с ромбом «07».
- [x] По уточнению владельца оставить в 2005 году только высокий помост. Добавить боковую лестницу и одиночный шар справа. Перестроить современный каскад, амфитеатр и скамьи.
- [x] Проверить обе стороны площади, подъём на помост и проход у круглого окна, сделать общую точку сравнения для трёх дат.
- [ ] При появлении обмеров уточнить перепады уровней и габариты помоста. Датированный повседневный вид южной части площади на 2005 год поможет уточнить состояние старой чаши и лестницы сцены.

## Освещение, погода и материалы — 2026-12-14

- [x] Включить интерактивную карту фонарей в сборку GitHub Pages и проверить выбор эпохи, фильтр и ссылки в собранном HTML.
- [x] Сопоставить дома, текстуры, панорамы и архивные фото. Разнести по файлам наблюдения, допущения и правила расстановки фонарей в трёх эпохах. Сохранить даты и ссылки на источники.
- [x] Добавить часы, ручной и автоматический режим, облачность и дождь. Связать свет фонарей, окон, неба, мокрую дорогу и звуки с условиями прогулки.
- [x] Доработать отделку фасадов, дорожки, бордюры, тротуары и разметку. Уменьшить число вызовов отрисовки, проверить окна трёх- и пятисекционной ИИ‑57 на исходных сетках.
- [x] Сравнить производительность в четырёх точках, проверить смену эпох, дождь ночью, настройки теней, ходьбу и полёт в Chrome. Сохранить [интерактивную схему](reports/street-lighting.html) и [отчёт о проверке](reports/atmosphere_review.md). Пройдены 261 тест Vitest, 9 тестов API и сборка.
- [ ] При появлении других датированных снимков за 2005 год уточнить кронштейны Октябрьского, интервалы вдоль Солнечной и расположение остальных фонарей у Книжника. Отдельно проверить, какую часть бульвара успели осветить летом 1985 года.

## Предложения 3D-моделей домов — 2026-12-11

- [x] Add an M-editor house tool and real footprint selection; bind the form to canonical house ID and editor year, accept GLB with embedded textures, author/source/license/rights and notes.
- [x] Store exact bytes/SHA/metadata separately as pending SQLite proposals. Validate size/container/resources, enforce quota/rate/CORS and idempotent retry; protect reads/files with the owner key. Provide owner list/download CLI with hash verification.
- [x] Preserve drafts and in-flight uploads, visible success/errors, modal focus and walk pause/resume; check desktop and390×844 layouts. Pass248 unit +9API tests/build and21 Chrome checks, including restart and near25MiB boundary upload; record environment/performance.
- [x] Deploy the API to the existing Railway service/volume; observe SUCCESS for1cebfd60-1995-45d0-9609-b0c17d8d8e85 and read back endpoint behavior. Restart local5173/8787 with the same database/key; keep it running. Save docs/models.md, reports and a coherent Git checkpoint. Public frontend release uses the existing explicit Pages workflow when requested.

## Дорожки 1985 / 2005 / 2025 — 2026-12-11

- [x] Apply the owner's 1985 ≈ 2005 clarification: restore 105 walking routes using 2005 geometry and attribution, retain separately dated old corridors, exclude only four approaches to future Solnechnaya10/12 doors. Walking IDs: 361/365/387 for 1985/2005/2025; vehicle-road rules and modern cycleways stay separate.
- [x] Audit the 2025 network geometrically against older IDs; retain all 643 routes and six cycleways without duplicating already represented or realigned corridors. Align two lines with the existing Sirenevy1/6 passages.
- [x] Resolve browser-discovered obstructions: open source-tagged tunnel525195669 through the existing 2005/2025 low building (estimated headroom/width), trim the inferred bookshop-planter-2 edge away from footway691939290. Recompute 1985 forest clearance around restored paths.
- [x] Pass 248 unit +5API tests/build and 28 native Chrome checks; all 314 sampled midpoints are free with zero displacement. Inspect 12 aerial/nine passage screenshots, record performance/environment, 23 byte-identical derivatives/180 unchanged inputs and data scope; save the coherent Git checkpoint. Reports: path_continuity_review.md, path-continuity-audit.json, path-continuity-browser.json, path-continuity-reproducibility.json.
- [ ] Obtain independent dated path/width/surface evidence before describing owner-inferred historical continuity or estimated tunnel/planter dimensions as verified.

## Юбилейная + повтор Пушковых/Спортивной, эпохи и масштаб — 2026-12-10

- [x] Review40 records/194 new sectors/127 cameras on both sides and adjacent frontage, retaining actual2024/2025 vs2010/2012 capture dates and rejected foreground/foliage candidates; reuse the own2012 kiosk side reference.
- [x] Author five modern assemblies and13 distinct2005 interpretations; keep geography/presence independent of allowlisted visual patches and state the later-proxy limitation in the inspector. Preserve licensed panel geometry/entrances.
- [x] Correct October9Б from5 to2 floors; add inferred2005 presence for that annex and Pushkovykh8 from2010/2012 without inventing construction dates. Keep1985 unchanged; inventories67/229/265.
- [x] Audit40 building heights/proportions,255 raw-coordinate geodesic edges, footprint gaps, street widths, actual skinned avatar, cars, doors/bike/trees and camera perspective. Preserve requested speeds4.5/7/21m/s and camera behavior.
- [x] Correct shared pitched-roof winding; regression now uses Babylon's computed normals instead of duplicating a misleading geometric cross-product check. Remove duplicate seam grids on the two newly tiled civic facades.
- [x] Complete243 unit +5API tests/build,131 all-era native Chrome checks,18 byte-identical exports/66 unchanged source inputs; record70 game screenshots,32.70s readiness and19.5/20.9/25.1FPS with environment/limits in the report. Save the coherent checkpoint in Git.
- [ ] Obtain own unoccluded old polyclinic/hidden kindergarten elevations and Pushkovykh1/10/10с2/12с49; exact concealed windows/balconies/doors, surveyed heights and manual6/8 boundaries remain estimates.
- [ ] Locate former Sportivnaya1 reliably before adding a historical volume; obtain own old3/5 facades.2010/2012 proxy display does not establish exact pre2005 finish changes or construction dates.

## Улица Спортивная — фасады по обе стороны, 2026-12-10

- [x] Review56 sectors/42 cameras, preserve actual2025/2010/2012/2018 capture dates and mark rejected foreground houses/sports hall. Cover nine current addresses, two historical3/5 records and unresolved former1.
- [x] Refine all nine current models:3/5 fields/glass/retail base,6/8 brick courses/windows/balcony stacks,7/9 tint/plinth/pipe with licensed shell and four existing entrances retained,11 siding/hip/porch,13 glazing and existing kiosk13A. Remove duplicate civic openings on3/5; keep dates and geography unchanged.
- [x] Separate evidence/manual specs/deterministic generation; no proprietary pixels. Pass238 unit +5API tests/build,14 byte-identical exports,19 three-era functional +15 final modern browser checks; inspect27 modern and2 historical game views. Record environment/FPS in reports/sportivnaya_facade_review.md.
- [ ] Locate a reliable historical footprint and own readable elevations of former1 before adding its four-storey model; registry/developer mentions alone do not place it.
- [ ] Obtain own unoccluded old3/5 elevations, concealed6/8 entries/rear ends and complete7/9 balcony arrangements. Current hidden repetitions, porch/roof metres and individual glazed enclosures remain inferred.
- [ ] Establish dated finish changes and13A's earlier roof form; later2012/2018 views and shared modern models are not proof of2005 appearance.

## Улица Пушковых — фасады по обе стороны, 2026-12-10

- [x] Inventory14 addresses, review58 panorama sectors/45 cameras with explicit2025/2018/2012 dates; correct former foreground misidentification at1 and missed balconies at7/9.
- [x] Correct nine existing models and add missing8: roofs/pediments, brick/render/cladding, window rhythms, balcony/entry groups and one-storey garage gates. Keep source pixels out of Git/runtime.
- [x] Separate the inferred6/8 footprint correction and access envelope from source OSM, chronology, manual model specs and deterministic generation. Keep every other house/road/land/environment record unchanged.
- [x] Refresh era inventories/footprints with the data build; preserve existing presence/dates (67/227/265). Pass228 unit +5API tests, build, source-preserving deterministic generation and23 three-era +21 final modern focused production browser checks; inspect38 game views and record final28.6FPS/32.74s readiness with environment/limits in the report.
- [ ] Obtain readable own elevations for1,10,10с2 and internal12с49; current cameras show foreground walls/trees or no target. Do not copy3/1 or Lesnaya4A onto these records.
- [ ] Resolve2A's five-row lower rear wing and curved facade split; survey6/8 boundary, individual townhouse units/doors, hidden7A/9 balconies/windows and exact porch/roof dimensions. Current meters and hidden repetitions remain inferred.
- [ ] Obtain independent dated evidence for8 in1985/2005 and old finishes.2012/2018 are later geometry references; modern shared models are a display convention.

## Reference review and integration — 2026-12-10

- [x] Compare pending work against14 newer main commits; preserve expansion, square/passage/Central28, fences/paint and photo/map contribution changes. Reuse committed grass-seam/kerb fixes and remove duplicate tests.
- [x] Recheck owner-confirmed Сиреневый10 on four public2025 panoramas; add central upper porch, basement descent, side upper entry, brick cheeks, clear lower glazing and two modern conifers; preserve the opposite residential porch and chronology.
- [x] Review73 records/266 reference sectors (2025 and2010 proxies); correct34 extension facades, retain explicit limits for hidden balcony/window counts. Refine the stone play fortress using supplied2025/2012/satellite views; no1985 invention.
- [x] Preserve main street/broad boulevard surfaces at subordinate junctions; give small porch aprons shared terrain-following rendering/grounding.
- [x] Extend the same FABDEM tile through the Kaluzhskoe bounds with a buffer; preserve previous source samples; make the collector window follow crop bounds. This completes the DEM-crop task in the preceding checkpoint.
- [x] Add both owner loading phrases, preserve the archive line and asset licences. By the owner's December10 clarification, restore standard MIT with attribution; keep the no-harm request only as non-binding guidance in README.219 unit +5 API tests and build passed before this documentation-only clarification.
- [x] Complete final merged-build native Chrome checks:26 passed, no runtime/WebGL/empty-buffer errors; six aerial views with132 ray-grid positions each show no confirmed gaps. Record measured readiness46.23s and27.8/29.7/37.7FPS (2025/2005/1985, medium) with environment/limits in reports/performance.md.17 generated files remain byte-identical after regeneration.
- [ ] Find unobscured views/measurements before claiming exact all-side balcony/window counts or exact hidden upper access levels; the2010 proxy is unavailable at Сиреневый10, so2005 finishes remain inferred.

## Square, Сиреневый 1 passage, Центральная 28 entrances, 1985 Октябрьский forest, lawn holes — 2026-12-09

- [x] 2025 square by Сиреневый 1/1с1/2 from the owner's panoramas: stepped fountain (jet pool + 4 stone-capped brick tiers with water channels), three long brick benches, four twin/stacked globe lamps, plain blue banner on the round-window arch bridge (no lettering).
- [x] Through-passage in Сиреневый 1 (street by Центральная 28 → square): open walls/civic windows on finished facades, tunnel, split collider; 6 steps, landing, brick kiosk platform with teal rails (all eras), side ramp (2025). Passage floor slopes 0.9 m to the square.
- [x] Центральная 28 in every present era: brick lower two storeys on the street/south faces, arched first-floor windows (loggias start at floor 2 on the street side), canopy on stone piers, raised terrace with parapet and steps, south brick stair tower/landing/16-step flight, brick enclosures, double pier and raised bed.
- [x] 1985 woodland over the sites of later houses on Октябрьский проспект (owner statement; 30 m around later footprints minus 1985 buildings/routes; 220 strips).
- [x] White lawn wedges were holes to the sky under seams between grass bands of different height: grass layers now get sealed rims 3 cm below the DEM; folded (non-convex) bands are split into triangles before masking (same fix as the concurrent session's uncommitted work). Browser ray scan over all eras.
- [x] Terrain mesh now spans the whole map bounds (outside the ±1100 m FABDEM grid it uses clamped edge heights); the Pushkovykh/Kaluzhskoe strip no longer shows the sky between roads.
- [x] README: how to contribute (photos, map suggestions, radio music) and rules for reusing the map; consent notes in the photo form and editor.
- [ ] Owner check of the interpreted volumes (stair tower size, canopy position, passage width, fountain tiers) against the site; send screenshots/corrections.
- [ ] Banner text, exact lamp count and bench positions are not reproduced/measured.

## Kaluzhskoe shosse, PO-2 fences, road paint, photo server — 2026-12-09

- [x] Extend the scope to Kaluzhskoe shosse (OSM 2025 strip: IFVD, IZMIRAN main, filling stations, Pushkovykh 2A/4); panorama storeys and 2005 presence for 33 new outlines; 2005 paths/kerbs extended.
- [x] Original PO-2 fence (style `po2`) around IZMIRAN, IZMIRAN CKIT, ISAN, IFVD and the boiler house with gates at entering routes.
- [x] Road paint from 120 (2025) + 59 (2010/2012) forward panorama crops and 39 OSM crossings; 1985 keeps only the legacy Solnechnaya dashes.
- [x] Railway project troitsk3dhistory-api / comments-api (europe-west4, volume /data, origins buildtounderstand.dev + alekseyshlykov.github.io); health OK.
- [x] GitHub variables COMMENTS_API_URL/PHOTOS_API_URL set by the owner; Pages republished; map suggestions and photo compression live.
- [ ] Migrate .local/comments.sqlite to the server?
- [x] Extend the FABDEM crop beyond Kaluzhskoe: source bounds now[-1100,-1100,1900,1400], completed in the2026-12-10 integration; the old strip no longer relies on clamped source heights.
- [x] Import the CC BY "Fence PO-2" (Pryp) GLB (owner downloaded it; per-cell thin instances).
- [ ] Decide whether institute buildings (founded before 1985) show in 1985.

## 1985/2005 paths, kerbs, 2005 woodland, debug map, hedges — 2026-12-08

- [x] Carry the 2025 path network to 1985 by the owner's "unchanged since 1985" statement, excluding routes of post-1985 development (scripts/generators/network_backfill.py, reports/era_1985_paths.csv): 1985 routes 83 → 341.
- [x] Kerbed/raised-verge profile on the paved extension streets and footways (2025 panoramas show kerbs everywhere there).
- [x] 2005 woodland: OSM woodland outlines of 2025 carried back as separate 2005 copies keeping dated 2005 clearings.
- [x] Cross-check against the 2011 WorldView-2 scene (Esri Wayback) and the 1987 General Staff 1:100k sheet; details in reports/paths_forest_editor.md.
- [x] Debug map on M (erase/draw roads, footways, trails, woodland, hedges per era; saved to data/overrides/owner-map-edits.json via the dev server; applied at load).
- [x] Loading captions: 16 stages + final line; owner phrases rotate (src/ui/loading-lines.ts).
- [x] Roadside hedges/shrubs from 343 summer 2025 panorama crops → 130 runs ≈2.9 km (data/overrides/roadside-hedges.json), 2025 only.
- [ ] Owner to supply up to 16 loading phrases; decide whether hedges carry to 2005.
- [ ] Fold owner map edits into overrides once the owner has drawn them.

## Pushkovykh extension, boulevard objects, radio — 2026-12-08

- [x] Model the brick slide (Central26/Sirenevy11), the stone play fortress at Sirenevy6, the Sirenevy6 through-passage, the sundial square and Детский мир entrance group from the owner's2025 panorama screenshots; walkable/collidable, sizes estimated.
- [x] Show Central30A, new TP502, kindergartens Sirenevy9/4 and the October6 school in all eras (owner statement).
- [x] Release the mouse when leaving flight; R toggles an (empty) radio playlist, research moved to T.
- [x] Extend the scope across Oktyabrsky and along Central to Pushkovykh; panorama storeys for22 undated non-residential outlines plus Shkolnaya1; 2005 presence for37 undated outlines; reuse the low-panel asset (Shkolnaya3/5/7/8) and October4 tower generator (Oktyabrsky9/13/15/17). Details: reports/pushkovykh_expansion.md.
- [x] Add radio tracks with verified licences to public/audio/radio/playlist.json. 44 tracks by «Унганга», 2026-12-31.
- [ ] 1985 roads/paths of the Pushkovykh quarter (dated1949–69 houses currently stand without 1985 routes); yard trees there; canopy review of park83914101.
- [x] Cross-check years/storeys/series against the house registry (ГИС ЖКХ via openaddress.ru, archived Talion list, Pastvu); correct Oktyabrsky9 (1990, 16 floors), Shkolnaya1 (2000, 9), Shkolnaya4/5, Pushkovykh9 (1975), «Квант» (2007); restore the demolished 1-515 houses Sportivnaya3/5 (1966–67, OSM v6 outlines) for 1985/2005.
- [x] Panorama finishes: facade material/colour for 63 extension buildings (2025), separate 2005 colour where the 2010 view differs; hipped roofs for12 low houses.
- [ ] Import series models once the owner supplies the CC BY GLBs (Sketchfab needs an account): II-18/12 (coolalext) for Central7, Ivan-Kanaev brick five-storey for 1-447 houses, 4telekanal 1-464 panel, VovaRice 211-2 two-storey. No open К-7/16, II-68, П-44 model found.
- [ ] Check the Soviet General Staff sheet N-37-015 (1963–85 survey) and 1990/2004 maps once images are reachable; verify TP502 position.

## Era ground, grove and Sirenevy15 access levels — 2026-12-08

- [x] Reinspect usable2025 panorama views of the east main/basement entrances, west and north-west sides; record occlusions. Keep the hidden upper ramp/stair connections and every metric dimension inferred.
- [x] Add October2 parking to2005, carry modern raised-edge/retained-soil profiles into existing paved1985/2005 routes, preserve historic road alignments/materials and unpaved paths. These transfers are the owner's presentation convention, not dated evidence.
- [x] Trace six connected grove branches from the detailed current map; show them and the existing OSM144338105 link in all eras by owner instruction; keep trees clear and mark surface/width estimates.
- [x] Raise the boulevard main entrance, separate the basement descent, add the south vehicle ramp and north stair to the shared upper service level. Clip ordinary ground out of house access surfaces and keep grass grading on its side of retaining walls.
- [x] Preserve the owner's merged building audit/Детский мир work; pass191 unit +4 API tests and production build; verify12 generated files remain byte-identical after regeneration.
- [x] Pass69 native Chrome checks on merged main, including both stair flights in one continuous walk; inspect views and retain final performance in reports/era-site-access-browser.json.
- [ ] Profile the merged-build slowdown on a quiet machine: final9.4/22.7/10.5FPS and22.3–79.6s generation around Sirenevy15; no isolated cause or smoothness claim.
- [ ] Measure the concealed upper vehicle connection, northern stair and real entrance levels from a clear leafless panorama or on-site survey. Current reconstruction follows available photos plus the owner's description. Details: reports/era_site_access_review.md.

## Building storeys / 2005 presence / Детский мир — 2026-12-08

- [x] Check 98 unverified/2025-only records against 2025 and 2010/2012 panoramas; correct 18 storey counts; add 2005 presence from 29 archive views and 42 low buildings by owner rule; keep 2010 woodland/construction absences.
- [x] Model «Детский мир» per era: 1985 construction stage, 2005 (2012 view) and 2025 configurations with relief, lanterns, canopy and NE arched stair.
- [x] Pass 184 unit +4 API tests and production build.
- [ ] Address-specific shapes for corrected low buildings (pharmacy hipped roof, market hall roof, car services); Fizicheskaya 5 campus storeys (hidden by woodland); Shkolnaya 10A and Cherenkova 8 2005 presence.
- [ ] Verify the 1987–2000 Детский мир deep entrance canopy and west courtyard features if an in-between era is ever shown.

## Traversal optimization, Z flight and shader cache —2026-12-08

- [x] Add conservative spatial collision/entrance/forest queries and exact ground/render tiles; preserve dated data, every model/tree and physical grounding.
- [x] Give each dense tile independent GPU matrix bindings; regress unequal180/120 groups, preserve all transforms and remove invalid draws. Discard the preliminary51/60FPS results.
- [x] Cache local static shadows in medium/low, retain animated high-quality actor shadows, remove unused pointer picking and whole-library imports. Bundle5714.85→2704.32kB.
- [x] Add Z jump/Superman flight/landing, WASD + mouse, Shift boost, swept3D collisions, modal pause, bike/reset/era behavior and airborne photo metadata. Preserve4.5/7/21m/s ground controls.
- [x] Fix Vite dependency-generation mixing with versioned checkout-local URLs, explicit dependency discovery and forced-rebuild isolation; retain normal warm caches and omit empty facade uploads.
- [x] Pass184 unit +4 API tests and build. Use a single isolated thread worker; retain exact clearance/geometry checks and explicit forest/fleet limits. Generic geometric correctness deadline15s accommodates the full reference oracles.
- [x] Pass20 native comparison/flight and13 actual localhost cache/side-pose/roof checks. Verify original forest trunk/height hash, models/era inventories, stable resources, no continuous city-asset requests and no GPU/runtime/504 errors.
- [x] Inspect forest, ground, flight and side-pose screenshots; record final13–14→26–30FPS ground comparisons and14.6FPS city flight with hardware/settings/limits. Restart authorized localhost/API normally and stop temporary preview services. Details: reports/flight_performance_review.md.

- [ ] Further reduce flight frame drops: final moving traversal14.6FPS/p95 100ms on IrisPlus655. Current ground rendering is about twice baseline; consistently smooth flight is not yet demonstrated.

## Loading failure after window blur — 2026-12-07

- [x] Reproduce the owner's98% error in native Chrome: blur the window before first-view preparation; actual frames stop while the previous watchdog continues. Record reports/loading-focus-before.json; no runtime/GPU error.
- [x] Exclude hidden/unfocused time from the first-view deadline, resume automatically on focus, show the paused state and remove the unsupported hardware-acceleration diagnosis.
- [x] Cover initially unfocused startup, mid-load blur/focus, hidden-tab pause, continued foreground timeout and listener cleanup in regression tests.
- [x] Pass166 unit +4 API tests, production build and7 native focus-recovery checks with a real47s hold; inspect the paused screen and verify scene content and walking after returning.
- [x] Pass the same7 focus-recovery checks on localhost5173 with a short secondary pause; retain reports/loading-focus-dev.json.
- [x] Pass11 normal localhost loading/era-switch/error-layout checks after the fix; inspect paused/resumed screens and record measured environment/performance. Total25 current focused browser checks.

## Loading delay and surface preparation — 2026-12-07

- [x] Replace citywide shader readiness with two confirmed ready rendered frames for the visible view; retain readable failure handling and block movement until the loading overlay closes.
- [x] Reject disjoint convex surface pairs before clipping; preserve unchanged geometry and cache fragment bounds/interpolation planes instead of repeating their work.
- [x] Cover a blocked offscreen mesh, visible readiness/timeout/context loss and oblique sloping-surface coverage with regression tests.
- [x] Pass163 unit +4 API tests, production build,11 loading and45 full native browser checks (12 stable resource cycles). Record fresh-context startup timings and contention limits.
- [x] Pass31 street-ground checks and inspect modern Sol14/10 views: retain walkable paths, graded soil/curbs, dated fleets and playable optional-asset fallback.
- [x] Verify the actual localhost5173 development startup in native Chrome (24.09s readiness,18.04s generation, no page errors); retain reports/startup-dev-smoke.json.
- [ ] Profile the slow post-cycle reload separately on a quiet machine: one low-quality reload reached154.5s generation despite17–25s fresh generation samples. Fresh-context improvements are not a bound for loaded reloads; further terrain/CPU-memory work remains.

## Startup loading feedback — 2026-12-07

- [x] Add an accessible progress bar with percentage and Russian loading stages; paint intermediate city-generation phases and reach100% only when the scene is ready.
- [x] Preserve synchronous era switches through the same generation sequence; show a readable error with partial progress if startup fails.
- [x] Pass157 unit +4 API tests, production build and11 native browser checks. Inspect desktop loading/mobile error screens; retain measured trace/performance in reports/loading-browser.json and performance.md.

## Raised verges, tower paths, October2 parking and CC0 cars — 2026-12-07

- [x] Inspect16 usable2025 Yandex reference views and the October2 hybrid map; retain snapped coordinates, source URLs and occlusions without packaging restricted pixels.
- [x] Apply316 explicit modern edge profiles: soil near curb top, road below, flat verge/blend to original terrain. Preserve known approach tapers; clip curbs/raised walks/soil out of carriageways and parking, retain one visible ground surface and common physical grounding. Preserve Sirenevy15/October4 custom earthworks.
- [x] Add4 approximate10/12 through-paths in all3 eras. Mark1985 reuse as the owner's explicit convention without future towers; keep modern paving/kerbs out of old paths. Add10 estimated small garden-tree anchors subject to clearance.
- [x] Add OSM1139282787 October2 modern parking outline with18 estimated bays and a clear aisle; do not infer its historic construction date.
- [x] Integrate MadMedicSoft classic VAZ and four Kenney car templates (CC0), shared instances/original textures, source/derivative hashes and author/license notices. Era populations8/38/118 are deterministic artistic estimates; protect pedestrian corridors and entries, retain missing-library fallback.
- [x] Pass157 unit +4 API tests and production build. Use one Vitest worker instead of simultaneous heavy forest scenes; retain all assertions/timeouts.
- [x] Pass31 street-ground,28 Sirenevy15 and45 full native browser checks, including12 stable resource cycles and optional vehicle404 fallback. Verify8 deterministic regeneration hashes; record performance/source limits in reports/street_ground_review.md and performance.md.
- [ ] Survey individual curb gaps, widths/heights and occluded garden links citywide; current generic profiles and four partly hidden route connections are inferred. Obtain dated evidence before replacing the explicit1985 convention or backdating parking/modern trees.
- [ ] Continue reducing surface-mask/terrain fragmentation without reducing forest density or changing the visible/physical ground; remeasure on another GPU. The convex broad-phase follow-up above removes428,907 redundant2025 triangles; its two fresh-context generation samples are21.0–25.1s. The earlier51.4s generation/7.5–12.9 wall FPS samples remain in the previous checkpoint report.

## 2005 path network from owner statement — 2026-12-07

- [x] Show the 2025 path network in 2005 on the owner's statement; keep explicit, reasoned exclusions and leave 1985 unchanged (data/overrides/era-2005-paths.json).
- [x] Pass148 unit +4 API tests, production build, 45 full browser and 34 era-surface checks.
- [ ] Ask the owner about the 51 excluded routes (especially the October4 playground walk and modern Solnechnaya sidewalks) and about any routes that were in fact built after 2005.

## Сиреневый15 house/yard model — 2026-12-07

- [x] Read the owner's ten2025 frames and Pastvu1985/2000 east views; record sources, occlusions and inferences (reports/sirenevy15_site_model.md, data/processed/evidence/sirenevy15-site-review.json).
- [x] Build a data-driven site model with identical geometry in every era and per-era palettes; west porch/round wall/ramp, NW forecourt stair, walled south drive, east granite and post-office porches, bank porch, ground-storey bands, yard paving/asphalt, inferred west-court cut.
- [x] Pass145 unit +4 API tests, production build and28 browser checks (scripts/validation/sirenevy15.mjs); record performance.
- [ ] Verify east-facade porch positions, the bank entrance and the NW stair top on site or from leafless-season imagery; measure the real ground-storey/plinth levels and the court/boulevard height difference.
- [ ] Replace inferred1985/2005 palettes with dated observations where found (only the east post-office stair is supported by Pastvu).

## 2005 presence / modern ground / shared geometry — 2026-12-07

- [x] Inspect9 usable2025 and3 displayed2010 public panorama views; preserve snapped coordinates, source years and access/occlusion limits. Independently re-audit all152 building-presence decisions; retain45 supported2005 objects, exclude later/unsupported objects without inventing construction dates.
- [x] Refine the existing2005 street-side foot corridor without a duplicate, with explicit five-year proxy uncertainty; retain the1985 line. Correct eight modern conifer anchors and add four separately inferred2005 conifers. Add the missing modern foot corridor beside the existing OSM cycleway and lawn separator; preserve vehicle access. Keep modern cycle/curb details out of old layers.
- [x] Fill existing raised bookshop planters with green ground and clip underlying paving; exclude random forest trunks from supported grass polygons while retaining separately observed trees. Preserve dated woodland masks and Central30 grove.
- [x] Separate shared2025 geometry from period finishes; add inferred2005 Sol6/Central30 tint observations from2010, fallback for unknowns and inspector attribution. Cache prepared imported-model vertex arrays across eras, keyed by shape/datum rather than material, with a48MiB estimated-array budget.
- [x] Pass138 unit +4 API tests, final production build and deterministic world/terrain/audit regeneration. Record unchanged-building/road scope and152-row chronology audit.
- [x] Pass34 final focused material/vertex/cache/surface Chrome checks;45 full movement/camera checks passed before the final data-only refinement. Inspect final sidewalk/tree/plaza views, record raw loaded-machine performance and stable resources. Save the coherent checkpoint on isolated branch codex/era-surfaces-20261207, excluding parallel owner work.
- [ ] Obtain a quiet-machine before/after performance comparison; current concurrent-load samples3.6–19.5FPS do not establish an FPS improvement. Vertex reuse and bounded cache retention are independently verified.
- [ ] Continue exact citywide matching where public views do not resolve edges: hidden forest margins, remaining sidewalks, every lowered crossing, planted-bed outlines and independently dated historic finishes. Current pass covers the12 listed references, not every edge of152 buildings.

## Woodland and park extent recheck — 2026-12-03

- [x] Reinspect dated Landsat1985-06-01 /2005-05-23 RGB and open Sentinel2025-06-02 with verified BOA calibration; retain source metadata, attribution and independently dated canopy evidence.
- [x] Audit all five modern parks separately and restore missed northern/eastern historical cores; use modern outlines only as review envelopes. Keep unsupported1985 P4 canopy unresolved and eastern strip beyond old crop unknown. Preserve existing masks, clearings, chronology and all roads/buildings.
- [x] Add30 inferred clipped canopy polygons (10/15/5); independently validate topology, source pixels and clearings; regenerate world/woodland GeoJSON and comparison figure. Document resolution limits and scope (land/evidence only).
- [x] Pass134 unit +4 API tests and final production build.
- [x] Pass52 final focused native Chrome checks over five parks, north/east woodland and repeated era generation; retain45 full regression checks. Record actual trees12159/11770/9356, measured FPS/environment and visual/occlusion limits in tree-cover-browser.json/performance.md.
- [x] Commit this checkpoint and push all current coherent commits to origin/main as requested.

## Denser dated forests / shared2025 building models — 2026-12-02

- [x] Add75% deterministic forest candidates within separate1985/2005/2025 woodland masks; preserve holes, dated routes, court/plaza/stop exclusions and original sampling sequence. Exclude building solids and4m around entrance markers; withhold conflicting photographic positions without moving them.
- [x] Use2025 building shells, imported models, facade materials, roof/balcony/porch details in every era where the house is present. Keep historical construction/presence dates and inventories33/45/152; keep roads/forests/terrain cuts/fences/street furniture period-specific. Separate the visual convention from unchanged evidence dates, retain asset credits in historical inspectors.
- [x] Pass131 unit +4 API tests, final production build,45 full movement/camera/atlas and30 focused forest/model browser checks. Inspect denser forest views and matched1985/2025 facade pairs; record native Chrome FPS/environment and stable repeated-generation resources. Verify forest corridors/holes, deterministic density settings and absence of Glinka in2005; record actual native scene counts5175/4465/7946 at vegetation.6.

## Low-rise model applicability — 2026-12-02

- [x] Audit all33 nominal3/4/5-floor records; distinguish2 already bound panel houses,3 brick residential houses,14 other low buildings and14 procedural floor fallbacks. Re-read available operator records; preserve source/access/series limits in reports/low-panel-eligibility.csv/json and tower_low_panel_integration.md.
- [x] Confirm supplied soviet_panel_building.glb is five-floor/two-entry; there are no separate supplied3/4-floor derivatives. Keep current2025 Sportivnaya7/9 bindings and unchanged runtime data.
- [ ] Rebuild Central10,Central12A,Yubileynaya4 as their own brick variants after address-specific window/balcony/roof comparison; do not transfer the panel shell merely because floor counts match.
- [ ] Establish real heights/uses at the14 procedural-five-floor records before assigning assets. No positive3/4-floor residential panel match established in the current152-building scope; any future derivative needs genuine row removal/reconstruction and address evidence.

## Seven sixteen-storey towers —2026-12-02

- [x] Confirm October4 authored basis at Sirenevy15/10/5/3 and Central28/20/22; add runtime diagnostics distinct from imported slab GLBs.
- [x] Check the published website separately: all seven deployed records still lack towerDetail. Distinguish the old public build from the updated localhost version; preserve a read-only deployment-data report. No publication made in this review.
- [x] Inspect readable2025 Yandex references, retain URLs/snapped-camera positions and occlusion limits. Add Central20/22 coloured refurbishment, Sirenevy5 commercial arches, visible interior loggia windows and separately observed brick/grey entrances. Keep original floor counts/geography/chronology; mark ground-tier metre estimates as inferred.
- [x] Validate with127 unit +4 API tests, production build, deterministic data regeneration,48 focused/45 full/4 final visual browser checks; inspect final arch frames and record measured native Chrome performance.
- [ ] Complete four-side reference coverage: Central28 requests remain limited; Sirenevy3 has only a readable close entrance; trees/coverage conceal remaining ends/entries at other addresses. Do not equate attempted directions with inspected elevations.
- [ ] Resolve Central22 northwest photographed entrance versus old southeast map marker. NW door is added without a number; SE remains unverified, one passport staircase retained. Check exact door fraction/approach and avoid treating the inferred projection as a survey.
- [ ] Measure structural profiles/first-floor heights independently. Three raised/taller ground-tier estimates prevent model intersections, but do not establish true metre heights. Locate the secondary round-opening wing at Sirenevy15 and the complete Sirenevy5 retail stairs/terrace before modelling them precisely.

## Open models for Solnechnaya even side —2026-12-02

- [x] Review address-level series sources for2/4/6/8/10/12/14, record inferred classifications and source conflicts in durable overrides; preserve all non-series geometry and temporal data.
- [x] Review five external model candidates and record authors/license/access limits; credit Alexander Motoonoff's CC BY4.0 candidate in README/ASSET_LICENSES without claiming an imported asset.
- [x] Pass105 unit +4 API tests, production build and16 focused browser/atlas checks; verify deterministic generation, series-only changes and unchanged33/45/152 inventories, with a recorded native Chrome performance sample.
- [x] Inspect the owner-supplied II-57 GLB; preserve the source, embedded/official CC BY4.0 author/source/license and hashes. Correct13sourcewindowrows to12; prepare deterministic3/5-section derivatives and glass UVs.
- [x] Use the adapted shell for2025 Solnechnaya2/4/6/8/14 with existing footprints/floor profiles, address-specific entrances/approaches and a procedural network-failure fallback. Credit Alexander Motoonoff, source/license and modifications in the shipped interface and repository.
- [x] Pass112 unit +4 API tests,6 structural/deterministic model checks,build,data/scope validation,45 full regression and45 final focused browser checks. Inspect both facades/all17 entrances,close foundation gaps,remove source self-shadow patterns and record native Chrome performance.
- [x] Review all11 twelve-storey houses and extend the modern imported shell to October2/8/10, Central18/30 and Sirenevy13; preserve all38 entrances, per-address heights, paths/curbs and geographic outlines. Support Central30 as two offset3-section blocks plus a narrow connector and October8/10 redundant outline vertices. Record series uncertainty and credits; modern-only gate retained.
- [x] Validate all11 imported-house bindings with115 unit +4 API tests,6 deterministic preparation checks,build,scope/determinism checks,45 regression,86 all-house and15 corrected Central30 browser checks. Inspect24 facade views/all38 entrances; record performance and preserve dated model/fallback gates.
- [ ] Independently match all elevations, window/balcony details and modern enclosures to each address; measure dimensions and historical finishes before calling the generic asset an exact А/12 replica. The current model-to-address fit remains inferred.
- [x] Search for a separate16-storey asset for10/12; identify arthaix's K7/16 Workshop item2626310476, inspect its public description/profile and record access/rights limits and rejected alternatives in reports/k716_model_review.md. No replacement claimed.
- [x] Review all11 sixteen-storey towers against nine primary operator cards, nine Domdata records, Citycard and indexed community claims; preserve К7/16 versus II-68 conflicts and unknown primary series. Find/audit alternative models outside Steam; select Randonavt44039b48f78a428eb6973dca12cab970 as the preferred reviewed CC BY4.0 visual analogue, not an exact series replica. Sources/rights/access: reports/tower_series_models.md.
- [x] Supersede the Randonavt candidate at the owner's request: use the existing authored October4 tower generator for all11 modern16-floor addresses, preserving separate outlines, floor profiles, original entrance positions and observed address treatments. Do not clone the clinic/annex/retaining walls. Add detailed loggia bays, end-wall finishes and per-profile roof rooms; explicitly label transferred/unseen details as inferred.
- [x] Audit the supplied soviet_panel_building.glb and official source metadata: input_render.png, CC BY4.0. Preserve original bytes, bake a deterministic derivative with its UV/material atlases, fit four staircase sections at Sportivnaya7/9 in2025, retain authored entrances/grounding and procedural failure fallback, add visible and packaged attribution.
- [x] Validate this checkpoint:122 unit +4 API tests, production build, deterministic model/world regeneration,76 focused and45 full browser checks. Inspect26 street-level facade views; record obstructed viewpoints and17.2-37.9 wall FPS with native Chrome158/IrisPlus655 environment in reports/tower_low_panel_integration.md.
- [ ] Finish address-specific all-side tower observation and exact windows/glazing/roof offsets when readable panoramas are accessible. Fresh Yandex requests returned limited on2026-12-02; reused observations and transferred details are distinguished in reports/tower_low_panel_integration.md. Do not label all11 tower replicas exact. Resolve conflicting series with technical passports when available.
- [ ] Identify actual3/4-floor residential panel buildings before assigning the new low model. Current low3/4-floor schools/clinics/retail are different building types; brick houses retain their separate geometry. Exact Sportivnaya7/9 facade/balcony counts and historic finishes remain open.

## Completed in the current checkpoint

- [x] Publish GitHub Pages with publish=true after diagnosing the skipped manual run; verify the public2025 game at https://buildtounderstand.dev/troitsk3dhistory/ in Chrome. Build/test/deploy passed in run46284581283; public photo/comment API remains separate and unconfigured.
- [x] Start normal visits directly in2025; synchronize minimap, HUD and photo/comment periods while preserving explicit historical reference links. Document the existing GitHub Pages publication workflow and separate persistent API settings in docs/hosting.md.
- [x] Validate2025 startup with105 unit +4 API tests, production build,14 focused startup checks and45 full browser/atlas checks; record native Chrome environment, loading/performance samples and visual review. No public hosting resources created.
- [x] Preserve playable character, collisions, independent mouse orbit and safe temporal relocation.
- [x] Set walking to 4.5 m/s and running to 7 m/s; keep Walk and Run as distinct gaits.
- [x] Make A/D turn camera and player together, retaining rear view.
- [x] Reconstruct surviving OSM geometry at 2025-12-31, preserving original input and limitations.
- [x] Add real FABDEM elevation, retained SRTM comparison, metre scale and explicit smoothing/apron modelling metadata.
- [x] Match collision grounding to rendered terrain triangles; remove false extra foundation window rows.
- [x] Add dated 1985/2005 woodland interpretations and 2025 OSM woodland with clearings.
- [x] Require period evidence for roads/footways; remove invented automatic sidewalks and unsupported historic paths.
- [x] Review both sides of houses 6/8/10/12 in panorama references and licensed views of 14.
- [x] Separate clear ceilings, floor pitch, plinth and rooftop; derive total heights from profiles.
- [x] Give 10/12 two exterior doors, distinct west/east porches, round opening at 10, plain wing at 12, stairs and ramps.
- [x] Improve west 12 civic stairs/canopy/pylon; house 14 gables and balcony sides; panel vestibules and balcony grouping.
- [x] Add 46 inferred photographic trees with explicit 2025 limits.
- [x] Correct the requested two northern low service volumes near 12; additionally model the important Vel pavilion and visible ventilation detail.
- [x] Integrate nine credited CC BY 3.0 photographic references into the independent atlas.
- [x] Fix observed thin-facade self-shadow artifacts and capture facade/utility visual checks.
- [x] Finish 44-check browser/performance rerun and five inspector/source smoke checks; regenerate reports, validate deterministic data/closed GeoJSON rings, update verification state and commit the coherent checkpoint.

## Evidence gaps and later fidelity work

- [ ] Verify remaining hidden utility elevations and historic finishes; 2025 visible door/vent/window/roof details now modelled. Dimensions and TP-501/CTP-50 assignments remain inferred.
- [ ] Acquire address-specific sections/measurements for the five houses; current total heights, slab pitch, plinth, canopy/stair metrics and hidden bays are estimates.
- [ ] Establish precise 1985/2005 finishes and entrance configurations, and 2025 survival/position of trees inferred from pre-2013 photos.
- [x] Read full official municipal rows for6/8/14: reported1976/1976/1977. Upgrade primary confidence; preserve secondary conflicts and unknown occupancy months.
- [ ] Establish construction stages of towers 10/12 in 1985; current snapshots omit them without claiming empty sites.
- [ ] Identify original USGS 1984 aerial scene and quantify georeferencing error. Keep publisher date and one-year road uncertainty explicit.
- [ ] Obtain permitted detailed 2005 aerial/plan evidence to locate courtyard and forest pedestrian routes. Google mosaic is linked only; Landsat does not resolve individual footpaths.
- [ ] Locate the 2014 landscaped forest-square footprint before placing its paths/props historically.
- [ ] Replace coarse DEM conditioning with survey-grade ground levels if available; establish historic earthworks independently.
- [ ] Improve foliage/canopy silhouettes, vehicles, fences, intersections and civilian realism from evidence; authored start/stop/turn clips remain open.
- [ ] Obtain local recognizability review; exact reconstruction has not been established.
- [x] Enable Pages when requested: published2026-11-29 at https://buildtounderstand.dev/troitsk3dhistory/; keep localhost:5173 running. Shared photos/comments still need a persistent API.

## Streetscape checkpoint additions

- [x] Correct house 14 entrances to the west and corroborate with 2025 panorama.
- [x] Add 15 separately dated entrance approaches plus frontage/utility access, with uncertainty notes.
- [x] Distinguish pedestrian/vehicle/cycle/dirt surfaces and expanded-map legend; render observed curbs and raised sidewalks with shared physical grounding.
- [x] Add observed bin, benches, fence/exercise detail and eight additional northern grove trees; improve 2025 northern utility elevations.
- [x] Increase forest candidates threefold while retaining dated masks and road/path exclusions; reduce crown triangle cost.
- [x] Inspect user-suggested Timelapse 1985/2005 for woodland and building presence; record what cannot be resolved. Check Wayback capture date separately from its 2025 release.
- [x] Add original synthetic wall material with complete prompt/provenance; preserve geometric floor counts and authored windows.
- [ ] Survey exact curb gaps/lowered crossings, path edge heights, complete exercise/playground perimeter and remaining courtyard props; present estimates as estimates.
- [ ] Locate detailed, permitted 1985/2005 building/path evidence. Timelapse cannot resolve individual entrances and narrow tracks; no exact old routes or new completion dates established from it.
- [ ] Replace synthetic facade interpretation with reusable, rectified address-specific photo materials if genuinely licensed dated source photography is obtained. Current house models are not exact photographic replicas.

- [x] Pass 32 unit tests, production build, 44 acceptance checks, six focused streetscape checks and deterministic data regeneration. Record final isolated 45.7–48.5 FPS on Iris Plus 655; retain density while reducing forest crown tessellation.


## Bicycle, comments and map checkpoint

- [x] X toggles an original bicycle with a seated animated rider at exactly 25 km/h; preserve 4.5/7 m/s foot movement and rear camera.
- [x] E opens persistent shared comments with an author name, era tag and building/outdoor location identity; verify separate visitor contexts, restart persistence, drafts, idempotence, validation and safe literal text.
- [x] Start comments API with local development; prepare Pages API URL configuration, Dockerfile and persistent-volume documentation.
- [x] Find the dated 2002 town plan and add evidenced main street corridors to 2005 (7 lines total); retain schematic/date uncertainty and avoid modern roundabout backdating.
- [x] Locate the hockey rink at Solnechnaya 4 and build its 2025 surface, white/blue enclosure, goals, open gate, shared grounding and minimap outline.
- [x] Fix 18 inflated context structures; generate a 92-row height audit and explicitly preserve 35 remaining floor fallbacks.
- [x] Add four observed frontage birches; retain photographic/historical uncertainty.
- [x] Pass 36 unit + 2 API tests, production build, 44 browser acceptance checks, 17 feature checks, and deterministic generation.
- [ ] Finish readable all-side panorama/primary dimension checks for remaining context buildings, especially Fizicheskaya campus interior, unnamed services and the small Solnechnaya 1 volume. Kindergarten 9 still partly obscured; inner garage rows inferred from the group.
- [ ] Locate exact 2005 pedestrian/courtyard route evidence: the 2002 plan resolves street topology, not individual narrow paths. Do not project the full modern network backwards.
- [ ] Survey the remaining 2025 path edges, curb gaps, utility openings and rink gate/goals dimensions; current inferred placement is not a measured reconstruction.
- [ ] Deploy a persistent public comments API and connect it to an authorized public site when its destination is available. No external publication has happened; local shared comments are ready.

- [x] Apply revised bicycle requirement: **21 m/s (75.6 km/h), 3× running**, derived from the shared run speed; update help/debug output and verify actual speed ratio plus rear-camera/dismount behavior.


## October block and bicycle pose checkpoint

- [x] Review modern October2/4/8 street/courtyard references and school6 street view; preserve exact source viewpoints and occlusion limits.
- [x] Join the missing school multipolygon and correct relation source links; keep its unknown earlier presence out of old snapshots.
- [x] Add observed entrance approaches, per-address profiles/loggias, low shop models/materials and gray-blue aggregate tower end walls with narrow window columns.
- [x] Add inferred paved passage behind14, observed4/8 playground/fence gap and modern tree/furniture placements.
- [x] Correct reflected left/right pedals, independent foot controls and Body pelvis; verify full crank cycles on the actual asset hierarchy.
- [ ] Obtain readable school interior/all-side elevations and different gym/wing heights; exact entrances/hidden walls are not established.
- [ ] Measure October2/4/8 floor/plinth/roof heights, remaining door assembly details and low-shop roof/arch geometry; current values and facade colors remain interpretations.
- [ ] Verify exact playground footprint/equipment/fence dimensions, all curb gaps, and whether the path behind14 permits vehicles. Keep historical presence/finish dates separate.


## Latest requested continuation

- [x] Integrate original1024px ground textures, metric UVs and six clouds; retain generation prompts/hashes.
- [x] Review/rebuild Solnechnaya2/4 and Centralnaya30 entries, facades, twelve approaches, frontage/end paths and observed trees/props.
- [x] Search2005/nearby maps/reports and dated winter newspapers; add two supported frontage accesses with temporal/geometry uncertainty.
- [x] Review/model five visible2025 bus shelters; keep modern replacement dates separate from2005 appearance.
- [x] Add eight archive leads, selected old-photo links and four approximate model/source comparison viewpoints.
- [x] Add2005 low timber hockey box from user testimony plus independent dated existence evidence; keep its unphotographed dimensions/finish inferred.
- [x] Replace uniform grids at eight panel addresses with differentiated section/stair window layouts, correct integer fallback bays and maintain a full93-building audit.
- [x] Add service doors/wing walls/canopies to modern panel entries; use shared grounding/collision and do not backdate newly observed details.
- [ ] Obtain an identified2005 photo of the Solnechnaya box: board color/height/outline/gate remain uncertain.
- [ ] Resolve2005 shelter shapes/locations and individual pedestrian routes; a new1500m² October sidewalk is documented in2004 but cannot yet be placed precisely.
- [ ] Verify every concealed/altered opening and entrance individually, especially school6, low utility/shop hidden sides and generic context. Current module counts are partial/inferred, not a complete counted elevation survey.
- [x] Final functional/browser checks (43 unit + 2 API, 44 acceptance + 21 feature + 26 focused browser checks), deterministic regeneration, generated reports and coherent Git checkpoint. Final standing-view FPS30.0–33.9 on Iris Plus655; full environment/limits in reports/performance.md.

## October / Central / Sirenevy extension —2026-11-28

- [x] Extend playable union through the two actual Yubileynaya intersections; preserve original region, clip new road crossings including segments with both endpoints outside scope.
- [x] Keep separate official OSM discovery/version data, manual corrections and runtime output. Add40 structures,133 total; never use mapping edits as build dates.
- [x] Extract23 operator passports with exact addresses; correct residential storey counts and year-level chronology. Preserve occupied/technical-level distinction and infer metre profiles explicitly.
- [x] Review22 panorama viewpoints/groups and original1985 bookshop sheet; introduce civic low/high volumes, circle aperture/stairs/bridge, raised plaza terrace and era-specific paving. Correct Sir6 inner courtyard facade, Sir15 continuous wall, tower end planes and Central14A end loggia from additional views.
- [x] Add supported historical main corridors and Sirenevy pedestrian axis; withhold uncertain1985 northern completion. Date2007 globe/MNS separately; retain ambiguity about the older large fountain.
- [x] Review extended terrain at1:1 scale; add five inferred aprons, preserve original FABDEM crop and separate terrace steps from ground relief. Regenerate conservative northern Landsat forest region; extend deterministic sampling without diluting old density, keep paths clear.
- [x] Optimize fixed-radius forest road exclusions and spatially cull180m forest batches. Preserve movement/camera and independent Canvas atlas.
- [ ] Complete individually readable **all-side** survey of new buildings: low utility/clinic/kindergarten wings, hidden residential ends/door assemblies, exact window totals and facade colors remain unresolved. `reports/expansion_building_audit.csv` lists coverage for every new/revised object;36 floor counts remain procedural across the full context inventory.
- [ ] Refine the plaza's south glazed hall (Sirenevy1A; the north library is a separate ordinary brick volume), exact terrace/planter footprints, original roof lights, entrance doors, and the2005 large fountain from dated photographic evidence. Current scene is a sourced approximation, not an exact replica.
- [ ] Find precise historic lateral/entrance paths and ground levels;2002 map/2005 newspaper support main corridors only. Full-resolution historical footprints/roof shapes and intra-year1985/2005 completion stages remain incomplete.
- [ ] Obtain surveyed terrain/spot heights or a reliable engineering topo plan. Current~30m source, smoothing and inferred aprons do not verify street-scale/historic earthworks.
- [x] Visually verify the original1988 DetskiyMir caption (construction1987); retain the conflicting local1986 chronology.
- [ ] Resolve original USGS1984 aerial identity and georeferencing error.

- [x] Add a full four-level2025 construction frame for October5A from dated reports, separate from verified2026 commissioning/operation. Keep later OSM plan use explicitly inferred and remove the conflicting footway continuation under the frame.
- [ ] Match October5A exact summer2025 outline, masonry/infill, fence/crane, basement openings and metric heights to readable dated photographs/plans. Current support grid/foundation/height and later-plan alignment remain inferred.
- [ ] Resolve intra-year occupancy for buildings reported complete1985/2005; year-level passports do not establish the exact summer date shown by the UI.

- [x] Expansion checkpoint validation:49 unit +2API, production build,44 full browser +16 expansion +21 feature +18 archive/south checks, deterministic source-preserving regeneration and closed GeoJSON rings. Isolated standing-view36.1–47.9FPS at1440×900/medium/.6/shadows on IrisPlus655; expanded-area samples and generation times retained.

## Октябрьский 4 refinement — 2026-11-28

- [x] Review all four sides of Октябрьский 4 from nine 2025 panorama viewpoints and the map entrance marker; record viewpoints, observations and limits.
- [x] Correct stepped-end window columns, add mosaic/brick finishes, five-bay loggias, street shopfront/plinth, courtyard ground floor and rooftop room.
- [x] Model courtyard подъезд 1 (vestibule + clad canopy) and the street clinic entrance (broad stair, column canopy, long ramp), plus SW ramp door, NE round porch, shop porch, lab annex and drive parapet walls, with walkable surfaces and colliders.
- [x] Add 2025-only approaches without changing the eight `october-entry-*` ids; unit tests, walk test, October browser checks and A/B performance record.
- [ ] Obtain dated/original structural evidence for October4 loggias and stepped-end layout before applying them to1985/2005. Current modern geometry remains2025-only; no source establishes its original configuration yet.
- [ ] Confirm exact end-wall window offsets (panoramas disagree, 0.62–0.75), vestibule/canopy sizes, step counts and the NE porch face on site or from a licensed photo.
- [x] Resolve `#run-toggle` visibility in the new help panel and update browser interaction; all44 acceptance checks pass. The earlier failed report is superseded.
- [x] Model the walled north drive as a dated terrain cut with proper street-end piers, continuous walls and estimated heights; re-centre the 2025 drive line.
- [x] Add the подъезд 1 switchback ramp and replace the misplaced courtyard playground with the observed fenced layout and equipment.
- [ ] Measure the drive drop, wall heights and playground outline on site (current values come from panorama perspective). Check whether the courtyard level elsewhere differs from FABDEM.

## UI, paired photo references and surface consistency — 2026-11-28

- [x] Introduce the Russian welcome tour, highlighted year selector, PT Sans with bundled OFL, region by era, a single actual street title, and the minimap at bottom left. Preserve help and movement controls.
- [x] Add F uploads of original photo plus frozen game JPEG and camera/location metadata; store pairs atomically in the shared SQLite API. Add the independent gallery, saved-view restore and owner-side `photos:export` command. Document persistent online storage separately from static hosting.
- [x] Close the F form by Escape or a backdrop click; retain inside clicks/drags and pending upload pairs.24 focused browser checks pass.
- [x] Add the NE Yubileynaya buildings, baths, stadium, former School1 and2025 fences/sports; remove the whole Glinka school placeholder from2005 as requested. Keep dates, user overrides and inferred shapes distinct.
- [x] Index758 local PastVu metadata cards and separately review eight dated images. Add the evidenced historical school, bath and simple stadium field; keep old paving, modern cladding and exact dimensions unresolved.
- [x] Review14 further Yandex entrance-marker groups and preserve those door coordinates in every present era, based separately on the user's continuity statement. Standardize the11 twelve-storey entrance assemblies without discarding each stair/ramp design.
- [x] Audit all151 buildings: authored entrances cover25 of54 residential buildings. Keep29 unresolved buildings visible in `reports/entrance_audit.csv`; do not label their fallback entries verified.
- [x] Reduce terrain conditioning sigma100→50m at1:1 scale, retaining raw FABDEM and dated local earthwork overrides.
- [x] Cut overlapping route surfaces and the grass beneath them, share the resulting geometry with physics, and ground the player on the visible surface. Remove route-blocking tree/furniture candidates while retaining original evidence coordinates for review; improve depth precision for facade overlays.
- [x] Add MIT with Aleksey Shlykov's authorship and an explicit Russian attribution requirement/example for reuse in games or other projects; add NOTICE, asset-license boundaries and a short Russian README.
- [x] Review the remaining24 residential address groups on the public Yandex map; add76 inspected points for22 houses, bringing authored coverage to52/54. Preserve grouped/unnumbered markers and alignment uncertainty.
- [ ] Resolve Sportivnaya3/5 renovation footprints and individual exterior doors; current public map review does not yield reliable numbered coordinates. Finish all-side/metric entrance verification, facade/window counts, historic courtyard paths and surveyed ground levels.
- [ ] Revisit the26 photographic tree candidates withheld by route/building/entrance clearance; confirm source location and survival instead of inventing a new position.
- [ ] Provision a persistent public photo/comment API when public hosting is requested; GitHub Pages alone cannot store shared uploads.

## Primary passports and OSM entrances — 2026-11-28

- [x] Extract seven further primary operator passports for Yubileynaya4, Sportivnaya7/9, Central10 and Shkolnaya9/11/13. Preserve the Central10 staircase-count conflict7/8 and distinguish material structure from later facade cladding.
- [x] Restore the seven pre1985 buildings in both old snapshots using separately attributed chronology; leave modern finishes/paths/fences dated independently. Era inventories86/96/151.
- [x] Place13 staircase doors at retained pre2025 OSM source nodes in five buildings; counts independently match passports. Keep blank numbering and unverified neutral porch geometry. Authored coverage30/54 residential buildings.
- [x] Verify all13 approaches remain reachable and grounded; preserve the modern-only Sportivnaya3/5 renovation blocks. Check walking, riding, rear camera, comments and photo dismissal.
- [ ] Recheck numbered Yandex markers/panoramas for these five buildings once the public interface is readable; this session returned a limited page. Locate the three precise Shkolnaya entrance approaches and measure their porches rather than inferring extra tracks.
- [ ] Resolve Central10's7/8 staircase count, the stated Yubileynaya4 pitched-roof metadata versus its simplified model, and exact historic geometry/finishes. Source facts and limits: reports/entrance_source_review.md.

## Service buildings and dated parish school — 2026-11-28

- [x] Replace the five-storey substation55 fallback with its3-storey main wing and low garage; review the2024 published facade photograph and east entrance marker. Add observed canopy/one support, estimated steps and a modern paved approach.
- [x] Date substation55 to2018 and the new parish school to2019; remove both from1985/2005. Keep the earlier2011 wooden school separate. Era inventories84/94/151.
- [x] Correct the ISAN gatehouse to one visible storey using the2025 panorama and2023 institutional album; preserve its unknown construction date/historic-presence uncertainty.
- [x] Give the parish school an exposed basement, high main level, arched east windows, pale stucco/dark plinth and shallow hipped roof. Keep metre heights and partly hidden long-facade bays inferred.
- [x] Share high/low civic wing geometry with camera collision; preserve one photographed rectangular canopy support in both rendering and collision. Add data-driven smooth stucco/cladding without external photo textures.
- [x] Add the institutional ISAN archive, six1988–2018 booklet links and three model/reference viewpoints to the atlas. Mark the booklet set as incompletely reviewed.
- [x] Pass81 Vitest +4 API tests, production build,44 full/14 service/12 frontage/21 feature browser checks, deterministic regeneration and scope clipping. Record nine isolated performance views with environment and retain working movement/camera/comments.
- [ ] Match the ISAN old/new laboratory wings and warehouses unambiguously to photographs/plans before replacing their remaining floor fallbacks. Current2013/2018 front references do not safely identify every volume.
- [ ] Measure the substation's garage roof split, doors/window totals, canopy and exact ramp/stair geometry; survey its complete perimeter and finishes. Current metric dimensions are inferred.
- [ ] Verify the parish school's hidden north/west entrances, ramps and roof dormer; locate the former wooden school. Do not use the parish's2011 start as the new building's completion date.
- [ ] Continue the remaining36 context floor counts. The later entrance-card pass reviewed all24 address groups, with Sportivnaya3/5 still lacking reliable door coordinates; complete all-side/metric verification remains open.

## Entrance cards and primary-date continuation — 2026-11-29

- [x] Preserve raw displayed card coordinates, independent OSM alignment distances, manual corner decisions and a reproducible generator.
- [x] Read seven full Akademservice passports; separate basement levels from6 above-ground floors and retain unresolved5-level wing geometry.
- [ ] Match the5-level wings of Fizicheskaya10/12/14 to source plans/panoramas; do not use total7 levels as7 above ground.
- [x] Pass85 unit +4 API tests, build,44 full +21 feature browser checks,74 new entrance approaches, deterministic generation/scope checks and nine-view measured performance. Keep two out-of-scope points separate.

## Dated clinic construction — 2026-11-29

- [x] Preserve dated2025 stage reports, primary2026 permit/opening facts and later OSM outline separately.
- [x] Render a full-height four-level frame with concave slabs, inferred supports/foundation and matching camera collision; retain an explicit metric/infill evidence gap.
- [x] Withhold only the conflicting2025 footway continuation; preserve its outside segment and raw geometry.
- [x] Pass89 unit +4 API tests, build,44 full +21 feature +9 construction browser checks, deterministic generation/scope tests and isolated performance measurements.

## Church source correction — 2026-11-29

- [x] Replace the five-floor church fallback with the two reported liturgical levels; retain pre-project30m height as inferred and make the rendered cross reach that total.
- [x] Use the published dark metal dome/roof finish and common foundation datum; retain capture/survival uncertainty and the2017 month conflict.
- [ ] Reconstruct the church's main/low-gallery/bell/porch volumes and all elevations from matched plans/panoramas. Present corrections do not establish an exact silhouette.
- [ ] Revisit the Troitsky2 exterior when a readable source is available; owner-page direct access returned a captcha and indexed image links410Gone. Do not infer its floor count from address text.

- [x] Pass91 unit +4 API tests, build,9 focused church browser checks with three measured views, deterministic regeneration/scope tests; record source access limits without inventing missing elevations.

## Twelve-storey panel houses — 2026-11-29

- [x] Review saved 2025 Solnechnaya 6/8 panoramas, licensed Solnechnaya 14 photos and the primary MNIITEP typical-section plan; retain exact source URLs and limitations.
- [x] Build the shared present-day II-57/12 section with four ordinary window columns, entrance-side stair windows, two tapered balcony columns per side, procedural glazing, panel seams and address-specific entrances. Apply to all 11 twelve-storey houses without changing the 16-storey towers.
- [x] Preserve separate evidence, authored bindings, generator and runtime; leave modern glazing out of 1985/2005. Pass deterministic regeneration, scope, 94 unit +4 API, 13 focused and 44 full browser checks; record nine-view performance.
- [x] Correct every 2025 rear elevation from the owner's photo/instruction: two-unit end groups, four-unit internal groups (angled/rectangular/rectangular/angled), three window columns between groups. Use separate rectangular and diagonal balcony geometry with matching parapets/glazing; check both footprint windings.
- [x] Pass 97 unit +4 API tests, build, deterministic regeneration/scope clipping and 15 focused panel browser checks; inspect rear screenshots at 6/8/14 and Central18 and record measured performance.
- [ ] Obtain readable address-specific all-side elevations or an on-site window/balcony count for each house, especially hidden lower bays and ends. Reconcile the current typical-section inference against actual renovations, balcony enclosure dates and measured facade widths.
- [ ] Profile and reduce the 2025 scene's 7.89 s generation and 24–27 FPS around panel houses on Iris Plus 655 while retaining the new geometry. Re-measure on at least one other GPU.

## Uploaded photo pairs and entrance approaches — 2026-11-29

- [x] Review all six F-uploaded 2025 photo/game-view pairs and retain private pixels outside Git. Add metadata-only source records and a per-photo review.
- [x] Give Solnechnaya 14's photographed south gable a separate tiled base, service pipe and canopy; add the rear green frame, gym and denser grove as explicitly inferred 2025 details.
- [x] Raise the 15 existing approach paths at Solnechnaya 6/8/10/12/14, show their concrete curb edges and prevent curbs from blocking crossing paths. Preserve 1985/2005 geometry.
- [x] Replace the abrupt terminal step at nine road-facing approaches (8/10/12 east/14) with a short surface-and-kerb taper; verify each end in Chrome while keeping 6 and 12 west level with their existing raised walkways.
- [x] Re-run 95 unit +4 API tests, production build, deterministic regeneration/scope clipping, 44 full browser checks, 6 streetscape checks and 13 focused dropped-kerb checks; retain the measured local Chrome results.
- [x] Pass 94 unit +4 API tests, build, deterministic regeneration/scope checks, 44 full browser checks and 6 focused streetscape checks. Record local Chrome performance.
- [ ] Calibrate the uploaded panorama viewpoints against independently identifiable ground features before asserting exact placement of the gym, grove, south-gable canopy depth and individual curb gaps. Current photo-to-game camera alignment is approximate.
- [ ] Obtain readable dated all-side views and/or field dimensions for each entrance/curb of Solnechnaya 6/8/10/12/14; current raised heights, widths and hidden wings are perspective estimates, not surveyed measurements.
- [ ] Independently locate each dropped curb/gate in an accessible ground-level view or field survey; the nine tapered joins are functional corrections, with exact length and orientation inferred.

## Historical road and entrance access checkpoint (2026-11-29)

- [x] Find/review the dated2002 anniversary plan again, record its limited resolution and preserve URLs/rights. Recheck1984 aerial metadata; record current viewer403 without claiming a fresh raster review.
- [x] Restore four missing2005 Solnechnaya courtyard/sidewalk continuities, extend the October8/10 courtyard and add the Shkolnaya/municipally documented Central–Sirenevy11 corridors with explicit alignment uncertainty.
- [x] Reuse listed2025 entrance/frontage geometry at dated complete houses:40 door lines in1985 and44 in2005, plus15/17 frontage/access lines. Fill nine short approach-to-drive gaps and the1985 Central30 courtyard return as inferred connections.
- [x] Keep chronology gates, separate period surfaces/lifts, source geometry evidence, withheld cases and a generated access audit. Preserve all396 modern routes and modern cross sections.
- [x] Pass100 unit +4 API tests, production build, deterministic regeneration/scope,19 focused browser checks and visual review of both-era approaches; record measured performance and retain earlier report appendices.
- [ ] Establish the remaining historic network from readable dated plans/photos: all doors outside the13 reviewed addresses, forest cross-paths, northern Sirenevy and the1985 Yubileynaya connections. The2002 schematic map cannot verify all narrow paths or their historic curb heights. **Do not mark every1985/2005 road reconstructed.**

## Strict historical building inventories — 2026-11-29

- [x] Audit all152 contemporary building records across1985/2005/2025; remove automatic historical presence for unknown-age baseline objects. Retain separately evidenced undated historical structures without fabricating construction years.
- [x] Attribute RAN hospital commissioning1995 from a first-person construction account and corroborating directory; retain only in2005/2025. Preserve existing residential dates, School1/bookshop/baths observations and the explicit Glinka omission.
- [x] Separate dated presencePeriods from completion dates, raw mapping and geometry. Generate456 per-era decisions and a152-row source-linked CSV; keep modern geometry/materials and72/87 historical routes unchanged. Snapshots33/45/152.
- [x] Pass105 unit +4 API tests, build, deterministic generation/scope and27 Chrome/atlas checks; inspect hospital comparison screenshots and record the native Chrome environment/performance.
- [ ] Recover address/outline-specific dated evidence for the withheld garages, minor shops/utilities, campus wings and historic additions; restore only individually identified objects. Institution founding years, business registration and schematic-map omissions are not sufficient. See reports/historical_buildings_review.md and building_chronology_audit.csv.
