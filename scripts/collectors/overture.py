"""Optional bounded Overture bbox query. Requires pyarrow/overturemaps in a venv.
Current data only; not evidence of 2025 geometry. Refuses broad source fallback.
"""
import sys,json,io
from client import Collector, ROOT
import pyarrow.parquet as pq
import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
from overturemaps.cli import get_writer,copy
from overturemaps.core import geoarrow_schema_adapter
release='2026-11-18.0';bbox=(37.2911,55.4692,37.2931,55.4700)
u='https://stac.overturemaps.org/'+release+'/collections.parquet'
c=Collector();table=pq.read_table(io.BytesIO(c.get(u,'Overture Maps Foundation STAC index','ODbL-1.0',timeout=30)))
f=(pc.field('collection')=='building')&(pc.field('type')=='Feature')&(pc.field('bbox','xmin')<bbox[2])&(pc.field('bbox','xmax')>bbox[0])&(pc.field('bbox','ymin')<bbox[3])&(pc.field('bbox','ymax')>bbox[1])
rows=table.filter(f);paths=[p['aws']['alternate']['s3']['href'][5:] for p in rows.column('assets').to_pylist()]
print('Only matching source files',len(paths),flush=True)
if not paths or len(paths)>6:raise SystemExit('Refuse broad query')
dataset=ds.dataset(paths,filesystem=fs.S3FileSystem(anonymous=True,region='us-west-2',connect_timeout=15,request_timeout=30))
f=(pc.field('bbox','xmin')<bbox[2])&(pc.field('bbox','xmax')>bbox[0])&(pc.field('bbox','ymin')<bbox[3])&(pc.field('bbox','ymax')>bbox[1])
import pyarrow as pa
reader=pa.RecordBatchReader.from_batches(geoarrow_schema_adapter(dataset.schema),(b for b in dataset.to_batches(filter=f) if b.num_rows))
with get_writer('geojson',str(ROOT/'data/raw/overture/near-12-2026.geojson'),reader.schema) as writer:copy(reader,writer)
print('Saved selected bbox',bbox,flush=True)
open(ROOT/'data/raw/overture/provenance.json','w').write(json.dumps(dict(release=release,bbox=bbox,source=u,files=paths,license='ODbL-1.0',note='Current source, not a 2025 survey. Compare with dated photographs before using historic presence.')))
