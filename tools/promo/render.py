"""Blender 4.5 • key art for 云端小镇. Run from the project root.

.tools/blender-4.5.9-windows-x64/blender.exe -b --factory-startup --python-exit-code 1 -P tools/promo/render.py
Optional arguments after -- are 'draft' or one or more hero IDs.
Artwork adapted from the game rigs, CC BY-NC-SA 4.0. See public/models/NOTICE.md.
"""
import json
import math
import struct
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

here = Path(__file__).resolve().parent
work = here / 'work'
work.mkdir(exist_ok=True)
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
draft = 'draft' in args
heroes = ['whale', 'claude', 'gpt', 'gemini']


def setup(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for backend in ('OPTIX', 'CUDA', 'HIP', 'METAL'):
        try:
            prefs.compute_device_type = backend
            prefs.refresh_devices()
            if any(d.type == backend for d in prefs.devices):
                for d in prefs.devices:
                    d.use = d.type == backend
                s.cycles.device = 'GPU'
                break
        except (RuntimeError, TypeError):
            continue
    s.cycles.samples = 6 if draft else 40
    s.cycles.max_bounces = 1
    s.cycles.diffuse_bounces = 0
    s.cycles.transparent_max_bounces = 12
    s.cycles.use_denoising = not draft
    s.cycles.use_adaptive_sampling = False
    s.render.resolution_x = s.render.resolution_y = 800 if draft else (2304 if name=='whale' else 1664)
    s.render.resolution_percentage = 100
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.render.image_settings.color_depth = '8'
    s.render.filepath = str(work / (name+'.png'))
    s.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('Cornflower sky')
    s.world = world
    world.use_nodes = True
    world.node_tree.nodes.get('Background').inputs[0].default_value = (.42,.50,.74,1)
    bpy.ops.object.camera_add(location=(0,1.04,9))
    s.camera = bpy.context.object
    s.camera.data.type = 'ORTHO'
    s.camera.data.ortho_scale = 2.68
    for pos, colour, power, size in [
        ((-3.6,5.5,4.7),(1,.89,.77),620,3.7),
        ((3.7,2.4,3.3),(.68,.82,1),245,4.1),
        ((1.9,3.9,-2.4),(1.,.80,.55),820,2.4),
        ((-3.,1.2,-2.2),(.40,.84,1),470,2.1)
    ]:
        bpy.ops.object.light_add(type='AREA', location=pos)
        ob = bpy.context.object
        ob.data.shape='DISK'
        ob.data.size=size
        ob.data.energy=power
        ob.data.color=colour
        ob.rotation_euler = (Vector((0,1,0))-ob.location).to_track_quat('-Z','Y').to_euler()
    return s


def read_model(hero):
    # The high resolution GLBs store all expressions on the same mesh. Read
    # their original vertex indices to retain every lid, UV tag and joint.
    blob = (here.parents[1]/'public'/'models'/(hero+'.glb')).read_bytes()
    end = struct.unpack_from('<I',blob,12)[0]+20
    doc = json.loads(blob[20:end])
    prim = doc['meshes'][0]['primitives'][0]

    def view(i):
        v=doc['bufferViews'][i]
        j=end+8+v.get('byteOffset',0)
        return blob[j:j+v['byteLength']]

    def attr(i):
        if isinstance(i,str):
            i=prim['attributes'][i]
        a=doc['accessors'][i]
        k={'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16,'SCALAR':1}[a['type']]
        dtype={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        return np.frombuffer(view(a['bufferView']),dtype,count=a['count']*k,
                             offset=a.get('byteOffset',0)).reshape(-1,k).copy()

    texpath=work/(hero+'-atlas.jpg')
    texpath.write_bytes(view(doc['images'][0]['bufferView']))
    atlas=bpy.data.images.load(str(texpath))
    atlas.pack()
    texpath.unlink()
    return doc,prim,attr,atlas


def rig(hero,doc,attr):
    # Take the secondary animation from the game's clips and direct the
    # head, torso and arms for this specific shot. Y is up, +Z faces camera.
    action,t = {'whale':('happy',.30),'claude':('skill',.41),
                'gpt':('happy',.43),'gemini':('happy',.29)}[hero]
    anim=next(a for a in doc['animations'] if a['name']==action)
    nodes=doc['nodes']
    quats={}
    for channel in anim['channels']:
        ch=channel['target']
        if ch['path']!='rotation':
            continue
        sampler=anim['samplers'][channel['sampler']]
        ti=attr(sampler['input'])[:,0]
        v=attr(sampler['output'])
        j=max(0,min(len(ti)-2,int(np.searchsorted(ti,t))-1))
        q=lambda i:Quaternion(np.roll(v[i],1))
        quats[nodes[ch['node']]['name']]=q(j).slerp(q(j+1),float((t-ti[j])/(ti[j+1]-ti[j])))
    pose={
        'whale': dict(Pivot=(0,-2,-3),Body=(0,0,2),Nape=(2,7,-3),
            ArmL=(-25,3,-30),ElbowL=(-36,13,29),ArmR=(-25,-3,30),ElbowR=(-36,-13,-29),
            SideWavesL=(5,0,-9),SideWavesR=(3,0,13)),
        'claude':dict(Pivot=(0,10,8),Body=(0,1,-2),Nape=(1,3,3),
            ArmL=(-54,0,-35),ElbowL=(-44,0,-14),ArmR=(-54,-12,55),ElbowR=(-48,0,36)),
        'gpt':dict(Pivot=(0,-9,-4),Body=(0,2,2),Nape=(1,-4,-4),
            ArmL=(-30,10,-63),ElbowL=(-19,5,-51),ArmR=(-39,-5,48),ElbowR=(-26,0,38)),
        'gemini':dict(Pivot=(0,-10,-7),Body=(0,-1,-2),Nape=(1,-2,2),
            ArmR=(-35,0,78),ElbowR=(-28,0,53),ArmL=(-41,6,-50),ElbowL=(-40,0,-29))
    }[hero]
    for key,angle in pose.items():
        quats[key]=Euler(tuple(map(math.radians,angle)),'ZXY').to_quaternion()
    skin=doc['skins'][0]
    world={}
    def visit(i,parent):
        n=nodes[i]
        q=quats.get(n['name'],Quaternion(np.roll(n['rotation'],1)))
        mat=parent @ Matrix.LocRotScale(n['translation'],q,n['scale'])
        world[i]=mat
        for child in n.get('children',[]):
            visit(child,mat)
    visit(skin['skeleton'],Matrix.Identity(4))
    transforms=np.array([world[i] for i in skin['joints']]) @ attr(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    indices=attr('JOINTS_0')
    weights=attr('WEIGHTS_0').astype(float)/255
    return np.einsum('ij,ijkl->ikl',weights,transforms[indices]),world


def fade(lo,hi,x):
    u=np.clip((x-lo)/(hi-lo),0,1)
    return u*u*(3-2*u)


def porcelain(hero,base,n,uv,colour):
    # In the game the custom shader uses the blank strip for material IDs.
    # Bake the soft wrap and hair streaks at vertices. Blender supplies the
    # actual contact shadows, coloured bounce, silhouettes and studio lights.
    x,y,z=base.T
    u,v=uv.T
    skin=v<.377
    iris=(u>.30)&(u<.50)&(v>.40)&(v<.94)
    lines=(v>.965)&(u<.52)
    hair=((u<.30)&(v>.4)&(v<.94))|((v>.965)&(abs(u-.94)<.012))
    metal=(v>.965)&(abs(u-.9)<.012)
    nx,ny,nz=n.T
    key=n@np.array([-.49,.63,.61])
    grazing=(1-np.clip(abs(nz),0,1))**2.35
    bounce=fade(-.1,1,ny+.62*nx)
    lit=.22*fade(-.23,-.05,key)+.55*fade(-.68,.88,key)+.23*fade(.14,.8,key)
    def blend(a,b,t):
        return np.array(a)+(np.array(b)-a)*t[:,None]
    c=colour*blend([.45,.39,.65],[1.19,1.12,1.08],lit)
    rim=blend([.037,.055,.14],[.48,.355,.234],bounce)*grazing[:,None]
    c+=rim*.74
    wrap=.7*fade(-.74,.84,key)+.3*fade(-.3,.12,key)
    sc=colour*blend([.94,.66,.64],[1.085,1.04,1.02],wrap)
    sc+=(1-fade(.08,.7,abs(key+.18)))[:,None]*[.077,.018,.006]
    sc+=np.maximum(-ny,0)[:,None]*[.054,.028,.025]
    sc+=grazing[:,None]*[.125,.041,.028]
    blush=np.exp(-((abs(x)-.254)/.088)**2-((y-1.005)/.046)**2)*fade(.22,.39,z)
    sc=sc*blend([1,1,1],[1,.64,.72],blush)+blush[:,None]*[.063,.011,.012]
    c[skin]=sc[skin]
    a=np.arctan2(x,z+.038)
    arc=y+.051*(1-np.cos(a))+.006*(np.sin(17*a+.67)+.47*np.sin(32*a-.5)+.19*np.cos(63*a))-1.565
    w=.022+.007*np.cos(12*a)+.005*np.sin(34*a)
    facets=.46+.38*np.sin(14*a+.49)+.22*np.cos(37*a)+.14*np.sin(71*a)
    shine=(1-fade(w-.007,w+.011,abs(arc)))*(.065+.94*fade(.13,.81,facets))
    shine+=.82*(1-fade(.002,.017,abs(arc-.038-.004*np.sin(a*49))))*fade(.51,.85,facets)
    glow=1-fade(.012,.105,abs(arc))
    halo=(1-fade(.56,.72,np.hypot(x,z+.04)))*(.6+.4*fade(-.81,.25,np.cos(a)))
    sky=.42+.58*fade(-.38,.76,key)
    hc=colour*blend([.46,.418,.733],[1.17,1.12,1.13],.66*lit+.34*sky)
    hc+=((.39*shine+.057*glow)*halo*sky)[:,None]*([.49,.51,.74]+colour*.74)
    hc+=rim*.56+colour*np.maximum(-ny,0)[:,None]*[.037,.086,.174]
    c[hair]=hc[hair]
    c[metal]+=fade(.79,.99,n[metal]@np.array([-.33,.41,.851]))[:,None]*[.64,.51,.22]
    c[iris]=colour[iris]*1.13
    c[lines]=colour[lines]*1.045
    c=np.maximum(0,c)
    direct=np.full(len(x),.245)
    direct[skin]=.115
    direct[hair]=.31
    direct[iris|lines]=0
    return c,direct


def material(atlas,hero):
    mat=bpy.data.materials.new('Stage • '+hero)
    mat.use_nodes=True
    mat.cycles.emission_sampling='NONE'
    tree=mat.node_tree
    tree.nodes.clear()
    def node(key):
        return tree.nodes.new('ShaderNode'+key)
    def connect(a,b):
        tree.links.new(a,b)
    def calc(op,x,y):
        v=node('Math')
        v.operation=op
        for i,a in enumerate((x,y)):
            if isinstance(a,(int,float)): v.inputs[i].default_value=a
            else: connect(a,v.inputs[i])
        return v.outputs[0]
    col=node('VertexColor')
    col.layer_name='Key'
    tex=node('TexImage')
    tex.image=atlas
    paint=tex.outputs[0]
    if hero=='whale':
        # Use unprinted fabric on the apron. Only samples inside the print
        # bounds are overridden, in this render's material, never in the GLB.
        uv=node('TexCoord')
        xyz=node('SeparateXYZ')
        connect(uv.outputs['UV'],xyz.inputs[0])
        x,y=xyz.outputs[0],xyz.outputs[1]
        area=calc('MULTIPLY',calc('GREATER_THAN',x,.713),calc('LESS_THAN',x,.786))
        area=calc('MULTIPLY',area,calc('GREATER_THAN',y,.337))
        area=calc('MULTIPLY',area,calc('LESS_THAN',y,.465))
        plain=node('MixRGB')
        connect(area,plain.inputs[0])
        connect(paint,plain.inputs[1])
        plain.inputs[2].default_value=(.948,.844,.781,1)
        paint=plain.outputs[0]
    mul=node('MixRGB')
    mul.blend_type='MULTIPLY'
    mul.inputs[0].default_value=1
    connect(paint,mul.inputs[1])
    connect(col.outputs[0],mul.inputs[2])
    diff=node('BsdfDiffuse')
    connect(mul.outputs[0],diff.inputs['Color'])
    emission=node('Emission')
    connect(mul.outputs[0],emission.inputs['Color'])
    mix=node('MixShader')
    connect(col.outputs[1],mix.inputs[0])
    connect(emission.outputs[0],mix.inputs[1])
    connect(diff.outputs[0],mix.inputs[2])
    connect(mix.outputs[0],node('OutputMaterial').inputs[0])
    return mat


def build_mesh(name,vertices,indices):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices.tolist(),[],indices.tolist())
    mesh.update()
    mesh.polygons.foreach_set('use_smooth',np.ones(len(indices),dtype=bool))
    ob=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(ob)
    return ob


def ink_pass(pos,n,tri,colour,width):
    # A thin coloured inverted hull. Exclude it from all light and shadow
    # calculations to keep the white ruffles and fine hair tips luminous.
    offset=n*width
    offset[:,2]-=width*1.10
    ob=build_mesh('Hand-tinted edges',pos+offset,tri)
    ob.visible_shadow=ob.visible_diffuse=ob.visible_glossy=ob.visible_transmission=False
    col=ob.data.color_attributes.new('Line','FLOAT_COLOR','POINT')
    pigment=colour*[.125,.06,.135]+[.016,.008,.029]
    col.data.foreach_set('color',np.column_stack([pigment,np.ones(len(n))]).astype('f').ravel())
    mat=bpy.data.materials.new('Velvet ink')
    mat.use_nodes=True
    mat.cycles.emission_sampling='NONE'
    t=mat.node_tree
    t.nodes.clear()
    mix=t.nodes.new('ShaderNodeMixShader')
    attr=t.nodes.new('ShaderNodeVertexColor')
    attr.layer_name='Line'
    out=t.nodes.new('ShaderNodeEmission')
    t.links.new(attr.outputs[0],out.inputs[0])
    t.links.new(t.nodes.new('ShaderNodeNewGeometry').outputs['Backfacing'],mix.inputs[0])
    t.links.new(t.nodes.new('ShaderNodeBsdfTransparent').outputs[0],mix.inputs[1])
    t.links.new(out.outputs[0],mix.inputs[2])
    t.links.new(mix.outputs[0],t.nodes.new('ShaderNodeOutputMaterial').inputs[0])
    ob.data.materials.append(mat)


def onigiri():
    # Sweep the rounded triangular profile used in src/render/effects/onigiri.js
    # through the plump sidewall, including the seaweed return at the base.
    controls=[[(91,32),(119,6),(149,32)],[(149,32),(166,47),(220,133),(226,159)],
              [(226,159),(240,210),(186,215)],[(186,215),(143,221),(96,221),(53,215)],
              [(53,215),(0,211),(14,159)],[(14,159),(20,133),(74,47),(91,32)]]
    boundary=[]
    for curve in controls:
        for t in np.arange(24)/24:
            p=np.array(curve)
            while len(p)>1: p=(1-t)*p[:-1]+t*p[1:]
            boundary.append(p[0])
    n=len(boundary)
    rows=[(.0001,-.54),(.6,-.51),(.82,-.46),(.93,-.36),(.99,-.21),(1,0),
          (.99,.21),(.93,.36),(.82,.46),(.6,.51),(.0001,.54)]
    points,uv,tri=[],[],[]
    for row,(r,z) in enumerate(rows):
        for j,(px,py) in enumerate(boundary):
            x=(px-120)*r
            y=(py-135)*r
            points.append([x/107,-y/107,z])
            uv.append([.5+x/243,1-(135+y)/243])
            if row:
                a=(row-1)*n+j
                b=(row-1)*n+(j+1)%n
                tri.extend([[a,a+n,b],[b,a+n,b+n]])
    tri=np.array(tri)
    pos=np.array(points)
    ob=build_mesh('大饭团',pos,tri)
    ob.location=(.014,.502,.346)
    ob.scale=(.332,.318,.240)
    ob.rotation_euler=(.035,-.07,.07)
    layer=ob.data.uv_layers.new(name='Rice paper')
    layer.data.foreach_set('uv',np.array(uv)[tri.ravel()].astype('f').ravel())
    key=ob.data.color_attributes.new('Key','FLOAT_COLOR','POINT')
    key.data.foreach_set('color',np.tile(np.array([1,1,1,.235],'f'),len(pos)))
    img=bpy.data.images.load(str(work/'rice.png'))
    ob.data.materials.append(material(img,'rice'))
    sub=ob.modifiers.new('Pillow','SUBSURF')
    sub.render_levels=2


def pin(frame):
    # A five-pointed, faceted enamel star fits inside the existing beret rim.
    points=[(0,0,.135)]
    for j in range(10):
        a=j*math.pi/5
        r=.126 if j%2==0 else .060
        points.append((math.sin(a)*r,math.cos(a)*r,.082))
    p=np.array([frame @ Vector(x) for x in points])
    tri=np.array([(0,1+(i+1)%10,1+i) for i in range(10)])
    ob=build_mesh('Beret • gold star',p,tri)
    mat=bpy.data.materials.new('Apricot enamel')
    mat.use_nodes=True
    bs=mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(1,.495,.072,1)
    bs.inputs['Metallic'].default_value=.38
    bs.inputs['Roughness'].default_value=.27
    bs.inputs['Emission Color'].default_value=(1,.453,.023,1)
    bs.inputs['Emission Strength'].default_value=.38
    for face in ob.data.polygons:
        face.use_smooth=False
    ob.data.materials.append(mat)


def actor(hero):
    doc,prim,attr,atlas=read_model(hero)
    base=attr('POSITION')
    normal=attr('NORMAL')
    uv=attr('TEXCOORD_0')
    colour=attr('COLOR_0')[:,:3].astype(float)/255
    tri=attr(prim['indices']).reshape(-1,3).astype(np.int32)
    u,v=uv.T
    lens=(u>.30)&(u<.50)&(v>.4)&(v<.94)
    detail=(v>.965)&(u<.52)
    tags=np.where(lens,2,np.where(detail,np.round(u/.06),0)).astype(int)
    # Smile with open eyes, except for Claude's wink. The 'joy' mouth and
    # alternate lashes are recessed in the bind pose of each source rig.
    x,y,z=base.T
    mouth=(tags==6)&(abs(x)<.076)
    wink=(x<-.065)&(hero=='claude')
    show=(tags==0)|(tags==3)|(((tags==1)|(tags==2))&~wink)|((tags==6)&wink)|mouth
    tri=tri[show[tri[:,0]]]
    z[tags==6]+=.046
    # Slightly widen the laugh while keeping it on the curved cheek.
    k={'whale':1.42,'claude':1.20,'gpt':1.16,'gemini':1.3}[hero]
    x[mouth]*=k
    y[mouth]=1.069+(y[mouth]-1.069)*(1+(k-1)*.65)
    z[mouth]+=.006
    if hero=='claude':
        idx=(tags==6)&wink
        y[idx]=1.111+(y[idx]-1.111)*1.15
        z[idx]+=.005
    mat,world=rig(hero,doc,attr)
    if hero=='claude':
        # Keep the original dark mount and gold rim, and omit the radial pin.
        joint=next(i for i,node in enumerate(doc['nodes']) if node['name']=='Sunburst')
        anchored=attr('JOINTS_0')[:,0]==joint
        inverse=attr(doc['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
        head=next(i for i,node in enumerate(doc['nodes']) if node['name']=='Head')
        origin=Matrix(inverse[head]).inverted().translation
        size=Matrix.Diagonal((1.064,1.104,1.092,1))
        fitted=Matrix.Translation(origin) @ size @ Matrix.Translation(-origin) @ Matrix(inverse[joint]).inverted()
        # The authoring order in wardrobe.mjs is backing, gold torus, rays,
        # centre stud. Keep all triangles through the last gold torus face.
        part=anchored[tri[:,0]]
        ring=np.flatnonzero(part & (abs(u[tri[:,0]]-.90)<.005))
        tri=tri[~part | (np.arange(len(tri))<=ring[-1])]
        pin(world[joint] @ Matrix(inverse[joint]) @ fitted)
    pos=np.einsum('ijk,ik->ij',mat[:,:3,:3],base)+mat[:,:3,3]
    n=np.einsum('ijk,ik->ij',mat[:,:3,:3],normal)
    n/=np.maximum(1e-8,np.linalg.norm(n,axis=1,keepdims=True))
    colour,direct=porcelain(hero,base,n,uv,colour)
    # Leave non-textured surfaces on a neutral white cell in the atlas.
    surface=(tags==0)&(v>.377)
    uv[(v<.377)|(v>.965)]=(.115,.218)
    uv[:,1]=1-uv[:,1]
    ob=build_mesh(hero,pos,tri)
    mesh=ob.data
    mesh.normals_split_custom_set_from_vertices(n.tolist())
    attr_col=mesh.color_attributes.new('Key','FLOAT_COLOR','POINT')
    attr_col.data.foreach_set('color',np.column_stack([colour,direct]).astype('f').ravel())
    layer=mesh.uv_layers.new(name='Studio atlas')
    layer.data.foreach_set('uv',uv[tri.ravel()].astype('f').ravel())
    ob.data.materials.append(material(atlas,hero))
    ink_pass(pos,n,tri[surface[tri[:,0]]],colour,.0042)
    eye=pos[lens].mean(axis=0)
    meta={'eye':eye.tolist(),'span':2.68,'center':[0,1.04]}
    print('Studio',hero,meta,flush=True)
    (work/(hero+'.json')).write_text(json.dumps(meta))
    return world


for name in heroes:
    if set(args)&set(heroes) and name not in args:
        continue
    setup(name)
    world=actor(name)
    if name=='whale': onigiri()
    bpy.ops.render.render(write_still=True)
