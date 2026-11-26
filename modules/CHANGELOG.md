# 변경 기록

## v0.1 (2026-11-26, b29_modfix) — 모듈 버전 0.1.1
- 원본: 뷰어 rev 1150 서빙 GLB → 최신 굽기 스냅샷 `36955c787c68a046`(campus-r8-bake8-454857a72d08; 1150 뒤 바뀐 E3·E4·E5·E6·E8·H501·R2·R3 등 반영).
- 기단 띠: 뷰어 실행 시에만 생기던 화강석 기단 띠(o4 지상부, 26개 고리·14동: E1·E2·E7·E8·H101·H201·H301·H302·H401·H402·H501·R1·R2·R6)를 각 동 GLB의 `building-plinth-curbstone` 형상으로 넣음.
- 지상 레이어 분리: 12동(E1~E6·GUEST·H101·H501·H301·H302·H402)의 발치 연석·입구 포장·화단 테두리·점자블록을 `layers/grounds/`로 이동(위치 오차 0). 옥상 위 연석·포장·흙은 건물 요소로 남김.
- E8 유리: 뷰어 셰이더 효과 중 glTF 표준 범위(거칠기 ≤0.31)를 재질에 반영, 나머지는 `optional_viewer_effects`에 기록.
- 미리보기: 고층동 윗부분 잘림 수정(경계 상자 8꼭짓점 투영 맞춤).
- module.json: `module_parts`, `files.grounds_layer`, `quality.summary_ko`·`evidence`·`last_geometry_round`, `provenance.bake_status`(굽기 뒤처짐 표시) 추가.
- 기준 표고: H동 metadata 지반고는 지형 보정(b17s) 확정 대기 — v0과 같은 규칙(metadata base + b9 이동량).

## v0 (2026-11-26, b25_modules)
- 최초 패키지(뷰어 rev 1150 기준, 37동).
