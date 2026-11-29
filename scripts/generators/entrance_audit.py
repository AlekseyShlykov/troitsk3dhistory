"""Entrance coverage per building: unknown counts remain blank, never zero."""
import csv,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
w=json.loads((ROOT/'public/data/world.json').read_text());review=json.loads((ROOT/'data/processed/evidence/entrance-map-review.json').read_text());known={v['building'] for v in review['views']};node_review=json.loads((ROOT/'data/processed/evidence/entrance-node-review.json').read_text());mapped_nodes={r['building'] for r in node_review['buildings']};cards_path=ROOT/'data/processed/evidence/entrance-card-review.json';card_review=json.loads(cards_path.read_text()) if cards_path.exists() else {'buildings':[]};card_buildings={r['building'] for r in card_review['buildings']};rows=[]
for b in w['buildings']:
 a=b.get('entrances',{});entries=a.get('value',[]);housing=b.get('tags',{}).get('building') in ['apartments','residential','house']
 coverage='Public Yandex entrance cards inspected; numbering/completeness limits in entrance-card-review.json; OSM wall alignment inferred, porches unverified' if b['id'] in card_buildings else 'OSM staircase nodes + operator count; numbering/porches unverified' if b['id'] in mapped_nodes else 'Numbered Yandex markers inspected' if b['id'] in known else 'Explicit existing placement; inspect original source/occlusion note' if entries else 'Unresolved: no authored entrance coordinates'
 rows.append([b['id'],b['address'],housing,len(entries) if entries else '', ';'.join(e.get('side','') for e in entries),coverage,';'.join(a.get('evidence',[])),'Same coordinates in all present eras' if entries else 'Unknown',b.get('stairwells',{}).get('value',''),';'.join(str(e['sourceNodeId']) for e in entries if e.get('sourceNodeId'))])
with (ROOT/'reports/entrance_audit.csv').open('w') as f:
 q=csv.writer(f,lineterminator='\n');q.writerow(['id','address','residential','authored_door_count','facade_sides','coverage','evidence','temporal_rule','reported_staircase_sections','source_node_ids']);q.writerows(rows)
print('Entrance coverage:',sum(r[2] and bool(r[3]) for r in rows),'of',sum(r[2] for r in rows),'residential buildings; others remain unresolved')
