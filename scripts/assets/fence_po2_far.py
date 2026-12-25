"""One look at the adapted PO-2 panel from the front and one from behind, for fences far away.

Input  public/assets/fences/po2.json and po2-basecolor.webp (CC BY 4.0, see ATTRIBUTION.txt).
Output public/assets/fences/po2-far.webp: back | front, the whole panel with its legs. A flat slab
that wears it cannot be told from the model at a hundred metres, for 12 triangles in place of 1072.
Run: python3 scripts/assets/fence_po2_far.py
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parents[2]/'public/assets/fences'
SIZE, FINE = 256, 4
asset = json.loads((HERE/'po2.json').read_text())
paint = np.asarray(Image.open(HERE/asset['texture']).convert('RGB')).astype(float)
P = np.array(asset['positions']).reshape(-1, 3)
UV = np.array(asset['uvs']).reshape(-1, 2)
T = np.array(asset['indices']).reshape(-1, 3)
metres = P*[3, 3.15, 1]


def view(side):
    """Seen from +w (side 1) or -w (-1). Upper facets a little lighter: most of the light is the sky's."""
    n = SIZE*FINE
    out, depth = np.zeros((n, n, 3)), np.full((n, n), -np.inf)
    out[:] = np.nan
    for t in T:
        a, b, c = metres[t]
        normal = np.cross(b-a, c-a)
        area = np.linalg.norm(normal)
        if area < 1e-9 or abs(normal[2])/area < 1e-3:
            continue
        normal = normal/area
        if normal[2]*side < 0:
            continue
        xy, z = P[t][:, :2]*n, P[t][:, 2]*side
        x0, y0 = np.floor(xy.min(0)).astype(int).clip(0, n-1)
        x1, y1 = np.ceil(xy.max(0)).astype(int).clip(0, n-1)
        gx, gy = np.meshgrid(np.arange(x0, x1+1)+.5, np.arange(y0, y1+1)+.5)
        (ax, ay), (bx, by), (cx, cy) = xy
        d = (by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
        if abs(d) < 1e-9:
            continue
        k = ((by-cy)*(gx-cx)+(cx-bx)*(gy-cy))/d
        m = ((cy-ay)*(gx-cx)+(ax-cx)*(gy-cy))/d
        o = 1-k-m
        w = k*z[0]+m*z[1]+o*z[2]
        seen = (k >= -1e-6) & (m >= -1e-6) & (o >= -1e-6) & (w > depth[y0:y1+1, x0:x1+1])
        uv = k[..., None]*UV[t[0]]+m[..., None]*UV[t[1]]+o[..., None]*UV[t[2]]
        h, wide = paint.shape[:2]
        colour = paint[(uv[..., 1]*h).astype(int).clip(0, h-1), (uv[..., 0]*wide).astype(int).clip(0, wide-1)]
        out[y0:y1+1, x0:x1+1][seen] = (colour*(1+.45*normal[1]))[seen]
        depth[y0:y1+1, x0:x1+1][seen] = w[seen]
    mean = np.nanmean(out, axis=(0, 1))
    out = np.where(np.isnan(out), mean, out)
    return out.reshape(SIZE, FINE, SIZE, FINE, 3).mean((1, 3))[::-1].clip(0, 255)


whole = np.concatenate([view(-1), view(1)], axis=1).round().astype(np.uint8)
Image.fromarray(whole).save(HERE/'po2-far.webp', quality=82, method=6)
print('po2-far.webp', whole.shape, (HERE/'po2-far.webp').stat().st_size, 'bytes')
