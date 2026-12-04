<div align="center">

# DGIST Campus 3D

**대구경북과학기술원(DGIST) 캠퍼스를 건물 한 동씩 떼어 쓸 수 있게 재현한 3D 모델**

[![Live viewer](https://img.shields.io/badge/%EB%B0%94%EB%A1%9C%20%EB%B3%B4%EA%B8%B0-viewer-2f6fdb?style=for-the-badge)](https://jaeyeong-choi.github.io/dgist-campus-3d/viewer/)
![Version](https://img.shields.io/badge/version-v0.1.3-2f6fdb?style=for-the-badge)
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
> **작업 진행 중** — 지금 올라온 것은 중간본 **v0.1.3**(2026-12-04)입니다. 버전별 변경은 [CHANGELOG.md](CHANGELOG.md)에 있습니다. 건물 형상과 재질, 지형, 조경을 계속 고치고 있고, 고친 내용은 이 저장소에 이어서 올립니다. 실제와 다른 부분이 남아 있으며, 알려진 문제는 아래 [현재 상태](#현재-상태)에 적어 두었습니다.

이 저장소는 DGIST의 공식 자료가 아니며, 학교와 무관한 개인 연구 프로젝트입니다.

## 둘러보기

| | | |
|:---:|:---:|:---:|
| ![서쪽 상공](docs/images/view-west.jpg) | ![E1 대학본부](docs/images/view-e1.jpg) | ![E8 학술정보관](docs/images/view-e8.jpg) |
| 서쪽 상공에서 본 캠퍼스 | E1 대학본부와 앞 광장 | E8 학술정보관과 중앙광장 |
| ![연구동 줄](docs/images/view-research.jpg) | ![학사동 줄](docs/images/view-academic.jpg) | ![학생생활관](docs/images/view-dorm.jpg) |
| 연구동(R) 줄 | 학사동(E) 줄과 연결동 | 학생생활관·비슬빌리지 |

<p align="center"><img src="docs/images/view-gate.jpg" width="70%" alt="정문"><br><sub>정문 '융복합 나침반' 조형물, 남쪽 진입로 눈높이</sub></p>

## 바로 보기

- **웹에서**: **https://jaeyeong-choi.github.io/dgist-campus-3d/viewer/** — 설치 없이 브라우저로 열립니다.
- **내 컴퓨터에서**: 저장소를 받은 뒤 폴더에서
  ```bash
  python3 -m http.server 8000
  ```
  을 실행하고 `http://localhost:8000/viewer/` 를 엽니다. 파일을 더블클릭하면 브라우저 보안 때문에 열리지 않습니다.

서버 코드·API 키·외부 CDN 없이 정적 파일만으로 동작합니다. 처음 열 때 약 255 MB를 내려받고, 위쪽 막대에 진행률이 나옵니다.

### 조작

| | |
|---|---|
| 궤도 모드 | 드래그 회전 · 우클릭 이동 · 휠 확대 |
| 걷기 모드 | 드래그로 둘러보기 · W/A/S/D 이동 · Shift 빠르게 · 눈높이 1.6 m |
| 건물 정보 | 건물을 누르면 이름·코드·검수 단계·최근 수정 시각이 나옵니다 |
| 시점 공유 | '링크 복사' 버튼, 또는 주소에 `?view=E1` 처럼 |
| 레이어 | 건물 이름·나무·숲·수면·지상부·조형물·배경 지형을 켜고 끄기 |

느린 기기에서는 **가벼운 모드** `?lite=1`(약 65 MB, 원거리 모델·그림자 없음)로 여세요. 그 밖의 주소 옵션: `?view=west|E1|E8|gate|dorm|research|academic`, `?ao=1`(입체 음영), `?labels=1`, `?trees=0`, `?forest=0`, `?water=0`, `?grounds=0`, `?landmarks=0`, `?backdrop=0`, `?ui=0`, 태양 방향 `?az=222&el=40`.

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
VERSION  LICENSE.md  SOURCES.md  CHANGELOG.md  PRECHECK.md
```

### 좌표 규약

- 모든 GLB는 단위 m, **X = 동쪽, Y = 높이(EGM2008 정표고), Z = 남쪽**.
- 원점은 WGS84 경도 128.457°, 위도 35.7062° 의 접평면입니다(높이 0 = EGM2008 0 m).
- 건물 모듈은 각자 자기 기준점(지반 중심)이 원점이고, `index.json` 의 `translation` 만큼 옮기면 캠퍼스 위치에 놓입니다.
- `terrain/height-grid.f32`: float32 리틀엔디언, 행 0 = 남쪽. 크기와 원점은 `terrain/terrain.json`.

## 어떻게 만들었나

- **형상** — 건축물대장 높이·층수와 OpenStreetMap 윤곽에서 시작해, 공공누리 드론 영상·공개 사진·로드뷰와 같은 시점에서 나란히 대조하며 동마다 고쳤습니다. 높이는 서로 독립인 카메라 2대 이상으로 잰 값만 반영합니다.
- **재질** — 사진을 건물에 구워 붙이지 않고, 유리·패널·석재·벽돌·콘크리트·지붕을 직접 만든 절차적 재질로 입혔습니다. 색은 드론 영상에서 잰 건물별 평균색을 따릅니다.
- **지형·조경** — 공개 지형 자료(GEDTM30)를 드론으로 보정하고, 색은 토지피복도 구분에 따라 칠했습니다. 나무와 관목은 직접 만든 저폴리 모델입니다.
- **검수** — 동마다 매스·주요 입면·전 면 디테일·색·종합의 5단계로 사진과 대조합니다. 고친 사람이 아닌 판정자가 따로 확인한 것만 통과로 셉니다.

## 현재 상태

<sub>v0.1.3 · 2026-12-04 기준</sub>

- **건물 37동** — 5단계 검수 185칸 중 31칸 통과(매스 3동, 주요 입면 27동, 전 면 디테일 1동, 색 0동). 동별 판정은 `modules/<동>/module.json` 의 `quality`. v0.1.2(44칸)보다 줄어든 것은 E1·E2·E3·E4·E5·E8의 형상을 새로 바꾸면서 이전 형상에 대한 판정을 이어받지 않았기 때문이고(재판정 전), 건물 단계와 공통 항목을 합친 전체 진행률은 재판정 뒤 다시 계산합니다. 창 배치·출입부 같은 세부는 아직 실제와 차이가 나는 동이 많습니다.
- **재질** — 재질 종류를 이름 규칙으로 나눈 것이라 틀린 곳이 있을 수 있고, 유리 층 띠와 패널 줄눈은 형상이 아니라 텍스처입니다. 유리는 비치지 않는 반사 유리(뒤에 어두운 실내 판)로 만들었고, 실제보다 조금 푸르게 양식화했습니다.
- **지형** — 높이 격자가 23 m 간격이라 건물 발치의 작은 단차는 표현되지 않습니다. 일부 동의 기단이 지면에서 조금 뜨거나 묻혀 보일 수 있습니다.
- **나무** — 사진·항공사진으로 위치를 읽은 나무는 일부이고, 나머지 가로수·잔디밭 나무·관목은 그럴듯하게 채운 추정 배치입니다.
- **캠퍼스 밖** — 맥락을 보여 주는 배경으로, 산·들의 높이와 색만 있고 건물·도로는 없습니다.

## 라이선스와 출처

| 대상 | 라이선스 |
|---|---|
| 3D 모델·텍스처(`modules/`, `terrain/`, `roads/`, `grounds/`, `vegetation/`, `water/`, `landmarks/`) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 코드·뷰어 | MIT |
| 문서·이미지 | CC BY 4.0 |

출처 표시 조건과 자료별 라이선스는 [LICENSE.md](LICENSE.md)와 [SOURCES.md](SOURCES.md)에 있습니다. 최소 표기 예:

> DGIST campus 3D v0.1.3 (2026-12-04), CC BY 4.0. Contains: 연구개발특구진흥재단 DGIST 드론 항공영상(공공누리 제1유형), © OpenStreetMap contributors (ODbL), GEDTM30 (CC BY 4.0), 기후에너지환경부 토지피복지도(공공누리 제1유형), modified Copernicus Sentinel data 2026.

'DGIST' 명칭과 사인 형상은 모델의 일부로 들어 있지만, 상표에 대한 권리를 부여하지 않습니다.

---

## English

**DGIST Campus 3D** is a 3D reconstruction of the DGIST (Daegu Gyeongbuk Institute of Science and Technology) campus in Korea. It is released so that anyone can freely use it for research demos and for content such as videos and images. All 37 buildings are separate glTF modules that can be used on their own, alongside terrain, roads, grounds, trees and water layers.

- **View it online:** https://jaeyeong-choi.github.io/dgist-campus-3d/viewer/ — or run `python3 -m http.server 8000` in the repository and open `http://localhost:8000/viewer/`.
- **Use the models:** import `modules/<id>/<id>.glb` into Blender, three.js, Unity or Unreal; place it with the `translation` in `index.json`. Units are metres, X = east, Y = height (EGM2008), Z = south.
- **Licence:** models CC BY 4.0, code MIT. See [LICENSE.md](LICENSE.md) and [SOURCES.md](SOURCES.md) for attribution.

> [!NOTE]
> **Work in progress** — this is interim release **v0.1.3** (2026-12-04); see [CHANGELOG.md](CHANGELOG.md). Geometry, materials, terrain and landscaping are still being corrected, and updates will keep landing here. This is not official DGIST material; it is an independent research project not affiliated with the university.
