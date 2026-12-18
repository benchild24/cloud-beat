"""Blender 4.5 authoring pass. Coordinates in the patterns are Y up, +Z forward.
The transfer files live outside the shipped assets. See README.md for the two passes.
"""
import bpy
import bmesh
import json
import sys
from math import pi, sin, cos, atan2, asin, exp, sqrt, copysign
from pathlib import Path
from mathutils import Vector

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / '.tools' / 'models-v4'
OUT.mkdir(exist_ok=True, parents=True)
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
TAU = 2*pi
ARGS = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
HEROES = ['whale', 'claude', 'gpt', 'gemini']
def clamp(t):
    return max(0, min(t, 1))

def fade(t):
    t = clamp(t)
    return t*t*(3-2*t)

def bell(a, b):
    return exp(-a*a-b*b)

def mix(a, b, t):
    return a+(b-a)*t

def rgb(code):
    return Vector(tuple((int(code[i:i+2], 16)/255)**2.2 for i in (0, 2, 4)))

def xyz(v):
    return (v[0], v[2], -v[1])

def mesh(name, points, faces, colors=None, closed=True):
    m = bpy.data.meshes.new(name)
    m.from_pydata([(x, -z, y) for x, y, z in points], [], faces)
    m.update()
    if closed:
        bm = bmesh.new()
        bm.from_mesh(m)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.to_mesh(m)
        bm.free()
    for p in m.polygons:
        p.use_smooth = True
    if colors:
        c = m.color_attributes.new('Tint', 'FLOAT_COLOR', 'POINT')
        c.data.foreach_set('color', [k for v in colors for k in (*v, 1.)])
    obj = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(obj)
    return obj

def subd(obj, level):
    mod = obj.modifiers.new('Catmull-Clark', 'SUBSURF')
    mod.levels = mod.render_levels = level
    mod.quality = 4
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj

def export(obj, anchor, surface, bind=None, uv=None, budget=0):
    m = obj.data
    m.calc_loop_triangles()
    pts = [xyz(v.co) for v in m.vertices]
    color = m.color_attributes.get('Tint')
    row = dict(name=obj.name, anchor=anchor, surface=surface, bind=bind, budget=budget,
               position=[round(a, 7) for p in pts for a in p],
               normal=[round(a, 6) for n in m.vertex_normals for a in xyz(n.vector)],
               indices=[i for t in m.loop_triangles for i in t.vertices])
    if color:
        row['color'] = [round(c, 5) for d in color.data for c in d.color[:3]]
    if uv:
        row['uv'] = [round(a, 6) for p in pts for a in uv(*p)]
    if m.attributes.get('Comb'):
        row['uv'] = [round(a,6) for d in m.attributes['Comb'].data for a in d.vector[:2]]
        row['surface'] = 'locks'
    parts.append(row)
    obj['bind'] = bind or anchor
    obj['surface'] = surface
    obj['frame'] = anchor

# Fitted against measure.py. The reference stays nearly full-width down to
# 75% of crown-to-chin height. A spherical jaw lost too much width there.
# Crown, chin, half breadth, cheek pad, lower exponent, depth, nose.
PROFILES = {
    'whale':  (.477,.456,.503,.061,3.58,.479,.32),
    'claude': (.479,.451,.495,.063,3.48,.478,.37),
    'gpt':    (.481,.454,.498,.067,3.52,.481,.34),
    'gemini': (.474,.453,.502,.060,3.68,.477,.29),
}

def section(y):
    top, chin, span, pad, power, depth, _ = PROFILES[hero]
    s = max(-1, min(1, y/(top if y>0 else chin)))
    low = max(0,-s)
    radius = sqrt(max(0,1-s*s))
    # Continuous tangent at the equator. From the temples the side widens
    # into a cheek, then rolls under to a broad, almost horizontal chin.
    cheek = pad*bell((s+.385)/.336,0)
    width = span*(radius if s>0 else sqrt(max(0,1-low**power)))*(1+cheek)
    center = -.052 + .182*low**2.8
    return width, center, depth*radius

def relief(x, y):
    a = abs(x)
    nose = PROFILES[hero][-1]
    # Nest each cornea in a shallow socket. Blend the lower lid into one
    # continuous cheek pad. The bridge is only just visible in profile.
    z = .42*a*a*bell((a-.20)/.24,(y+.157)/.237)
    z -= .021*bell((a-.178)/.130,(y+.191)/.101)
    z += .005*bell((a-.179)/.135,(y+.043)/.068)
    z += .037*bell((a-.251)/.143,(y+.286)/.102)
    z += .009*bell((a-.102)/.097,(y+.243)/.071)
    z += .005*bell(x/.055,(y+.179)/.093)
    z += nose*.021*bell(x/.047,(y+.219)/.039)
    z += .011*bell(x/.083,(y+.323)/.052)
    z += .003*bell(x/.049,(y+.329)/.012)
    z -= .002*bell(x/.042,(y+.313)/.009)
    z += .013*bell(x/.16,(y+.375)/.066)
    return z

def front(x, y):
    w, c, d = section(y)
    q = sqrt(max(0, 1-(x/max(w, .0001))**2))
    return c + d*q + relief(x, y)*fade(q*2)

def head_point(theta, phi):
    y = (PROFILES[hero][0] if phi>0 else PROFILES[hero][1])*sin(phi)
    w, center, depth = section(y)
    x, q = w*sin(theta), cos(theta)
    z = center+depth*q+relief(x, y)*fade(q*2)
    return (x, y, z)

def complexion(x, y, z):
    a = abs(x)
    base, blush, strength = {
        'whale': ('fff1df','fa8e94',.57), 'claude': ('ffedd2','fa9469',.46),
        'gpt': ('fff1e7','ee8d9a',.5), 'gemini': ('fff0db','fc8992',.61)
    }[hero]
    col = rgb('ffcebb').lerp(rgb(base), fade((z+.015)*2.86))
    col = col.lerp(rgb(blush), strength*bell((a-.254)/.103, (y+.292)/.051))
    col = col.lerp(rgb('ff997d'), .21*bell((a-.255)/.168, (y+.248)/.088))
    col = col.lerp(rgb('ef8b78'), .105*bell(x/.044, (y+.225)/.024))
    col = col.lerp(rgb('ea8179'), .17*bell(x/.057, (y+.328)/.019))
    col = col.lerp(rgb('c45e5e'), .15*bell((a-.181)/.154, (y+.081)/.066))
    col = col.lerp(rgb('da806b'), .31*fade((y+.002)/.167))
    return col

def grid(n, rows):
    return [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i)
            for j in range(rows-1) for i in range(n)]

def skull(n, rows, high=False):
    # The sculpt is subdivided from a closed cage. Lay the game loops out again
    # by latitude, concentrating samples at the nose, under-eye rim and mouth.
    pts = []
    for j in range(1, rows):
        v = j/rows
        # Ease towards the mid-face with fixed end points.
        phi = pi*(v-.5) - .15*(sin(TAU*(v-.34))-sin(-TAU*.34))
        for i in range(n):
            u = TAU*(i/n-.5)
            theta = u-.62*sin(u)+.028*sin(2*u)
            pts.append(head_point(theta, phi))
    faces = grid(n, rows-1)
    bottom, top = len(pts), len(pts)+1
    pts.extend([head_point(0, -pi/2), head_point(0, pi/2)])
    first = n*(rows-2)
    for i in range(n):
        k = (i+1)%n
        faces.extend([(bottom, k, i), (top, first+i, first+k)])
    obj = mesh('Sculpt • Head' if high else 'Head', pts, faces, [complexion(*p) for p in pts])
    if high:
        subd(obj, 2)
        return obj
    m = obj.data
    uv_data = m.uv_layers.new(name='Face').data
    for poly in m.polygons:
        # A planar, orthographic bake only over the front of the head avoids a
        # UV seam in the cheeks. The occiput is completely covered by hair.
        for idx in poly.loop_indices:
            x, y, z = pts[m.loops[idx].vertex_index]
            uv_data[idx].uv = (.5+x/1.12, .5+y) if poly.normal.y < -.1 else (-2+x, -2+y)
    return obj

def bake_face(hi, lo, tag):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 1
    scene.cycles.bake_type = 'NORMAL'
    opts = scene.render.bake
    opts.use_selected_to_active = True
    opts.normal_space = 'TANGENT'
    opts.cage_extrusion = .021
    opts.max_ray_distance = .043
    opts.margin = 6
    mat = bpy.data.materials.new('Tangent normal • '+tag)
    mat.use_nodes = True
    size = 384 if lite else 768
    im = bpy.data.images.new('Cheeks • '+tag, width=size, height=size, alpha=False)
    im.colorspace_settings.name = 'Non-Color'
    nodes = mat.node_tree.nodes
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = im
    nodes.active = tex
    lo.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    hi.select_set(True)
    lo.select_set(True)
    bpy.context.view_layer.objects.active = lo
    assert 'FINISHED' in bpy.ops.object.bake(type='NORMAL')
    im.filepath_raw = str(OUT / (tag+'.png'))
    im.file_format = 'PNG'
    im.save()
    im.pack()

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0

def write(name):
    (OUT / (name+'.json')).write_text(json.dumps(parts, separators=(',', ':')), encoding='utf8')
    print(name, sum(len(p['indices'])//3 for p in parts), 'triangles before LOD', flush=True)

def sculpt():
    global lite, parts
    for lite in [True, False]:
        reset()
        parts = []
        hi = skull(160, 96, True)
        lo = skull(64, 42) if lite else skull(112, 66)
        tag = hero+'-face'+('-field' if lite else '')
        bake_face(hi, lo, tag)
        export(lo, 'Head', 'skin', uv=lambda x,y,z: (.5+x/1.12, .5-y))
        write(tag)
        if lite:
            lo.name = 'Field • '+hero
            bpy.data.libraries.write(str(OUT / (hero+'-low.blend')), {lo}, compress=True)
        else:
            with bpy.data.libraries.load(str(OUT / (hero+'-low.blend'))) as (src,dst):
                dst.objects = src.objects
            field, = dst.objects
            bpy.context.scene.collection.objects.link(field)
            hi.location.x, field.location.x = -1.16,1.16
            lo.name = 'Preview • '+hero
            hi.name = 'Sculpt • '+hero
            bpy.data.libraries.write(str(OUT / (hero+'-heads.blend')), {hi,lo,field}, compress=True)

if 'parts' not in ARGS:
    for hero in HEROES:
        if not set(ARGS) & set(HEROES) or hero in ARGS:
            sculpt()
    reset()
    for i, hero in enumerate(HEROES):
        srcfile = OUT / (hero+'-heads.blend')
        if not srcfile.exists():
            continue
        with bpy.data.libraries.load(str(srcfile)) as (src,dst):
            dst.objects = src.objects
        for obj in dst.objects:
            bpy.context.scene.collection.objects.link(obj)
            obj.location.z = (1.5-i)*1.03
    bpy.context.scene['Sculpt'] = 'High / preview / field. Each row has its own orbital relief, jaw and tangent normal bakes.'
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.overlay.show_overlays = False
            space.region_3d.view_distance = 5.65
            space.region_3d.view_rotation = (.70710678,.70710678,0,0)
            space.region_3d.view_perspective = 'ORTHO'
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / 'face.blend'), compress=True)

if 'face' not in ARGS:
    from tailoring import tailor
    for hero in HEROES:
        if set(ARGS) & set(HEROES) and hero not in ARGS:
            continue
        for lite in [True, False]:
            reset()
            parts = []
            tailor(sys.modules[__name__], hero, lite)
            write(hero+('-field' if lite else ''))
            if not lite:
                bpy.ops.wm.save_as_mainfile(filepath=str(OUT / (hero+'.blend')), compress=True)
