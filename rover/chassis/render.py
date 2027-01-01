"""Optional Blender 5.1 engineering views. Run in a fresh background session."""
from pathlib import Path

import bpy
from mathutils import Vector

out = Path(__file__).resolve().parents[2] / 'logs' / 'chassis'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 10
scene.cycles.use_denoising = True
scene.render.threads_mode = 'FIXED'
scene.render.threads = 6
scene.render.resolution_x, scene.render.resolution_y = 1500, 1280
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (.52, .57, .65)
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.import_scene.gltf(filepath=str(out / 'Assembly.glb'))
components = list(scene.objects)
bpy.ops.mesh.primitive_plane_add(size=15)
mat = bpy.data.materials.new('Ground')
mat.diffuse_color = (.68, .74, .79, 1)
bpy.context.object.data.materials.append(mat)


def aim(o, at):
    o.rotation_euler = (Vector(at)-o.location).to_track_quat('-Z', 'Y').to_euler()


for x, y, z, size, watts in [(-.35, .32, .5, .36, 8), (.44, -.29, .33, .3, 5), (.2, .3, .28, .42, 2)]:
    bpy.ops.object.light_add(type='AREA', location=(x, y, z))
    light = bpy.context.object
    light.data.energy = watts
    light.data.size = size
    aim(light, (0, 0, .04))
bpy.ops.object.camera_add()
cam = bpy.context.object
cam.data.type = 'ORTHO'
cam.data.clip_start = .001
scene.camera = cam


def capture(file, location, height, span):
    cam.location = location
    aim(cam, (0, 0, height))
    cam.data.ortho_scale = span
    scene.render.filepath = str(out / file)
    bpy.ops.render.render(write_still=True)


capture('Assembly.png', (.42, .58, .49), .054, .326)
for o in components:
    if not o.name.startswith(('Base', 'Front', 'Rear', 'Spacers', 'Bracket')):
        o.location.z += .103
    if o.name.startswith(('Front', 'Rear')):
        o.location.z -= .022
        o.location.x += .025 if 'right' in o.name else -.025
bpy.context.object.select_set(False)
for o in scene.objects:
    if o.name.startswith('Plane'):
        o.location.z -= .022
scene.render.resolution_x = 1300
scene.render.resolution_y = 1520
capture('Exploded.png', (.33, -.59, .48), .092, .411)
