"""Bake short-range visibility to vertex colour on the fitted, final topology.
Input is always an unshaded GLB from build.mjs, never last run's output.
"""
import json
import math
import struct
import sys
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import numpy as np

root = Path(__file__).resolve().parents[2]
cache = root / '.tools' / 'models-v4'
key = Vector((-.32,.83,.54)).normalized()

def sky(samples):
    for j in range(samples):
        h = 1-2*(j+.5)/samples
        a = j*2.39996323
        d = math.sqrt(1-h*h)
        v = Vector((math.sin(a)*d,h,math.cos(a)*d))
        yield v, .47+max(0,key.dot(v))**3*2.7+.45*max(h,0)

def shade(name):
    blob = bytearray((cache/name).read_bytes())
    end = struct.unpack_from('<I',blob,12)[0]+20
    doc = json.loads(blob[20:end])
    prim = doc['meshes'][0]['primitives'][0]
    def array(i,k):
        a = doc['accessors'][i]
        view = doc['bufferViews'][a['bufferView']]
        dtype = {5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        return np.frombuffer(blob,dtype,count=a['count']*k,offset=end+8+view['byteOffset']).reshape(-1,k)
    def attribute(tag,k):
        return array(prim['attributes'][tag],k)
    v = attribute('POSITION',3)
    n = attribute('NORMAL',3)
    uv = attribute('TEXCOORD_0',2)
    color = attribute('COLOR_0',4)
    faces = array(prim['indices'],1).reshape(-1,3)
    feature = ((uv[:,1]>.965) & (uv[:,0]<.52)) | ((uv[:,1]>.4) & (uv[:,0]>.30) & (uv[:,0]<.50))
    keep = ~feature[faces[:,0]]
    triangles = faces[keep].astype(np.int32)
    tree = BVHTree.FromPolygons(v.tolist(),triangles.tolist(),all_triangles=True)
    directions = list(sky(56))
    occ = np.zeros(len(v))
    for i in np.flatnonzero(~feature):
        pt = Vector(v[i])
        normal = Vector(n[i])
        pt += .0028*normal
        total = hit = 0.
        reach = .246 if pt.y>.85 else .135
        for d, weight in directions:
            q = normal.dot(d)
            if q<=0:
                continue
            w = q*weight
            total += w
            dist = tree.ray_cast(pt,d,reach)[3]
            if dist is not None:
                hit += w*(1-(dist/reach)**1.4)
        occ[i] = hit/max(.0001,total)
    # One-ring diffusion on the actual surface, never across close locks.
    a = triangles.ravel()
    b = np.roll(triangles,1,axis=1).ravel()
    for j in range(2):
        avg = np.bincount(a,weights=occ[b],minlength=len(v))/np.maximum(1,np.bincount(a,minlength=len(v)))
        occ = .53*occ+.47*avg
    tone = np.where((uv[:,1]<.377)[:,None], (.43,.68,.61),(.79,.78,.635))
    color[:,:3] = np.rint(color[:,:3]*(1-occ[:,None]*tone))
    (root / 'public/models' / name).write_bytes(blob)
    if '.field.' not in name:
        (root / 'docs/art/models' / name).write_bytes(blob)
    print('Baked contact shadows:',name,flush=True)

for name in sys.argv[sys.argv.index('--')+1:]:
    shade(name)
