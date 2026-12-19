"""Render isolated module thumbnails with Blender 4.3 and its bundled NumPy.

From the repository root, render every module or name a subset after --.
    blender -b -t 4 --python-exit-code 1 -P tools/render_previews.py
    blender -b -t 4 --python-exit-code 1 -P tools/render_previews.py -- E8 R3
"""
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector
import numpy as np


MODULES = Path(__file__).resolve().parents[1] / 'modules'
ROOT = MODULES.parent
WIDTH, HEIGHT = 800, 600
# Bearing from the model towards the camera (south = 0, east = 90)
# and elevation. Prefer the ID sign, main entry and the longer elevation.
VIEWS = {
    'E1': (10, 21), 'E2': (-48, 21), 'E3': (15, 20),
    'E4': (16, 21), 'E5': (16, 20), 'E6': (-49, 21),
    'E7': (21, 32), 'E8': (21, 21),
    'E14': (23, 28), 'E15': (92, 15), 'E16': (34, 19),
    'R1': (-40, 20), 'R2': (8, 19), 'R3': (-34, 19),
    'R4': (5, 19), 'R5': (13, 21), 'R6': (37, 21), 'R7': (140, 20),
    'H101': (13, 24), 'H201': (-75, 19), 'H202': (-15, 19),
    'H203': (-73, 20), 'H204': (-16, 20), 'H205': (-14, 20),
    'H206': (-74, 20), 'H207': (-16, 20),
    'H301': (-83, 19), 'H302': (-83, 19),
    'H401': (-81, 20), 'H402': (-81, 20),
    'H403': (2, 20), 'H404': (3, 20), 'H405': (-3, 20),
    'H501': (-112, 19), 'GUEST': (-55, 25),
    'POND-SMALL': (-6, 26), 'S1': (15, 29),
}


def world_positions():
    """Include rotated parts, translated roots and outlying roofs and bridges."""
    points = []
    for obj in bpy.context.scene.objects:
        if obj.type != 'MESH' or obj.hide_render:
            continue
        v = np.empty((len(obj.data.vertices), 3), dtype=np.float32)
        obj.data.vertices.foreach_get('co', v.ravel())
        matrix = np.asarray(obj.matrix_world)
        points.append(v @ matrix[:3, :3].T + matrix[:3, 3])
    return np.vstack(points)


def studio(scene, eye, right, ground):
    scene.world = bpy.data.worlds.new('Sky')
    scene.world.use_nodes = True
    background = scene.world.node_tree.nodes.get('Background')
    background.inputs['Color'].default_value = (.74, .83, .98, 1)
    background.inputs['Strength'].default_value = .84
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'

    source = eye * .50 + Vector((0, 0, .75)) - right * .70
    bpy.ops.object.light_add(type='SUN', location=source * 135)
    sun = bpy.context.object
    sun.rotation_euler = (-source).to_track_quat('-Z', 'Y').to_euler()
    sun.data.energy = 3.8
    sun.data.angle = .145
    sun.data.color = (1, .91, .81)

    bpy.ops.mesh.primitive_plane_add(size=10000, location=(0, 0, ground))
    material = bpy.data.materials.new('Floor')
    material.diffuse_color = (.615, .65, .705, 1)
    bpy.context.object.data.materials.append(material)


def terrain_background(scene, code):
    """Use the real slope for E7, whose 315 m corridor spans several levels."""
    if code != 'E7':
        return False
    index = json.loads((ROOT / 'index.json').read_text(encoding='utf-8'))
    module = next(item for item in index['modules'] if item['id'] == code)
    origin = np.asarray(module['translation'], dtype=float)
    grid = index['layers']['terrain']['height_grid']
    height = np.fromfile(ROOT / grid['file'], dtype='<f4').reshape(grid['rows'], grid['cols'])
    row, col = np.indices(height.shape)
    east = col * grid['step_m'] + grid['east0_m'] - origin[0]
    north = row * grid['step_m'] + grid['north0_m'] + origin[2]
    up = height - origin[1]
    vertices = np.stack((east, north, up), axis=2).reshape(-1, 3)
    stride = grid['cols']
    start = np.arange(len(vertices)).reshape(height.shape)[:-1, :-1].ravel()
    faces = start[:, None] + np.array((0, 1, stride + 1, stride))
    mesh = bpy.data.meshes.new('Campus terrain background')
    mesh.from_pydata(vertices.tolist(), [], faces.tolist())
    obj = bpy.data.objects.new('Campus terrain background', mesh)
    scene.collection.objects.link(obj)
    material = bpy.data.materials.new('Terrain background')
    material.diffuse_color = (.615, .65, .705, 1)
    mesh.materials.append(material)
    return True


def frame(scene, points, bearing, elevation):
    az, el = math.radians(bearing), math.radians(elevation)
    eye = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    right = Vector((-eye.y, eye.x, 0)).normalized()
    up = eye.cross(right)
    basis = np.array((right, up, eye))
    projected = points @ basis.T
    low, high = projected.min(axis=0), projected.max(axis=0)
    center = Vector(((low + high) * .5) @ basis)
    width, height, depth = high - low
    # Keep the entire projected model inside the image with 6% margins.
    scale = max(width, height * WIDTH / HEIGHT) / .88
    bpy.ops.object.camera_add(location=center + eye * (depth + scale + 10))
    camera = bpy.context.object
    scene.camera = camera
    camera.rotation_euler = (-eye).to_track_quat('-Z', 'Y').to_euler()
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = scale
    camera.data.clip_end = 5000
    return eye, right, width * WIDTH / scale, height * WIDTH / scale


def render(code):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    folder = MODULES / code
    bpy.ops.import_scene.gltf(filepath=str(folder / (code + '.glb')))
    bpy.context.view_layer.update()
    points = world_positions()
    eye, right, w, h = frame(scene, points, *VIEWS[code])
    has_terrain = terrain_background(scene, code)
    ground = float(points[:, 2].min()) - (30 if has_terrain else .02)
    studio(scene, eye, right, ground)

    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.cycles.max_bounces = 2
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = True
    scene.render.resolution_x = WIDTH
    scene.render.resolution_y = HEIGHT
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.quality = 94
    scene.render.filepath = str(folder / 'preview.jpg')
    bpy.ops.render.render(write_still=True)
    print(f'{code} framed at {w:.1f} x {h:.1f} px', flush=True)


if __name__ == '__main__':
    codes = (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    if not codes:
        catalog = json.loads((MODULES / 'index.json').read_text(encoding='utf-8'))
        codes = [entry['id'] for entry in catalog['modules']]
    for code in codes:
        if code not in VIEWS:
            raise ValueError(f'No preview angle for {code}')
        render(code)
