import * as THREE from 'three';
import GUI from 'lil-gui';
import { LookControls } from './panorama/LookControls';
import { PANORAMAS, PanoramaView, type PanoramaId } from './panorama/PanoramaView';
import { dirToUv } from './panorama/equirect';
import { PointerRouter, type DragMode } from './input/PointerRouter';
import { Minimap, type MinimapDot } from './ui/Minimap';
import { PerfHud } from './perf/PerfHud';
import { toast } from './ui/toast';
import { MINE, mineDoneCount, tryMine } from './todo';

export interface AppElements {
  canvas: HTMLCanvasElement;
  hud: HTMLElement;
  minimap: HTMLElement;
  loading: HTMLElement;
}

/**
 * 앱 전체를 소유하고 생성 순서와 렌더 루프만 담당한다.
 * 기능별 로직은 각 모듈에 있고, App은 입력을 알맞은 모듈로 보낸다.
 */
export class App {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  // near 0.05m: 카메라 바로 아래 바닥(1~2m)과 10m 밖 가구를 모두 담는다. far는 실내라 100m면 충분
  readonly camera = new THREE.PerspectiveCamera(70, 1, 0.05, 100);
  readonly look: LookControls;
  readonly pano: PanoramaView;
  readonly hud: PerfHud;
  readonly minimap: Minimap;
  readonly gui = new GUI({ title: '설정' });

  /** 고해상도 폰(DPR 3)에서 픽셀 수가 9배가 되는 것을 막는다. */
  maxPixelRatio = 2;
  /** true면 바뀐 것이 있을 때만 그린다(배터리·발열 절약). */
  onDemand = false;

  private needsRender = true;
  private readonly bufferSize = new THREE.Vector2();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpUv = new THREE.Vector2();

  constructor(private readonly el: AppElements) {
    this.renderer = new THREE.WebGLRenderer({ canvas: el.canvas, antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;

    this.camera.position.set(0, 1.5, 0);
    this.look = new LookControls(this.camera);
    this.pano = new PanoramaView(this.renderer, this.scene);
    this.hud = new PerfHud(el.hud);
    this.minimap = new Minimap(el.minimap);
    this.minimap.onPick = (u, v) => this.onMinimapPick(u, v);

    new PointerRouter(el.canvas, {
      onTap: () => {},
      onDragStart: () => 'look',
      onLookDrag: (dx, dy) => this.lookDrag(dx, dy),
      onMoveDrag: () => {},
      onDragEnd: (_mode: DragMode) => {},
      onZoom: (scale) => this.zoom(scale),
    });

    this.setupHud();
    this.setupGui();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(el.canvas);
  }

  async start(): Promise<void> {
    await this.loadPanorama('small_empty_house');
    this.el.loading.classList.add('hidden');
    this.renderer.setAnimationLoop(this.frame);
  }

  requestRender(): void {
    this.needsRender = true;
  }

  // --- 입력 -----------------------------------------------------------------

  private lookDrag(dx: number, dy: number): void {
    const r = tryMine('LookControls.rotateBy', () => this.look.rotateBy(dx, dy));
    if (!r.ok) toast('둘러보기: LookControls.rotateBy가 아직 비어 있다 (본인 TODO)', { once: true });
  }

  private zoom(scale: number): void {
    const r = tryMine('LookControls.zoomBy', () => this.look.zoomBy(scale));
    if (!r.ok) toast('확대: LookControls.zoomBy가 아직 비어 있다 (본인 TODO)', { once: true });
  }

  private onMinimapPick(_u: number, _v: number): void {
    toast('미니맵 클릭은 5단계(태양 방향)에서 연결한다');
  }

  // --- 파노라마 ---------------------------------------------------------------

  private async loadPanorama(id: PanoramaId): Promise<void> {
    this.el.loading.textContent = `${id} 불러오는 중…`;
    this.el.loading.classList.remove('hidden');
    await this.pano.load(id);
    if (this.pano.image) this.minimap.setImage(this.pano.image);
    this.el.loading.classList.add('hidden');
    this.requestRender();
  }

  // --- 루프 -----------------------------------------------------------------

  private frame = (time: number): void => {
    if (this.look.changed) {
      this.look.changed = false;
      this.needsRender = true;
    }

    let cpuMs: number | null = null;
    if (!this.onDemand || this.needsRender) {
      const t0 = performance.now();
      this.renderer.render(this.scene, this.camera);
      cpuMs = performance.now() - t0;
      this.needsRender = false;
    }

    this.updateMinimap();
    this.hud.tick(time, cpuMs);
  };

  private updateMinimap(): void {
    const dots: MinimapDot[] = [];
    this.camera.getWorldDirection(this.tmpDir);
    const view = tryMine('dirToUv', () => dirToUv(this.tmpDir, this.tmpUv));
    if (view.ok) dots.push({ u: view.value.x, v: view.value.y, color: '#ffffff' });
    this.minimap.draw(dots);
  }

  // --- 크기 -----------------------------------------------------------------
  // 캔버스의 CSS 크기는 style.css가 정하고, 여기서는 drawing buffer 크기와 투영 행렬만 맞춘다.
  // (OpenGL: 백버퍼 크기 변경 + glViewport + 투영 행렬 재계산)

  resize(): void {
    const canvas = this.el.canvas;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.maxPixelRatio));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.getDrawingBufferSize(this.bufferSize);
    this.requestRender();
  }

  // --- HUD·패널 ---------------------------------------------------------------

  private setupHud(): void {
    const gl = this.renderer.getContext();
    const maxTex = this.renderer.capabilities.maxTextureSize;
    this.hud.addLine(() => `three.js r${THREE.REVISION}  ${this.hud.fps.toFixed(0)} fps`);
    this.hud.addLine(() => `frame ${this.hud.frameMs.toFixed(1)} ms  cpu ${this.hud.cpuMs.toFixed(2)} ms`);
    this.hud.addLine(
      () =>
        `DPR ${+this.renderer.getPixelRatio().toFixed(2)} (device ${+window.devicePixelRatio.toFixed(2)})  ` +
        `buffer ${this.bufferSize.x}×${this.bufferSize.y}`,
    );
    this.hud.addLine(() => `max texture ${maxTex}  pano ${this.pano.backgroundWidth()}px  ${gl.getParameter(gl.VERSION)}`);
    this.hud.addLine(() => `본인 함수 ${mineDoneCount()}/${MINE.length} 구현`);
  }

  private setupGui(): void {
    const state = { panorama: 'small_empty_house' as PanoramaId };
    const f = this.gui.addFolder('파노라마');
    f.add(state, 'panorama', Object.fromEntries(PANORAMAS.map((p) => [p.label, p.id])))
      .name('사진')
      .onChange((id: PanoramaId) => void this.loadPanorama(id));

    const r = this.gui.addFolder('렌더링');
    r.add(this, 'maxPixelRatio', [1, 1.5, 2, 3]).name('DPR 상한').onChange(() => this.resize());
    r.add(this, 'onDemand').name('바뀔 때만 그리기');

    if (window.innerWidth < 700) this.gui.close();
  }
}
