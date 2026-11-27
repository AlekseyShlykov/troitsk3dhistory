import './ui/research.css';
import { MapView } from './minimap/map';
import { snapshot, stageAt } from './timeline/snapshot';
import { buildingHTML, escapeHTML, formatDate } from './historical-inspector/inspector';
import type { Building, WorldData, Year } from './world/types';

const app=document.querySelector<HTMLDivElement>('#research-app')!;
const $=<T extends HTMLElement>(selector:string)=>document.querySelector<T>(selector)!;
async function start(){
  const response=await fetch(`${import.meta.env.BASE_URL}data/world.json`);if(!response.ok)throw new Error('Street dataset unavailable. Run npm run data:build.');
  const data:WorldData=await response.json();let year:Year=2025,query='',selected:Building|undefined;
  app.innerHTML=`<header class="atlas-header"><a class="atlas-brand" href="./">Солнечная<span>.</span></a><span class="atlas-label">RESEARCH ATLAS</span><a class="return-link" href="./">Take a walk</a></header>
    <main class="atlas"><div class="atlas-intro"><div class="eyebrow">TROITSK, MOSCOW · 55.4686° N, 37.2921° E</div><h1>A street, pieced together.</h1><p>Explore the evidence behind the reconstruction. Every attribute has its own confidence; gaps and disagreements stay visible.</p></div>
    <div class="atlas-toolbar"><div class="atlas-years" aria-label="Research period">${[1985,2005,2025].map(y=>`<button data-year="${y}" class="${y===2025?'active':''}" aria-pressed="${y===2025}">${y}</button>`).join('')}</div><label class="atlas-search"><span>Find a building</span><input id="building-search" placeholder="Address, house number, or OSM ID" type="search" /></label><label class="color-toggle"><input id="confidence-toggle" type="checkbox" checked />Confidence colors</label><button id="download-data" class="subtle-button">Download dataset</button></div>
    <div class="atlas-layout"><section class="atlas-map-panel"><div class="atlas-map-title"><span>BUILDING FOOTPRINTS</span><span id="visible-count"></span></div><canvas id="atlas-map" aria-label="Interactive map. Select a footprint or a building in the inventory."></canvas><div class="atlas-legend"><span><i style="background:#66b8a2"></i>Verified</span><span><i style="background:#d5ad65"></i>Inferred</span><span><i style="background:#a4a0d6"></i>Procedural</span><span><i style="background:#c38e8a"></i>Unknown</span></div><p class="map-attribution">Construction-date confidence · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors, ODbL</a></p></section>
    <aside class="atlas-inspector"><div class="eyebrow">A CLOSER LOOK</div><h2 id="selected-title">Select a building.</h2><div id="selected-info"><p>Choose a footprint on the map or an address below to inspect its timeline and supporting sources.</p></div></aside></div>
    <section class="coverage"><div><span id="total-stat"></span><p>mapped buildings</p></div><div><span id="dated-stat"></span><p>with a reported completion date</p></div><div><span id="verified-stat"></span><p>with directly verified dates</p></div><div><span>0</span><p>licensed archival photos integrated</p></div></section>
    <section class="atlas-section"><div class="section-title"><div><div class="eyebrow">THE SHARED TEMPORAL DATASET</div><h2>Building inventory</h2></div><span id="inventory-count"></span></div><div class="inventory-scroll"><table><thead><tr><th>Address / name</th><th>Floors</th><th>Completed</th><th>Confidence</th><th>Presence in ${year}</th></tr></thead><tbody id="inventory"></tbody></table></div></section>
    <section class="atlas-section"><div class="eyebrow">A RECORD OF WHAT WE KNOW</div><h2>Sources & open questions</h2><div class="source-grid">${data.evidence.map(e=>`<article class="source-card"><span class="source-kind">${escapeHTML(e.kind)}</span><h3><a href="${escapeHTML(e.url)}" target="_blank" rel="noreferrer">${escapeHTML(e.title)}</a></h3><p>${escapeHTML(e.notes)}</p><div>${escapeHTML(e.status)}<br/>${escapeHTML(e.license)}</div></article>`).join('')}</div></section>
    <section class="atlas-section limitations"><div class="eyebrow">WORK STILL TO DO</div><h2>The gaps are part of the record.</h2><ul>${data.meta.limitations.map(n=>`<li>${escapeHTML(n)}</li>`).join('')}<li>The reported 1984 satellite image needs an original USGS scene ID, capture-date verification, coverage check, resolution and license before any imagery is used.</li><li>Historical photographs, street imagery and elevation rasters have not been incorporated. No archival image licenses have been assumed.</li></ul><p class="snapshot-note">Geographic baseline: ${escapeHTML(data.meta.osmSnapshot)}.</p></section>
    <footer class="atlas-footer"><span>Solnechnaya · An evolving reconstruction</span><a href="./">Return to the street</a></footer></main>`;
  const map=new MapView($<HTMLCanvasElement>('#atlas-map'),data);map.research=true;
  function download(value:unknown,name:string){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function choose(b:Building){
    selected=b;map.selected=b.id;$('#selected-title').textContent=b.name??b.address;
    $('#selected-info').innerHTML=buildingHTML(b,data.evidence,year)+`<button id="export-override" class="subtle-button">Export editable override</button><p class="note">Merge this record into data/overrides/buildings.json, then run npm run data:build. Overrides survive future collection.</p>`;
    $('#export-override').onclick=()=>download({buildings:{[b.id]:{completed:b.completed,started:b.started,demolished:b.demolished,floors:b.floors,height:b.height,series:b.series,facade:b.facade,states:b.states}}},b.id+'-override.json');
    draw();
  }
  function draw(){map.draw(snapshot(data,year),null,0,true);}
  function render(){
    const current=snapshot(data,year);$('#visible-count').textContent=current.length+' visible in '+year;
    const filtered=data.buildings.filter(b=>(b.address+' '+b.name+' '+b.id).toLowerCase().includes(query));
    $('#inventory-count').textContent=filtered.length+' records';
    $('#inventory').innerHTML=filtered.sort((a,b)=>a.address.localeCompare(b.address,'ru',{numeric:true})).map(b=>`<tr class="${b.id===selected?.id?'selected':''}"><td><button data-id="${b.id}">${escapeHTML(b.name??b.address)}</button><small>${escapeHTML(b.id)}</small></td><td>${b.floors.value}</td><td>${formatDate(b.completed.value)}</td><td><span class="confidence ${b.completed.confidence}">${b.completed.confidence}</span></td><td>${stageAt(b,year)}</td></tr>`).join('');
    $('thead th:last-child').textContent='Presence in '+year;
    $('#total-stat').textContent=String(data.buildings.length);$('#dated-stat').textContent=String(data.buildings.filter(b=>b.completed.value!==null).length);$('#verified-stat').textContent=String(data.buildings.filter(b=>b.completed.confidence==='verified').length);
    for(const button of document.querySelectorAll<HTMLButtonElement>('[data-id]'))button.onclick=()=>choose(data.buildings.find(b=>b.id===button.dataset.id)!);
    if(selected)choose(selected);else draw();
  }
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-year]'))button.onclick=()=>{year=Number(button.dataset.year) as Year;for(const b of document.querySelectorAll('[data-year]')){const active=Number((b as HTMLElement).dataset.year)===year;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));}render();};
  $('#building-search').addEventListener('input',e=>{query=(e.target as HTMLInputElement).value.toLowerCase();render();});
  $('#confidence-toggle').addEventListener('change',e=>{map.research=(e.target as HTMLInputElement).checked;draw();});
  $('#download-data').onclick=()=>download(data,'solnechnaya-temporal-dataset.json');
  $('#atlas-map').addEventListener('click',e=>{const b=map.hit(e.clientX,e.clientY,snapshot(data,year));if(b)choose(b);});
  window.addEventListener('resize',draw);render();
}
void start().catch(e=>{app.textContent=String(e);});
