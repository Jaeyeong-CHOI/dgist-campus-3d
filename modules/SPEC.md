# DGIST 캠퍼스 건물 모듈 규격 v0 (`dgist-campus-module/0`) — 패키지 v0.1

작성 2026-11-26 (b25_modules). 상태: 초안 — 라이선스·공개 범위는 재영 결정 대기(LICENSE.md).

## 1. 원칙
- **건물 1동 = 모듈 1개.** 형상·재질·텍스처는 그 동의 GLB 하나에 모두 들어간다(외부 URI 0, 이미지 내장).
- 모듈은 다른 동·지형·뷰어 코드에 의존하지 않는다. 한 동을 빼거나 교체해도 나머지는 영향이 없다.
- 건물에 속한 것(옥탑·캐노피·사인·실외기·기단·필로티)은 그 동 GLB에, 건물 밖의 것(지형·도로·수목·조형물·포장)은 별도 레이어에 둔다.
- 뷰어 런타임 패치로만 보이는 수정은 허용하지 않는다. 모든 외관 수정은 모듈 파일 자체에 반영한다.
- 산출물(GLB extras, module.json, README)에 비밀번호·키·개인 경로·내부 IP·내부 포트를 넣지 않는다. 내보내기 도구가 검사한다.

## 2. 폴더 구조
```
modules/
  index.json            전체 목록(동 id, 경로, SHA256, 배치 변환, 경위도, 라이선스 분류, 품질 단계 수)
  README.md  SPEC.md  LICENSE.md
  checks.json           내보내기 검사(왕복 위치 오차, 뷰어 경계 일치, 개인 문자열 검사, 정리된 extras)
  <ID>/
    <ID>.glb            LOD0 (상세, 굽기 텍스처 내장)
    <ID>.lod1.glb       LOD1 (원거리 모델, 있을 때)
    module.json         메타데이터(아래 4절)
    SOURCES.md          출처·라이선스 표
    preview.jpg         단독 렌더(800×600, 다른 동·지형 없이 이 GLB만 로드, 경계 상자 전체가 화면 안)
grounds/building-aprons/<ID>.glb   건물 밖 발치 요소(연석·입구 포장 등). 캠퍼스 좌표. 선택 사항
```
ID는 캠퍼스 동 코드(`E1`…`E16`, `R1`…`R7`, `H101`…`H501`, `S1`, `GUEST`, `POND-SMALL`). 대문자·숫자·하이픈.

## 3. 좌표 규약
- 단위 m, 오른손 좌표, glTF 기본 축: **+X 동, +Y 위, +Z 남**(북 = −Z).
- **로컬 원점**: 동 윤곽 중심(캠퍼스 metadata `center_enu`, mm 반올림)의 수평 위치 + 기준 표고.
  E1 등 `placement_translation`이 0인 모듈은 캠퍼스 좌표를 그대로 사용한다.
  기준 표고 = metadata `base_height_m`(EGM2008 정표고) + 해당 동에 적용된 지형 재정합 이동량(`b9_z_shift_m`, H동 16동만).
  기단·지하 스커트는 원점 아래로 내려갈 수 있다(module.json `frame.bbox_local`의 최소 Y).
- **캠퍼스 배치**: 회전·축척 없는 평행이동 1개. `module.json.frame.placement_matrix_colmajor`(glTF 노드 `matrix`와 같은 열 우선 4×4)를 노드에 넣으면 캠퍼스 공용 좌표(원점 128.4570E 35.7062N, Y = EGM2008 표고)에 정확히 놓인다.
- **경위도**: `frame.origin_wgs84 {lon, lat, height_egm2008_m}` — 프로젝트 접평면(WGS84 타원체, 원점 35.7062N 128.4570E)에서 역변환. 다른 GIS로 옮길 때는 이 점을 기준으로 놓고 +X=동, −Z=북으로 정렬한다(캠퍼스 범위 1 km 내 접평면 왜곡 < 1 cm 수준; 정밀 변환은 공개 `geo.py` 참고 예정).
- 캠퍼스 원래 좌표 대비 위치 오차: 내보내기 후 재배치 검증에서 동별 최대 0.002 mm(float32 한계).

## 4. module.json 필드
| 필드 | 내용 |
|---|---|
| `spec`, `module_version`, `exported` | 규격 이름, 모듈 버전(semver), 내보낸 시각 |
| `id`, `code`, `name.ko`, `name.register`, `register_id`, `use` | 동 코드, 이름, 건축물대장 명칭·번호, 용도 |
| `floors_above_ground`, `height_m`, `height_source`, `parts` | 층수·높이(건축물대장 표제부), 부속동 |
| `files.lod0` | 파일명, SHA256, 바이트, 삼각형, 재질·텍스처·이미지 수, 외부 URI 목록(0이어야 함), 확장 |
| `files.lod1` | 원거리 LOD 파일·SHA256·삼각형(없으면 null) |
| `frame` | 축, 로컬 원점 정의, 기준 표고 규칙, 원점 ENU·경위도, 배치 행렬, 로컬·캠퍼스 bbox |
| `footprint_local_xz` | 윤곽 다각형(로컬 X,Z, m; 출처 `footprint_source`) |
| `quality.stages` | 5단계 판정(아래) true/false, `stage_definitions`, 판정 근거 문장, b16 면 체크 요약, `certified` |
| `module_parts` | `plinth_band`(기단 띠가 GLB 안에 있음), `grounds_split`(발치 요소를 지상 레이어로 분리), `optional_viewer_effects`(glTF 밖의 선택적 뷰어 효과 설명, 예 E8 유리) |
| `files.grounds_layer` | 분리된 지상 레이어 파일·SHA256·삼각형(없으면 null) |
| `provenance` | 형상·텍스처 화소 출처, 제한 자료 RGB 내장 여부, 공식 VR 사용 방식, 원 굽기 릴리스·뷰어 rev·원본 SHA, 출처 표(URL·라이선스·분류), 모듈 라이선스 분류 |

### 품질 5단계 (정의는 agents/r7/CAMPUS-R7.md·CAMPUS-PROGRESS.md 그대로, 바꾸지 않음)
1 `mass` 독립 근거 2개 이상 일치 · 2 `main_facade` 대표 면 창 배열 일치 · 3 `all_facade_detail` 보이는 전 면 사진 대조 근거 · 4 `colour_dE_le_8` 검증 전용 프레임 ΔE≤8 · 5 `star_overall` IoU≥0.97·모서리≤3px·창 일치·ΔE≤8.
v0의 판정 출처는 STATUS/b15-audit.md(엄격 판정)와 b16 면 체크. 모듈 갱신 시 감사 결과를 다시 읽어 채운다.

## 5. LOD
- LOD0: 상세 모델(창·멀리언·옥탑·사인 형상, 굽기 텍스처 TEXCOORD_1). 권장 표시 거리 ≤ 850 m.
- LOD1은 원거리·가벼운 모드용입니다. v0.1.5부터 상세 모델의 창과 지붕 등을 유지하고 재질을 묶은 파일을 사용합니다. 별도 파일이 없으면 상세 모델을 씁니다.
- 두 LOD는 같은 로컬 원점을 쓴다.

## 6. 재질 이름 규칙
- 소문자 ASCII 케밥: `<재료>[-<변형>][.<굽기 패스>]`, 예 `stone-panel`, `pane-4`, `glass.r7`, `roof-concrete`, `dgist-sign`.
- `.r7` 접미사 = 굽기(관측 색 투영) 텍스처가 입혀진 재질, 접미사 없음 = 저작 재질.
- 한 GLB 안에서 이름은 유일(중복 시 `-2`). 내보내기 도구가 원래 이름(`stonePanel · R7` 등)을 자동 변환한다.

## 6-1. 뷰어 전용 효과
모듈은 glTF 표준 재질만으로 완결된다. E8 상세 모델의 유리 거칠기와 금속성은 `metallicRoughnessTexture`에서 읽는다. 이전 뷰어의 전용 셰이더 없이도 표시할 수 있다.

## 7. 허용 glTF 기능
glTF 2.0 + `KHR_materials_clearcoat`, `KHR_materials_specular`, `KHR_materials_ior`(모두 선택 확장 — 미지원 렌더러에서도 열림). 텍스처 JPEG/PNG 내장. Draco·Meshopt 압축은 v0에서 사용하지 않음.

## 8. 검증(내보낼 때마다)
Khronos glTF-Validator 오류 0 · 외부 URI 0 · 개인 문자열 검사 0건 · 재배치 위치 오차 < 1 mm · 단독 렌더 콘솔 오류 0 · SHA256 index 일치.
