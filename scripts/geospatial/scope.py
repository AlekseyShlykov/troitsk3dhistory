"""Explicit coverage polygons; these describe research scope, not city features."""
import math


def inside(point, ring, epsilon=1e-7):
    x, z = point
    result = False
    for a, b in zip(ring, ring[1:]+ring[:1]):
        dx, dz = b[0]-a[0], b[1]-a[1]
        t = max(0, min(1, ((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz or 1)))
        if math.hypot(x-a[0]-t*dx, z-a[1]-t*dz) <= epsilon:
            return True
        if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]:
            result = not result
    return result


def clip_line(points, ring):
    """Retain all in-scope runs, including crossings with both ends outside."""
    runs = []
    for a, b in zip(points, points[1:]):
        dx, dz = b[0]-a[0], b[1]-a[1]
        cuts = [0., 1.]
        for c, d in zip(ring, ring[1:]+ring[:1]):
            sx, sz = d[0]-c[0], d[1]-c[1]
            den = dx*sz-dz*sx
            if abs(den)<1e-15:
                continue
            t = ((c[0]-a[0])*sz-(c[1]-a[1])*sx)/den
            u = ((c[0]-a[0])*dz-(c[1]-a[1])*dx)/den
            if 0<t<1 and 0<=u<=1:
                cuts.append(t)
        cuts = sorted(set(cuts))
        at = lambda t: [a[0]+dx*t, a[1]+dz*t]
        for t0, t1 in zip(cuts, cuts[1:]):
            if t1-t0<1e-10 or not inside(at((t0+t1)/2), ring):
                continue
            p, q = at(t0), at(t1)
            if runs and math.dist(runs[-1][-1], p)<1e-6:
                runs[-1].append(q)
            else:
                runs.append([p, q])
    return runs
