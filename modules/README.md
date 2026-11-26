# DGIST 캠퍼스 3D 건물 모듈 (modules-v0.1, 공개 전 초안)

DGIST(대구경북과학기술원) 캠퍼스 건물 37동을 **동별 독립 glTF 모듈**로 나눈 데이터셋입니다. 각 동 폴더 하나만 가져가도 형상·재질·텍스처가 모두 들어 있습니다. 규격은 `SPEC.md`, 라이선스 초안은 `LICENSE.md`, 동별 출처는 `<ID>/SOURCES.md`.

> 상태: 공개 전 초안. 라이선스·공개 범위는 확정 전입니다. 품질 판정(`module.json.quality`)은 엄격 감사 기준으로 아직 대부분 미통과이며, 외관 세부는 공개 사진을 보고 추정한 부분이 있습니다.

## 좌표
- 단위 m, glTF 축 그대로: +X 동, +Y 위, +Z 남.
- 각 GLB는 **동별 로컬 원점**(윤곽 중심, 지면 기준 표고)에 있습니다.
- 캠퍼스 배치: `module.json` → `frame.placement_matrix_colmajor`(평행이동만). `index.json`의 `placement_translation`과 같습니다. 이를 적용하면 모든 동이 공용 캠퍼스 좌표(원점 128.4570°E 35.7062°N, Y = EGM2008 정표고 m)에 놓입니다.
- 지구 위치: `frame.origin_wgs84`(경도·위도·EGM2008 표고).

## three.js
```js
import * as THREE from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const loader = new GLTFLoader()
const index = await (await fetch('modules-v0/index.json')).json()
const campus = new THREE.Group(); scene.add(campus)
for (const m of index.modules) {
  const gltf = await loader.loadAsync('modules-v0/' + m.glb)
  gltf.scene.position.fromArray(m.placement_translation)   // 로컬 원점 → 캠퍼스 좌표
  campus.add(gltf.scene)
}
// 한 동만: loader.loadAsync('modules-v0/E1/E1.glb') → 원점(0,0,0)에 놓임
// 큰 좌표가 싫으면 campus.position.set(-cx, -cy, -cz)로 전체를 옮기세요.
```

## Blender (4.x)
Blender는 가져올 때 glTF Y-up → Z-up으로 바꿉니다(+X 동, +Y 북, +Z 위).
```python
import bpy, json, os
root = '/path/to/modules-v0'
idx = json.load(open(os.path.join(root, 'index.json')))
for m in idx['modules']:
    bpy.ops.import_scene.gltf(filepath=os.path.join(root, m['glb']))
    x, y, z = m['placement_translation']          # glTF 축
    for ob in bpy.context.selected_objects:
        if ob.parent is None:
            ob.location = (x, -z, y)               # glTF(x,y,z) → Blender(x, -z, y)
```

## 다른 GIS·엔진
- 동 하나를 지도 위에 놓으려면 `origin_wgs84`를 기준점으로, +X를 동쪽·−Z를 북쪽으로 맞추면 됩니다(회전 없음, 진북 기준).
- Cesium/3D Tiles: 원점 경위도·표고(EGM2008 → 타원체고는 지오이드고 약 +27~28 m 보정 필요)로 ENU 프레임을 만들고, glTF Y-up → Z-up 변환을 적용합니다.

## 지상 레이어 (v0.1)
건물 밖 요소(건물 발치의 연석·입구 포장·화단 테두리·점자블록)는 건물 모듈에서 빠져 `layers/grounds/<ID>.grounds.glb`에 있습니다. 같은 로컬 원점이므로 그 동의 `placement_matrix_colmajor`를 그대로 쓰면 원래 자리에 놓입니다(`module.json.files.grounds_layer`). 건물만 필요하면 무시해도 됩니다.

## 품질 표시
`module.json.quality.summary_ko`에 매스·주요 입면·전 면 디테일·색(ΔE≤8)·★ 종합의 현재 판정(통과/미통과/근거 부족)이, `quality.evidence`에 판정 근거 문서 경로가 있습니다. 판정은 감사 결과를 옮긴 것이며 내보내기에서 다시 매기지 않습니다.

## 파일 검증
`index.json`의 `sha256`으로 무결성 확인. 각 GLB는 Khronos glTF-Validator 오류 0으로 내보냈습니다(`checks.json`).

## 다시 만들기
원본 저장소에서 `python scripts/release/export_modules.py`(원본 읽기 전용, 최신 굽기 스냅샷 + campus/b29_modfix/src/modfix.py 적용, `release/modules-v0.1/`만 씀) → `node campus/b29_modfix/preview/render_previews.cjs release/modules-v0.1 <출력>`(단독 렌더·preview, 전체 경계 상자 맞춤) → `tools/bin/d3-khronos`.
