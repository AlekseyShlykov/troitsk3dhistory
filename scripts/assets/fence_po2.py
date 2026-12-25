"""Convert the CC BY 4.0 'Fence PO-2' GLB (Pryp, Sketchfab) to the runtime panel asset.

Output public/assets/fences/po2.json: positions as (u, v, w) with u = 0..1
along the panel, v = 0..1 from the bottom of the legs to the top, w = metres
across the slab (centred); plus uvs/indices and the base-colour texture.
The unmodified source stays at assets/fences/pryp-fence-po2.glb.
"""
import hashlib
import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT/'assets/fences/pryp-fence-po2.glb'
OUT = ROOT/'public/assets/fences'


def main():
    b = SRC.read_bytes()
    jl = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20+jl])
    bin0 = 20+jl+8
    def acc(i, n, fmt):
        a = j['accessors'][i]
        v = j['bufferViews'][a['bufferView']]
        off = bin0+v.get('byteOffset', 0)+a.get('byteOffset', 0)
        size = struct.calcsize('<'+fmt*n)
        st = v.get('byteStride', size)
        return [struct.unpack('<'+fmt*n, b[off+k*st:off+k*st+size]) for k in range(a['count'])]
    prim = j['meshes'][0]['primitives'][0]
    pos = acc(prim['attributes']['POSITION'], 3, 'f')
    uv = acc(prim['attributes']['TEXCOORD_0'], 2, 'f')
    ia = j['accessors'][prim['indices']]
    idx = [t[0] for t in acc(prim['indices'], 1, {5121: 'B', 5123: 'H', 5125: 'I'}[ia['componentType']])]
    xs, ys, zs = [p[0] for p in pos], [p[1] for p in pos], [p[2] for p in pos]
    x0, x1, y0, y1, zm = min(xs), max(xs), min(ys), max(ys), (min(zs)+max(zs))/2
    thickness = .16/(max(zs)-min(zs))
    positions = [c for p in pos for c in (round((p[0]-x0)/(x1-x0), 5), round((p[1]-y0)/(y1-y0), 5), round((p[2]-zm)*thickness, 5))]
    mat = j['materials'][prim['material']]
    tex = j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]
    img = j['images'][tex['source']]
    v = j['bufferViews'][img['bufferView']]
    data = b[bin0+v.get('byteOffset', 0):bin0+v.get('byteOffset', 0)+v['byteLength']]
    ext = 'jpg' if img['mimeType'] == 'image/jpeg' else 'png'
    OUT.mkdir(parents=True, exist_ok=True)
    # The site gets this as WebP: run scripts/assets/compress-pictures.mjs afterwards.
    (ROOT/f'assets/fences/po2-basecolor.{ext}').write_bytes(data)
    asset = {'schemaVersion': 1, 'id': 'pryp-fence-po2', 'texture': 'po2-basecolor.webp', 'sourceSha256': hashlib.sha256(b).hexdigest(),
             'positions': positions, 'uvs': [round(c, 5) for t in uv for c in t], 'indices': idx}
    (OUT/'po2.json').write_text(json.dumps(asset, separators=(',', ':')))
    print(len(pos), 'vertices', len(idx)//3, 'triangles', ext, round((OUT/'po2.json').stat().st_size/1024), 'KiB')


if __name__ == '__main__':
    main()
