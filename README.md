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

| 에셋 | 출처 | 라이선스 |
| --- | --- | --- |
| _(추가 예정)_ | | |
