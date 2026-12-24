# vine-editor

AUREA용 플러그인 3,634개를 한 저장소에 모은 통합본입니다. 벤더별 zip 61개의
소스를 수정 없이 풀어 넣었고, 명령 하나로 전체를 검사하고 묶습니다.

플러그인은 모두 원본 제작사와 무관한 독립 구현이며, 각 `plugin.json`의
설명에 그 내용이 적혀 있습니다.

## 구조

- `plugins/<벤더>/<이름>/`: 플러그인 소스 (`plugin.json`, `.frag`, 패널은 `.js`)
- `tools/build.py`: 전체 검사, id 중복 확인, 통합 묶음 생성
- `tools/pack_plugin.py`: 플러그인 하나를 검사하고 패킹하는 AUREA SDK 도구
- `tools/glsl_check.mjs`: AUREA 헤더 스텁으로 GLSL 컴파일 검사
- `tools/shared.glsl`: 셰이더에 쓰인 공용 헬퍼 원본

종류별 개수: 셰이더 3,006, 패널 498, 오디오 115, 3D 셰이더 15.

## 빌드

```sh
python3 tools/build.py            # 검사 후 dist/aurea-all-plugins.zip 생성
python3 tools/build.py --check    # 검사만

npm install --no-save @webgpu/glslang
find plugins -name plugin.json -printf '%h\n' | xargs -n 250 node tools/glsl_check.mjs
```

## 설치

통합 묶음을 풀고, 필요한 `.aureaplugin`을 AUREA의
**Effects → Plugins: install and manage → Install plugin**에서 설치합니다.
