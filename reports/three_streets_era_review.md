# Юбилейная, Пушковых и Спортивная — референсы эпох и масштаб

Проверка 2026-12-10. Обе стороны улиц, торцы и доступные дворовые направления;40 записей, включая два снесённых дома Спортивной и прилегающий к Юбилейной фронт.194 новых направленных сектора из127 камер:83 сняты в2025,4 в2024,50 в2010,57 в2012. Дополнительно повторно использован читаемый боковой вид киоска13А из предыдущего обзора. Это покрытие кандидатов, а не утверждение о полной видимости каждого фасада.

Для2025 используются2025/2024; для2005 —2010/2012. Более поздние источники служат **приближением**, не доказывают неизменность до2005 и не задают дату строительства.1985 не получает новые варианты отделки. Панорамы с деревьями/чужим домом на переднем плане не использованы для копирования чужих фасадов.

Пять новых современных сборок: Юбилейная1/3/4/5 и Октябрьский9Б. В них добавлены плиточные швы/поля отделки, стеклянный первый этаж поликлиники, четыре ряда администрации, широкие балконные группы жилого4, светлые/красные поля детсада, двухэтажная пристройка9Б с синим низом. Контуры и исходные шесть входов4 сохранены. Повторы закрытых окон, балконные ограждения и метры — интерпретация.

Тринадцать отдельных вариантов2005: администрация3, жилой4, пристройка9Б, бывшая школа1, Спортивная11/13/13А, Пушковых3/4/6/7/8/9. Убраны современные плиточные швы администрации, изменены старые поверхности/рамы/кровля, часть балконов4 открыта. У киоска13А сохранена **скатная** кровля, показанная в2012; изменён её тёмный цвет, современный красный торец не перенесён назад.

Пушковых8 и Октябрьский9Б получают отдельно атрибутированное предполагаемое присутствие2005 по2012/2010. У9Б прежние процедурные5 этажей заменены двумя (корпус7.50м — оценка), сама16-этажная башня не изменена. Инвентари1985/2005/2025:67/229/265; даты постройки не придуманы.

Исправлен также общий порядок треугольников вальмовой кровли: Babylon.js вычислял нормали вниз, и односторонние крыши Пушковых3/7 и других низких домов исчезали сверху. Проверка теперь использует `VertexData.ComputeNormals`, как рендерер. Метры и управление этим исправлением не меняются.

Бывшая Спортивная1 остаётся без модели: достоверный исторический контур и собственный читаемый фасад не найдены. Старые3/5 остаются отдельными лицензированными аналогами с установленным периодом присутствия, а не копиями видимых соседних домов.

## Масштаб

Одна единица сцены равна метру. Независимое сравнение255 отрезков исходных WGS84 с геодезическим расстоянием на сфере даёт отношение1.001119–1.001398 (0.11–0.14%). Погрешность самой карты/ручных контуров в это число не входит. Все доступные исходные вершины совпадают после проекции в пределах округления, кроме отдельно интерпретированной границы Пушковых6;8 — ручной контур. Глобального искусственного сжатия карты нет.

Высоты по этажности, шаг этажей, цоколи и крыши остаются оценками. Недокалиброванный угловой расчёт по обрезанной вертикальной развёртке панорамы не применён как измерение. Нужны геодезические/паспортные высоты, чтобы заменить эти оценки измеренными значениями.

| Пара домов | Минимальный зазор контуров, м |
|---|---:|
| Юбилейная улица, 5 — Юбилейная улица, 3 | 17.42 |
| Юбилейная улица, 3 — Юбилейная улица, 1 | 61.49 |
| Юбилейная улица, 3 — Юбилейная улица, 4 | 33.12 |
| улица Пушковых, 7 — улица Пушковых, 9 | 18.24 |
| улица Пушковых, 6 — улица Пушковых, 8 | 7.88 |
| Спортивная улица, 6 — Спортивная улица, 7 | 94.06 |
| Спортивная улица, 6 — Спортивная улица, 8 | 26.77 |
| Спортивная улица, 7 — Спортивная улица, 9 | 29.35 |
| Спортивная улица, 8 — Спортивная улица, 9 | 96.98 |
| Спортивная улица, 13 — Спортивная улица, 13А | 4.69 |

Это кратчайшие плановые зазоры между исходными стенами, без выступающих балконов/крылец; номера на противоположных сторонах не обязательно стоят напротив друг друга. Для6/8 точность ручной границы ограничена. Полная40-строчная таблица высот/отношения к персонажу: `three-streets-scale-buildings.csv`; расчёты и ширины дорог: `three-streets-scale-audit.json`.

Сохранены заданные владельцем скорости4.5/7/21м/с (16.2/25.2/75.6км/ч). Быстрая игровая ходьба/езда сокращает время пути и влияет на ощущение расстояний. Орбитальная камера: вертикальный FOV60°, расстояние4.8м, цель1.35м; контрольные виды с человеческой высоты1.65м сделаны только в QA, без изменения управления. Дверь по умолчанию2.25м; высокие авторские стеклянные группы могут включать фрамуги. Автомобили имеют исходные метровые размеры: седан1.78×1.48×4.50м, SUV1.88×1.76×4.65м. Колёса велосипеда около0.68м с покрышкой, седло0.91м. Наблюдаемые деревья3.8–17м, процедурный базовый рост6–12м до возрастного коэффициента; точные кроны не измерены.

## Проверка и воспроизведение

Данные/география/датированные наблюдения/ручные параметры/генератор/применение эпох раздельны. `presentationPeriods` допускает только визуальные поля, не меняет контур/даты/присутствие. Без поддержанного варианта сохраняется существующая современная модель с предупреждением в инспекторе.

Референсы и ограничения: `data/processed/evidence/three-streets-era-review-2026-12-10.json`; ручные параметры: `data/overrides/three-streets-era-specs.json`. Исходные пиксели Яндекса доступны только в игнорируемом локальном кеше и не включены в Git/сборку. Текстуры и детали новые процедурные; лицензированные панельные модели/координаты подъездов не изменены.

Команды:

```sh
python3 scripts/generators/three_streets_eras.py
npm run data:build
python3 scripts/generators/reports.py --tables-only
python3 scripts/generators/three_streets_scale.py
npm test
npm run build
QA_URL=http://127.0.0.1:4183 node scripts/validation/three-streets-eras.mjs
```

## Final validation (completed2026-12-11)

243 unit tests +5 API tests and the production build pass.131 native Chrome checks pass across2025/2005/1985, with51 saved address/era view records and70 game screenshots. This includes actual rendered old assemblies, sky-facing pitched roofs, inventory/absence gates, free grounded walking on all three streets,7m/s running and20.984m/s measured bicycle travel toward the requested21m/s. Zero page/WebGL buffer errors. Actual idle skin height: 1.743524m; foot offset: -0.479mm. Vehicle source vertex extents exactly match the metre dimensions in the scale audit.

18 generated derivatives are byte-identical after replaying generation/build/table exports/scale audit; all66 raw/manual evidence inputs retain their hashes. Every footprint, construction/start/demolition date, road, land, environment and map metadata value is unchanged from the preceding commit. Fifteen building records carry the new visual/presence interpretations. Licensed assets are unchanged. Reproduction record: `three-streets-reproducibility.json`.

Measured environment: macOS, Intel i5-8259U2.30GHz,8GiB RAM, Iris Plus655/ANGLE Metal, native headless Chrome158.0.8127.109,1440×900, medium, shadows on, vegetation0.6. Production localhost build, one game QA browser. Initial readiness: 32.70s. Standing samples at Yubileynaya[608,503], camera yaw−2.2/pitch0.18/distance4.8, after1.8s settling over a4s wall-clock window. These are local measurements, not worst-case movement or other-machine guarantees; triangles are total scene inventory, not per-frame visible triangles.

| Era | Wall FPS | Generation, s | Inventory triangles | Meshes / materials / textures |
|---|---:|---:|---:|---:|
| 2025 | 19.5 | 29.23 | 12723203 | 7204 / 719 / 610 |
| 2005 | 20.9 | 48.51 | 13581470 | 6456 / 640 / 545 |
| 1985 | 25.1 | 31.07 | 12799593 | 4258 / 327 / 270 |

Raw runtime evidence: `three-streets-eras-browser.json`. Source years/occlusions and inferred height limits above remain in force.

## Поадресные наблюдения

| Адрес / запись | Современный вид | Старый вид / ограничение |
|---|---|---|
| Юбилейная улица, 5 | 2025 own front: five levels, four upper rows, pale pink square cladding, ochre cornice, long glazed ground floor. Rear/end concealed; those repetitions and all metre dimensions remain inferred. | Modern front readable;2010 candidates show foreground kindergarten/trees, not an old polyclinic elevation. Old finish remains unresolved. |
| Unidentified building | Long service/garage outline hidden by foreground clinic/trees; no own all-side facade verification. | Long service/garage outline hidden by foreground clinic/trees; no own all-side facade verification. |
| Unidentified building | Partial older brick corner behind fence; modern hidden. Existing inferred volume retained. | Partial older brick corner behind fence; modern hidden. Existing inferred volume retained. |
| Юбилейная улица, 3 | Own 2025 front and ends: four rows, pale square cladding, gray plinth, sparse air conditioners, white frames and stair glazing. Exact concealed openings and metric heights not surveyed. | 2010 own four-storey facade has old rendered finish and barred ground windows, not the modern tile grid; 2005 is a five-year proxy, unchanged geometry is an inference. |
| Юбилейная улица, 1 | Own 2025 glimpses through trees: two floors, white/light panels, red vertical fields. Keep H-shaped geography; hidden elevations inferred; no invented numbered porch. | Modern white/red two-level kindergarten glimpses; old vegetation masks target details. |
| Октябрьский проспект, 12 | Own modern3-level cream/orange/glazed music school retained;2010 proximity does not override known post2005 completion gate. | Own modern3-level cream/orange/glazed music school retained;2010 proximity does not override known post2005 completion gate. |
| Октябрьский проспект, 9Б | Own 2025 and2010 references identify a TWO-storey low annex, not a five-storey residential block. Attached sixteen-storey tower is a separate record. Gray render, blue lower band, white frames; decorative dark diamonds on the other elevation. | 2010 low two-storey white/gray shop annex; modern blue band/diamond decoration is not backdated. Window rhythm on hidden parts remains inferred. |
| Центральная улица, 15 | Modern green/white office glimpses; old foreground vegetation does not establish a dated own elevation. | Modern green/white office glimpses; old foreground vegetation does not establish a dated own elevation. |
| Юбилейная улица, 4 | 2025/2010 own views show buff brick, five floors, broad balcony stacks, mixed open/glazed enclosures, gray modern/red-brown older plinth. Six existing mapped entrance nodes retained; concealed per-unit arrangements are approximated. | 2010 own five-storey buff brick with reddish plinth, open metal rails and mixed older balcony enclosures. Exact enclosure history is unknown; 2005 uses this2010 proxy. |
| Октябрьский проспект, 12 | Own2025/2010 two-level red-brick commercial corner/arched glazing, existing interpreted civic form retained. | Own2025/2010 two-level red-brick commercial corner/arched glazing, existing interpreted civic form retained. |
| Спортивная улица, 5 | New eleven-storey5: supplement candidates partly show panel7; prior readable own2025 references retained. Historical5 is separate. | New eleven-storey5: supplement candidates partly show panel7; prior readable own2025 references retained. Historical5 is separate. |
| Спортивная улица, 7 | Own white5-storey panel glimpses2010/2012 and prior own2025 refs; preserve licensed geometry, four entrances. Individual old balcony enclosures unresolved. | Own white5-storey panel glimpses2010/2012 and prior own2025 refs; preserve licensed geometry, four entrances. Individual old balcony enclosures unresolved. |
| Центральная улица, 12 | Own modern/2010 green-and-white3-level commercial volume with curved glass corner; existing civic model retained. | Own modern/2010 green-and-white3-level commercial volume with curved glass corner; existing civic model retained. |
| Школьная улица, 11 | Nine-level brick housing partly hidden by trees/foreground4. Keep observed massing; exact balcony counts unresolved. | Nine-level brick housing partly hidden by trees/foreground4. Keep observed massing; exact balcony counts unresolved. |
| Школьная улица, 13 | Nine-level brick housing partly hidden; no unsupported new old finish. | Nine-level brick housing partly hidden; no unsupported new old finish. |
| Спортивная улица, 9 | Own5-storey panel glimpses/trees plus wrong foreground brick8. Preserve licensed geometry, four entrances; no inferred pixel texture. | Own5-storey panel glimpses/trees plus wrong foreground brick8. Preserve licensed geometry, four entrances; no inferred pixel texture. |
| Школьная улица, 10 · бывшая школа №1 | 2010 own school wing glimpses show older cream/brown rendered surfaces and white frames. Retain the previously interpreted three-storey wings/lower connector; exact old courtyard facade remains occluded. | 2010 own school wing glimpses show older cream/brown rendered surfaces and white frames. Retain the previously interpreted three-storey wings/lower connector; exact old courtyard facade remains occluded. |
| Спортивная улица, 3 | New eleven-storey3: prior2025 volume retained. Historical3 is separate. | New eleven-storey3: prior2025 volume retained. Historical3 is separate. |
| Октябрьский проспект, 9А | Own2025 white glazed pavilion, two floors; older white pavilion form broadly consistent, no need to invent brick facade. | Own2025 white glazed pavilion, two floors; older white pavilion form broadly consistent, no need to invent brick facade. |
| Спортивная улица, 8 | Own4-storey brick8 corners readable2012; prior modern geometry retained, hidden entry positions unresolved. | Own4-storey brick8 corners readable2012; prior modern geometry retained, hidden entry positions unresolved. |
| Спортивная улица, 6 | Own4-storey brick6 partly visible2010; prior modern facade retained. Individual old enclosure finishes unresolved. | Own4-storey brick6 partly visible2010; prior modern facade retained. Individual old enclosure finishes unresolved. |
| улица Пушковых, 7А | Modern previously reviewed buff brick retained; old candidates predominantly foreground2A/trees. | Modern previously reviewed buff brick retained; old candidates predominantly foreground2A/trees. |
| Спортивная улица, 11 | 2012 own low building shows pale green/cream horizontal siding and blue-gray metal hip roof; modern pink siding/mauve roof is not backdated. Seven-year proxy, not a2005 proof. | 2012 own low building shows pale green/cream horizontal siding and blue-gray metal hip roof; modern pink siding/mauve roof is not backdated. Seven-year proxy, not a2005 proof. |
| Спортивная улица, 13 | 2012 own two-level shop has pale buff brick, white frames and tall ground glazing. Modern dark frames/AC arrangement removed in the2005 proxy; old individual door divisions remain inferred. | 2012 own two-level shop has pale buff brick, white frames and tall ground glazing. Modern dark frames/AC arrangement removed in the2005 proxy; old individual door divisions remain inferred. |
| улица Пушковых, 7 | 2012 own yellow two-storey building, shaped pediment and two balconies; older roof is gray-blue. Existing dimensions/hidden facade rhythms retained as estimates. | 2012 own yellow two-storey building, shaped pediment and two balconies; older roof is gray-blue. Existing dimensions/hidden facade rhythms retained as estimates. |
| улица Пушковых, 9 | 2012 own five-storey brick facade, reddish plinth and darker shop entry. Keep photographed short-end balcony positions; concealed enclosures inferred. | 2012 own five-storey brick facade, reddish plinth and darker shop entry. Keep photographed short-end balcony positions; concealed enclosures inferred. |
| улица Пушковых, 1 | Selected candidates show neighbouring3/1 or trees; do not copy that facade onto1. | Selected candidates show neighbouring3/1 or trees; do not copy that facade onto1. |
| улица Пушковых, 3 | 2012 own light rendered two-storey pediment building (2010 candidate is wrong foreground). Geometry continuity inferred; no claim that2012 proves every2005 detail. | 2012 own light rendered two-storey pediment building (2010 candidate is wrong foreground). Geometry continuity inferred; no claim that2012 proves every2005 detail. |
| улица Пушковых, 6 | 2012 own red-brick townhouse frontage with cream projecting upper bays and green pitched roof. It is the nearest readable old source; geometry remains inferred from oblique views. | 2012 own red-brick townhouse frontage with cream projecting upper bays and green pitched roof. It is the nearest readable old source; geometry remains inferred from oblique views. |
| улица Пушковых, 10А | Garage gates readable modern; old distant gate line partly masked. Keep one-storey height; no precise old gate palette claimed. | Garage gates readable modern; old distant gate line partly masked. Keep one-storey height; no precise old gate palette claimed. |
| улица Пушковых, 5 | Modern own front partly visible; old selected cameras show foreground2A, not the target kindergarten. | Modern own front partly visible; old selected cameras show foreground2A, not the target kindergarten. |
| улица Пушковых, 10 | Trees/fence obscure own low building; no invented frontage. | Trees/fence obscure own low building; no invented frontage. |
| Спортивная улица, 13А | 2012 own side reference (extra-13a-2012 in prior review) shows white horizontal siding, small barred window and dark pitched roof. The roof remains pitched; modern red end is removed. Exact earlier door hidden. | 2012 own side reference (extra-13a-2012 in prior review) shows white horizontal siding, small barred window and dark pitched roof. The roof remains pitched; modern red end is removed. Exact earlier door hidden. |
| улица Пушковых, 10с2 | Selected old frontage is another low building; own elevation not established. | Selected old frontage is another low building; own elevation not established. |
| улица Пушковых, 12с49 | No reachable own panorama at internal12с49; existing provisional model retained. | No reachable own panorama at internal12с49; existing provisional model retained. |
| улица Пушковых, 4 | 2012 own red-brick/cream townhouse form and green roof. No full attic facade row; frontage placement and exact unit dimensions remain inferred. | 2012 own red-brick/cream townhouse form and green roof. No full attic facade row; frontage placement and exact unit dimensions remain inferred. |
| улица Пушковых, 2А | Contemporary six-level correction retained from prior review.2012 candidates do not establish this current volume in2005; keep absent. | Contemporary six-level correction retained from prior review.2012 candidates do not establish this current volume in2005; keep absent. |
| Спортивная улица, 3 (пятиэтажка 1-515, снесена) | Old candidates are brick6/panel7 or foliage, not a readable own former3 facade. Keep separately dated licensed analogue. | Old candidates are brick6/panel7 or foliage, not a readable own former3 facade. Keep separately dated licensed analogue. |
| Спортивная улица, 5 (пятиэтажка 1-515, снесена) | Old candidates are panel7/foliage, not a readable own former5 facade. Keep separately dated licensed analogue. | Old candidates are panel7/foliage, not a readable own former5 facade. Keep separately dated licensed analogue. |
| улица Пушковых, 8 | Own2012 house8 shows two main floors, red brick, cream bays and green roof. Display in2005 is explicitly inferred using the requested near2010 proxy; construction year and1985 presence remain unknown. | Own2012 house8 shows two main floors, red brick, cream bays and green roof. Display in2005 is explicitly inferred using the requested near2010 proxy; construction year and1985 presence remain unknown. |
