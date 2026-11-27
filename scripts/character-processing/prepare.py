"""Blender 4.x: adapt the CC0 Quaternius Man without constructing primitive limbs.
blender -b --factory-startup --python scripts/character-processing/prepare.py
"""
import bpy
import json
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(ROOT / 'assets/characters/player/man-source.glb'))
mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
bpy.context.view_layer.objects.active = mesh
# Weld flat-normal seams before subdivision so triangles form one surface.
bpy.ops.object.select_all(action='DESELECT')
mesh.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.0001)
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')
rig.animation_data.action = None
for track in list(rig.animation_data.nla_tracks):
    rig.animation_data.nla_tracks.remove(track)
rig.data.pose_position = 'REST'
bpy.context.view_layer.update()
corners = [mesh.matrix_world @ Vector(v) for v in mesh.bound_box]
bottom = min(v.z for v in corners)
height = max(v.z for v in corners) - bottom
slots = {s.name: i for i, s in enumerate(mesh.data.materials)}
colors = {
 'Shirt': (0.16, 0.205, 0.18, 1), 'Skin': (0.56, 0.35, 0.23, 1),
 'Pants': (0.055, 0.09, 0.14, 1), 'Hair': (0.035, 0.025, 0.019, 1),
 'Eyes': (0.014, 0.012, 0.011, 1), 'Socks': (0.04, 0.044, 0.04, 1)
}
for name, color in colors.items():
    mat = mesh.data.materials[slots[name]]
    mat.use_nodes = True
    node = mat.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value = color
    node.inputs['Metallic'].default_value = 0
    node.inputs['Roughness'].default_value = .87
    mat.diffuse_color = color
# Extend the clothing over the original weighted surface. The original skinning,
# face, hands, shoes, and silhouette remain intact; no visible primitive parts.
for face in mesh.data.polygons:
    world = mesh.matrix_world @ face.center
    z = (world.z - bottom) / height
    if face.material_index == slots['Skin'] and .045 < z < .49:
        face.material_index = slots['Pants']
    if face.material_index == slots['Skin']:
        arm_weight = sum(g.weight for index in face.vertices for g in mesh.data.vertices[index].groups
                         if 'Arm.' in mesh.vertex_groups[g.group].name) / len(face.vertices)
        if arm_weight > .62:
            face.material_index = slots['Shirt']
    face.use_smooth = True
# One subdivision pass removes the sharp faceting while retaining bone weights.
bpy.context.view_layer.objects.active = mesh
sub = mesh.modifiers.new('Civilian surface refinement', 'SUBSURF')
sub.levels = 1
bpy.ops.object.modifier_apply(modifier=sub.name)
rig.data.pose_position = 'POSE'
selected = []
for action in list(bpy.data.actions):
    if any(action.name.endswith('Man_' + clip) for clip in ('Idle', 'Walk', 'Run')):
        action.name = action.name.split('Man_')[-1]
        action.use_fake_user = True
        track = rig.animation_data.nla_tracks.new()
        track.name = action.name
        track.strips.new(action.name, int(action.frame_range[0]), action)
        selected.append(action.name)
    else:
        bpy.data.actions.remove(action)
bpy.context.scene.frame_set(1)
output = ROOT / 'public/assets/characters/civilian.glb'
bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB',
    export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True)
report = {'source': 'https://poly.pizza/m/HMnuH5geEG', 'license': 'CC0-1.0',
          'clips': selected, 'triangles': sum(len(p.vertices)-2 for p in mesh.data.polygons),
          'height_source': height, 'bones': len(rig.data.bones),
          'adaptations': ['muted materials', 'long trousers and sweatshirt surface', 'smooth subdivision'],
          'limitation': 'Stylized human proportions and facial detail; higher fidelity civilian remains future work.'}
(ROOT / 'assets/characters/player/runtime-report.json').write_text(json.dumps(report, indent=2))
print(json.dumps(report))
