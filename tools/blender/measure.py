"""Blender 4.5, from project root. Measure the reference and both exported LODs.
Heights are fractions down from the crown, dimensions in glTF metres.
"""
from pathlib import Path
import bpy
import json
import numpy as np

root = Path(__file__).resolve().parents[2]
out = root / 'docs/art/models-v4'
out.mkdir(exist_ok=True, parents=True)


def load(file):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(root / file))


def vertices(obj):
    # Blender +Z up, -Y forward. Report as x, height, depth.
    return np.array([(x, z, -y) for x, y, z in
                     (obj.matrix_world @ v.co for v in obj.data.vertices)])


def measure(p, sole, eyes):
    width, height, depth = np.ptp(p, axis=0)
    top = p[:, 1].max()
    # Sample complete mesh rings, then interpolate the contour between rings.
    h = (top-p[:, 1])/height
    # The reference has a tiny head roll. Extract the two lateral contours
    # independently around the desired latitude.
    def half(sign, t):
        side = p[:, 0]*sign
        bins = np.unique(np.round(h, 4))
        contour = np.array([np.max(side[np.abs(h-y)<.00006]) for y in bins])
        return np.interp(t, bins, contour)
    rows = np.array([.5,.6,.65,.7,.75,.8,.85,.9,.95])
    profile = (half(1, rows)+half(-1, rows))/width
    return dict(width=width, height=height, depth=depth, headUnits=(top-sole)/height,
                widthOverHeight=width/height, depthOverHeight=depth/height,
                eyeLine=(top-np.mean(eyes,axis=0)[1])/height,
                eyeSpacing=abs(eyes[1][0]-eyes[0][0])/width,
                cheekWidths={str(h):v for h,v in zip(rows,profile)})


def reference():
    load('ref/dafeiyu/assets/大肥鱼.glb')
    obj = bpy.data.objects['WhaleFace']
    p = vertices(obj)
    uv = np.array([t.uv[:] for t in obj.data.uv_layers.active.data])
    obj.data.calc_loop_triangles()
    # Pupil centres read from Image_0 (1536 x 768), origin lower left.
    # Interpolate the actual UV triangles, not a spherical projection.
    def at(x, y):
        q = np.array([x/1536, y/768])
        for face in obj.data.loop_triangles:
            tri = uv[list(face.loops)]
            if np.any(q<tri.min(axis=0)) or np.any(q>tri.max(axis=0)):
                continue
            a, b, c = tri
            mat = np.column_stack((b-a,c-a))
            if abs(np.linalg.det(mat)) < 1e-10:
                continue
            u,v = np.linalg.solve(mat,q-a)
            if min(u,v,1-u-v)>=-1e-6:
                return np.array([1-u-v,u,v]) @ p[list(face.vertices)]
        raise ValueError('Missing eye UV')
    sole = min(vertices(o)[:,1].min() for o in bpy.context.scene.objects if o.name.startswith('CreamRubberSole'))
    eyes = [at(693,605),at(859,605)]
    data = measure(p,sole,eyes)
    data.update(eyeWorld=np.array(eyes).tolist(),vertices=len(p),sole=sole)
    return data


def actor(file):
    load('public/models/'+file+'.glb')
    obj = max((o for o in bpy.context.scene.objects if o.type=='MESH'),key=lambda o:len(o.data.vertices))
    p = vertices(obj)
    uv = np.zeros((len(p),2))
    for l, tex in zip(obj.data.loops, obj.data.uv_layers.active.data):
        uv[l.vertex_index]=tex.uv[:]
    # glTF UV.y runs down. Measure the opening centre of each trimmed lens.
    u,v = uv[:,0],1-uv[:,1]
    head = p[v<.377]
    eyes=[]
    for side in (-1,1):
        lens=p[(u>.30)&(u<.50)&(v>.40)&(v<.94)&(p[:,0]*side>0)]
        eyes.append((lens.min(0)+lens.max(0))*.5)
    return measure(head,p[:,1].min(),eyes)


result = {'dafeiyu':reference()}
for name in ['whale','claude','gpt','gemini']:
    for lod in ['', '.field']:
        result[name+lod]=actor(name+lod)
for name,data in result.items():
    print(name, {k:round(v,4) for k,v in data.items() if isinstance(v,float)})
(out/'measurements.json').write_text(json.dumps(result,indent=2), encoding='utf-8')