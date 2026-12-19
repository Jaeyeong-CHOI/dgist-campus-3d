"""Compare selected LOD0 parts with the rendered terrain, in metres.

Run python tools/check_clearance.py [R7 R3 H501 H401] with NumPy installed.
The reported ranges describe samples, not a collision or accessibility test.
No pavement, stairs from separate layers, or walk-mode height grid are added.
"""
import argparse
import json
from pathlib import Path
import struct

import numpy as np


ROOT = Path(__file__).resolve().parents[1]
PARTS = {
    'R7': 'o16-porch-slab-r7-east-entrance',
    'R3': 'o7-ac-unit',
    'H501': 'recessed-lobby',
    'H401': 'a3-entrance-tread',
}


def triangles(path, material=None):
    """Read indexed triangles from the single-node campus assets used here."""
    raw = (ROOT / path).read_bytes()
    magic, version, size, length, kind = struct.unpack_from('<4s3I4s', raw)
    if (magic, version, size, kind) != (b'glTF', 2, len(raw), b'JSON'):
        raise ValueError(f'{path} GLB 헤더를 확인하세요.')
    doc = json.loads(raw[20:20+length])
    size, kind = struct.unpack_from('<I4s', raw, 20+length)
    data = memoryview(raw)[28+length:]
    if kind != b'BIN\0' or size != len(data) or len(doc['buffers']) != 1:
        raise ValueError(f'{path} GLB 버퍼 구성이 달라졌습니다.')

    def array(index, columns):
        a = doc['accessors'][index]
        v = doc['bufferViews'][a['bufferView']]
        dtype = np.dtype({5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']])
        if a['type'] != ('VEC3' if columns == 3 else 'SCALAR') or 'sparse' in a:
            raise ValueError(f'{path} 위치 또는 인덱스 형식이 달라졌습니다.')
        return np.ndarray((a['count'], columns), dtype=dtype, buffer=data,
                          offset=v.get('byteOffset', 0) + a.get('byteOffset', 0),
                          strides=(v.get('byteStride', columns*dtype.itemsize), dtype.itemsize))

    result = []
    for i in doc['scenes'][doc.get('scene', 0)]['nodes']:
        node = doc['nodes'][i]
        if {'matrix', 'scale', 'rotation', 'translation', 'children'} & node.keys():
            raise ValueError(f'{path} 노드 변환을 반영하도록 triangles()를 갱신하세요.')
        for p in doc['meshes'][node['mesh']]['primitives']:
            if material and doc['materials'][p['material']]['name'] != material:
                continue
            if p.get('mode', 4) != 4:
                raise ValueError(f'{path} 삼각형 메시가 필요합니다.')
            pos = array(p['attributes']['POSITION'], 3)
            result.append(pos[array(p['indices'], 1).reshape(-1, 3)])
    if not result:
        raise ValueError(f'{path}에서 {material or "지형"}을 찾지 못했습니다. PARTS의 재질명을 확인하세요.')
    return np.vstack(result).astype(float)


def heights(terrain, points):
    """Interpolate the uppermost triangle at each XZ, ignoring vertical skirts."""
    xz = points[:, [0, 2]]
    lo, hi = xz.min(0) - 1e-6, xz.max(0) + 1e-6
    bounds = terrain[:, :, [0, 2]]
    nearby = ((bounds.min(1) <= hi) & (bounds.max(1) >= lo)).all(1)
    a, b, c = terrain[nearby].transpose(1, 0, 2)
    u, v = b-a, c-a
    det = u[:, 0]*v[:, 2] - u[:, 2]*v[:, 0]
    ok = np.abs(det) > 1e-10
    a, u, v, det = a[ok], u[ok], v[ok], det[ok]
    out = []
    for x, z in xz:
        dx, dz = x-a[:, 0], z-a[:, 2]
        s = (dx*v[:, 2] - dz*v[:, 0]) / det
        t = (dz*u[:, 0] - dx*u[:, 2]) / det
        hit = (s >= -1e-8) & (t >= -1e-8) & (s+t <= 1+1e-8)
        if not hit.any():
            raise ValueError(f'지형 삼각형 없음 (X {x:.3f}, Z {z:.3f})')
        out.append((a[:, 1] + s*u[:, 1] + t*v[:, 1])[hit].max())
    return np.asarray(out)


def samples(code, tris):
    """Select geometry by role in module-local space, before campus placement."""
    vertices = np.unique(tris.reshape(-1, 3), axis=0)
    if code == 'R3':
        # The easternmost of the three units on the bottom rear ledge.
        near = np.linalg.norm(vertices[:, [0, 2]] - [9.87, -11.77], axis=1) < 1.
        pts = vertices[near & (np.abs(vertices[:, 1]-2.9) < 2.)]
        labels = ['북면 하단 실외기 바닥', '북면 하단 실외기 상단']
    elif code == 'H501':
        # The door and the adjacent glazing have different sill levels.
        pts = vertices[vertices[:, 1] < 1.]
        labels = ['북서 로비 문 하단', '북서 로비 유리 하단']
    else:
        # Filter by planarity, never winding. H401 has both +Y and -Y faces.
        flat = tris[np.ptp(tris[:, :, 1], axis=1) < .0001]
        if code == 'H401':
            # Small end caps span <0.5 m. Treads and the landing span >3 m.
            body = np.linalg.norm(np.ptp(flat[:, :, [0, 2]], axis=1), axis=1) > 1.
            flat = flat[body]
            labels = ['계단 본체 하단', '계단 본체 상단', '계단참']
        else:
            # Slab bottom, slab top, canopy bottom and canopy top.
            labels = [None, '현관 전면', None, None]
        pts = flat.reshape(-1, 3)

    levels = np.unique(pts[:, 1].round(3))
    if len(levels) != len(labels):
        raise ValueError(f'{code} {PARTS[code]} 높이 구성이 바뀌었습니다. '
                         f'기존 {len(labels)}개, 현재 {len(levels)}개. samples()의 대상 면을 확인하세요.')
    for level, label in zip(levels, labels):
        if label is None:
            continue
        row = np.unique(pts[pts[:, 1].round(3) == level], axis=0)
        if code == 'R7':
            # Outward direction perpendicular to the existing porch edge.
            depth = row[:, [0, 2]] @ [.29627, -.9551]
            row = row[depth > depth.max() - .005]
            if len(row) < 2:
                raise ValueError('R7 현관 외곽선 방향을 확인하세요.')
        if code == 'H401':
            faces = flat[flat[:, 0, 1].round(3) == level]
            a, b, c = faces.transpose(1, 0, 2)
            ny = np.cross(b-a, c-a)[:, 1]
            label += f' (+Y {sum(ny > 0)}, -Y {sum(ny < 0)})'
            row = np.vstack((row, faces.mean(1)))
        elif code != 'H501':
            row = np.vstack((row, row.mean(0)))
        yield label, row


def main():
    parser = argparse.ArgumentParser(description='상세 모델과 캠퍼스 지형의 높이 차이를 미터 단위로 출력합니다.')
    parser.add_argument('codes', nargs='*', metavar='ID', help='R7 R3 H501 H401 중 선택. 기본은 전체')
    args = parser.parse_args()
    try:
        index = json.loads((ROOT / 'index.json').read_text(encoding='utf-8'))
        modules = {m['id']: m for m in index['modules']}
        terrain = triangles(index['layers']['terrain']['glb'])
        print('단위 m   XZ 표본 중심   차이 = 부품 Y − 지형 Y   (+ 지면 위, − 지면 아래)   표본 범위')
        for code in args.codes or PARTS:
            if code not in PARTS:
                parser.error(f'지원하는 건물은 {", ".join(PARTS)}입니다.')
            if code not in modules:
                parser.error(f'index.json에서 {code}를 찾지 못했습니다.')
            m = modules[code]
            tris = triangles(m['lod0'], PARTS[code])
            for label, local in samples(code, tris):
                points = local + m['translation']
                floor = heights(terrain, points)
                delta = points[:, 1] - floor
                x, y, z = points.mean(0)
                print(f'{code} {label}  XZ ({x:.3f}, {z:.3f})  Y {y:.3f}  '
                      f'지형 {floor.min():.3f}~{floor.max():.3f}  '
                      f'차이 {delta.min():+.3f}~{delta.max():+.3f}')
    except (OSError, ValueError, KeyError, IndexError, struct.error) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
