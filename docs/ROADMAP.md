# 로드맵 (2026-12-21 → 2027-01-03)

1/3 23:59까지 세 가지를 갖춘다.

1. GitHub Pages 링크 하나로 열리는 데모
2. 공고의 필수 스킬을 **코드를 보지 않고 말로** 설명할 수 있는 상태
3. VERIFICATION.md에 직접 검증한 기록

## 원칙

- **AI가 초안, 본인이 검증.** 면접에서 설명해야 하는 핵심부(카메라 조작, 좌표 변환, 레이 교차, 그림자 튜닝)는 본인이 작성한다. 나머지(설정, 로더, UI, 배포)는 AI에 맡기고 읽어서 이해한다.
- **기능 하나 = 한 사이클:** 기대 결과 → 구현 → 예측·실험 → 기록·커밋 → 배포본을 데스크톱·폰에서 열기.
- **12/26에 최소 제출본을 배포한다.** 그 뒤는 품질을 올리는 단계라 일정이 밀려도 제출은 가능하다.
- **12/31 기능 동결.** 이후엔 버그 수정과 문서만.
- VERIFICATION.md는 하루 1개 이상. 문제를 못 찾았으면 "무엇을 어떻게 확인했나"라도 남긴다.

## 공고 스킬 ↔ 어디서 증명하나

| 스킬 | 증명하는 곳 | 본인이 직접 작성 |
| --- | --- | --- |
| three.js 웹 앱 | 프로젝트 전체 | — |
| 좌표 변환 | 클릭 배치, 드래그 이동, 태양 방향 지정 | 화면→NDC→월드 레이, ray-plane 교차, equirect UV↔방향 |
| 카메라 | 파노라마 둘러보기, FOV 줌 | yaw/pitch 컨트롤 |
| 조명·재질 | PMREM 환경광, PBR 재질, 톤매핑 | 톤매핑·노출 비교 실험 |
| 그림자 | 방향광 그림자 + 투명 바닥(ShadowMaterial) | shadow camera 범위·bias 튜닝 |
| TypeScript | 코드 전체 | 둘러보기 컨트롤, 배치 로직 |
| Python | 압축 전후 비교 스크립트 | 측정 설계·해석 |
| AI 결과 검증 | VERIFICATION.md | 전부 |
| 우대: GLSL | 바닥 셰이더 (선택) | 셰이더 코드 |
| 우대: 웹 성능 | KTX2·Meshopt 압축, DPR 제한, 측정 표 | 결과 해석 |
| 우대: 360° 영상 | 파노라마 텍스처를 VideoTexture로 교체 (선택, CC0 영상을 구하면) | — |

## 하루 루틴

학습 1시간 + 구현·검증 2~4시간 기준. 시간이 다르면 일정 칸을 조정한다.

1. **학습 (30–60분):** 그날 읽을 매뉴얼을 읽고 "OpenGL로 치면 무엇인가"를 3줄로 정리
2. **기대 결과 (5분):** 코드를 보기 전에 "OpenGL이었다면 이렇게 하겠다"를 3줄로
3. **구현:** AI 초안 + 본인 TODO 작성
4. **예측·실험 (20분):** 값을 바꾸기 전에 결과를 적고, 실행해서 맞는지 확인. 틀린 곳이 공부할 지점
5. **마무리:** VERIFICATION 기록 → 커밋 → push → 배포본을 데스크톱·폰에서 열기
6. **자기 점검:** 그날 질문에 코드 안 보고 답하기

---

## Day 1 · 12/21(월) — 기반과 배포

**목표:** 회전 큐브가 Pages 링크로 데스크톱·폰에서 열린다.

- 학습: three.js 렌더 흐름 ↔ OpenGL, Vite와 ES 모듈, TypeScript 기초(부록 A)
  - 읽기: [Fundamentals](https://threejs.org/manual/#en/fundamentals), [Responsive Design](https://threejs.org/manual/#en/responsive)
- AI: 프로젝트 구성, 회전 큐브, HUD, Pages 워크플로, 배포 ✅ → https://ssw20.github.io/panorama-furniture/
- 본인:
  - [ ] 배포된 링크를 데스크톱·폰에서 열고 HUD 값 확인 (폰의 device DPR과 적용 DPR)
  - [ ] 아래 실험 4개
  - [ ] VERIFICATION 첫 항목

| 바꿀 것 (src/main.ts) | 예측 | 결과 |
| --- | --- | --- |
| `HemisphereLight` 줄 삭제 | | |
| `resize()`의 `camera.updateProjectionMatrix()` 주석 처리 후 창 크기 변경 | | |
| `MAX_PIXEL_RATIO = 0.5` | | |
| `sun.position.set(0, -5, 0)` | | |

자기 점검:
- `renderer.render(scene, camera)` 한 번에 GPU에서 무슨 일이 일어나나? OpenGL 호출로 설명
- 해상도 배율을 제한하는 이유와 대가는?
- 회전을 프레임 수가 아니라 시간으로 계산한 이유는?

## Day 2–3 · 12/22(화)–23(수) — 360° 파노라마와 둘러보기

**목표:** 파노라마 안에서 마우스·터치 드래그로 둘러보고, 휠·핀치로 확대(FOV)한다.

- 학습:
  - equirectangular 매핑: 방향 벡터 ↔ (경도, 위도) ↔ UV
  - 텍스처 색공간: sRGB 이미지 vs 선형 HDR
  - 카메라 회전 표현: 오일러 순서(YXZ), 짐벌락, 쿼터니언
  - Pointer Events: 마우스·터치·펜을 한 API로. 두 손가락 핀치 처리
  - 읽기: [Backgrounds and Skyboxes](https://threejs.org/manual/#en/backgrounds), [Textures](https://threejs.org/manual/#en/textures), [Cameras](https://threejs.org/manual/#en/cameras)
- AI: Poly Haven 실내 HDRI 선정·다운로드, 배경 설정, `main.ts`를 모듈로 분리
- 본인:
  - [ ] 둘러보기 컨트롤: 드래그 → yaw/pitch, pitch ±85° 제한, 휠·핀치 → FOV (AI는 함수 틀과 TODO만)
  - [ ] equirect UV → 방향 벡터 함수 (Day 7 태양 방향 지정에 재사용)
- 실험: pitch 제한 제거 / 오일러 순서를 `'XYZ'`로 / 텍스처 colorSpace 설정 빼기 / 드래그 감도를 FOV에 비례 vs 고정
- 자기 점검:
  - equirect 이미지의 픽셀 (u, v)는 어느 방향 벡터인가?
  - 오일러 순서가 YXZ여야 하는 이유는?
  - 핀치와 한 손가락 드래그를 어떻게 구분했나?
  - 배경용 JPG와 조명용 HDR의 색공간 설정이 다른 이유는?

## Day 4–6 · 12/24(목)–26(토) — glTF 가구, 클릭 배치, 이동·회전

**목표:** 바닥을 클릭하면 그 자리에 가구가 놓이고, 드래그로 옮기고 돌릴 수 있다.

- 학습:
  - glTF 구조: scene → node → mesh → primitive → accessor → bufferView (VBO·IBO 레이아웃과 대응)
  - 씬 그래프와 `matrixWorld`: 부모 행렬 × 로컬 행렬
  - 피킹: 화면 좌표 → NDC → 클립 → 월드 레이 (`glm::unProject`와 같은 과정)
  - ray-plane 교차, `Box3`로 모델 바닥면을 y=0에 맞추기
  - 파노라마의 카메라 높이와 바닥 평면: 합성감을 좌우하는 값
  - 읽기: [Loading a .GLTF File](https://threejs.org/manual/#en/load-gltf), [Scene Graph](https://threejs.org/manual/#en/scenegraph), [Picking](https://threejs.org/manual/#en/picking)
- AI: GLTFLoader 로드·로딩 표시, 모델 크기·피벗 정규화, 선택 하이라이트, 회전 UI, 바닥 높이 조절
- 본인:
  - [ ] 화면 좌표 → 월드 레이 (먼저 `Raycaster` 없이 행렬로 직접, 그다음 `Raycaster` 결과와 비교)
  - [ ] ray-plane 교차로 배치 점 구하기
  - [ ] 드래그 이동(잡은 지점의 오프셋 유지)과 Y축 회전
- 실험: NDC y 부호 뒤집기 / 피벗이 모델 중심일 때 / 카메라 바로 아래 클릭 / 수평선 위 클릭(교차 없음)
- 자기 점검:
  - 클릭 좌표 (px, py)에서 월드 레이를 만드는 과정을 행렬로 설명
  - 레이가 바닥과 만나지 않는 경우는 언제고, 어떻게 처리했나?
  - 드래그 중 모델이 튀지 않게 하려면?
  - 터치에서 탭(배치)과 드래그(둘러보기·이동)를 어떻게 구분했나?

> **체크포인트 12/26:** 파노라마 + 배치 + 이동이 배포본에서 동작. README에 링크와 스크린샷 1장. 이후가 밀려도 이 버전으로 제출 가능.

## Day 7–9 · 12/27(일)–29(화) — 환경광, 그림자, 합성감

**목표:** 가구가 파노라마의 빛으로 조명되고, 바닥에 그림자가 떨어져 "놓인" 느낌이 난다.

- 학습:
  - IBL과 PMREM: 거칠기별로 미리 필터링한 mip 체인 (split-sum 근사)
  - 톤매핑·노출: HDR → 화면
  - 그림자 맵: 라이트 공간 직교 투영. 직접 구현했던 shadow mapping과 같은 구조
  - bias·normalBias, PCF 필터링
  - ShadowMaterial: 그림자 항만 알파로 출력하는 투명 바닥
  - 읽기: [Lights](https://threejs.org/manual/#en/lights), [Shadows](https://threejs.org/manual/#en/shadows), 문서의 `PMREMGenerator`, `ShadowMaterial`
- AI: PMREM 환경맵, 톤매핑 설정, ShadowMaterial 바닥, 그림자 카메라 디버그 표시(CameraHelper) 토글
- 본인:
  - [ ] 파노라마에서 태양·밝은 창을 클릭하면 방향광이 그쪽에서 오게 (Day 2의 UV→방향 함수 재사용)
  - [ ] shadow camera 범위·해상도·bias 튜닝, 고른 값과 이유를 VERIFICATION에 기록
  - [ ] (선택) GLSL: 바닥 셰이더로 접지 그림자(contact shadow) 또는 거리에 따른 그림자 감쇠
- 실험: bias 0(아크네) / bias 큼(피터패닝) / shadow camera 너무 큼(흐릿함)·너무 작음(잘림) / 톤매핑 없음 vs ACES vs AgX / `envMapIntensity`
- 자기 점검:
  - equirect 텍스처를 그대로 envMap으로 쓰지 않고 PMREM을 거치는 이유는?
  - 아크네와 피터패닝은 왜 생기고, 각각 무엇으로 줄였나?
  - ShadowMaterial은 픽셀마다 어떤 값을 출력하나?
- 12/29 오후는 버퍼.

## Day 10 · 12/30(수) — 성능, 모바일, 압축, Python

- 학습:
  - GPU 압축 텍스처: KTX2(Basis Universal)를 기기에 맞게 BC7·ASTC·ETC2로 트랜스코딩. DX11의 BCn/DDS와 같은 개념
  - 지오메트리 압축: Meshopt vs Draco
  - 텍스처 메모리 계산: 가로 × 세로 × 4바이트 × 1.33(mip)
  - 읽기: [glTF-Transform](https://gltf-transform.dev/), 문서의 `KTX2Loader`, `MeshoptDecoder`
- AI: glTF-Transform 압축 명령, 로더 연결, Python 비교 스크립트 틀
- 본인:
  - [ ] 측정 설계(무엇을, 몇 번, 어떤 네트워크 조건에서)와 결과 표·해석
  - [ ] 실제 폰에서 FPS·로딩 시간 확인
- 자기 점검:
  - KTX2를 쓰면 다운로드 크기 말고 무엇이 줄어드나?
  - DPR 3을 2로 제한하면 프래그먼트 비용은 얼마나 줄어드나?

## 12/31(목) — 기능 동결, 문서

- README: 데모 링크, GIF, 기능, 구조, 에셋 출처
- VERIFICATION.md 정리, 스크린샷·GIF (ScreenToGif)
- 모든 자기 점검 질문에 코드 안 보고 답해 보기 → 막힌 부분만 다시 보기

## 1/1(금)–1/2(토) — 포트폴리오·지원서

- 지원서용 3줄 요약: 무엇을 만들었나 / 어떤 3D 문제를 어떻게 풀었나 / AI 결과를 어떻게 검증했나
- 1/2 오후는 버퍼

## 1/3(일) — 최종 점검, 제출

- 여러 기기·브라우저에서 링크 열기: Chrome, iOS Safari(WebGL·터치 동작이 가장 자주 다름), 삼성 인터넷
- 마감은 23:59지만 **18:00까지 제출**을 목표로

## 일정이 밀릴 때 자르는 순서

1. 360° 영상 → 2. 가구 여러 개·삭제 → 3. GLSL 셰이더 → 4. 압축 비교 표 (압축 자체는 유지)

끝까지 지키는 것: 파노라마, 배치·이동, PMREM + 그림자, 모바일, 배포, VERIFICATION.

---

## 부록 A. C++ 개발자를 위한 TypeScript (지금 코드에 나온 것)

| TypeScript (src/main.ts) | C++로 치면 | 주의 |
| --- | --- | --- |
| `const renderer = new THREE.WebGLRenderer(...)` | `auto* const renderer = new ...` | `const`는 재할당만 막는다. 객체 내용은 바뀐다. 메모리는 GC가 치우지만 **GPU 리소스는 `dispose()`로 직접 해제**(`glDelete*`) |
| `let frameCount = 0` | 일반 변수 | 숫자 타입은 `number`(64비트 double) 하나뿐. 정수 타입이 없다 |
| `function resize(): void` | `void resize()` | 타입은 이름 뒤에 `: 타입` |
| `function $<T extends HTMLElement>(s: string): T` | `template<class T> requires std::derived_from<T, HTMLElement>` | 타입은 컴파일 후 사라진다. 런타임 검사 없음 |
| `querySelector()`가 `T \| null`을 반환 | 포인터가 `nullptr`일 수 있음 | strict 모드에선 null 체크 없이 쓰면 컴파일 오류. `$()`가 throw로 처리 |
| `import * as THREE from 'three'` | `#include` + `namespace THREE` | 파일 하나가 모듈. `export`한 것만 밖에서 보인다 |
| `(time: number) => { ... }` | `[&](double time) { ... }` | 바깥 변수를 참조로 붙잡는다(클로저) |
| `` `${fps} fps` `` | `std::format("{} fps", fps)` | 템플릿 리터럴 |
| `+x.toFixed(2)` | — | `toFixed`는 문자열을 돌려준다. 단항 `+`로 다시 숫자로 |
| 구조적 타이핑 | concept과 비슷 | 클래스 이름이 아니라 멤버 모양이 같으면 호환된다 |

## 부록 B. OpenGL ↔ three.js (앞으로 나올 것)

| three.js | OpenGL / DX11 |
| --- | --- |
| `Object3D.matrixWorld` | 부모 행렬 × 로컬 행렬 누적 (model 행렬 계층) |
| `Raycaster.setFromCamera(ndc, camera)` | `glm::unProject`로 near·far 점을 구해 레이 생성 |
| `texture.colorSpace = SRGBColorSpace` | `GL_SRGB8_ALPHA8` 내부 포맷 (샘플링 시 선형으로 변환) |
| `scene.background` + `EquirectangularReflectionMapping` | 화면 전체 쿼드에서 시선 방향으로 equirect를 샘플링하는 스카이 셰이더 |
| `PMREMGenerator` | IBL 프리필터 specular 맵 (거칠기별 mip) |
| `DirectionalLight.shadow.camera` | 라이트 공간 `glm::ortho` × `lookAt` = lightSpaceMatrix |
| `shadow.bias`, `shadow.normalBias` | 깊이 비교 오프셋, 법선 방향 오프셋 |
| `ShadowMaterial` | 그림자 계수만 계산해 `(0, 0, 0, 그림자 × opacity)` 출력 + 알파 블렌딩 |
| `ShaderMaterial` / `RawShaderMaterial` | 직접 쓴 GLSL 프로그램. WebGL2는 GLSL ES 3.00 ≈ GLSL 330 core |
| `material.onBeforeCompile` | 컴파일 직전에 셰이더 소스 문자열을 패치 |
| KTX2 | DDS 같은 GPU 압축 텍스처 컨테이너 |
| `renderer.info.render.calls` | 프레임당 draw call 수 |
| `geometry.dispose()`, `texture.dispose()` | `glDeleteBuffers`, `glDeleteTextures` |

## 자료

- three.js 매뉴얼: https://threejs.org/manual/ (개념 설명) · 문서: https://threejs.org/docs/ (API) · 예제: https://threejs.org/examples/
- glTF 2.0 구조 한 장 요약: https://www.khronos.org/files/gltf20-reference-guide.pdf
- Poly Haven (CC0): https://polyhaven.com/hdris · https://polyhaven.com/models
- glTF-Transform: https://gltf-transform.dev/
