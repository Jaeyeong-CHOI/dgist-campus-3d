<div align="center">

# DGIST Campus 3D

**대구경북과학기술원(DGIST) 캠퍼스를 건물 한 동씩 떼어 쓸 수 있게 재현한 3D 모델**

[![Live viewer](https://img.shields.io/badge/%EB%B0%94%EB%A1%9C%20%EB%B3%B4%EA%B8%B0-viewer-2f6fdb?style=for-the-badge)](https://jaeyeong-choi.github.io/dgist-campus-3d/viewer/)
![Version](https://img.shields.io/badge/version-v0.1.5-2f6fdb?style=for-the-badge)
![Buildings](https://img.shields.io/badge/buildings-37-4c9a6a?style=for-the-badge)
![Format](https://img.shields.io/badge/format-glTF%202.0-6b6b6b?style=for-the-badge)
![Models](https://img.shields.io/badge/models-CC%20BY%204.0-e0a81c?style=for-the-badge)
![Code](https://img.shields.io/badge/code-MIT-e0a81c?style=for-the-badge)
![Status](https://img.shields.io/badge/status-work%20in%20progress-c0504d?style=for-the-badge)

![DGIST 캠퍼스 전경](docs/images/hero.jpg)

<sub>남쪽 상공에서 본 캠퍼스 전경 — 이 저장소의 뷰어로 그린 화면 그대로입니다.</sub>

</div>

## 이 저장소는

DGIST 캠퍼스를 3D로 재현한 모델입니다. 연구 성과를 소개하는 데모나 영상·이미지 같은 콘텐츠를 만들 때 누구나 자유롭게 가져다 쓸 수 있도록 공개합니다. 건물 37동은 한 동씩 따로 떼어 쓸 수 있는 모듈로 나누어 두었고, 지형·도로·나무·물길도 각각 별도 파일입니다.

> [!NOTE]
> **작업 진행 중** — 지금 올라온 것은 중간본 **v0.1.5**(2026-12-19)입니다. 버전별 변경은 [CHANGELOG.md](CHANGELOG.md)에 있습니다. 건물 형상과 재질, 지형, 조경을 계속 고치고 있고, 고친 내용은 이 저장소에 이어서 올립니다. 실제와 다른 부분이 남아 있으며, 알려진 문제는 아래 [현재 상태](#현재-상태)에 적어 두었습니다.

이 저장소는 DGIST의 공식 자료가 아니며, 학교와 무관한 개인 연구 프로젝트입니다.

## v0.1.5 건물 비교

가벼운 모드에서 보이는 **원거리 모델**입니다. 같은 카메라와 조명으로 Blender에서 렌더링했습니다. 각 사진의 **왼쪽이 v0.1.4, 오른쪽이 v0.1.5**입니다.

| E16 비슬창의융합관 | R3 에너지연구동 |
|---|---|
| ![E16 유리창과 출입부 비교](docs/images/v015-e16.jpg) | ![R3 창과 옥상 비교](docs/images/v015-r3.jpg) |
| **E8 학술정보관** | **H401 비슬빌리지** |
| ![E8 유리벽과 지붕 비교](docs/images/v015-e8.jpg) | ![H401 옆면 창과 태양광 패널 비교](docs/images/v015-h401.jpg) |

상세 모델 37개를 보정하고, 34동의 원거리 모델을 상세 모델에서 다시 만들었습니다. 건물을 선택하면 상세 모델로 전환됩니다. [변경 기록](CHANGELOG.md)에서 동별 수정 사항과 아직 확인이 필요한 부분을 볼 수 있습니다.

### H401 출입구와 지형

계단 하부와 옆벽에 맞춰 주변 지형과 걷기 모드의 높이 격자를 함께 조정했습니다. 두 계단을 가리던 흙을 낮추고 계단참 위의 관목 두 그루를 옆 녹지로 옮겼습니다. 지면 높이와 관목 위치는 기존 모델을 바탕으로 추정했습니다. 아래는 건물과 지형, 관목을 함께 놓고 같은 시점에서 렌더링한 모습입니다.

| v0.1.4 | v0.1.5 |
|---|---|
| ![H401 계단과 관목 수정 전](docs/images/v015-h401-steps-before.jpg) | ![H401 계단과 관목 수정 후](docs/images/v015-h401-steps-after.jpg) |

## 둘러보기

전경과 아래 사진은 이전 공개본의 뷰어 화면입니다. [동별 미리보기](modules/README.md#건물별-미리보기)에서 현재 상세 모델을 볼 수 있습니다.

| | | |
|:---:|:---:|:---:|
| ![서쪽 상공](docs/images/view-west.jpg) | ![E1 대학본부](docs/images/view-e1.jpg) | ![E8 학술정보관](docs/images/view-e8.jpg) |
| 서쪽 상공에서 본 캠퍼스 | E1 대학본부와 앞 광장 | E8 학술정보관과 중앙광장 |
| ![연구동 줄](docs/images/view-research.jpg) | ![학사동 줄](docs/images/view-academic.jpg) | ![학생생활관](docs/images/view-dorm.jpg) |
| 연구동(R) 줄 | 학사동(E) 줄과 연결동 | 학생생활관·비슬빌리지 |

<p align="center"><img src="docs/images/view-gate.jpg" width="70%" alt="정문"><br><sub>정문 '융복합 나침반' 조형물, 남쪽 진입로 눈높이</sub></p>

## 바로 보기

- **웹에서**: **https://jaeyeong-choi.github.io/dgist-campus-3d/viewer/** — 설치 없이 브라우저로 열립니다. 배포된 버전은 작업 브랜치와 다를 수 있습니다.
- **내 컴퓨터에서**: 저장소를 받은 뒤 폴더에서
  ```bash
  python3 -m http.server 8000
  ```
  을 실행하고 `http://localhost:8000/viewer/` 를 엽니다. 파일을 더블클릭하면 브라우저 보안 때문에 열리지 않습니다.

서버 코드·API 키·외부 CDN 없이 정적 파일만으로 동작합니다. 웹 뷰어에서는 모델과 환경 자료를 내려받는 동안 위쪽 막대에 진행률이 나옵니다.

**수정 구역 바로 보기**에서 주차장, 교차로, 생활관 번호 등 20곳을 골라 확인할 수 있습니다. 웹 뷰어 주소 뒤에 `?view=p34`를 붙이면 3·4주차장으로, `?view=r6street`를 붙이면 R6 앞 횡단보도로 이동합니다. [수정 전후 비교](CHANGELOG.md#2026-12-20-주차장보행로와-생활관-번호-보정)도 함께 확인하세요.

### 오프라인 뷰어 만들기

저장소 전체를 받은 다음 루트 폴더에서 Python 3.8 이상으로 실행합니다. 추가 패키지가 필요하지 않습니다.

```bash
python3 tools/build_desktop.py
```

생성된 `dist/DGIST-Campus-3D.html` 파일 하나를 최신 Chrome 또는 Edge로 열면 서버나 인터넷 연결 없이 볼 수 있습니다. 기본 파일 크기는 약 175 MB입니다. 저장 위치는 `--output 경로.html`로 지정할 수 있습니다. 이 파일에는 모델과 뷰어, 출처 및 라이선스가 모두 포함됩니다.

### 조작

| | |
|---|---|
| 궤도 모드 | 드래그 회전 · 우클릭 이동 · 휠 확대 |
| 걷기 모드 | 드래그로 둘러보기 · W/A/S/D 이동 · Shift 빠르게 · 눈높이 1.6 m |
| 건물 찾기 | 코드·이름 목록에서 고르면 해당 건물로 이동합니다. 휴대폰에서는 메뉴로 다른 도구를 열 수 있습니다. |
| 건물 정보 | 건물을 누르면 이름·코드·검수 단계·최근 수정 시각이 나옵니다 |
| 시점 공유 | '링크 복사' 버튼, 건물로 바로 가려면 `?b=E16`처럼 지정합니다. `?view=E1`은 미리 정한 시점입니다. |
| 레이어 | 건물 이름·나무·숲·수면·지상부·조형물·배경 지형을 켜고 끄기 |

느린 기기에서는 **가벼운 모드** `?lite=1`(초기 모델·환경 자료 약 80 MB, 그림자 끔)로 여세요. 건물을 선택하면 해당 동의 상세 모델을 추가로 읽고, 선택을 해제하면 원거리 모델로 돌아갑니다. E2·E3·R6은 처음부터 상세 모델을 쓰며, E6은 가까이 갔거나 한 번 선택하면 그 세션에서 상세 모델을 유지합니다.

주소에 `?lite=1&b=H501`을 붙이면 가벼운 모드로 국제관을 볼 수 있습니다. `cam` 또는 `view`를 함께 지정하면 그 시점을 유지합니다. 그 밖의 주소 옵션: `?view=west|E1|E8|gate|dorm|research|academic`, `?ao=1`(입체 음영), `?labels=1`, `?trees=0`, `?forest=0`, `?water=0`, `?grounds=0`, `?landmarks=0`, `?backdrop=0`, `?ui=0`, 태양 방향 `?az=222&el=40`.

## 다른 도구에서 쓰기

- **Blender** — File → Import → glTF 2.0 으로 `modules/<동>/<동>.glb` 를 불러옵니다. 캠퍼스 위치에 놓으려면 `index.json` 의 `translation` 만큼 옮기면 됩니다(glTF Y-up → Blender Z-up 은 자동). 지형·도로·지상부·수면·수목·조형물은 절대 좌표라 그대로 불러오면 제자리에 놓입니다.
- **three.js / 웹** — `index.json` 의 `modules[].lod0` 를 불러와 `translation` 위치에 둡니다(회전 없음). 예시는 `viewer/app.js`.
- **Unity · Unreal · 게임 엔진** — 표준 glTF 2.0(GLB)이라 glTF 가져오기 플러그인으로 그대로 씁니다. 모든 텍스처는 GLB 안에 들어 있습니다.
- **GIS** — 각 모듈의 경위도 기준점은 `modules/index.json` 의 `origin_wgs84`.
- **수목 파일** — `vegetation/*.glb` 는 `EXT_mesh_gpu_instancing` 확장을 씁니다. three.js와 Blender 3.6 이상은 그대로 읽습니다.

## 들어 있는 것

```
index.html            → viewer/ 로 이동
index.json            건물 모듈(위치·이름·검수 단계), 레이어 목록, 미리 정한 시점, 태양 방향
modules/              건물 37동 — 1동 = 폴더 1개
  <동>/<동>.glb         상세 모델
  <동>/<동>.lod1.glb    원거리용 가벼운 모델
  <동>/module.json      이름·코드·높이·층수·검수 단계·출처
  SPEC.md             모듈 규격 dgist-campus-module/0
terrain/              캠퍼스 지형(경계 + 바깥 150 m), 주변 산·들 배경(±6 km), 높이 격자
roads/                교내 차도·주차장·연석·노면표시
grounds/              운동장·정원·광장 포장·보도·건물 발치 포장
vegetation/           교내 나무, 관목, 숲, 경계 밖 숲
water/                상동지, 교내 계류, 현풍천
landmarks/            조형물·가로 시설
viewer/               정적 웹 뷰어 + three.js r180
docs/images/          이 문서의 이미지
tools/                원거리 모델 생성과 건물·뷰어 검사
VERSION  LICENSE.md  SOURCES.md  CHANGELOG.md  PRECHECK.md
```

### 좌표 규약

- 모든 GLB는 단위 m, **X = 동쪽, Y = 높이(EGM2008 정표고), Z = 남쪽**.
- 원점은 WGS84 경도 128.457°, 위도 35.7062° 의 접평면입니다(높이 0 = EGM2008 0 m).
- 건물은 `index.json`의 `translation`만큼 옮기면 캠퍼스 위치에 놓입니다. 이미 캠퍼스 좌표로 저장된 E1의 이동량은 0입니다.
- `terrain/height-grid.f32`: float32 리틀엔디언, 행 0 = 남쪽. 크기와 원점은 `terrain/terrain.json`.

## 어떻게 만들었나

- **형상** — 건축물대장 높이·층수와 OpenStreetMap 윤곽에서 시작해, 공공누리 드론 영상·공개 사진·로드뷰와 같은 시점에서 나란히 대조하며 동마다 고쳤습니다. 높이는 서로 독립인 카메라 2대 이상으로 잰 값만 반영합니다.
- **재질** — 사진을 건물에 구워 붙이지 않고, 유리·패널·석재·벽돌·콘크리트·지붕을 직접 만든 절차적 재질로 입혔습니다. 색은 드론 영상에서 잰 건물별 평균색을 따릅니다.
- **지형·조경** — 공개 지형 자료(GEDTM30)를 드론으로 보정하고, 색은 토지피복도 구분에 따라 칠했습니다. 나무와 관목은 직접 만든 저폴리 모델입니다.
- **검수** — 동마다 매스·주요 입면·전 면 디테일·색·종합의 5단계로 사진과 대조합니다. 고친 사람이 아닌 판정자가 따로 확인한 것만 통과로 셉니다.

## 모델 변경 후 검사

저장소 루트에서 실행합니다. 뷰어로 캠퍼스를 둘러볼 때는 이 도구들이 필요하지 않습니다.

```sh
# Python 3 + NumPy
python3 tools/check_modules.py
python3 tools/check_clearance.py
# Node.js 24
node tools/test_viewer.mjs
```

첫 검사는 모듈과 두 목록의 해시·용량·삼각형 수, 배치 좌표, 지상 레이어 파일, GLB 내부 참조, 이번에 제거한 재질 간 중복 면과 동일 인덱스 반복 면의 재발 여부를 확인합니다. 두 번째 명령은 R7·R3·H501·H401의 출입부 또는 설비와 지형 사이 높이 차이를 미터 단위로 출력합니다. 마지막 검사는 저장소에 포함된 three.js와 실제 건물 파일을 사용해 선택, 화면 맞춤, 상세 모델 전환과 로딩 실패 복구를 확인합니다. DOM과 GPU는 모의 환경이므로 화면 품질은 별도로 확인해야 합니다.

원거리 모델을 다시 만들 때는 Blender 4.3에 NumPy와 Pillow가 있는 환경에서 `blender -b --python-exit-code 1 -P tools/build_lod1.py -- E16 H501`처럼 동 코드를 지정합니다. 기존 원거리 파일을 교체하므로 변경 전후를 비교하고 `module.json`, `modules/index.json`, `index.json`을 동기화한 뒤 검사합니다.

## 현재 상태

<sub>v0.1.5 · 2026-12-19 기준</sub>

- **건물 37동** — 5단계 검수 185칸 중 31칸 통과(매스 3동, 주요 입면 27동, 전 면 디테일 1동, 색 0동). 이번 보정은 독립 검수 전이라 새 통과 판정을 추가하지 않았습니다. 동별 판정은 `modules/<동>/module.json` 의 `quality`. v0.1.2(44칸)보다 줄어든 것은 E1·E2·E3·E4·E5·E8의 형상을 새로 바꾸면서 이전 형상에 대한 판정을 이어받지 않았기 때문이고(재판정 전), 건물 단계와 공통 항목을 합친 전체 진행률은 재판정 뒤 다시 계산합니다. 창 배치·출입부 같은 세부는 아직 실제와 차이가 나는 동이 많습니다.
- **재질** — 재질 종류를 이름 규칙으로 나눈 것이라 틀린 곳이 있을 수 있고, 유리 층 띠와 패널 줄눈은 형상이 아니라 텍스처입니다. 유리는 비치지 않는 반사 유리(뒤에 어두운 실내 판)로 만들었고, 실제보다 조금 푸르게 양식화했습니다.
- **지형** — 교내 지형 메시 간격은 약 5.86 m, 걷기 모드 높이 격자 간격은 약 2.93 m입니다. 건물 발치의 작은 단차는 표현되지 않을 수 있습니다. 일부 동의 기단이 지면에서 조금 뜨거나 묻혀 보일 수 있습니다.
- **나무** — 사진·항공사진으로 위치를 읽은 나무는 일부이고, 나머지 가로수·잔디밭 나무·관목은 그럴듯하게 채운 추정 배치입니다.
- **캠퍼스 밖** — 맥락을 보여 주는 배경으로, 산·들의 높이와 색만 있고 건물·도로는 없습니다.

## 라이선스와 출처

| 대상 | 라이선스 |
|---|---|
| 3D 모델·텍스처(`modules/`, `terrain/`, `roads/`, `grounds/`, `vegetation/`, `water/`, `landmarks/`) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 코드·뷰어 | MIT |
| 문서·이미지 | CC BY 4.0 |

출처 표시 조건과 자료별 라이선스는 [LICENSE.md](LICENSE.md)와 [SOURCES.md](SOURCES.md)에 있습니다. 최소 표기 예:

> DGIST campus 3D v0.1.5 (2026-12-19), CC BY 4.0. Contains: 연구개발특구진흥재단 DGIST 드론 항공영상(공공누리 제1유형), © OpenStreetMap contributors (ODbL), GEDTM30 (CC BY 4.0), 기후에너지환경부 토지피복지도(공공누리 제1유형), modified Copernicus Sentinel data 2026.

'DGIST' 명칭과 사인 형상은 모델의 일부로 들어 있지만, 상표에 대한 권리를 부여하지 않습니다.

---

## English

**DGIST Campus 3D** is a 3D reconstruction of the DGIST (Daegu Gyeongbuk Institute of Science and Technology) campus in Korea. It is released so that anyone can freely use it for research demos and for content such as videos and images. All 37 buildings are separate glTF modules that can be used on their own, alongside terrain, roads, grounds, trees and water layers.

- **View it online:** https://jaeyeong-choi.github.io/dgist-campus-3d/viewer/ — or run `python3 -m http.server 8000` in the repository and open `http://localhost:8000/viewer/`.
- **Find a building:** choose its code in the viewer, or use `?lite=1&b=H501` for a direct link. The lightweight viewer loads the selected building in full detail.
- **Use the models:** import `modules/<id>/<id>.glb` into Blender, three.js, Unity or Unreal; place it with the `translation` in `index.json`. Units are metres, X = east, Y = height (EGM2008), Z = south.
- **Licence:** models CC BY 4.0, code MIT. See [LICENSE.md](LICENSE.md) and [SOURCES.md](SOURCES.md) for attribution.

> [!NOTE]
> **Work in progress** — this is interim release **v0.1.5** (2026-12-19); see [CHANGELOG.md](CHANGELOG.md). Geometry, materials, terrain and landscaping are still being corrected, and updates will keep landing here. This is not official DGIST material; it is an independent research project not affiliated with the university.
