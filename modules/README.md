# DGIST 캠퍼스 3D 건물 모듈 (v0.1.5)

DGIST(대구경북과학기술원) 캠퍼스 건물 37동을 **동별 독립 glTF 모듈**로 나눈 데이터셋입니다. 각 동 폴더 하나만 가져가도 형상·재질·텍스처가 모두 들어 있습니다. 규격은 `SPEC.md`, 라이선스는 [저장소 라이선스](../LICENSE.md), 동별 출처는 `<ID>/SOURCES.md`.

## 좌표
- 단위 m, glTF 축 그대로: +X 동, +Y 위, +Z 남.
- 대부분의 건물은 지면 기준 표고의 윤곽 중심을 로컬 원점으로 사용합니다. E1처럼 이미 캠퍼스 좌표로 저장한 동은 이동량이 0입니다.
- 캠퍼스 배치: `module.json` → `frame.placement_matrix_colmajor`(평행이동만). `index.json`의 `placement_translation`과 같습니다. 이를 적용하면 모든 동이 공용 캠퍼스 좌표(원점 128.4570°E 35.7062°N, Y = EGM2008 정표고 m)에 놓입니다.
- 지구 위치: `frame.origin_wgs84`(경도·위도·EGM2008 표고).

## three.js
```js
import * as THREE from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const loader = new GLTFLoader()
const index = await (await fetch('modules/index.json')).json()
const campus = new THREE.Group(); scene.add(campus)
for (const m of index.modules) {
  const gltf = await loader.loadAsync('modules/' + m.glb)
  gltf.scene.position.fromArray(m.placement_translation)   // 로컬 원점 → 캠퍼스 좌표
  campus.add(gltf.scene)
}
// 한 동만: loader.loadAsync('modules/E14/E14.glb') → 원점(0,0,0)에 놓임
// 큰 좌표가 싫으면 campus.position.set(-cx, -cy, -cz)로 전체를 옮기세요.
```

## Blender (4.x)
Blender는 가져올 때 glTF Y-up → Z-up으로 바꿉니다(+X 동, +Y 북, +Z 위).
```python
import bpy, json, os
from mathutils import Vector
root = '/path/to/modules'
idx = json.load(open(os.path.join(root, 'index.json')))
for m in idx['modules']:
    bpy.ops.import_scene.gltf(filepath=os.path.join(root, m['glb']))
    x, y, z = m['placement_translation']          # glTF 축
    for ob in bpy.context.selected_objects:
        if ob.parent is None:
            ob.location += Vector((x, -z, y))               # glTF(x,y,z) → Blender(x, -z, y)
```

## 다른 GIS·엔진
- 동 하나를 지도 위에 놓으려면 `origin_wgs84`를 기준점으로, +X를 동쪽·−Z를 북쪽으로 맞추면 됩니다(회전 없음, 진북 기준).
- Cesium/3D Tiles: 원점 경위도·표고(EGM2008 → 타원체고는 지오이드고 약 +27~28 m 보정 필요)로 ENU 프레임을 만들고, glTF Y-up → Z-up 변환을 적용합니다.

## 지상 레이어

건물 발치의 포장과 연석 등은 [상위 목록](../index.json)의 `layers.grounds`를 따릅니다. `grounds/building-aprons/` 아래의 파일은 캠퍼스 좌표를 그대로 사용합니다. 건물만 불러올 때는 생략합니다.

## 품질 표시
`module.json.quality.summary_ko`에 매스·주요 입면·전 면 디테일·색(ΔE≤8)·★ 종합의 현재 판정(통과/미통과/근거 부족)이, `quality.evidence`에 판정 근거 문서 경로가 있습니다. 판정은 감사 결과를 옮긴 것이며 내보내기에서 다시 매기지 않습니다.

## 파일 검증과 렌더링

저장소 루트에서 `python3 tools/check_modules.py`로 동별 해시, 배치, 검수 단계와 GLB 구조를 확인합니다. `checks.json`은 최초 내보내기 당시 기록입니다. 최신 모델의 검증 범위는 [변경 기록](../CHANGELOG.md)을 따릅니다.

Blender 4.3에서 `blender -b -t 4 --python-exit-code 1 -P tools/render_previews.py -- E8 R3`을 실행하면 두 동의 미리보기를 다시 렌더링합니다. `-- E8 R3`을 생략하면 모든 동을 렌더링합니다.

## 건물별 미리보기

각 사진을 누르면 800 × 600 화면을 볼 수 있습니다. 건물 코드를 누르면 상세 모델과 출처가 있는 폴더가 열립니다. 건물만 따로 렌더링했으며 지형과 조경은 생략했습니다. 단, E7은 여러 고도에 걸친 긴 연결동이 평면 위에서 공중에 뜬 것처럼 보이지 않도록 실제 높이 격자만 중립색 배경으로 함께 렌더링했습니다.

### 학사동

| | | |
|:---:|:---:|:---:|
| [![E1 대학본부](E1/preview.jpg)](E1/preview.jpg)<br>[**E1** 대학본부](E1/) | [![E2 화학물리학관](E2/preview.jpg)](E2/preview.jpg)<br>[**E2** 화학물리학관](E2/) | [![E3 전기전자컴퓨터공학관](E3/preview.jpg)](E3/preview.jpg)<br>[**E3** 전기전자컴퓨터공학관](E3/) |
| [![E4 뇌과학관](E4/preview.jpg)](E4/preview.jpg)<br>[**E4** 뇌과학관](E4/) | [![E5 로봇및기계전자공학관](E5/preview.jpg)](E5/preview.jpg)<br>[**E5** 로봇및기계전자공학관](E5/) | [![E6 에너지시스템공학관](E6/preview.jpg)](E6/preview.jpg)<br>[**E6** 에너지시스템공학관](E6/) |
| [![E7 컨실리언스홀](E7/preview.jpg)](E7/preview.jpg)<br>[**E7** 컨실리언스홀](E7/) | [![E8 학술정보관](E8/preview.jpg)](E8/preview.jpg)<br>[**E8** 학술정보관](E8/) | [![E14 유리온실](E14/preview.jpg)](E14/preview.jpg)<br>[**E14** 유리온실](E14/) |
| [![E15 야외음악당](E15/preview.jpg)](E15/preview.jpg)<br>[**E15** 야외음악당](E15/) | [![E16 비슬창의융합관](E16/preview.jpg)](E16/preview.jpg)<br>[**E16** 비슬창의융합관](E16/) |  |

### 연구동

| | | |
|:---:|:---:|:---:|
| [![R1 연구행정동](R1/preview.jpg)](R1/preview.jpg)<br>[**R1** 연구행정동](R1/) | [![R2 나노바이오연구동](R2/preview.jpg)](R2/preview.jpg)<br>[**R2** 나노바이오연구동](R2/) | [![R3 에너지연구동](R3/preview.jpg)](R3/preview.jpg)<br>[**R3** 에너지연구동](R3/) |
| [![R4 로봇시스템·IT융합연구동](R4/preview.jpg)](R4/preview.jpg)<br>[**R4** 로봇시스템·IT융합연구동](R4/) | [![R5 차세대융복합연구센터](R5/preview.jpg)](R5/preview.jpg)<br>[**R5** 차세대융복합연구센터](R5/) | [![R6 차세대반도체융합연구소](R6/preview.jpg)](R6/preview.jpg)<br>[**R6** 차세대반도체융합연구소](R6/) |
| [![R7 산학협력관](R7/preview.jpg)](R7/preview.jpg)<br>[**R7** 산학협력관](R7/) |  |  |

### 생활관과 국제관

| | | |
|:---:|:---:|:---:|
| [![H101 비슬빌리지](H101/preview.jpg)](H101/preview.jpg)<br>[**H101** 비슬빌리지](H101/) | [![H201 학생생활관](H201/preview.jpg)](H201/preview.jpg)<br>[**H201** 학생생활관](H201/) | [![H202 학생생활관](H202/preview.jpg)](H202/preview.jpg)<br>[**H202** 학생생활관](H202/) |
| [![H203 학생생활관](H203/preview.jpg)](H203/preview.jpg)<br>[**H203** 학생생활관](H203/) | [![H204 학생생활관](H204/preview.jpg)](H204/preview.jpg)<br>[**H204** 학생생활관](H204/) | [![H205 학생생활관](H205/preview.jpg)](H205/preview.jpg)<br>[**H205** 학생생활관](H205/) |
| [![H206 학생생활관](H206/preview.jpg)](H206/preview.jpg)<br>[**H206** 학생생활관](H206/) | [![H207 학생생활관](H207/preview.jpg)](H207/preview.jpg)<br>[**H207** 학생생활관](H207/) | [![H301 비슬빌리지](H301/preview.jpg)](H301/preview.jpg)<br>[**H301** 비슬빌리지](H301/) |
| [![H302 비슬빌리지](H302/preview.jpg)](H302/preview.jpg)<br>[**H302** 비슬빌리지](H302/) | [![H401 비슬빌리지](H401/preview.jpg)](H401/preview.jpg)<br>[**H401** 비슬빌리지](H401/) | [![H402 비슬빌리지](H402/preview.jpg)](H402/preview.jpg)<br>[**H402** 비슬빌리지](H402/) |
| [![H403 비슬빌리지](H403/preview.jpg)](H403/preview.jpg)<br>[**H403** 비슬빌리지](H403/) | [![H404 비슬빌리지](H404/preview.jpg)](H404/preview.jpg)<br>[**H404** 비슬빌리지](H404/) | [![H405 비슬빌리지](H405/preview.jpg)](H405/preview.jpg)<br>[**H405** 비슬빌리지](H405/) |
| [![H501 국제관](H501/preview.jpg)](H501/preview.jpg)<br>[**H501** 국제관](H501/) |  |  |

### 그 밖의 시설

| | | |
|:---:|:---:|:---:|
| [![GUEST 영빈관](GUEST/preview.jpg)](GUEST/preview.jpg)<br>[**GUEST** 영빈관](GUEST/) | [![S1 종합체육관](S1/preview.jpg)](S1/preview.jpg)<br>[**S1** 종합체육관](S1/) | [![POND-SMALL 상동지 동측 소형 부속동](POND-SMALL/preview.jpg)](POND-SMALL/preview.jpg)<br>[**POND-SMALL** 상동지 동측 소형 부속동](POND-SMALL/) |
