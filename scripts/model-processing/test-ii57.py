#!/usr/bin/env python3
"""Structural checks for generated II-57 derivatives (no renderer required)."""
import hashlib,importlib.util,json,math,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('prepare_ii57',Path(__file__).with_name('prepare-ii57.py'));prep=importlib.util.module_from_spec(spec);spec.loader.exec_module(prep)
class PreparedII57Tests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.models={s:json.loads((ROOT/f'public/assets/buildings/ii57/ii57-{s}sections-12floors.json').read_text()) for s in (3,5)}
 def test_source_preserved(self):
  raw=(ROOT/'assets/buildings/ii57/source.glb').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'de377534b238122dffc11f8b0d5383107633e03dd6062881eb7f4d6baa6bec5f')
  if (ROOT/'ii-57.glb').exists():self.assertEqual((ROOT/'ii-57.glb').read_bytes(),raw)
 def test_finite_indices_normals_uvs(self):
  for model in self.models.values():
   self.assertEqual([p['material'] for p in model['parts']],[0,1,2])
   for p in model['parts']:
    self.assertEqual(len(p['positions']),len(p['normals']));self.assertEqual(len(p['positions'])%3,0);self.assertEqual(len(p['indices'])%3,0)
    self.assertTrue(all(math.isfinite(x) for k in ('positions','normals','uvs') for x in p.get(k,[])))
    self.assertTrue(all(isinstance(i,int) and 0<=i<len(p['positions'])//3 for i in p['indices']))
    for i in range(0,len(p['normals']),3):self.assertAlmostEqual(sum(x*x for x in p['normals'][i:i+3]),1,places=5)
    if p['material']==1:
     self.assertEqual(len(p['uvs']),len(p['positions'])//3*2);self.assertTrue(all(0<=x<=1 for x in p['uvs']));self.assertIn(0,p['uvs']);self.assertIn(1,p['uvs'])
 def test_twelve_regular_glass_rows(self):
  raw,g,source=prep.load();first=214.882080078125
  original=[v[2] for material,tris in source if material==1 for t in tris for v in t]
  self.assertEqual(sum(any(abs(z-(first+n*prep.PITCH))<.003 for z in original) for n in range(14)),13)
  for model in self.models.values():
   ys=model['parts'][1]['positions'][1::3]
   self.assertEqual(sum(any(abs(y-(first+n*prep.PITCH)*.01)<.00003 for y in ys) for n in range(14)),12)
   self.assertAlmostEqual(model['residentialTop'],model['floorOrigin']+12*model['floorPitch'])
   self.assertLess(model['residentialTop'],model['bodyHeight']);self.assertLess(model['bodyHeight'],model['totalHeight'])
 def test_three_and_five_modules(self):
  a,b=self.models[3],self.models[5]
  for s,m in self.models.items():
   self.assertEqual(m['sections'],s);self.assertEqual(m['floors'],12);self.assertEqual(len(m['doors']),s)
   self.assertTrue(all(0<d['normalizedX']<1 for d in m['doors']))
   self.assertAlmostEqual(m['core']['xMax']-m['core']['xMin'],s*prep.MODULE*.01,delta=.005)
  # The repeated central module preserves each glass pane; exactly 5/3 as many.
  self.assertEqual(len(a['parts'][1]['indices'])*5,len(b['parts'][1]['indices'])*3)
  self.assertEqual(len(a['parts'][1]['positions'])*5,len(b['parts'][1]['positions'])*3)
 def test_reproducible_outputs(self):
  raw,g,source=prep.load()
  for sections,expected in self.models.items():self.assertEqual(prep.prepare(source,sections),expected)
 def test_no_zero_area_triangles(self):
  for model in self.models.values():
   for p in model['parts']:
    for i in range(0,len(p['indices']),3):
     pts=[p['positions'][j*3:j*3+3] for j in p['indices'][i:i+3]]
     self.assertGreater(prep.area2(pts),1e-20)
if __name__=='__main__':unittest.main()
