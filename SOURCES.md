# 출처

## 산출물에 화소·수치가 들어간 자료 (재배포 가능, 출처 표시)
| 자료 | 라이선스 | 쓰인 곳 |
|---|---|---|
| 연구개발특구진흥재단, 「대구경북과학기술원 드론 항공영상 (3)·(4)」, 2024 — https://www.kogl.or.kr/recommend/recommendDivView.do?division=video&recommendIdx=168798 | 공공누리 제1유형(출처표시) | 건물 재질 색을 정한 통계(수치만), 지형 높이 보정, E8 앞 포장 |
| © OpenStreetMap contributors — https://www.openstreetmap.org/copyright | ODbL 1.0 | 건물 윤곽, 도로 중심선, 운동장·주차장 외곽, 보도(`grounds/walkways.glb`), 수면·하천(`water/`), 나무 점, 가로수 줄의 기준선 |
| 국토교통부 건축HUB 건축물대장 표제부 — https://www.data.go.kr/data/15044720/fileData.do | 공공데이터(이용 제한 없음) | 건물 높이·층수 |
| 기후에너지환경부 2025 세분류 토지피복지도 — https://egis.me.go.kr/ | 공공누리 제1유형 | 지형 색의 구분(숲·초지·논밭·포장·나지·수면), 숲과 교내 녹지의 나무 배치 범위, 수면 범위, 지반고 |
| Ho, Y.-F. & Hengl, T., GEDTM30 (2025) — https://doi.org/10.5069/G9BV7DT1 | CC BY 4.0 | 지형 높이(캠퍼스와 배경 지형 ±6 km) |
| Copernicus Sentinel-2 L2A (2026-06-12) — https://dataspace.copernicus.eu/ | Copernicus 자유·공개 데이터 약관 ("Contains modified Copernicus Sentinel data 2026") | 지형 색의 은은한 밝기 변화, 토지피복도가 없는 원경의 색 구분(사진 화소를 그대로 붙이지 않음) |
| Wikimedia Commons, Irtofdgist "DGIST campus entrance" (2014); Sonhye1 "Convergence compass" (2013) | CC BY-SA 4.0 / 3.0 | 정문 나침반 형상 참고(사진 화소 미포함) |
| Poly Haven 텍스처·모델(clean_asphalt, asphalt_04, granite 등, Tree Small 02, Pine Tree 01 등) — https://polyhaven.com | CC0 1.0 | 도로·포장·조형물 재질, 정원 타일과 조형물에 딸린 수목 |
| Poly Haven HDRI "Kloofendal 43d Clear (Pure Sky)" — https://polyhaven.com/a/kloofendal_43d_clear_puresky | CC0 1.0 | 뷰어 조명의 하늘 환경맵(`viewer/env/sky-1k.hdr`, 태양 원반 제거·축소 가공, 상세 `viewer/env/SOURCES.md`) |
| 이 프로젝트에서 직접 만든 절차적 모델·재질 | CC BY 4.0(이 저장소) | 건물 상세 모델의 벽·유리·지붕 재질, `vegetation/`의 나무·관목 모델, `grounds/paving/`·`grounds/walkways.glb`의 포장 재질, 지형 색 |
| MakeHuman hm08 | CC0 1.0 | 조형물(인물) |
| Google MediaPipe canonical face mesh | Apache 2.0 | 조형물(얼굴 형상) |
| Liberation Serif | SIL OFL 1.1 | 정문 글자 형상 |
| three.js r180 (본체와 examples/jsm의 로더(GLTF·HDR)·컨트롤·후처리) | MIT | 뷰어 |

나무 위치의 근거(사진 판독·OSM·토지피복·추정)는 `vegetation/vegetation.json`, 수면은 `water/water.json`, 지형은 `terrain/terrain.json`에 적었습니다. 건물별 상세 출처는 `modules/<동>/SOURCES.md`, 조형물·지상부 개별 항목은 `landmarks/`·`grounds/` 타일 이름으로 정리된 원본 기록을 따릅니다.

## 참고만 하고 산출물에 화소를 넣지 않은 자료 (재배포하지 않음)
DGIST 공식 사이버투어 사진·VR, 캠퍼스 안내·브로슈어·모집요강 PDF, DGIST 공식 유튜브 영상, 언론·블로그 사진, 국토교통부 브이월드 항공사진(실시간 육안 대조, 저장 없음), Esri 웹맵, 카카오맵 로드뷰. 이 자료들은 형태·색 판단의 참고로만 썼고, 텍스처·파일로 들어가지 않았습니다(PRECHECK.md 참조).

2026년 12월 20일 보정에서는 [카카오맵](https://map.kakao.com/) 스카이뷰와 2025년 9월 로드뷰를 보고 E8 동쪽과 3·4주차장, R6 앞 광장, 연구동 회전교차로의 배치와 마감색을 대조했습니다. 주차장 포장석은 절차적으로 제작했습니다. 사진이나 지도 화소는 포함하지 않았습니다. 주차면 수, 포장 치수, 식재와 교통섬 위치는 모델에 맞춘 추정값입니다.

- viewer/lib/three/examples/jsm/libs/basis/ (o55_texmem): Basis Universal transcoder (Apache-2.0, Binomial LLC) as shipped with three.js r180; KTX2Loader·ktx-parse·zstddec·WorkerPool (MIT) — 미리보기 KTX2 텍스처 해독용.
