"""Tailor the existing weighted civilian in metric bind coordinates (+Y is back).
A single colour attribute keeps the skinned mesh to one draw per pass.
"""
from math import sin, cos, pi, copysign
from mathutils import Vector
import bmesh
import bpy


def tailor(mesh, bottom, height):
    bm = bmesh.new()
    bm.from_mesh(mesh.data)
    weights = bm.verts.layers.deform.verify()
    paint = bm.loops.layers.float_color.new('Cloth')
    inverse = mesh.matrix_world.inverted()
    offset = Vector((0, 0, bottom))
    scale = height / 1.75

    def colour(hex_code, shade=1):
        rgb = [int(hex_code[i:i+2], 16)/255 for i in (0, 2, 4)]
        return [((x+.055)/1.055)**2.4 * shade for x in rgb]+[1.]

    def point(p, bone):
        v = bm.verts.new(inverse @ (Vector(p)*scale+offset))
        v[weights][mesh.vertex_groups[bone].index] = 1.
        return v

    def face(verts, col):
        f = bm.faces.new(verts)
        for loop in f.loops:
            loop[paint] = colour(col)

    def shell(rings, bone, col, caps=True):
        prev = None
        for i, ring in enumerate(rings):
            current = [point(v, bone) for v in ring]
            if prev:
                for j in range(len(ring)):
                    face([prev[j-1],prev[j],current[j],current[j-1]], col if isinstance(col,str) else col[i-1])
            elif caps:
                face(current[::-1],col if isinstance(col,str) else col[0])
            prev = current
        if caps:
            face(prev,col if isinstance(col,str) else col[-1])

    # Rounded rectangular cross sections, with separate rows for welts and trim.
    def loft(rows, bone, col, exponent=.58, n=16, axis=2):
        def power(a):
            return copysign(abs(a)**exponent,a)
        rings=[]
        for x,y,z,w,d in rows:
            ring=[]
            for j in range(n):
                a=2*pi*j/n
                p=w*power(cos(a))
                q=d*power(sin(a))
                ring.append((x+p,y+q,z) if axis==2 else (x,y+p,z+q))
            rings.append(ring)
        shell(rings,bone,col)

    def seam(path, bone, col, width=.004, guide=(1,0,0),thickness=None):
        path=list(map(Vector,path))
        rings=[]
        for i,p in enumerate(path):
            along=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
            side=along.cross(Vector(guide)).normalized()
            across=side.cross(along).normalized()
            rings.append([p+across*(width*cos(j*pi/3))+side*((thickness or width)*sin(j*pi/3)) for j in range(6)])
        shell(rings,bone,col)

    # Keep skin weights on all cloth folds. Ease the waist, sleeves and denim
    # away from the original close-fitting sportswear and round out the cuffs.
    names=[m.name for m in mesh.data.materials]
    for v in bm.verts:
        x,y,z=(mesh.matrix_world@v.co-offset)/scale
        parts={names[f.material_index] for f in v.link_faces}
        if 'Shirt' in parts and abs(x)>.196:
            fullness=min(1,(abs(x)-.196)*15)*(.23+.07*sin(76*x))
            y+=(y-.021)*fullness
            z+=(z-1.366)*fullness
        elif 'Shirt' in parts and z<1.32:
            fullness=min(1,(1.32-z)*6)*(.11+.023*sin(z*53+x*22))
            x*=1+fullness
            y*=1+fullness
        elif 'Pants' in parts and .1<z<.745:
            fullness=min(1,(.745-z)*10)*(.14+.07*cos(z*61+x*10))
            x+=(x-copysign(.112,x))*fullness
            y+=(y+.011)*fullness
        elif 'Hair' in parts and z>1.635:
            # Break up the original straight hairline with a swept fringe.
            fringe=max(0,min(1,-y/.055))*max(0,1-(z-1.64)*13)
            z-=fringe*(.004+.013*cos(32*x+.75))
            y-=fringe*.01
            x+=max(0,z-1.68)*.095
        v.co=inverse@(Vector((x,y,z))*scale+offset)
    for f in bm.faces:
        name=names[f.material_index]
        x,y,z=(mesh.matrix_world@f.calc_center_median()-offset)/scale
        if name=='Shirt':
            col='24596a' if z>1.28 else '203748'
            if abs(x)>.203:col='24596a'
            if abs(x)>.66 or z<.961:col='172d3a'
        elif name=='Pants':
            col='36495e'
        elif name=='Skin':
            col='d49775' if z>1.515 or abs(x)>.73 else 'b87b5c'
            if .192<abs(x)<.715:col='172d3a'
        elif name=='Eyes':
            col=('e6dac1' if z<.017 else '30383f') if z<.2 else '2b2423'
        elif name=='Socks':col='a49a87'
        else:
            col='422e29'
        # Continuous colour between faces gives the exporter shared vertices.
        for loop in f.loops:
            h=((mesh.matrix_world@loop.vert.co-offset)/scale).z
            shade=1
            if name=='Shirt':shade=.82+.17*min(1,max(0,(h-.96)*3))
            if name=='Pants':shade=.78+.22*min(1,max(0,(.845-h)*4))
            if name=='Hair':shade=.65+max(0,h-1.59)*2.8
            if name=='Shirt' and abs(x)<.203 and h>1.0:
                u=max(0,min(1,(h-1.22)/.10))
                loop[paint]=[a*(1-u)+b*u for a,b in zip(colour('203748',shade),colour('24596a',shade))]
            else:
                loop[paint]=colour(col,shade)
        f.material_index=0

    # Short stand collar, front zip, contrasting welts and knitted cuffs.
    loft([(0,.027,1.421,.108,.103),(0,.028,1.459,.099,.098),(0,.032,1.482,.084,.085),
          (0,.032,1.491,.082,.083)],'Torso',['20394b','204654','dbc297'],.84)
    seam([(0,-.071,1.458),(0,-.079,1.403),(0,-.085,1.35),(0,-.089,1.29),(0,-.095,1.23),
          (0,-.097,1.18),(0,-.094,1.12)],'Torso','bdd2c9',.004)
    seam([(0,-.075,1.452),(0,-.092,1.421)],'Torso','d98a40',.009)
    for sign,side in [(1,'L'),(-1,'R')]:
        arm='UpperArm.'+side
        loft([(sign*x,.02,1.373,r,h) for x,r,h in [(.267,.089,.073),(.288,.086,.07),(.298,.085,.069),(.304,.084,.068)]],
             arm,['ecdbb1','be622e','ecc592'],1.,12,0)
        loft([(sign*x,.021,1.364,r,r*.86) for x,r in [(.655,.053),(.673,.054),(.685,.052),(.721,.048)]],
             'LowerArm.'+side,['224854','e5c694','142e3c'],.91,12,0)
        # The shoe already follows the independent foot control.
        for j in range(3):
            y=-.07-.02*j
            seam([(sign*.097,y,.042-.005*j),(sign*.121,y-.005,.052-.006*j),
                  (sign*.145,y,.042-.005*j)],'Foot.'+side,'e8dec6',.003,(0,1,0))
        seam([(sign*.019,-.082,1.631),(sign*.036,-.081,1.636),
              (sign*.053,-.073,1.63)],'Head','503431',.0038,(0,0,1))
        loft([(sign*.035,-.079,1.611,.001,.001),(sign*.035,-.079,1.614,.003,.003),
              (sign*.035,-.079,1.617,.001,.001)],'Head','fae9ce',1,6)
    seam([(-.021,-.084,1.54),(0,-.089,1.537),(.021,-.084,1.54)],'Head','843f37',.0028,(0,0,1))

    # Canvas daypack, attached to the upper spine so the full load moves as one
    # through cycling, banking, running and landing. Rolled seams use six sides.
    bone='Torso'
    loft([(0,.172,1.023,.113,.044),(0,.172,1.039,.145,.071),(0,.176,1.088,.151,.078),
          (0,.183,1.101,.152,.079),(0,.19,1.258,.148,.073),(0,.188,1.354,.135,.063),
          (0,.184,1.393,.105,.05),(0,.18,1.406,.066,.037)],bone,
         ['603b2c','7e4831','462f29','b96131','c87039','ce7840','df9151'],.53)
    loft([(0,.241,1.098,.089,.024),(0,.25,1.113,.113,.035),(0,.25,1.20,.115,.035),
          (0,.249,1.208,.114,.036),(0,.247,1.222,.103,.031)],bone,
         ['95482a','c36631','433433','df8c4c'],.52)
    seam([(-.05,.166,1.39),(-.035,.166,1.431),(.033,.166,1.431),(.05,.166,1.39)],bone,'362e2c',.008,(0,1,0))
    seam([(-.123,.217,1.37),(-.1,.22,1.389),(-.063,.218,1.405),(0,.218,1.412),
          (.063,.218,1.405),(.1,.22,1.389),(.123,.217,1.37)],bone,'4d352b',.004,(0,1,0))
    # Leather lash tab and the two slots on the rear.
    shell([[(0,y,1.262),(.035,y,1.301),(0,y,1.34),(-.035,y,1.301)] for y in [.255,.268]],bone,'e7b579')
    for s in [-1,1]:
        seam([(s*.008,.27,1.291),(s*.008,.27,1.312)],bone,'523832',.003)
        seam([(s*.069,.281,1.206),(s*.075,.29,1.18)],bone,'e0b981',.005)
        seam([(s*.087,.171,1.356),(s*.1,.125,1.436),(s*.105,.08,1.461),
              (s*.109,.029,1.467),(s*.113,-.026,1.452),(s*.121,-.061,1.408),
              (s*.126,-.08,1.335),(s*.128,-.074,1.275),(s*.134,-.039,1.221),
              (s*.134,.021,1.173),(s*.144,.144,1.119)],bone,'202932',.022,thickness=.008)
        seam([(s*.125,-.086,1.35),(s*.129,-.084,1.322)],bone,'a48256',.023,thickness=.005)
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh.data)
    bm.free()
    mesh.data.materials.clear()
    material=bpy.data.materials.new('Civilian canvas and denim')
    material.use_nodes=True
    shader=material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.86
    vertex=material.node_tree.nodes.new('ShaderNodeVertexColor')
    vertex.layer_name='Cloth'
    material.node_tree.links.new(vertex.outputs['Color'],shader.inputs['Base Color'])
    mesh.data.materials.append(material)
