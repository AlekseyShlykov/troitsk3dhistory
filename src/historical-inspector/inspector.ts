import type { Attribute, Building, Confidence, Evidence, HistoricalDate, Year } from '../world/types';
import {BUILDING_MODEL_YEAR,buildingFinishAt,presentationAt} from '../buildings/presentation';
import { confidenceColors } from '../world/confidence';
export const escapeHTML=(value:unknown)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function formatDate(date:HistoricalDate) {
  if(date===null)return 'Not yet established';
  if(typeof date==='number')return String(date);
  if(date.approximate!==undefined)return 'c. '+date.approximate;
  return (date.earliest??'?')+'–'+(date.latest??'?');
}
const badge=(c:Confidence)=>`<span class="confidence" style="--swatch:${confidenceColors[c]}">${c}</span>`;
export function attributeRow<T>(label:string,attribute:Attribute<T>,formatted?:string) {
  return `<dt>${escapeHTML(label)}</dt><dd>${escapeHTML(formatted??attribute.value??'Not yet established')}${badge(attribute.confidence)}${attribute.note?`<p class="note">${escapeHTML(attribute.note)}</p>`:''}</dd>`;
}
export function buildingHTML(b:Building,evidence:Evidence[],year:Year) {
  const modelYear=BUILDING_MODEL_YEAR;
  const ids=new Set([b.completed,b.started,b.height,b.floors,b.series,b.presence,...(b.modelAsset?[b.modelAsset]:[]),...(b.lowPanelAsset?[b.lowPanelAsset]:[]),...(b.towerDetail?[b.towerDetail]:[]),...(b.entrances?[b.entrances]:[]),...(b.entranceCards?[b.entranceCards]:[]),...(b.entranceDesign?[b.entranceDesign]:[]),...(b.appearance?[b.appearance]:[]),...(b.verticalProfile?[b.verticalProfile]:[]),...(b.lowRise?[b.lowRise]:[]),...(b.facadeWindows?[b.facadeWindows]:[]),...(b.wallFinishes?[b.wallFinishes]:[])].flatMap(a=>a.evidence));
  const finish=buildingFinishAt(b,year);for(const id of finish.evidence)ids.add(id);
  const presentation=presentationAt(b,year);
  return `<p>${b.kind==='church'?'A local landmark':'A piece of the neighbourhood'} in ${year}. ${b.osmId>0?'The mapped footprint comes from OpenStreetMap.':'Контур и детали интерпретированы по указанным источникам; точность приблизительная.'}</p><dl>`+
    attributeRow('Completed',b.completed,formatDate(b.completed.value))+
    attributeRow('Construction began',b.started,formatDate(b.started.value))+
    attributeRow('Floors',b.floors)+attributeRow('Height',b.height,(b.height.confidence==='verified'?'':'≈ ')+b.height.value.toFixed(1)+' m')+
    (b.verticalProfile?attributeRow('Шаг этажа (с перекрытием)',b.verticalProfile,[...new Set(b.verticalProfile.value.floorHeights)].map(h=>h.toFixed(2)).join(' / ')+' м')+`<dt>Цоколь / кровля / надстройка</dt><dd>${b.verticalProfile.value.plinth.toFixed(2)} / ${b.verticalProfile.value.roofSlab.toFixed(2)} / ${b.verticalProfile.value.technicalHeight.toFixed(2)} м</dd>`:'')+
    `<dt>Вид модели</dt><dd>${presentation?`Вариант для ${year} года по референсу ${presentation.observedYear} года. ${escapeHTML(presentation.note)} Более поздняя панорама служит приближением и не доказывает неизменность до ${year}.`:'Модель 2025 года применяется во всех эпохах. Наличие здания определяется выбранным годом; историческая отделка этим не подтверждается.'}</dd>`+
    (finish.observation?`<dt>Отделка выбранного периода</dt><dd>${escapeHTML(finish.observation.note)} Источник: ${finish.observation.observedYear}; период модели: ${year}. Цвет приблизительный.</dd>`:'')+
    attributeRow('Architectural series',b.series)+attributeRow<unknown>('Facade & balconies',b.appearance??b.facade,b.appearance&&modelYear>=b.appearance.value.from?'Объёмная интерпретация по фотоматериалам; параметры приблизительные':'Историческая отделка не подтверждена')+
    (b.modelAsset&&modelYear>=b.modelAsset.value.from?`<dt>Основа 3D-модели</dt><dd><a href="https://sketchfab.com/3d-models/ii-57-f05c7cf6e11247eeb4809880a93426e6" target="_blank" rel="noreferrer">II-57 — Alexander Motoonoff (@motoonoff)</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a><p class="note">Адаптация: 12 этажей, секции, масштаб, материалы и адресные входы. Точное совпадение с домом не подтверждено.</p></dd>`:'')+
    (b.lowPanelAsset&&modelYear>=b.lowPanelAsset.value.from?`<dt>Основа 3D-модели</dt><dd><a href="https://sketchfab.com/3d-models/soviet-panel-building-54501c691e25441ca2894f3c15227a1b" target="_blank" rel="noreferrer">Soviet Panel Building — input_render.png</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a><p class="note">Пять этажей, повторение секций, масштаб, тёплый оттенок и адресные входы. Модель — приблизительный аналог; точная серия и отдельные окна уточняются.</p></dd>`:'')+
    (b.towerDetail?.value.basis==='october4'&&modelYear>=b.towerDetail.value.from?`<dt>Основа модели башни</dt><dd>Наша модель Октябрьского проспекта, 4; отдельные контур, входы, отделка и высота этого адреса. Невидимые детали и перенесённые элементы приблизительные.</dd>`:'')+
    (b.lowRise?attributeRow('Низкое строение',b.lowRise,'Самостоятельная модель, размеры и скрытые стороны приблизительные'):'')+
    (b.facadeWindows?attributeRow('Схема окон',b.facadeWindows,modelYear>=2025?'Отдельные квартирные и лестничные проёмы по секциям; остекление балконов отдельно. Скрытые участки уточняются.':'Современная схема проёмов не перенесена в этот период'):'')+
    (b.stairwells?attributeRow('Лестничные секции / подъезды по паспорту',b.stairwells):'')+
    (b.entranceCards?attributeRow('Подъезды по карточкам',b.entranceCards,b.entranceCards.value.map(e=>e.label).filter(Boolean).join(', ')+' · двери на фасаде поставлены приблизительно'):'')+
    (b.entrances?.value.length||b.entrances&&!b.entranceCards?attributeRow('Наружные входы',b.entrances,String(b.entrances.value.length)+' · положения приблизительные'):'')+
    (b.entranceDesign?attributeRow('Входная группа',b.entranceDesign,({'panel-vestibule':'Низкий тамбур с металлическими створками','tower-stair':'Остеклённый тамбур, широкий марш, навес на опорах','tower-ramp':'Поднятый вход с лестницей и пандусом','tower-brick':'Кирпичный тамбур, металлические створки, лестница и пандус','generic':'Обобщённая'})[b.entranceDesign.value.kind]):'')+
    attributeRow('Historical presence',b.presence)+`</dl><p class="note">${b.observedPeriods?'Показано только для '+b.observedPeriods.join(', ')+'. Пропуск в других годах означает пробел в сведениях, а не доказанное отсутствие.':'Недатированные здания не добавляются в старые эпохи без свидетельств. Отсутствие модели не доказывает, что на месте не было стройки или другого здания.'}</p><div class="eyebrow" style="margin-top:24px">SUPPORTING SOURCES</div>`+
    [...ids].map(id=>evidence.find(e=>e.id===id)).filter((e):e is Evidence=>!!e).map(e=>`<a class="source-link" href="${escapeHTML(e.url)}" target="_blank" rel="noreferrer">${escapeHTML(e.title)}</a><p class="note">${escapeHTML(e.status)}</p>`).join('')+
    (b.osmId>0?`<a class="source-link" href="https://www.openstreetmap.org/${b.id.startsWith('osm-relation-')?'relation':'way'}/${b.osmId}" target="_blank" rel="noreferrer">View this footprint on OpenStreetMap</a>`:'');
}
