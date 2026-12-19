"""Check the viewer manifest, module catalogue, and stand-alone building GLBs.

Run from the repository root with Python 3 and NumPy. No network or GPU needed.
"""
import hashlib
import json
from pathlib import Path
import struct

import numpy as np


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
    for mesh in doc['meshes']:
        for p in mesh['primitives']:
            primitives += 1
            assert p.get('mode', 4) == 4 and 0 <= p['material'] < len(doc['materials']), path
            pos = arrays[p['attributes']['POSITION']]
            assert all(len(arrays[a]) == len(pos) for a in p['attributes'].values()), path
            index = arrays[p['indices']]
            assert index.dtype.kind == 'u' and index.max() < len(pos) and len(index) % 3 == 0, path
            if generated:
                a, b, c = pos[index.reshape(-1, 3)].astype(float).transpose(1, 0, 2)
                assert np.any(np.cross(b - a, c - a) != 0, axis=1).all(), path
            triangles += len(index) // 3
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
