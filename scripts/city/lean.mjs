/** Notes and lists of sources are half of the city data. The walk needs neither: only whether
 * something has a source at all, and the first one, which names the kind of a lamp. */
const remarks=new Set(['note','geometryNote']);
export const lean=world=>JSON.parse(JSON.stringify({...world,evidence:[]},(key,value)=>
  remarks.has(key)&&typeof value==='string'?undefined:key==='evidence'&&typeof value?.[0]==='string'?value.slice(0,1):value));
/** Notes and sources of the houses, for those who ask about one. Its shape is known without them. */
const shape=['eraModel','siteModel','cottage'];
export const about=world=>({evidence:world.evidence,buildings:world.buildings.map(b=>
  ({...b,...Object.fromEntries(shape.filter(k=>b[k]).map(k=>[k,{...b[k],value:undefined}]))}))});
