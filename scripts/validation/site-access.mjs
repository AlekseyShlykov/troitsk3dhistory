const id='osm-relation-9604729';
// Walkable probes (edge-frame points converted by the page from the shared data).
const probes={westLanding:[6,14,1.2],westCourt:[6,14,6.5],eastGranite:[2,30.65,5.5],eastPost:[2,12.5,1],boulevard:[2,30.65,9],bankLanding:[1,8.5,1],nwStairTop:[6,-1.2,1.5],nwForecourt:[6,4,1.6],rampMid:[6,21,1.65]};

export async function checkSiteAccess(page,year,heights,check){
 const world=await page.evaluate(id=>{const b=window.__SOLNECHNAYA__.data.buildings.find(b=>b.id===id);return {footprint:b.footprint,parts:b.siteModel.value.parts.length};},id);
 const area=world.footprint.reduce((v,p,i)=>{const q=world.footprint[(i+1)%world.footprint.length];return v+p[0]*q[1]-q[0]*p[1];},0);
 const P=(edge,s,d)=>{const a=world.footprint[edge],q=world.footprint[(edge+1)%world.footprint.length],L=Math.hypot(q[0]-a[0],q[1]-a[1]),dx=(q[0]-a[0])/L,dz=(q[1]-a[1])/L,[nx,nz]=area>0?[dz,-dx]:[-dz,dx];return [a[0]+dx*s+nx*d,a[1]+dz*s+nz*d];};
  const s=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
  check(`${year}: house present with its authored site colliders`,s.buildingIds.includes(id)&&await page.evaluate(id=>window.__SOLNECHNAYA__.colliders().some(c=>c.id.startsWith(id+'-site-')),id));
  heights[year]={};
  for(const [name,[edge,s0,d0]] of Object.entries(probes)){
   const p=P(edge,s0,d0);await page.evaluate(p=>window.__SOLNECHNAYA__.teleport(p),p);await page.waitForTimeout(400);const st=await page.evaluate(()=>window.__SOLNECHNAYA__.state());
   heights[year][name]={y:+st.y.toFixed(3),free:st.free,grounded:st.grounded,actual:st.position};
  }
  const h=heights[year];
  check(`${year}: porches, ramp and forecourt are reachable`,Object.values(h).every(v=>v.free&&v.grounded));
  check(`${year}: west landing ~1.3 m above the lowered west court`,h.westLanding.y-h.westCourt.y>1.1&&h.westLanding.y-h.westCourt.y<1.5);
  check(`${year}: outer granite landing ~0.55 m above the boulevard`,Math.abs(h.eastGranite.y-h.westLanding.y)<.02&&h.eastGranite.y-h.boulevard.y>.4&&h.eastGranite.y-h.boulevard.y<.75);
  check(`${year}: main entrance and south service door share the higher tier`,Math.abs(h.eastPost.y-h.bankLanding.y)<.02&&h.eastPost.y-h.eastGranite.y>.8);
  check(`${year}: north-west stair rises from the forecourt to the north strip`,h.nwStairTop.y-h.nwForecourt.y>.5);
  check(`${year}: side ramp lies between landing and court`,h.rampMid.y<h.westLanding.y&&h.rampMid.y>h.westCourt.y);
}
