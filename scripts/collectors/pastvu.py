"""Cache public map discovery metadata, never source photographs.

An indexed result is a research lead, not a verified photo observation. The map
service can return a wider region; clip explicitly by WGS84 bounds afterwards.
"""
import json
from urllib.parse import quote
from datetime import datetime, timezone
from client import Collector, ROOT


def main():
    target=ROOT/'data/raw/pastvu/map-index-2026-11-28.json'
    target.parent.mkdir(parents=True,exist_ok=True)
    params=dict(z=17,geometry=dict(type='Polygon',coordinates=[[[37.286,55.463],[37.307,55.463],[37.307,55.478],[37.286,55.478],[37.286,55.463]]]),localWork=True)
    url='https://pastvu.com/api2?method=photo.getByBounds&params='+quote(json.dumps(params,separators=(',',':')))
    raw=json.loads(Collector().get(url,'PastVu public photo map discovery','Metadata for attribution/research only; photograph rights remain with respective holders'))
    selected=[]
    for p in raw['result']['photos']:
        lat,lon=p['geo']
        if not (55.463<=lat<=55.478 and 37.286<=lon<=37.307):continue
        selected.append({**{k:p[k] for k in ['cid','title','year','year2','geo','dir'] if k in p},'url':'https://pastvu.com/p/'+str(p['cid'])})
    target.write_text(json.dumps(dict(provider='PastVu',retrievedAt=datetime.now(timezone.utc).isoformat(),mapUrl='https://pastvu.com/?g=55.4715,37.2988&z=16',requestUrl=url,bounds=[37.286,55.463,37.307,55.478],note='Discovery metadata only. Client-side geographic clipping; photo-card ranges are not upload dates. Not every indexed card has been visually reviewed. No image files included.',photos=selected),ensure_ascii=False,indent=2)+'\n')
    print('PastVu discovery:',len(selected),'cards, no image files')


if __name__=='__main__':main()
