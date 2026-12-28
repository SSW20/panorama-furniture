import {
  EquirectangularReflectionMapping,
  PMREMGenerator,
  SRGBColorSpace,
  TextureLoader,
  type Scene,
  type Texture,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { brightestUv } from '../lighting/brightest';

export const PANORAMAS = [
  { id: 'small_empty_house', label: 'Small Empty House' },
  { id: 'small_empty_room_1', label: 'Small Empty Room 1' },
] as const;
export type PanoramaId = (typeof PANORAMAS)[number]['id'];

/**
 * 파노라마 한 장 = 두 파일.
 *  - 배경: 톤매핑된 JPG(sRGB). 사람이 보는 사진 그대로. 4096 또는 2048 폭.
 *  - 조명: 1k HDR(선형). PMREM으로 바꿔 scene.environment(IBL)로 쓴다.
 *
 * 배경 JPG는 sRGB라 renderer의 톤매핑이 적용되지 않는다(WebGLBackground가 sRGB 배경은
 * toneMapped = false로 그린다). 이미 톤매핑된 사진을 또 톤매핑하지 않기 위해서다.
 *
 * 리소스 소유: 배경 텍스처와 PMREM 렌더 타깃은 이 클래스가 소유하고, 교체할 때 이전 것을 해제한다.
 *
 * 숨은 GPU 리소스: r187은 equirect 배경을 그대로 그리지 않고 WebGLEnvironments가 처음 그릴 때
 * 큐브 렌더 타깃(한 면 = 사진 높이, 4K 사진이면 2048²×6면)으로 바꿔 캐시한다. 이 큐브맵은
 * 배경 텍스처의 dispose 이벤트에 묶여 있어서, 배경 텍스처를 dispose하면 같이 해제된다.
 * (파노라마 교체 실험의 누수 대조군에서 교체 1회당 텍스처가 3개(사진·큐브맵·PMREM)씩 느는 이유)
 */
export class PanoramaView {
  current: PanoramaId | null = null;
  /** 미니맵이 그릴 2D 이미지(배경 텍스처의 원본). */
  image: CanvasImageSource | null = null;
  /** HDR에서 찾은 가장 밝은 영역(태양 후보). UV 규약은 equirect.ts와 같다. */
  brightest: { u: number; v: number; luminance: number } | null = null;
  /** true면 교체할 때 이전 리소스를 해제하지 않는다(누수 대조 실험용). */
  leakControl = false;

  private background: Texture | null = null;
  private envTarget: WebGLRenderTarget | null = null;
  private readonly pmrem: PMREMGenerator;
  private readonly textureLoader = new TextureLoader();
  private readonly hdrLoader = new HDRLoader();
  private readonly base = import.meta.env.BASE_URL;

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly scene: Scene,
  ) {
    this.pmrem = new PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();
  }

  /** 기기 최대 텍스처 크기에 맞춰 4K 또는 2K 배경을 고른다. */
  backgroundWidth(): 4096 | 2048 {
    const max = this.renderer.capabilities.maxTextureSize;
    return max >= 4096 ? 4096 : 2048;
  }

  async load(id: PanoramaId): Promise<void> {
    const k = this.backgroundWidth() === 4096 ? '4k' : '2k';
    const [bg, hdr] = await Promise.all([
      this.textureLoader.loadAsync(`${this.base}pano/${id}_${k}.jpg`),
      this.hdrLoader.loadAsync(`${this.base}pano/${id}_1k.hdr`),
    ]);

    bg.colorSpace = SRGBColorSpace; // 사진은 sRGB로 인코딩되어 있다 → 샘플링할 때 선형으로 변환
    bg.mapping = EquirectangularReflectionMapping;

    hdr.mapping = EquirectangularReflectionMapping; // HDRLoader가 선형 색공간으로 만들어 준다
    this.brightest = brightestUv(hdr); // CPU 쪽 픽셀 데이터가 있을 때(해제 전) 찾는다
    const env = this.pmrem.fromEquirectangular(hdr);
    hdr.dispose(); // PMREM으로 옮겼으니 원본 HDR은 GPU에서 내린다

    if (!this.leakControl) {
      this.background?.dispose();
      this.envTarget?.dispose();
    }
    this.background = bg;
    this.envTarget = env;
    this.scene.background = bg;
    this.scene.environment = env.texture;
    this.image = bg.image as CanvasImageSource;
    this.current = id;
  }
}
