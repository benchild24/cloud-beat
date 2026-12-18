"""Make editable Blender scenes from the exact compiled rigs, including the six actions.
Run with Blender 4.5 LTS: blender -b --factory-startup --python-exit-code 1 -P tools/blender/studio.py
All included model derivatives are CC BY-NC-SA 4.0, see public/models/NOTICE.md.
"""
from pathlib import Path
import sys
import json
import struct
import bpy
from mathutils import Matrix, Quaternion

here = Path(__file__).resolve().parent
models = here.parents[1] / "public" / "models"
cache = here.parents[1] / ".tools" / "models-v4"

def authoring_surfaces(key):
    # Blender rotates imported bones for display. Rebuild each *original*
    # local frame directly from the GLB so the unbound quads align at rest.
    data = (models / (key + '.glb')).read_bytes()
    nodes = json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])['nodes']
    frames = {}
    def visit(idx,parent):
        node = nodes[idx]
        x,y,z,w = node['rotation']
        world = parent @ Matrix.LocRotScale(node['translation'], Quaternion((w,x,y,z)), node['scale'])
        frames[node['name']] = world
        for child in node.get('children',[]):
            visit(child,world)
    visit(0, Matrix.Identity(4))
    axes = Matrix.Rotation(1.570796326795,4,'X')
    source = bpy.data.collections.new('Source • unbound surfaces')
    bpy.context.scene.collection.children.link(source)
    source.hide_render = source.hide_viewport = True
    with bpy.data.libraries.load(str(cache / (key+'.blend'))) as (src,dst):
        dst.objects = src.objects
    for obj in dst.objects:
        source.objects.link(obj)
        obj.matrix_world = axes @ frames[obj['frame']] @ axes.inverted()
    with bpy.data.libraries.load(str(here / 'face.blend')) as (src,dst):
        dst.objects = ['Preview • '+key]
    head, = dst.objects
    source.objects.link(head)
    head.matrix_world = axes @ frames['Head'] @ axes.inverted()

heroes = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else ["whale", "claude", "gpt", "gemini"]
for key in heroes:
    if key not in ("whale", "claude", "gpt", "gemini"):
        raise ValueError(key)
    for field in [True, False]:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.preferences.filepaths.save_version = 0
        scene = bpy.context.scene
        scene.render.fps = 30
        scene.view_settings.view_transform = 'Standard'
        filename = key + (".field.glb" if field else ".glb")
        result = bpy.ops.import_scene.gltf(filepath=str(models / filename), import_pack_images=True,
                                           bone_heuristic='BLENDER', guess_original_bind_pose=True)
        assert 'FINISHED' in result, filename
        arm, = (o for o in scene.objects if o.type == 'ARMATURE')
        mesh, = (o for o in scene.objects if o.type == 'MESH' and o.find_armature() == arm)
        actions = {a.name.split('.')[0] for a in bpy.data.actions}
        print(filename, len(mesh.data.polygons), len(arm.data.bones), actions)
        assert len(actions) == 6 and len(arm.data.bones) > 30 and mesh.find_armature() == arm
        assert mesh.data.uv_layers and mesh.data.color_attributes
        if field:
            assert 20000 <= len(mesh.data.polygons) <= 40000
            continue
        scene.frame_end = 150
        scene.frame_set(1)
        arm.data.display_type = 'STICK'
        arm.show_in_front = False
        scene[' source'] = '原型「溟月」上善无形 / 女仆鲸鱼娘 ZipZipPipe / 3D PekolandBBQ · CC BY-NC-SA 4.0'
        scene[' changes'] = 'Sculpted features, retopology, swept hair, wardrobe, contact shadows and six game clips'
        authoring_surfaces(key)
        for area in bpy.context.screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.overlay.show_overlays = False
                space.shading.type = 'MATERIAL'
                space.region_3d.view_distance = 3.5
                space.region_3d.view_location = (0, 0, 1)
                space.region_3d.view_rotation = (.70710678, .70710678, 0, 0)
                space.region_3d.view_perspective = 'ORTHO'
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(filepath=str(here / (key + '.blend')), compress=True)
