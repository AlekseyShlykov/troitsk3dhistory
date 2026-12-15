"""Tailor the existing weighted civilian in metric bind coordinates (+Y is back).
One material combines vertex colour and cloth UVs in one draw per pass.
"""
from math import atan2, sin, cos, pi, copysign
from mathutils import Vector
import bmesh
import bpy


def plaid():
    # 1.28 m square material chart. The torso and sleeves use separate
    # regions so that the button stand only appears on the front.
    image=bpy.data.images.new('Woven flannel',width=512,height=512,alpha=False)
    pixels=[]
    def thread(i):
        # Alternating checks, double pinstripe and a single warm thread.
        k=abs(i%48-24)
        if k in (3,4):return (255,218,165)
        if k==20:return (221,149,92)
        if k<9:return (33,43,59)
        if k<12 or k==17:return (93,36,46)
        return (198,65,46)
    for j in range(512):
        for i in range(512):
            x=i-256
            a,b=thread(i+8),thread(j+1)
            t=.6 if (i+j)%4<2 else .4
            rgb=[u*t+v*(1-t) for u,v in zip(a,b)]
            if j<265:
                if abs(x)<=6:rgb=(131,49,41) if abs(x)<6 else (214,136,90)
                if x*x+(j%32-16)**2<=8:rgb=(244,226,183)
                # Pocket seams stitched into the left front.
                if 20<=x<=60 and 143<=j<=187:
                    if x in (20,60) or j in (143,180,187):rgb=(230,155,105)
                    elif j>180:rgb=(105,41,38)
            if i>=305 and j>=256:
                rgb=(255,255,255)
                # The rear denim panel. Mirror the stitched pockets.
                u,v=abs(i-409),j-280
                if 8<=u<=54 and 13+abs(u-31)*.39<=v<=62:
                    rgb=(218,224,237)
                    if u in (9,53) or v in (60,58) or v==int(15+abs(u-31)*.39):
                        rgb=(255,208,123)
                    if abs(v-33-abs(u-31)*.42)<.8:rgb=(255,227,167)
                if u<2 and 5<v<80:rgb=(188,198,214)
            pixels.extend([v/255 for v in rgb]+[1])
    image.pixels.foreach_set(pixels)
    image.pack()
    return image


def tailor(mesh, bottom, height):
    bm = bmesh.new()
    bm.from_mesh(mesh.data)
    weights = bm.verts.layers.deform.verify()
    paint = bm.loops.layers.float_color.new('Cloth')
    for old in list(bm.loops.layers.uv):
        bm.loops.layers.uv.remove(old)
    uv=bm.loops.layers.uv.new('Flannel')
    white=(.90,.875)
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
            loop[uv].uv=white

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
            fullness=min(1,(.745-z)*10)*(.22+.07*cos(z*61+x*10))
            x+=(x-copysign(.112,x))*fullness
            y+=(y+.011)*fullness
        elif 'Hair' in parts and z<1.635:
            if y>-.02:
                x*=1.05
                y+=.009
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
            col='ffffff'
        elif name=='Pants':
            col='416890'
        elif name=='Skin':
            col='d49775' if z>1.515 or abs(x)>.73 else 'b87b5c'
            if .192<abs(x)<.715:col='803532'
        elif name=='Eyes':
            col=('f4eddd' if z<.02 else 'eee3c9') if z<.2 else '2b2423'
        elif name=='Socks':col='d1c9b2'
        else:
            col='422e29'
        # Continuous colour between faces gives the exporter shared vertices.
        for loop in f.loops:
            X,Y,h=(mesh.matrix_world@loop.vert.co-offset)/scale
            shade=1
            loop[uv].uv=white
            if name=='Shirt':
                # Unwrap in bind space. Put the longitudinal seam at
                # the back and the sleeve seams under the arms.
                if abs(x)>.196:
                    angle=atan2(Y-.021,h-1.367)
                    centre=atan2(y-.021,z-1.367)
                    angle+=2*pi*round((centre-angle)/(2*pi))
                    loop[uv].uv=(abs(X)/1.28,(1+.054*angle)/1.28)
                else:
                    angle=atan2(X,.019-Y)
                    centre=atan2(x,.019-y)
                    angle+=2*pi*round((centre-angle)/(2*pi))
                    loop[uv].uv=(.5+.13*angle/1.28,(h-.845)/1.28)
                shade=.8+.2*min(1,max(0,(h-.92)*4))
            if name=='Pants':
                shade=.73+.24*min(1,max(0,(.845-h)*4))+.09*cos(h*21)
                if y>.022 and z>.62:
                    loop[uv].uv=((409+X*392)/512,max(267,280+(h-.68)*392)/512)
                if h<.15:shade=.62
            if name=='Hair':shade=.68+max(0,h-1.59)*2.65
            loop[paint]=colour(col,shade)
        f.material_index=0

    # Turn-down collar and folded cuffs.
    loft([(0,.027,1.41,.108,.103),(0,.028,1.449,.102,.097),(0,.031,1.474,.084,.085)],
         'Torso',['69242b','a8322a'],.85)
    for sign,side in [(1,'L'),(-1,'R')]:
        shell([[(sign*x,y+d,z) for x,y,z in [(.008,-.064,1.448),(.065,-.047,1.465),
               (.108,-.044,1.419),(.057,-.083,1.367)]] for d in [0,-.006]],'Torso','982e29')
        loft([(sign*x,.021,1.364,r,r*.86) for x,r in [(.663,.048),(.67,.054),(.711,.049),(.716,.047)]],
             'LowerArm.'+side,['67232a','922d2b','4a2831'],.91,12,0)
        # Contrast foxing and a coloured heel counter on the canvas sneakers.
        foot='Foot.'+side
        loft([(sign*.122,-.079,z,w,d) for z,w,d in [(.003,.043,.104),(.008,.047,.112),
              (.019,.047,.112),(.024,.046,.109),(.032,.044,.104)]],
             foot,['845433','f6edda','b44432','e3dac2'],.68,16)
        loft([(sign*.118,.017,z,w,.017) for z,w in [(.024,.041),(.058,.034),(.069,.029)]],
             foot,['a33429','e8d8ae'],.8,10)
        # The shoe already follows the independent foot control.
        for j in range(3):
            y=-.07-.02*j
            seam([(sign*.097,y,.042-.005*j),(sign*.121,y-.005,.052-.006*j),
                  (sign*.145,y,.042-.005*j)],'Foot.'+side,'39435d',.003,(0,1,0))
        seam([(sign*.019,-.082,1.631),(sign*.036,-.081,1.636),
              (sign*.053,-.073,1.63)],'Head','503431',.0038,(0,0,1))
        loft([(sign*.035,-.079,1.611,.001,.001),(sign*.035,-.079,1.614,.003,.003),
              (sign*.035,-.079,1.617,.001,.001)],'Head','fae9ce',1,6)
    seam([(-.021,-.084,1.54),(0,-.089,1.537),(.021,-.084,1.54)],'Head','843f37',.0028,(0,0,1))

    # Layered chin-length hair. Each overlapping lock stays with the head
    # even during takeoff, instead of deforming with the spine and collar.
    for j in range(19):
        angle=-.31+j*(pi+.62)/18
        rows=[]
        end=.031*sin(2.5*j)+.013*cos(4.3*j)+.035*abs(cos(angle))
        for i,(z,r,w,d) in enumerate([(1.467,.116,.005,.006),(1.504,.109,.016,.017),
                                       (1.558,.104,.022,.023),(1.618,.115,.023,.024),
                                       (1.682,.093,.027,.028),(1.723,.058,.022,.026),
                                       (1.74,.026,.014,.014)]):
            a=angle+.066*sin(j*3.1+i*.87)-.098*cos(i*.93)+.022*i
            z+=end*max(0,1-i*.28)
            r+=.006*sin(j*11+i*1.1)
            rows.append((r*cos(a)*.85,.022+r*sin(a),z,w,d))
        loft(rows,'Head',['412921','49302a','52362c','49312a','39231f'][j%5],.95,8)
    for j in range(5):
        a=j*.006
        seam([(-.058+a,-.038,1.709),(-.046+a,-.064,1.699),
              (.012+a,-.078,1.679-j*.004),(.06+a,-.064+j*.005,1.642-j*.005),
              (.08+a*.5,-.042+j*.005,1.613-j*.006)],'Head','50312a' if j%2 else '442a23',
              .013,(0,1,0),.011)
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh.data)
    bm.free()
    mesh.data.materials.clear()
    material=bpy.data.materials.new('Checked flannel and denim')
    material.use_nodes=True
    shader=material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.86
    cloth=material.node_tree.nodes.new('ShaderNodeTexImage')
    cloth.image=plaid()
    material.node_tree.links.new(cloth.outputs['Color'],shader.inputs['Base Color'])
    mesh.data.materials.append(material)
