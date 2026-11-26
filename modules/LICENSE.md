# 라이선스 (초안 — 확정은 재영 결정 사항)

> 아래는 제안이다. **확정 전까지 외부 공개 금지.** 결정이 필요한 항목은 ⚖ 표시.

## 1. 구분
| 대상 | 제안 라이선스 | 비고 |
|---|---|---|
| 코드(scripts/release, 뷰어 예시) | ⚖ MIT 또는 Apache-2.0 | 제3자 코드(three.js MIT 등)는 각 원 라이선스 유지 |
| 모델(형상·저작 재질, 37동 GLB) | ⚖ CC BY 4.0 또는 CC BY-SA 4.0 | R1·R2·R4·R5는 CC BY-SA 3.0 사진을 원근보정해 텍스처에 구웠으므로 **그 동은 CC BY-SA(동일조건)** 필요. 윤곽이 OSM(ODbL) 파생이므로 윤곽 데이터(footprint_local_xz)는 ODbL 조건 |
| 메타데이터(module.json, index.json) | ⚖ CC0 또는 CC BY 4.0 | 건축물대장(공공데이터)·OSM 파생 필드 포함 → OSM 파생 필드는 ODbL |
| 단독 렌더 preview.jpg | 모델과 동일 | |

## 2. 반드시 표시할 출처 (재배포 시)
- 연구개발특구진흥재단, 「대구경북과학기술원 드론 항공영상 (3)·(4)」, 2024, 공공누리 제1유형 — 굽기 텍스처의 주 화소원(37동).
- 국토교통부 건축HUB 건축물대장 표제부(공공데이터포털) — 높이·층수.
- © OpenStreetMap contributors, ODbL 1.0 — 건물 윤곽.
- 기후에너지환경부 세분류 토지피복도(공공누리 제1유형), GEDTM30(CC BY 4.0) — 지반고.
- Wikimedia Commons "View of DGIST.JPG", "DGIST Panorama 2.jpg"(CC BY-SA 3.0) — R1·R2·R4·R5 상단 벽 텍스처.

## 3. 산출물에 화소가 들어가지 않은 참조 자료 (출처 표기만, 재배포 대상 아님)
DGIST 공식 사이버투어(사진·VR)·캠퍼스 안내·브로슈어·대학원 모집요강 PDF, 브이월드 항공사진(육안 대조), 카카오맵 로드뷰(육안 대조), 내부 지상 촬영(E8), YouTube 지상 영상 3편(H205·R3·S1 색 통계만; youtube.com/watch?v=-SGh7QtEqrs, MG5VbfcAJiA, NEKtQXq9K9I). 공식 VR은 H동·S1·E2·E3·E6 색 통계(중앙값)로만 사용, 원화소 미내장(굽기 스냅샷 `restricted_source_rgb_embedded=false` 37/37).

### 3-1. 재배포 확인 필요 — 모듈에 들어가지 않음을 확인한 자료 (v0.1, b29 점검)
| 자료 | 쓰인 곳 | 조건 | 모듈 포함 여부 |
|---|---|---|---|
| DGIST 공식 사이버투어 VR 큐브면 17-scene_01·06·09 (b18s 추가 내려받음, dgist.ac.kr/cyber/tour) | 카메라 자세 등록·대조 이미지 | DGIST 저작물, 이용 허락 미확인 — **재배포 확인 필요** | 없음: 공식 VR·투어 사진 342장 SHA256 vs 모듈·지상 레이어 GLB 이미지 1,709개 일치 0, GLB 내 'segformer/cyber/tour/17-scene' 문자열 0 |
| SegFormer-B4 ADE20K 가중치 (nvidia/segformer-b4-finetuned-ade-512-512) | 사진 하늘/건물 분할(마스크만) | NVIDIA SegFormer 라이선스(연구·비상업) — **재배포 확인 필요** | 없음: 가중치·마스크 미포함 |
| 건물 기단 띠(v0.1에서 GLB로 이동) | 14동 `building-plinth-curbstone` | 절차 생성, 외부 자료 없음 | 포함(출처 문제 없음) |
| 지상 레이어 `layers/grounds/*.grounds.glb` | 건물 발치 포장·연석(12동에서 분리) | 원래 건물 GLB에 있던 저작 형상·재질 그대로 | 포함 — 해당 동 SOURCES.md 조건 |

## 4. 결정 필요 ⚖
0. 굽기 스냅샷(v0.1 원본 36955c787c68a046, release campus-r8-bake8-454857a72d08) 매니페스트가 37동 모두 `internal_viewer_only=true`로 표시돼 있다(굽기 작업자가 공개용으로 승인하지 않은 상태). 공개 전에 이 표시를 해제할 근거(위 출처 검토)를 확인·기록해야 한다.
1. 모델 라이선스: 전체 CC BY-SA 4.0(단순, R동 4개와 호환) vs 기본 CC BY 4.0 + R1·R2·R4·R5만 CC BY-SA 3.0.
2. 공개 범위: 37동 전체 / 품질 단계 통과 동만 / 캠퍼스 외부(도시·지형 레이어) 포함 여부.
3. DGIST 측 협의: DGIST 공식 사진은 텍스처에 쓰지 않았지만 "DGIST" 명칭·로고 사인(E1 `dgist-sign` 재질 등) 형상 포함 — 상표·건축물 외관 공개에 대한 학교 확인 여부.
4. 공공누리 1유형 영상의 2차 저작물(굽기 텍스처) 출처 표기 문구 확정.
