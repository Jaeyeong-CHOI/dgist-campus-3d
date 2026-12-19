"""Rebuild stand-alone, low draw-call far models from the campus GLBs.

Run from the repository root with Blender 4.3 (NumPy + Pillow available):
    blender -b -P tools/build_lod1.py -- E16 H501
The source models use a flat node graph, uncompressed triangles and one buffer.
Do not run this on arbitrary glTF. Update the manifests after inspecting results.
"""
import io
import json
import struct
import sys
from collections import defaultdict
from pathlib import Path

import bmesh
import numpy as np
from mathutils import Quaternion
from mathutils.bvhtree import BVHTree
from PIL import Image

# Omit complete trim assemblies only. Keep window openings, glass, jambs,
# doors, canopies, piloti, plinths, rooftop plant, and building ID signs.
TRIM = {
    'o15-panel-joint-white-panel-wall', 'o20-panel-joint', 'o35-roof-panel-joint-e7-metal-roof',
    'R4L_o21-ne-tower-slit-frame-r4-n-4', 'R4_east_tile_joint', 'R4_west_tile_joint',
    'R4_o76_balcony_rail', 'R4L_r7-rail', 'R4L_b30-pv-frame', 'R4L_r7-anodized',
    'window-gasket', 'silver-sash', 'vent-shadow', 'a3-anodized-frame',
    'o35-ground-mullion', 'o15-pv-frame',
    'o20-glazed-roof-mullion', 'r7-rail', 'o21c-r3-balcony-rail',
    'r7-panel-joint', 'o21c-r3-corner-mullion', 'h501-terracotta-joint', 'o16-lobby-mullion',
}
KEEP_GLAZING = {'E14', 'E16', 'E7', 'E8', 'R7'}


def skip(code, name):
    # The north-west entrance loses its full lobby grid without these.
    if code == 'E8' and name == 'o16-lobby-mullion':
        return False
    if name in TRIM or name.endswith(('-window-guard-rail', '-brick-band-groove')):
        return True
    if code.startswith('H') and name in {'frame', 'bronze'}:
        return True
    return code in {'E4', 'E5', 'E6'} and name in {'mullion', 'seal'}


class Source:
    def __init__(self, path):
        raw = path.read_bytes()
        magic, version, size, length, chunk = struct.unpack_from('<4s3I4s', raw)
        assert (magic, version, size, chunk) == (b'glTF', 2, len(raw), b'JSON')
        self.doc = json.loads(raw[20:20+length])
        self.data = raw[28+length:]
        assert len(self.doc['buffers']) == 1 and 'uri' not in self.doc['buffers'][0]
        self.averages = {}

    def accessor(self, index):
        a = self.doc['accessors'][index]
        view = self.doc['bufferViews'][a['bufferView']]
        assert not a.get('sparse')
        if a.get('normalized'):
            assert a['componentType'] == 5121 and a['type'] == 'VEC4'
        dtype = np.dtype({5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']])
        n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        return np.ndarray((a['count'], n), dtype=dtype, buffer=self.data,
                          offset=view.get('byteOffset', 0) + a.get('byteOffset', 0),
                          strides=(view.get('byteStride', n*dtype.itemsize), dtype.itemsize))

    def image(self, texture):
        image = self.doc['images'][self.doc['textures'][texture]['source']]
        view = self.doc['bufferViews'][image['bufferView']]
        start = view.get('byteOffset', 0)
        return self.data[start:start + view['byteLength']], image['mimeType']

    def mean(self, texture, srgb=False):
        if (texture, srgb) not in self.averages:
            pixels = np.asarray(Image.open(io.BytesIO(self.image(texture)[0])).convert('RGB'))
            # Average radiance, converting sRGB before the reduction.
            lut = np.arange(256) / 255
            if srgb:
                lut = np.where(lut <= .04045, lut/12.92, ((lut+.055)/1.055)**2.4)
            self.averages[texture, srgb] = np.array([
                np.bincount(channel.ravel(), minlength=256) @ lut / channel.size
                for channel in pixels.transpose(2, 0, 1)
            ])
        return self.averages[texture, srgb]

    def surfaces(self):
        for index in self.doc['scenes'][self.doc.get('scene', 0)]['nodes']:
            node = self.doc['nodes'][index]
            assert not {'children', 'scale', 'matrix'} & node.keys()
            x, y, z, w = node.get('rotation', [0, 0, 0, 1])
            rotation = np.array(Quaternion((w, x, y, z)).to_matrix(), dtype='<f4')
            for p in self.doc['meshes'][node['mesh']]['primitives']:
                assert p.get('mode', 4) == 4
                pos = self.accessor(p['attributes']['POSITION']) @ rotation.T
                pos += node.get('translation', [0, 0, 0])
                faces = self.accessor(p['indices']).reshape(-1, 3)
                yield self.doc['materials'][p['material']], pos, faces, p['attributes']


def area(tris):
    return np.linalg.norm(np.cross(tris[:, 1]-tris[:, 0], tris[:, 2]-tris[:, 0]), axis=1).sum()


def planar(tris):
    """Remove coplanar subdivisions inside a material, never across a seam."""
    points, indices = np.unique(tris.reshape(-1, 3), axis=0, return_inverse=True)
    mesh = bmesh.new()
    try:
        verts = [mesh.verts.new(p) for p in points]
        for a, b, c in indices.reshape(-1, 3):
            if a == b or b == c or c == a:
                continue
            try:
                mesh.faces.new((verts[a], verts[b], verts[c]))
            except ValueError:  # coincident face; far materials are double-sided
                continue
        mesh.normal_update()
        bmesh.ops.dissolve_limit(mesh, angle_limit=0.0001, verts=list(mesh.verts),
                                 edges=list(mesh.edges), use_dissolve_boundaries=False)
        bmesh.ops.triangulate(mesh, faces=[f for f in mesh.faces if len(f.verts) > 3])
        result = np.array([[tuple(v.co) for v in f.verts] for f in mesh.faces], dtype='<f4')
        # Discard simplifications that remove area (e.g. a panel behind a duplicate).
        if len(result) and len(result) < len(tris) and np.isclose(area(result), area(tris), rtol=1e-5):
            return result
        return tris
    finally:
        mesh.free()


class GlbWriter:
    def __init__(self, code, doc):
        self.code = code
        self.data = bytearray()
        self.doc = doc
        self.doc.update(bufferViews=[], accessors=[])


    def buffer(self, raw, target=None):
        views = self.doc['bufferViews']
        view = dict(buffer=0, byteOffset=len(self.data), byteLength=len(raw))
        if target:
            view['target'] = target
        views.append(view)
        self.data.extend(raw)
        self.data.extend(b'\0' * (-len(self.data) % 4))
        return len(views) - 1

    def attribute(self, a, kind, component=5126, **options):
        acc = self.doc['accessors']
        view = self.buffer(a.tobytes(), 34963 if kind == 'SCALAR' else 34962)
        acc.append(dict(bufferView=view, componentType=component, count=len(a), type=kind, **options))
        return len(acc)-1

    def save(self, path):
        self.doc['buffers'] = [dict(byteLength=len(self.data))]
        header = json.dumps(self.doc, separators=(',', ':')).encode()
        header += b' ' * (-len(header) % 4)
        size = 28 + len(header) + len(self.data)
        path.write_bytes(struct.pack('<4s3I4s', b'glTF', 2, size, len(header), b'JSON') + header
                         + struct.pack('<I4s', len(self.data), b'BIN\0') + self.data)
        print(self.code, size, 'bytes', len(self.doc['materials']), 'materials', flush=True)


def compact_e1(src, dest):
    """Keep the absolute-coordinate nodes and original untextured finishes."""
    import copy
    assert not src.doc.get('textures') and not src.doc.get('images')
    writer = GlbWriter('E1', copy.deepcopy(src.doc))
    writer.doc['asset']['generator'] = 'DGIST Campus 3D / build_lod1'
    for mesh in writer.doc['meshes']:
        for p in mesh['primitives']:
            assert p.get('mode', 4) == 4 and not p.get('targets')
            assert set(p['attributes']) <= {'POSITION', 'NORMAL', 'TEXCOORD_0'}
            pos = src.accessor(p['attributes']['POSITION'])
            tris = pos[src.accessor(p['indices']).reshape(-1, 3)]
            a, b, c = tris.astype(float).transpose(1, 0, 2)
            tris = tris[np.any(np.cross(b-a, c-a) != 0, axis=1)]
            xyz, ids = np.unique(tris.reshape(-1, 3), axis=0, return_inverse=True)
            assert len(xyz) <= 65535
            assert np.array_equal(xyz[ids.ravel()].reshape(-1, 3, 3), tris)
            p['attributes'] = dict(POSITION=writer.attribute(
                xyz, 'VEC3', min=xyz.min(0).tolist(), max=xyz.max(0).tolist()))
            p['indices'] = writer.attribute(ids.ravel().astype('<u2'), 'SCALAR', 5123)
    writer.save(dest)


def compact_r1(src, dest):
    """Keep R1's painted materials, UVs, vertex colours and geometric normals.
    Omit fine bump maps only, leaving glass reflectance and both ID masks intact.
    """
    import copy
    writer = GlbWriter('R1', copy.deepcopy(src.doc))
    doc = writer.doc
    doc['asset']['generator'] = 'DGIST Campus 3D / build_lod1'
    assert len(doc['meshes']) == 1
    parts = doc['meshes'][0]['primitives']
    material_ids = sorted({p['material'] for p in parts})
    doc['materials'] = [doc['materials'][i] for i in material_ids]
    doc['images'], doc['textures'] = [], []
    tex_ids = {}
    for mat in doc['materials']:
        mat.pop('normalTexture', None)
        assert not {'occlusionTexture', 'emissiveTexture', 'extensions'} & mat.keys()
        pbr = mat['pbrMetallicRoughness']
        for kind in ('baseColorTexture', 'metallicRoughnessTexture'):
            if kind not in pbr:
                continue
            t = pbr[kind]['index']
            if t not in tex_ids:
                tex_ids[t] = len(tex_ids)
                data, mime = src.image(t)
                doc['images'].append(dict(bufferView=writer.buffer(data), mimeType=mime))
                doc['textures'].append(dict(src.doc['textures'][t], source=tex_ids[t]))
            pbr[kind]['index'] = tex_ids[t]
    for part in parts:
        part['material'] = material_ids.index(part['material'])
        pbr = doc['materials'][part['material']]['pbrMetallicRoughness']
        attrs = part['attributes']
        if not {'baseColorTexture', 'metallicRoughnessTexture'} & pbr.keys():
            attrs.pop('TEXCOORD_0', None)
        assert set(attrs) <= {'POSITION', 'NORMAL', 'COLOR_0', 'TEXCOORD_0'}
        faces = src.accessor(part['indices']).reshape(-1, 3)
        xyz = src.accessor(attrs['POSITION'])
        a, b, c = xyz[faces].astype(float).transpose(1, 0, 2)
        faces = faces[np.any(np.cross(b-a, c-a) != 0, axis=1)]
        used, indices = np.unique(faces.ravel(), return_inverse=True)
        assert len(used) <= 65535 and len(used)
        for name, old in attrs.items():
            spec = src.doc['accessors'][old]
            values = src.accessor(old)[used]
            if name == 'POSITION':
                options = dict(min=values.min(0).tolist(), max=values.max(0).tolist())
            elif spec.get('normalized'):
                options = dict(normalized=True)
            else:
                options = {}
            attrs[name] = writer.attribute(values, spec['type'], spec['componentType'], **options)
        part['indices'] = writer.attribute(indices.ravel().astype('<u2'), 'SCALAR', 5123)
    writer.save(dest)


def facade_trim(code, name, tris):
    """Project-specific window fronts. Ignore the superseded E4 inset glazing."""
    if name == 'o20-glazed-roof-mullion':
        top = np.cross(tris[:,1] - tris[:,0], tris[:,2] - tris[:,0])[:,1]
        return tris[(top > 0) & (np.ptp(tris[:,:,1], axis=1) < .001)]
    x, y, z = tris.mean(1).T
    dx, dy, _ = np.ptp(tris, axis=1).T
    north = (z < -3) & (y > 3) & (y < 32)
    if code == 'E4':
        north &= (x > 30) | (.269*x - .963*z > 23.45)
    if name == 'seal':
        east = (z > -3) & (dy > 20) & (.965*x + .26*z > (65 if code == 'E4' else 55))
        stair = (x < 8) if code == "E4" else False
        return tris[(north & ((dx > 1) | stair)) | east]
    assert name == 'mullion'
    n = np.cross(tris[:,1]-tris[:,0], tris[:,2]-tris[:,0])
    n /= np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
    south = (z > 3) & (dy > .5) & (y > 4) & (x < 56)
    return tris[(np.abs(n[:,1]) < .01) & ((north & (n[:,2] < -.95)) | (south & (n[:,2] > .95)))]


class FarModel(GlbWriter):
    def __init__(self, code, src):
        self.src = src
        self.batches = defaultdict(list)
        # Test visibility only on closed metal trim. Never cut wall panels
        # or glazing based on samples. Both sides of flat trim are rendered.
        self.shell = [s for s in src.surfaces() if not skip(code, s[0]['name'])]
        triangles = np.vstack([points[faces] for _, points, faces, _ in self.shell])
        self.tree = BVHTree.FromPolygons(triangles.reshape(-1, 3).tolist(),
                                         np.arange(triangles.size // 3).reshape(-1, 3).tolist(),
                                         all_triangles=True)
        # Restore secondary trim after the visibility tree is complete.
        # Including it in the tree would hide previously exposed window frames.
        extra = set()
        if code in {'R2', 'R3', 'R5', 'R7', 'S1'}:
            extra.add('r7-rail')
        if code == 'R3':
            extra.update({'o21c-r3-corner-mullion', 'o21c-r3-balcony-rail'})
        if code in {'E4', 'E5'}:
            extra.update({'mullion', 'seal', 'o20-glazed-roof-mullion'})
        if extra:
            self.shell.extend(s for s in src.surfaces() if s[0]['name'] in extra)
        super().__init__(code, dict(
            asset=dict(version='2.0', generator='DGIST Campus 3D / build_lod1'),
            scene=0, scenes=[dict(nodes=[0])], nodes=[dict(name=code, mesh=0)],
            meshes=[dict(primitives=[])], materials=[]))

    def visible_trim(self, tris, *, distance=None):
        # Retain exposed faces on each mullion. Cull returns embedded in glass.
        cross = np.cross(tris[:, 1]-tris[:, 0], tris[:, 2]-tris[:, 0])
        lengths = np.linalg.norm(cross, axis=1)
        normals = cross / np.maximum(lengths[:, None], 1e-12)
        centers = tris.mean(axis=1)
        front = centers + normals * .002
        keep = []
        for i in np.flatnonzero(lengths > .003):
            hit = self.tree.ray_cast(front[i], normals[i])
            if hit[0] is None or (distance is not None and hit[3] > distance):
                keep.append(i)
        return tris[keep]

    def add(self, material, pos, faces, attrs):
        name = material['name']
        pbr = material['pbrMetallicRoughness']
        factor = np.array(pbr.get('baseColorFactor', [1]*4)[:3], dtype=float)
        timber = self.code == 'E15' and name in {
            'o61-e15-timber-arch-band', 'o61-e15-timber-soffit'}
        if 'COLOR_0' in attrs:
            occlusion = self.src.accessor(attrs['COLOR_0'])
            assert occlusion.dtype in (np.uint8, np.float32)
            if name == 'o61-e15-timber-soffit' and timber:
                # Weight each corner as before welding the continuous surface.
                occlusion = occlusion[faces.ravel()]
            factor *= occlusion[:, :3].mean(0) / (255 if occlusion.dtype == np.uint8 else 1)
        metal = pbr.get('metallicFactor', 1.)
        if 'metallicRoughnessTexture' in pbr:
            metal *= self.src.mean(pbr['metallicRoughnessTexture']['index'])[2]
        tex = pbr.get('baseColorTexture', {}).get('index')
        mask = material.get('alphaMode', 'OPAQUE') != 'OPAQUE'
        glass = 'metallicRoughnessTexture' in pbr and 'letter' not in name
        uv = None
        if tex is not None:
            if mask or (glass and self.code in KEEP_GLAZING) or 'lettering' in name:
                uv = self.src.accessor(attrs['TEXCOORD_0'])[faces]
            else:
                # PBR base colours are linear, embedded colour tiles are sRGB.
                factor *= self.src.mean(tex, srgb=True)
                tex = None
        tris = pos[faces]
        is_facade = self.code in {'E4', 'E5'} and name in {
            'mullion', 'seal', 'o20-glazed-roof-mullion'}
        if is_facade:
            assert uv is None
            tris = facade_trim(self.code, name, tris)
        if name in {'R4_mullion', 'R4L_b30-pv-module', 'R4L_b30-pv-pergola-beam',
                    'r7-bay-mullion', 'r7-anodized', 'e8-pressure-cap',
                    'e8-o363-mullion-cap-aluminium', 'o15-cw-transom-stair-tower',
                    'o20-mullion-e7-corner-band', 'h501-curtain-wall-aluminium', 'o59-r5-north-mullion-light-grey'}:
            assert uv is None
            # The normal ray misses exposed returns at oblique angles on R7.
            # R5 also has manually retained faces. Compare its window grid
            # against the checked-in GLB before replacing it.
            # Across E7's open courtyard, the opposite wing can intercept
            # the normal ray. Only nearby surfaces can mask a frame return.
            if (self.code, name) == ('E7', 'o20-mullion-e7-corner-band'):
                tris = self.visible_trim(tris, distance=2.0)
            elif (self.code, name) != ('R7', 'r7-anodized'):
                tris = self.visible_trim(tris)
        if name == 'r7-rail' and self.code == 'R7':
            # This roof post ends on a coincident cap in the roof metal.
            center = tris.mean(axis=1)
            on_cap = np.all(np.abs(tris[:, :, 1] - 26.) < .0001, axis=1)
            near_post = np.linalg.norm(center[:, [0, 2]] - [-21.202, -8.975], axis=1) < .05
            tris = tris[~(on_cap & near_post)]
        if name == 'r7-rail' and self.code == 'S1':
            # Two opposite-winding copies share the same double-sided finish.
            _, ids = np.unique(tris.reshape(-1, 3), axis=0, return_inverse=True)
            _, keep = np.unique(np.sort(ids.reshape(-1, 3), axis=1), axis=0, return_index=True)
            tris = tris[np.sort(keep)]
        if uv is None and len(tris) >= 40 and name != 'r7-rail' and not is_facade and not timber:
            tris = planar(tris)
        # Some input seams and tessellated corners collapse to a line.
        # Remove these before indexing, keeping the UV corners in lockstep.
        a, b, c = tris.astype(float).transpose(1, 0, 2)
        keep = np.any(np.cross(b - a, c - a) != 0, axis=1)
        tris = tris[keep]
        if uv is not None:
            uv = uv[keep]
        if not len(tris):
            return
        # Group surfaces by finish and store their RGB values per vertex.
        key = ('glass' if glass else 'metal' if metal > .4 else 'matte',
               tex, material.get('alphaCutoff', .5) if mask else None)
        color = np.clip(np.rint(factor*255), 0, 255)
        colors = np.tile(color, (len(tris)*3, 1))
        tint_glass = self.code == 'E16' or (
            self.code == 'E7' and name == 'o20-curtain-wall-glass-e7-corner-band')
        if tint_glass and glass and uv is not None and 'COLOR_0' in attrs:
            # The detailed glazing stores variations in tint at the corners.
            assert occlusion.dtype == np.uint8
            tint = occlusion[faces[keep].ravel(), :3] * np.array(pbr['baseColorFactor'][:3])
            colors = np.clip(np.rint(tint), 0, 255)
        values = [tris.reshape(-1, 3), colors]
        if uv is not None:
            values.append(uv.reshape(-1, 2))
        if timber:
            assert key == ('matte', None, None)
            values.append(self.src.accessor(attrs['NORMAL'])[faces[keep].ravel()])
        self.batches[key].append(np.hstack(values).astype('<f4'))

    def write_batch(self, key, arrays, reuse=None):
        if self.code == 'E15' and key == ('matte', None, None) and reuse is None:
            # The two curved timber surfaces share one finish with flat walls.
            # Keep their normals separate at the rim and at the two end points.
            curved = [a for a in arrays if a.shape[1] == 9]
            flat = [a for a in arrays if a.shape[1] == 6]
            assert len(curved) == 2 and len(curved) + len(flat) == len(arrays)
            if flat:
                self.write_batch(key, curved)
                self.write_batch(key, flat, reuse=len(self.doc['materials']) - 1)
                return
        finish, tex, cutoff = key
        metal, rough = {'glass': (.54, .28), 'metal': (.64, .45), 'matte': (0., .82)}[finish]
        pbr = dict(metallicFactor=metal, roughnessFactor=rough)
        base = 'far-' + finish
        used = {m['name'] for m in self.doc['materials']}
        name, suffix = base, 2
        while name in used:
            name = f'{base}-{suffix}'
            suffix += 1
        mat = dict(name=name, doubleSided=True, pbrMetallicRoughness=pbr)
        if cutoff is not None:
            mat.update(alphaMode='MASK', alphaCutoff=cutoff)
        # glTF's flat normals allow welding positions on architectural corners.
        vertices, faces = np.unique(np.vstack(arrays), axis=0, return_inverse=True)
        # Welding can make previously separate triangles identical. Rotate
        # only the lookup keys so opposite windings and UV seams survive.
        faces = faces.reshape(-1, 3)
        corners = (faces.argmin(axis=1)[:, None] + np.arange(3)) % 3
        keys = np.take_along_axis(faces, corners, axis=1)
        _, first = np.unique(keys, axis=0, return_index=True)
        faces = faces[np.sort(first)]
        xyz = vertices[:, :3]
        rgb = np.column_stack((vertices[:, 3:6], np.full(len(xyz), 255))).astype('u1')
        attrs = dict(POSITION=self.attribute(xyz, 'VEC3', min=xyz.min(0).tolist(), max=xyz.max(0).tolist()),
                     COLOR_0=self.attribute(rgb, 'VEC4', 5121, normalized=True))
        if tex is not None:
            data, mime = self.src.image(tex)
            images, textures = self.doc.setdefault('images', []), self.doc.setdefault('textures', [])
            pbr['baseColorTexture'] = dict(index=len(textures))
            textures.append(dict(source=len(images)))
            images.append(dict(bufferView=self.buffer(data), mimeType=mime))
            attrs['TEXCOORD_0'] = self.attribute(vertices[:, 6:8], 'VEC2')
        if vertices.shape[1] == 9:
            attrs['NORMAL'] = self.attribute(vertices[:, 6:9], 'VEC3')
        wide = len(vertices) > 65535
        index = self.attribute(faces.ravel().astype('<u4' if wide else '<u2'), 'SCALAR', 5125 if wide else 5123)
        self.doc['meshes'][0]['primitives'].append(dict(attributes=attrs, indices=index,
                                                       material=len(self.doc['materials']) if reuse is None else reuse))
        if reuse is None:
            self.doc['materials'].append(mat)

    def save(self, path):
        for key, arrays in self.batches.items():
            self.write_batch(key, arrays)
        if self.code == 'E15':
            # The first batch is the metal vault with continuous detailed normals.
            material, pos, faces, attrs = self.shell[0]
            assert material['name'] == 'o61-e15-silver-vault-roof'
            prim = self.doc['meshes'][0]['primitives'][0]
            assert self.doc['materials'][prim['material']]['name'] == 'far-metal'
            n = self.src.accessor(attrs['NORMAL'])
            _, sorted_ids = np.unique(pos[faces.ravel()], axis=0, return_index=True)
            normals = n[faces.ravel()[sorted_ids]]
            assert len(normals) == self.doc['accessors'][prim['attributes']['POSITION']]['count']
            prim['attributes']['NORMAL'] = self.attribute(normals, 'VEC3')
        super().save(path)


if __name__ == '__main__':
    for code in sys.argv[sys.argv.index('--')+1:]:
        path = Path('modules') / code / (code + '.glb')
        dest = path.with_suffix('.lod1.glb')
        if code == 'E1':
            compact_e1(Source(path), dest)
            continue
        if code == 'R1':
            compact_r1(Source(path), dest)
            continue
        if not dest.exists() or code in {'E2', 'E3', 'R6'}:
            raise ValueError(f'No independent far model for {code}')
        model = FarModel(code, Source(path))
        for surface in model.shell:
            model.add(*surface)
        model.save(dest)
