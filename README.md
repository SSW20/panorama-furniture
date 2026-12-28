# 360° Panorama Furniture Placement

360° 파노라마 사진 위에 3D 가구(glTF)를 놓아 보는 웹 데모. three.js + TypeScript.

**Live demo:** https://ssw20.github.io/panorama-furniture/

## 기능

- [ ] 360° 파노라마 배경, 마우스·터치로 둘러보기
- [ ] glTF 가구 로드, 바닥 클릭 위치에 배치(레이캐스트)
- [ ] 드래그로 이동·회전
- [ ] 파노라마 기반 환경광(PMREM) + 방향광 그림자 (투명 바닥이 그림자만 받음)
- [ ] 모바일 터치 대응, 해상도 배율 제한
- [ ] 텍스처·지오메트리 압축 (glTF-Transform) 및 전후 비교

## 기술 스택

- three.js, TypeScript, Vite
- GitHub Actions → GitHub Pages
- glTF-Transform (KTX2 / Draco 또는 Meshopt)
- Python (압축 전후 용량·로딩 시간 비교 스크립트)

## 로컬 실행

Node.js 26 LTS 기준.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # 타입 검사 + 빌드 → dist/
npm run preview    # 빌드 결과 확인
```

## AI 도구 사용과 검증

AI 코딩 도구로 초안을 만들고, 직접 확인하고 고친 내용을 [VERIFICATION.md](VERIFICATION.md)에 기록했다.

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
