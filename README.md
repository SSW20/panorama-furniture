# 360° Panorama Furniture Placement

360° 파노라마 사진 위에 3D 가구(glTF)를 놓아 보는 웹 데모. three.js + TypeScript.

**Live demo:** https://ssw20.github.io/panorama-furniture/

## 기능

동작하는 것:

- 360° 파노라마 배경(톤매핑 JPG, 기기 최대 텍스처 크기에 따라 4K/2K) + 같은 장소의 HDR을 PMREM 환경광으로
- 입력 분류: 탭 / 드래그 / 두 손가락 핀치 / 휠 (Pointer Events)
- 화면 → 바닥(y = 0) 좌표, 카메라 높이 슬라이더(높이를 바꾸면 놓인 것들이 사진 속 같은 자리에 남음)
- GLB 가구 4종 놓기·선택·삭제, 템플릿 캐시와 clone 공유, 피벗·실제 높이 정규화
- 태양(DirectionalLight) 그림자를 투명 바닥(ShadowMaterial)에, 바뀔 때만 그림자 맵 갱신
- HDR에서 가장 밝은 영역을 태양 후보로 표시, 방위각·고도 슬라이더, 톤 매핑·노출·bias 조절
- 절차적 책장: 같은 모양을 4가지 방식(공유 단위 상자 / 판마다 geometry / InstancedMesh / 병합)으로
- 성능 HUD: fps, CPU·GPU 시간(타이머 쿼리 지원 시), draw call, 삼각형, geometry·texture·program 수, DPR 상한
- 해제 검증 실험 4종(반복 생성·삭제)과 누수 대조군(해제 생략)
- 바닥 두 점 거리 재기, 아는 길이로 카메라 높이 보정

직접 작성할 함수(`TODO(본인)`, 미구현이면 앱이 그 기능을 건너뛰거나 three.js 기본 기능으로 대신함):

| 함수 | 파일 | 없으면 |
| --- | --- | --- |
| `LookControls.rotateBy`, `zoomBy` | `src/panorama/LookControls.ts` | 둘러보기·확대 안 됨 |
| `uvToDir`, `dirToUv` | `src/panorama/equirect.ts` | 미니맵 시선 점·태양 점, 미니맵으로 태양 정하기 안 됨 |
| `screenToRay`, `intersectRayPlane` | `src/geometry/ray.ts` | three.js Raycaster로 대신 |
| `FurnitureEditor.beginMove`, `moveTo`, `rotateSelected` | `src/furniture/FurnitureEditor.ts` | 드래그 이동·회전 안 됨 |
| `fitShadowCamera` | `src/lighting/shadowFit.ts` | 그림자 범위 고정값 사용 |
| `installGLResourceTracker` | `src/perf/GLResourceTracker.ts` | HUD·실험의 GL 객체 수 없음 |

진행 상황은 HUD의 "본인 함수 n/11"과 설정 > 실험 > 자체 점검에서 볼 수 있다.

## 기술 스택

- three.js r187, TypeScript, Vite, lil-gui
- GitHub Actions → GitHub Pages
- 에셋 준비: glTF-Transform `copy`로 glTF를 GLB 한 파일로 묶음(압축은 하지 않음)

## 로컬 실행

Node.js 26 LTS 기준.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # 타입 검사 + 빌드 → dist/
npm run preview    # 빌드 결과 확인
```

## AI 도구 사용과 검증

AI 코딩 도구로 초안을 만들었다. 직접 확인하고 고친 내용은 [VERIFICATION.md](VERIFICATION.md)에 기록한다.

## 에셋 출처

모든 에셋은 [Poly Haven](https://polyhaven.com)의 CC0 자산이다. CC0라 표기 의무는 없지만 작성자를 밝힌다.

| 파일 | 원본 | 작성자 | 라이선스 | 변경 사항 |
| --- | --- | --- | --- | --- |
| `public/pano/small_empty_house_{4k,2k}.jpg`, `_1k.hdr` | [Small Empty House](https://polyhaven.com/a/small_empty_house) | Poly Haven | CC0 | 톤매핑 JPG(8192×4096)를 4096·2048 폭으로 축소, HDR은 1k 원본 |
| `public/pano/small_empty_room_1_{4k,2k}.jpg`, `_1k.hdr` | [Small Empty Room 1](https://polyhaven.com/a/small_empty_room_1) | Poly Haven | CC0 | 같음 |
| `public/models/sofa_02.glb` | [Sofa 02](https://polyhaven.com/a/sofa_02) | Kirill Sannikov | CC0 | 1k glTF를 GLB 한 파일로 묶음(glTF-Transform `copy`) |
| `public/models/modern_arm_chair_01.glb` | [Modern Arm Chair 01](https://polyhaven.com/a/modern_arm_chair_01) | Vibrant Nordic | CC0 | 같음 |
| `public/models/wooden_table_02.glb` | [Wooden Table 02](https://polyhaven.com/a/wooden_table_02) | Serhii Khromov | CC0 | 같음 |
| `public/models/steel_frame_shelves_01.glb` | [Steel Frame Shelves 01](https://polyhaven.com/a/steel_frame_shelves_01) | James Ray Cock | CC0 | 같음. 파일 안 크기가 실제(높이 2.14 m)의 10배라 불러올 때 배율 0.1로 맞춤(`FurnitureLibrary.ts`) |

라이브러리: [three.js](https://threejs.org) (MIT), [lil-gui](https://lil-gui.georgealways.com) (MIT).
