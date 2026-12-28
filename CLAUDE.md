# 360° 파노라마 가구 배치 데모 (three.js)

## 목적

NAVER LABS "Frontend Engineer (3D Graphics, 인턴십)" 지원용 포트폴리오 프로젝트.
마감: 2027-01-03 23:59. 결과물은 GitHub Pages 링크 하나로 바로 열려야 한다.

공고가 요구하는 것과 이 프로젝트의 대응:

- three.js 3D 웹 애플리케이션 개발 경험 → 이 프로젝트 자체
- 3D 그래픽스 기초(좌표 변환, 카메라, 조명·재질, 그림자) → 파노라마 카메라, 가구 배치, 그림자
- TypeScript / JavaScript, Python → TS로 작성, Python 압축 비교 스크립트
- AI 코딩 도구를 쓰고 결과를 직접 검증 → VERIFICATION.md 기록 (아래 규칙)
- 우대: GLSL 셰이더, 웹 성능 최적화(텍스처 압축, glTF 최적화), 360° 영상

## 개발자 배경

- C++ OpenGL / DirectX 11 경험 있음: 셰이더, 버퍼, 카메라 행렬, 그림자, 레이-삼각형 교차(Möller–Trumbore) 직접 구현
- JavaScript, Python 경험 있음. TypeScript는 처음에 가까움
- three.js / WebGL은 처음
- 설명할 때는 OpenGL 개념에 대응시켜 설명하면 빨리 이해함

## 기술 스택

- Vite + TypeScript + three.js
- 배포: GitHub Pages (GitHub Actions, `.github/workflows/deploy.yml`)
  - 저장소 https://github.com/SSW20/panorama-furniture (공개) → https://ssw20.github.io/panorama-furniture/
  - main에 push하면 자동 배포. 진행 확인: `gh run list -R SSW20/panorama-furniture`
- 에셋: Poly Haven (CC0) HDRI 파노라마, glTF 가구 모델. 출처는 README에 기록
- 압축: glTF-Transform (KTX2/Draco 또는 Meshopt)
- 스크립트: Python (압축 전후 용량·로딩 시간 비교)

## 범위

필수:

- 360° 파노라마 배경, 마우스·터치로 둘러보기
- glTF 가구 로드, 바닥 클릭 위치에 배치(레이캐스트), 드래그 이동·회전
- 조명과 그림자: 파노라마 기반 환경광(PMREM) + 방향광 그림자를 투명 바닥(ShadowMaterial 등)에 받기
- 모바일 터치 대응, 해상도 배율 제한
- GitHub Pages 배포

선택(시간 남으면):

- GLSL 셰이더 직접 작성(예: 그림자 받는 바닥, 접지감 보정)
- 압축 전후 성능 비교 표
- 가구 여러 개 배치·삭제

하지 않음: 3D 재구성, AI 깊이 추정

## 단계

날짜 대신 단계 순서로 진행한다. 학습 목표, 본인 작성 범위, 실험, 자기 점검 질문은 [docs/ROADMAP.md](docs/ROADMAP.md)에 있다(그 문서의 Day 구분은 내용 묶음으로만 본다).

1. 에셋 받기와 출처 정리 — 완료
2. 파노라마 뷰어 — 완료 (본인: `rotateBy`, `zoomBy`, `uvToDir`, `dirToUv`)
3. 화면 좌표 → 바닥 좌표 — 완료 (본인: `screenToRay`, `intersectRayPlane`)
4. 가구 배치·편집, v0.1 태그 — 완료 (본인: `beginMove`, `moveTo`, `rotateSelected`)
5. 조명과 그림자 — 완료 (본인: `fitShadowCamera`, bias 조절)
6. 성능 모니터 — 완료 (본인: `installGLResourceTracker`)
7. 절차적 책장과 해제 검증 — 완료
8. 바닥 거리 측정과 높이 보정 — 완료, 기능 동결
9. 기기 확인과 최종 배포

본인 함수 구현, 실측 기록, VERIFICATION.md, 포트폴리오 문서는 개발자가 한다.

## 작업 규칙

- 한 번에 기능 하나씩. 기능마다 기대 결과를 먼저 적고, 구현 후 브라우저에서 확인한 뒤 다음으로 넘어간다.
- 매 단계 끝에 배포된 페이지가 데스크톱과 모바일에서 열리는지 확인한다.
- AI가 생성한 코드에서 직접 확인하거나 고친 점은 VERIFICATION.md에 남긴다:
  날짜 / 기능 / AI 초안의 문제 / 어떻게 발견했나 / 어떻게 고쳤나 / 확인 방법
  (예: 좌표계 뒤집힘, 그림자 아크네·피터패닝, 모바일 FPS 저하, 터치 이벤트 충돌)
  - VERIFICATION.md 항목은 개발자 본인이 확인한 내용만 적는다. AI가 대신 채우지 않는다.
- 커밋은 기능 단위로 작게, 메시지는 한국어 또는 영어로 무엇을 했는지 분명하게.

## AI와 개발자의 역할 분담

학습이 목적이므로 AI는 아래를 지킨다.

- ROADMAP.md에서 "본인"으로 표시된 부분(둘러보기 컨트롤, 화면→월드 레이, ray-plane 교차, 드래그 이동·회전,
  equirect UV↔방향, 그림자 튜닝, GLSL)은 AI가 코드를 완성하지 않는다.
  함수 시그니처, 입력·출력 설명, `// TODO(본인):` 주석, 확인 방법만 남긴다.
- 개발자가 막혀서 요청하면 힌트를 단계적으로 준다: 개념 → 수식 → 의사코드 → 코드. 한 번에 한 단계씩.
- 개발자가 작성한 코드는 리뷰하되, 고친 코드를 바로 주지 말고 문제가 있는 줄과 이유를 먼저 짚는다.
- 기능마다 "예측 → 실험" 2~3개를 제안하되 정답은 개발자가 실험한 뒤에 설명한다.
- 설명은 OpenGL / DX11 개념에 대응시킨다.
- 진행은 위 단계 목록과 HUD의 "본인 함수 n/11"로 관리한다.

## 명령어

```powershell
npm install          # 의존성 설치
npm run dev          # 개발 서버 (http://localhost:5173)
npm run dev:host     # 같은 Wi-Fi의 휴대폰에서 접속 가능하게 LAN에 열기
npm run build        # 타입 검사(tsc) + 프로덕션 빌드 → dist/
npm run preview      # dist/ 를 로컬에서 서빙해 배포본과 같은 조건으로 확인
```

## 구현 메모

- `vite.config.ts`의 `base: './'` — Pages 하위 경로(`/<repo>/`)와 무관하게 동작.
  런타임에 fetch하는 에셋(HDRI, glTF)은 `public/` 아래에 두고 `import.meta.env.BASE_URL + 'path'`로 부른다.
- 해상도 배율은 `App.maxPixelRatio`(src/app.ts, 기본 2)로 제한. 설정 > 렌더링에서 바꿀 수 있다.
- 본인 함수 목록은 `src/todo.ts`의 `MINE`. 앱은 `tryMine()`으로 부르고, 미구현(`NotImplemented`)이면 건너뛰거나 three.js 기본 기능으로 대신한다.
- 모듈: `app.ts`(생성 순서·입력 분배·렌더 루프), `panorama/`, `input/`, `geometry/`, `furniture/`, `lighting/`, `measure/`, `perf/`, `ui/`.
- 리소스 소유: GLB 템플릿은 `FurnitureLibrary`가 소유하고 놓인 가구는 clone(공유)이라 삭제할 때 해제하지 않는다. 절차적 책장은 자기 리소스를 소유한다.
- r187은 equirect 배경을 처음 그릴 때 내부 큐브맵(한 면 = 사진 높이)으로 바꿔 캐시한다. 배경 텍스처를 dispose하면 같이 해제된다.
- `steel_frame_shelves_01.glb`는 파일 안 크기가 실제의 10배라 `FurnitureLibrary`가 Poly Haven 높이에 맞춘다.
- WebGL2 컨텍스트는 `app.ts`가 직접 만들고 GL 추적기를 설치한 뒤 렌더러에 넘긴다.
