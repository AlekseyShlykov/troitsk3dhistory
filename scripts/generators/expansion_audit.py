"""Per-building review coverage and terrain spans; never silently verify gaps."""
import csv,json,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'scripts/geospatial'))
from terrain import sample
w=json.loads((ROOT/'public/data/world.json').read_text());dem=json.loads((ROOT/'public/data/elevation.json').read_text());old=set(json.loads((ROOT/'data/processed/evidence/expansion-baseline.json').read_text())['buildingIds']);review=json.loads((ROOT/'data/processed/evidence/expansion-review.json').read_text());overrides=json.loads((ROOT/'data/overrides/expansion.json').read_text())['buildings'];by_id={}
frontage=ROOT/'data/processed/evidence/yubileynaya-review.json'
frontage_review=json.loads(frontage.read_text()) if frontage.exists() else {'views':[]}
frontage_overrides=ROOT/'data/overrides/yubileynaya.json'
if frontage_overrides.exists():overrides.update(json.loads(frontage_overrides.read_text())['buildings'])
for v in review['views']+frontage_review['views']:
 for id in v['buildings']:by_id.setdefault(id,[]).append(v)
rows=[]
for b in w['buildings']:
 if b['id'] in old and b['id'] not in overrides:continue
 views=by_id.get(b['id'],[]);v=b.get('verticalProfile',{}).get('value',{});sources=set(b['floors']['evidence']+b['completed']['evidence'])
 floor_note='Primary operator count' if any('operator-' in x for x in sources) else 'Reference interpretation' if b['floors']['confidence']=='inferred' else 'Generic context: individual readable elevation still needed'
 if views:status='Partial reference views; inspect obstruction notes'
 elif b.get('civic'):status='Ensemble/source interpretation; individual all-side review incomplete'
 else:status='No individually readable panorama; exact silhouette unresolved'
 h=[sample(dem,dem['heights'],*p) for p in b['footprint']];years=b.get('observedPeriods','Legacy behavior / date logic')
 rows.append([b['id'],b['address'],'new' if b['id'] not in old else 'existing revised',b['floors']['value'],b['floors']['confidence'],floor_note,b['height']['value'],b['height']['confidence'],';'.join(map(str,v.get('floorHeights',[]))),round(max(h)-min(h),3),b['completed']['value'],b['completed']['confidence'],years,status,';'.join(str(i['displayedYear']) for i in views),';'.join(i['url'] for i in views)])
with (ROOT/'reports/expansion_building_audit.csv').open('w') as f:
 writer=csv.writer(f,lineterminator='\n');writer.writerow(['id','address','scope','storeys','floor_confidence','floor_basis','model_max_height_m','height_confidence','floor_pitch_m','conditioned_footprint_ground_span_m','completed','date_confidence','observed_periods','visual_coverage','view_years','view_urls']);writer.writerows(rows)
# Separate architectural terraces from source terrain. Do not call these deltas a survey.
source=json.loads((ROOT/'data/processed/geography/elevation-fabdem.json').read_text());terrain_rows=[]
for b in w['buildings']:
 if b['id'] not in dem['conditioning']['buildingPadIds']:continue
 ranges=[]
 for grid in [source,dem]:
  heights=[sample(grid,grid['heights'],*p) for p in b['footprint']];ranges.append(round(max(heights)-min(heights),3))
 terrain_rows.append(dict(id=b['id'],address=b['address'],sourceFootprintSpanMetres=ranges[0],modelFootprintSpanMetres=ranges[1]))
(ROOT/'reports/expansion-terrain-review.json').write_text(json.dumps(dict(date='2026-11-28',confidence='inferred',scale=dict(horizontal=1,vertical=1),source='Unchanged FABDEM V1-2 crop; ~30m bare-earth source, not surveyed street levels',processing=dem['conditioning'],pads=terrain_rows,limitations=review['terrain']['review']),ensure_ascii=False,indent=2)+'\n')
print('Expansion building audit:',len(rows),'rows;',len(terrain_rows),'inferred aprons')
