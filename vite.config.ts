import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages는 https://<user>.github.io/<repo>/ 아래에서 서비스된다.
  // 상대 경로('./')로 빌드하면 저장소 이름과 무관하게 asset 경로가 맞는다.
  // 런타임에 불러오는 파일(HDRI, glTF)은 import.meta.env.BASE_URL을 앞에 붙여 쓴다.
  base: './',
});
