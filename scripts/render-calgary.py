"""Blender background script for the transparent day/night Calgary diorama.
Run from repository root with blender -b --factory-startup -P scripts/render-calgary.py.
The silhouettes are architectural studies, not survey data.
"""
import bpy, math, random, os
from mathutils import Vector
from math import pi, sin, cos
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=12
scene.cycles.max_bounces=2
scene.cycles.use_denoising=True
scene.render.film_transparent=True
scene.render.resolution_x=1920
scene.render.resolution_y=540
scene.render.resolution_percentage=75
scene.render.image_settings.file_format='WEBP'
scene.render.image_settings.quality=90
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world=bpy.data.worlds.new('Foothills')
scene.world.use_nodes=True
world=scene.world.node_tree.nodes.get('Background')
def material(name,rgb,metal=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*rgb,1)
    bs.inputs['Roughness'].default_value=.28
    bs.inputs['Metallic'].default_value=metal
    return m
steel=material('Steel',(.38,.5,.55),.6)
stone=material('Concrete',(.68,.59,.49))
scarlet=material('Tower red',(.86,.033,.009),.15)
dark=material('Graphite',(.019,.047,.078),.4)
panes=[material('Glass'+str(i),c,.54) for i,c in enumerate([(.05,.18,.25),(.14,.31,.39),(.28,.46,.54),(.055,.09,.145),(.31,.25,.21),(.49,.63,.69)])]
bulbs=[material('Window'+str(i),(.35,.37,.32)) for i in range(3)]
verts=[];faces=[];indices=[];mats=[]
def face(points,m):
    if m not in mats:mats.append(m)
    indices.append(mats.index(m))
    faces.append(list(range(len(verts),len(verts)+len(points))))
    verts.extend(points)
def solid(low,high,m):
    face(low[::-1],m);face(high,m)
    for i,a in enumerate(low):face([low[i-1],a,high[i],high[i-1]],m)
def ring(x,y,z,r,n=48):
    return [Vector((x+.78*r*cos(i*2*pi/n),y+.78*r*sin(i*2*pi/n),z)) for i in range(n)]
def rod(a,b,r,m):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized()*r
    v=axis.cross(u)
    pts=[u*cos(i*pi/3)+v*sin(i*pi/3) for i in range(6)]
    solid([a+p for p in pts],[b+p for p in pts],m)
def mass(poly,z,h,m):
    solid([Vector((x,y,z)) for x,y in poly],[Vector((x,y,h)) for x,y in poly],m)
def rect(x,y,w,d,t=.36):
    return [(x+a*cos(t)-b*sin(t),y+b*cos(t)+a*sin(t)) for a,b in [(-w,-d),(w,-d),(w,d),(-w,d)]]
def building(poly,h,base,step=5):
    mass(poly,-18,h,base)
    mass(poly,h,h+1,steel)
    for j,(x,y) in enumerate(poly):
        a=Vector((*poly[j-1],0));b=Vector((x,y,0))
        normal=(b-a).cross(Vector((0,0,1))).normalized()
        if normal.y>=0:continue
        a+=normal*.3;b+=normal*.3
        n=max(1,int((b-a).length/4))
        glass=random.choice(panes[:4])
        def quad(l,r,bot,top,m):
            face([a.lerp(b,t)+Vector((0,0,z)) for t,z in [(l,bot),(r,bot),(r,top),(l,top)]],m)
        for z in range(0,h-step+1,step):
            for i in range(n):
                m=random.choice(bulbs) if random.random()<.10 else (glass if random.random()<.8 else random.choice(panes))
                quad((i+.06)/n,(i+.94)/n,z+.45,z+step-.52,m)
        rod(a,a+Vector((0,0,h)),.6,steel)
def flush(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    for m in mats:mesh.materials.append(m)
    mesh.polygons.foreach_set('material_index',indices)
    obj=bpy.data.objects.new(name,mesh);scene.collection.objects.link(obj)
    verts.clear();faces.clear();indices.clear();mats.clear()
random.seed(27)
# Contains information licensed under the Open Government Licence – City of Calgary.
# https://data.calgary.ca/stories/s/Open-Calgary-Terms-of-Use/u45n-7awa
# Project local east/north metres onto a southeast view. Ground datum ~1045 m.
import json, urllib.request, urllib.parse
query=urllib.parse.urlencode({'$where':'within_box(polygon,51.054,-114.085,51.037,-114.044) AND rooftop_elev_z > 1063','$limit':15000})
source='https://data.calgary.ca/resource/cchr-krqg.json?'+query
with (open(os.environ['CALGARY_DATA']) if 'CALGARY_DATA' in os.environ else urllib.request.urlopen(source)) as f:
    records=json.load(f)
theta=.75
def project(x,y):
    return (x*cos(theta)+(y-170)*sin(theta),-x*sin(theta)+(y-170)*cos(theta))
for record in sorted(records,key=lambda r:r['struct_id']):
    key=int(record['struct_id'])
    if key in [1371763,1427271]:continue
    poly=[project((lon+114.0632)*70000,(lat-51.0445)*111200) for lon,lat in record['polygon']['coordinates'][0][:-1]]
    xx,yy=zip(*poly)
    x=(max(xx)+min(xx))/2;y=(max(yy)+min(yy))/2
    if abs(x)>760 or y< -575:continue
    h=int(float(record['rooftop_elev_z'])-1045)
    if sum(a*d-b*c for (a,b),(c,d) in zip(poly,poly[1:]+poly[:1]))<0:poly.reverse()
    if key==2327658:
        # Telus Sky steps inward and twists above the office floors.
        for z in range(0,h,4):
            f=min(1,max(0,(z-75)/110))
            shape=rect(x+6*f,y,27-8*f,18-4*f,theta+.47*f)
            mass(shape,z,z+4,dark)
            mass(shape,z,z+.6,steel)
            for i,a in enumerate(shape):
                for j in range(8):
                    pt=Vector(a).lerp(Vector(shape[i-1]),j/8)
                    rod((*pt,z),(*pt,z+4),.48,steel)
        flush('Telus Sky')
        continue
    if h<19:mass(poly,-18,h,random.choice(panes+[stone]))
    else:building(poly,h,random.choice([steel,dark,stone]),4)
    if key==3673:
        for a,b in poly:rod((a,b,0),(a,b,h),.85,panes[5])
    if h>80:mass(rect(x,y,10,6,theta),h,h+3,dark)
    flush('Calgary '+str(key))
# The Bow: curved curtain wall and six-storey triangular steel lattice.
def bow(t,z):
    return Vector((*project(67+64*t,343+27*t*t),z))
arc=[bow(i/12,0) for i in range(-12,13)]
building([(p.x,p.y) for p in arc]+[project(101,408),project(33,408)],236,dark,4)
for i in range(6):
    for layer in range(6):
        a=-1+i/3;b=a+1/3
        if (i+layer)%2:a,b=b,a
        for k in range(4):
            def point(j):return bow(a+(b-a)*j/4,39*(layer+j/4))+Vector((sin(theta),-cos(theta),0))
            rod(point(k),point(k+1),1.05,steel)
for z in [78,156,235]:
    for i in range(-12,12):rod(bow(i/12,z),bow((i+1)/12,z),1.3,steel)
flush('The Bow')
# Calgary Tower, tapered shaft, observation deck, revolving restaurant and mast.
for z,h,r,s,m in [(-12,18,16,11,stone),(18,139,11,6,stone),(139,151,6,22,stone),(151,155,22,22,scarlet),(155,163,22,23,dark),(163,167,23,22,scarlet),(167,172,22,14,scarlet),(172,178,13,13,stone),(178,184,13,4,scarlet),(184,204,1.6,.65,scarlet),(204,207,1,1,bulbs[0])]:
    solid(ring(*project(15,-23),z,r),ring(*project(15,-23),h,s),m)
tx,ty=project(15,-23)
for i in range(48):
    t=i*pi/24
    rod((tx+17.16*cos(t),ty+17.16*sin(t),155),(tx+17.94*cos(t),ty+17.94*sin(t),163),.55,steel)
for z in [154,162]:solid(ring(*project(15,-23),z,23),ring(*project(15,-23),z+1,23),bulbs[0])
flush('Calgary Tower')
bpy.ops.object.camera_add(location=(0,-2200,60))
scene.camera=bpy.context.object
scene.camera.data.type='PERSP'
scene.camera.data.lens=82
scene.camera.data.clip_end=4300
scene.camera.rotation_euler=(Vector((0,0,133))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.light_add(type='SUN')
sun=bpy.context.object
sun.rotation_euler=Vector((1,.48,-.55)).to_track_quat('-Z','Y').to_euler()
for night in [False,True]:
    sun.data.energy=.35 if night else 7
    sun.data.color=(.4,.65,1) if night else (1,.84,.62)
    world.inputs[0].default_value=(.045,.11,.22,1) if night else (.37,.56,.78,1)
    for m,c in zip(bulbs+[scarlet],[(1,.55,.18),(1,.83,.57),(.5,.85,1),(1,.03,.005)]):
        inputs=m.node_tree.nodes.get('Principled BSDF').inputs
        inputs['Emission Color'].default_value=(*c,1)
        inputs['Emission Strength'].default_value=(1 if m==scarlet else 2) if night else 0
    scene.render.filepath=os.path.abspath('apps/public-web/public/calgary/'+('night' if night else 'day')+'.webp')
    bpy.ops.render.render(write_still=True)
