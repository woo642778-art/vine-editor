# AbsentMotion 베이스 프로토타입 (대표 5개 + 전수 변환기)

2026-12-27. AbsentMotion v5.7.1(Apache-2.0)을 베이스로, AUREA 플러그인을
제약 없는 형식으로 옮기는 작업. 기존 vine-editor 오리지널 구현과 별도
디렉터리다.

- 마일스톤 1 (대표 5개): `docs/CONVERSION.md`
- 마일스톤 2 (전수 변환기): `docs/CATALOG_CONVERSION.md`
  - 카탈로그 3,094개 중 셰이더 계열 2,533개 변환, panel 446/audio 115는
    변환 대상 아님으로 분류
  - 실제 SkSL 컴파일 검증(CanvasKit): 패스 3,702/3,707 (99.87%),
    파일 2,528/2,533 (99.80%), 실패 5개는 문서에 분류
  - 렌더 회귀 표본 60개: 전부 평균 차이 3e-8 이하, NaN 0

구성:
- `tools/convert.py` — AUREA 플러그인 → AbsentMotion 스타일 이펙트 JSON
  변환기. `--catalog`로 전수 변환 (`converted/`, 재생성 가능해 gitignore)
- `tools/sksl_check.mjs` — CanvasKit WASM으로 실제 SkSL 컴파일 검증
- `tools/render_regression.py` — 원본 vs 변환본 오프라인 렌더 회귀
- `tools/render_compare.py` — 대표 5개 렌더 비교 (마일스톤 1)
- `effects/` — 변환된 대표 5개 (Optical Flares, BCC+ Multi-Star,
  StreakMachine, S_LensFlare, S_Glow), SkSL 12/12 패스 컴파일 성공
- `render/` — 검증 리포트 JSON (PNG 비교 이미지는 바이너리라 제외)

라이선스: 베이스 앱은 Apache-2.0이며 LICENSE/NOTICE를 유지하고 수정
파일에 변경을 표시한다. "AbsentMotion" 상표·로고는 사용하지 않는다.
플러그인은 독립 구현이며 원본 벤더 코드/프리셋/에셋을 쓰지 않는다.
