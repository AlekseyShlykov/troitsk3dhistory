import type { Attribute, Building, Confidence, Evidence, HistoricalDate, Year } from '../world/types';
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
  const ids=new Set([b.completed,b.started,b.height,b.floors,b.series,b.presence].flatMap(a=>a.evidence));
  return `<p>${b.kind==='church'?'A local landmark':'A piece of the neighbourhood'} in ${year}. The geographical footprint comes from OpenStreetMap.</p><dl>`+
    attributeRow('Completed',b.completed,formatDate(b.completed.value))+
    attributeRow('Construction began',b.started,formatDate(b.started.value))+
    attributeRow('Floors',b.floors)+attributeRow('Height',b.height,b.height.value.toFixed(1)+' m')+
    attributeRow('Architectural series',b.series)+attributeRow('Facade & balconies',b.facade,'Procedural architectural interpretation')+
    attributeRow('Historical presence',b.presence)+`</dl><p class="note">Unknown-age structures retain contemporary footprints in earlier years. Absence before a completion date does not prove that no construction site existed.</p><div class="eyebrow" style="margin-top:24px">SUPPORTING SOURCES</div>`+
    [...ids].map(id=>evidence.find(e=>e.id===id)).filter((e):e is Evidence=>!!e).map(e=>`<a class="source-link" href="${escapeHTML(e.url)}" target="_blank" rel="noreferrer">${escapeHTML(e.title)}</a><p class="note">${escapeHTML(e.status)}</p>`).join('')+
    `<a class="source-link" href="https://www.openstreetmap.org/way/${b.osmId}" target="_blank" rel="noreferrer">View this footprint on OpenStreetMap</a>`;
}
