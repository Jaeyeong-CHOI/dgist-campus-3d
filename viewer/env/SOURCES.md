# viewer/env — 뷰어 조명용 하늘 환경맵

`sky-1k.hdr` (1024×512 Radiance RGBE, 617 KB)
- 원본: Poly Haven "Kloofendal 43d Clear (Pure Sky)" — Greg Zaal(하늘 편집 Jarod Guest), https://polyhaven.com/a/kloofendal_43d_clear_puresky , **CC0 1.0** (퍼블릭 도메인, 출처 표시 의무 없음 — 감사의 뜻으로 적음)
- 가공: 2k .hdr 에서 태양 원반을 둘레 하늘 밝기의 1.6배로 잘라 냄(태양은 뷰어의 방향광이 맡음), 1024×512로 줄임, 태양이 u = 0.5(+X)에 오도록 가로로 돌림, 수평면 하늘 조도가 π가 되도록 배율 조정, 수평선 아래는 0(뷰어가 불러올 때 햇빛 받은 지면 밝기로 채움).
- 쓰임: `viewer/app.js` 가 PMREM 으로 바꿔 건물·지형·수목의 환경광과 유리 반사에 씀. 배경 하늘은 따로 그린 절차적 하늘.
