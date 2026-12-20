"""Check the viewer manifest, module catalogue, and stand-alone building GLBs.

Run from the repository root with Python 3 and NumPy. No network or GPU needed.
"""
import hashlib
import json
from pathlib import Path
import struct

import numpy as np


# Exact cross-material copies already removed from these modules. Keeping this
# short list makes their fixes regression-testable without treating every
# intentional seam or zero-area legacy face in the catalogue as an error.
RESOLVED_OVERLAPS = {
    'E6.glb': [('silver', 'white')],
    'E16.glb': [('mullion', 'frame')],
    'H205.glb': [('a3-shaft-glass-0', 'a3-pv-room-glass-0')],
    'H206.glb': [('brick', 'roof-concrete')],
    'H207.glb': [('a3-shaft-glass-0', 'a3-pv-room-glass-0'),
                 ('a3-shaft-glass-1', 'a3-pv-room-glass-1')],
}

# Same-material faces which used to repeat the exact same three indices inside
# one primitive. This is narrower than the cross-material position check above
# and therefore does not reject separate meshes which intentionally meet.
RESOLVED_REPEATED_FACES = {
    'E5.glb': {'steel'},
    'S1.glb': {'r7-tan'},
}

# Face-count guards keep the non-identical triangulation removed from E6's
# fascia, and the repeated-index cleanup in E5, from silently regressing.
EXPECTED_MATERIAL_FACE_COUNTS = {
    'E5.glb': {'steel': 35},
    'E6.glb': {'white': 216},
}


# The cleaned detail files and generated LODs must contain only triangles
# with nonzero area. Other legacy detail files are still being reviewed.
CHECK_NONZERO_AREA = {
    'E3.glb', 'E4.glb', 'E5.glb', 'E6.glb', 'E7.glb', 'E8.glb',
    'E16.glb', 'R7.glb', 'S1.glb', 'POND-SMALL.glb', 'GUEST.glb',
}


# These models were checked for same-winding copies. Index identity
# includes all vertex attributes within the primitive. Legacy zero-area
# faces and two-sided geometry with reversed winding are outside this test.
CHECK_ORIENTED_COPIES = {
    'E16', 'E3', 'E4', 'E5', 'E6', 'E7', 'H101',
    'H201', 'H202', 'H203', 'H204', 'H205', 'H206', 'H207',
    'H301', 'H302', 'H401', 'H402', 'H403', 'H404', 'H405',
    'H501', 'R1', 'R2', 'R3', 'R5', 'R6', 'S1',
}


def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def inspect_glb(path):
    raw = path.read_bytes()
    magic, version, size, length, kind = struct.unpack_from('<4s3I4s', raw)
    assert (magic, version, size, kind) == (b'glTF', 2, len(raw), b'JSON'), path
    doc = json.loads(raw[20:20+length])
    size, kind = struct.unpack_from('<I4s', raw, 20+length)
    data = memoryview(raw)[28+length:]
    assert kind == b'BIN\0' and len(data) == size, path
    assert len(doc['buffers']) == 1 and 0 <= size - doc['buffers'][0]['byteLength'] <= 3, path
    assert all('uri' not in item for item in doc['buffers'] + doc.get('images', [])), path
    for view in doc['bufferViews']:
        assert view['buffer'] == 0 and 0 <= view.get('byteOffset', 0) <= size-view['byteLength'], path
    arrays = []
    for a in doc['accessors']:
        view = doc['bufferViews'][a['bufferView']]
        dtype = np.dtype({5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']])
        n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        stride = view.get('byteStride', n*dtype.itemsize)
        offset = a.get('byteOffset', 0)
        assert 0 <= offset <= view['byteLength'] - (a['count']-1)*stride - n*dtype.itemsize, path
        arrays.append(np.ndarray((a['count'], n), dtype=dtype, buffer=data,
                                 offset=view.get('byteOffset', 0)+offset, strides=(stride, dtype.itemsize)))
        assert np.isfinite(arrays[-1]).all(), path

    generated = doc['asset'].get('generator') == 'DGIST Campus 3D / build_lod1'
    if generated:
        assert len({m['name'] for m in doc['materials']}) == len(doc['materials']), path
    triangles = primitives = 0
    material_faces = {}
    material_face_counts = {}
    for mesh in doc['meshes']:
        for p in mesh['primitives']:
            primitives += 1
            assert p.get('mode', 4) == 4 and 0 <= p['material'] < len(doc['materials']), path
            pos = arrays[p['attributes']['POSITION']]
            assert all(len(arrays[a]) == len(pos) for a in p['attributes'].values()), path
            index = arrays[p['indices']]
            assert index.dtype.kind == 'u' and index.max() < len(pos) and len(index) % 3 == 0, path
            if generated or path.name in CHECK_NONZERO_AREA:
                a, b, c = pos[index.reshape(-1, 3)].astype(float).transpose(1, 0, 2)
                assert np.any(np.cross(b - a, c - a) != 0, axis=1).all(), path
            if path.name.split('.')[0] in CHECK_ORIENTED_COPIES or path.name == 'R4.lod1.glb':
                faces = index.reshape(-1, 3)
                a, b, c = pos[faces].astype(float).transpose(1, 0, 2)
                faces = faces[np.any(np.cross(b - a, c - a) != 0, axis=1)]
                corners = (faces.argmin(axis=1)[:, None] + np.arange(3)) % 3
                keys = np.take_along_axis(faces, corners, axis=1)
                assert len(np.unique(keys, axis=0)) == len(keys), (path, p['material'])
            triangles += len(index) // 3
            name = doc['materials'][p['material']]['name']
            material_face_counts[name] = material_face_counts.get(name, 0) + len(index) // 3
            if name in RESOLVED_REPEATED_FACES.get(path.name, set()):
                faces = np.sort(index.reshape(-1, 3), axis=1)
                assert len(np.unique(faces, axis=0)) == len(faces), (path, name)
            if any(name in pair for pair in RESOLVED_OVERLAPS.get(path.name, [])):
                faces = pos[index.reshape(-1, 3)]
                keys = material_faces.setdefault(name, set())
                for face in faces:
                    points = sorted(map(tuple, np.round(face.astype(float), 5)))
                    keys.add(tuple(value for point in points for value in point))
    for first, second in RESOLVED_OVERLAPS.get(path.name, []):
        assert first in material_faces and second in material_faces, (path, first, second)
        assert not material_faces[first] & material_faces[second], (path, first, second)
    for name, count in EXPECTED_MATERIAL_FACE_COUNTS.get(path.name, {}).items():
        assert material_face_counts.get(name) == count, (path, name, material_face_counts.get(name), count)
    return dict(file=path.name, sha256=hashlib.sha256(raw).hexdigest(), bytes=len(raw),
                triangles=triangles, materials=len(doc['materials']), textures=len(doc.get('textures', [])),
                images=len(doc.get('images', [])), primitives=primitives, nodes=len(doc['nodes']),
                external_uris=[], extensionsUsed=doc.get('extensionsUsed', []),
                extensionsRequired=doc.get('extensionsRequired', []))


def main():
    index = read('index.json')
    catalog = read('modules/index.json')
    entries = {m['id']: m for m in catalog['modules']}
    assert len(entries) == len(catalog['modules']) == catalog['count'] == len(index['modules'])
    assert set(entries) == {m['id'] for m in index['modules']}
    assert index['version'] == catalog['version'] == Path('VERSION').read_text().strip()
    expected_build = hashlib.sha256(json.dumps(
        [index['modules'], index['layers']], sort_keys=True).encode()).hexdigest()[:12]
    assert index['build'] == expected_build, (index['build'], expected_build)
    for layer in index['layers'].values():
        if not isinstance(layer, list):
            continue
        for asset in layer:
            if 'glb' not in asset:
                continue
            raw = Path(asset['glb']).read_bytes()
            assert len(raw) == asset['bytes'], asset['id']
            assert hashlib.sha256(raw).hexdigest().startswith(asset['v']), asset['id']
    models = {}
    for m in index['modules']:
        code = m['id']
        entry = entries[code]
        info = read(f'modules/{code}/module.json')
        assert info['id'] == code and m['translation'] == entry['placement_translation'], code
        assert info['frame']['placement_matrix_colmajor'][12:15] == m['translation'], code
        assert Path('modules') / entry['glb'] == Path(m['lod0']), code
        assert m['stages_passed'] == entry['stages_passed'] == sum(info['quality']['stages'].values()), code
        preview = Path('modules') / code / info['files']['preview']
        assert preview.is_file() and preview.stat().st_size > 0, preview
        stages = info['quality']['stages']
        summary = info['quality']['summary_ko']
        for stage, label in [('mass', '매스'), ('main_facade', '주요 입면(창)'),
                             ('all_facade_detail', '전 면 디테일'), ('colour_dE_le_8', '색 ΔE≤8'),
                             ('star_overall', '★ 종합')]:
            assert stages[stage] == (summary[label] == '통과'), (code, stage)
        for lod in ['lod0', 'lod1']:
            if not m[lod]:
                assert not info['files'].get(lod), code
                continue
            path = Path(m[lod])
            if path not in models:
                models[path] = inspect_glb(path)
            actual = models[path]
            fields = info['files'][lod]
            for key in actual:
                assert actual[key] == fields[key], (code, lod, key, actual[key], fields[key])
            prefix = '' if lod == 'lod0' else 'lod1_'
            assert m[prefix+'v'] == actual['sha256'][:12] and m[prefix+'bytes'] == actual['bytes'], (code, lod)
            if lod == 'lod0':
                assert m['triangles'] == actual['triangles'], code
                assert all(actual[k] == entry[k] for k in ['bytes', 'triangles', 'sha256', 'materials']), code
            if fields.get('generator') == 'tools/build_lod1.py':
                assert fields['source_sha256'] == info['files']['lod0']['sha256'], code
                assert actual['bytes'] < m['bytes'], code
                assert actual['triangles'] <= m['triangles'], code
    print(f"Checked {len(entries)} buildings, {len(models)} GLBs and both catalogues.")


if __name__ == '__main__':
    main()
