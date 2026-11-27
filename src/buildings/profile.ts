import type { Building } from '../world/types';

/** Floor-to-floor heights include slabs; they are not clear ceiling heights. */
export function buildingProfile(b:Building) {
  const p=b.verticalProfile?.value;
  const floors=p?.floorHeights??Array.from({length:b.floors.value},()=>b.architecture?.value.floorHeight??2.85);
  if(floors.length!==b.floors.value||floors.some(h=>!Number.isFinite(h)||h<=0))throw new Error('Invalid floor profile: '+b.id);
  const plinth=p?.plinth??.36,roofSlab=p?.roofSlab??.24,technicalHeight=p?.technicalHeight??0;
  const levels=[plinth];for(const h of floors)levels.push(levels.at(-1)!+h);
  const bodyHeight=p?levels.at(-1)!+roofSlab:b.height.value;
  // Existing unprofiled context retains its attributed overall height.
  if(!p){const factor=(bodyHeight-roofSlab-plinth)/(levels.at(-1)!-plinth);for(let i=1;i<levels.length;i++)levels[i]=plinth+(levels[i]-plinth)*factor;}
  return {levels,bodyHeight,technicalHeight,totalHeight:bodyHeight+technicalHeight};
}
