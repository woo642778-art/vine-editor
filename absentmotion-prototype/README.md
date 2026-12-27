# AbsentMotion 베이스 프로토타입 (대표 5개)

2026-12-27. AbsentMotion v5.7.1(Apache-2.0)을 베이스로, AUREA 플러그인을
제약 없는 형식으로 옮기는 작업의 마일스톤 1. 기존 vine-editor 오리지널
구현과 별도 디렉터리다. 설계는 `docs/CONVERSION.md` 참조.

- `tools/convert.py` — AUREA 플러그인 폴더 → AbsentMotion 스타일 이펙트 JSON 변환기
- `tools/render_compare.py` — 원본 vs 변환본 오프라인 렌더 비교 (GLSL 심, 한계는 문서 참조)
- `effects/` — 변환된 대표 5개 (Optical Flares, BCC+ Multi-Star,
  StreakMachine, S_LensFlare, S_Glow)
- `render/` — 비교 이미지와 수치 (`compare-results.json`)

라이선스: 베이스 앱은 Apache-2.0이며 LICENSE/NOTICE를 유지하고 수정
파일에 변경을 표시한다. "AbsentMotion" 상표·로고는 사용하지 않는다.
플러그인은 독립 구현이며 원본 벤더 코드/프리셋/에셋을 쓰지 않는다.
