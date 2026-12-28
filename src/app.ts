import * as THREE from 'three';
import GUI from 'lil-gui';
import { LookControls } from './panorama/LookControls';
import { PANORAMAS, PanoramaView, type PanoramaId } from './panorama/PanoramaView';
import { dirToUv, uvToDir } from './panorama/equirect';
import { PointerRouter, type DragMode } from './input/PointerRouter';
import { Minimap, type MinimapDot } from './ui/Minimap';
import { PerfHud } from './perf/PerfHud';
import { toast } from './ui/toast';
import { MINE, mineDoneCount, tryMine } from './todo';
import { FloorPicker, type RayImpl } from './geometry/FloorPicker';
import { runSelfCheck } from './perf/selfCheck';
import { showResults } from './ui/results';
import { FurnitureLibrary, GLB_FURNITURE, type GlbKind } from './furniture/FurnitureLibrary';
import { FurnitureEditor, ROTATE_STEP, type PlacedItem } from './furniture/FurnitureEditor';
import { Tray } from './ui/tray';
import { Lighting } from './lighting/Lighting';
import { fitShadowCamera } from './lighting/shadowFit';
import type { Controller } from 'lil-gui';
import { installGLResourceTracker, type GLResourceTracker } from './perf/GLResourceTracker';
import { GpuTimer } from './perf/GpuTimer';
import { Bookshelf, BOOKSHELF_LIMITS, DEFAULT_BOOKSHELF, type BookshelfParams, type BuildMode } from './furniture/procedural/Bookshelf';
import { MeasureTool } from './measure/MeasureTool';
import {
  benchBookshelfChurn,
  benchGlbLoadUnload,
  benchPanoramaSwap,
  benchPlaceDelete,
  type BenchContext,
} from './perf/benchmarks';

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
  readonly picker: FloorPicker;
  readonly library = new FurnitureLibrary();
  readonly editor = new FurnitureEditor();
  readonly tray: Tray;
  readonly lighting: Lighting;
  readonly gl: WebGL2RenderingContext;
  /** 본인 GL 리소스 추적기. 미구현이면 null. */
  readonly tracker: GLResourceTracker | null;
  readonly gpuTimer: GpuTimer;
  readonly measure: MeasureTool;
  // 좁은 화면에서는 왼쪽 위 미니맵(150px)과 겹치지 않게 패널 폭을 줄인다
  readonly gui = new GUI({ title: '설정', width: window.innerWidth < 700 ? Math.max(180, window.innerWidth - 180) : 280 });

  /** 보정에 쓸 실제 길이(m). 예: 문 폭, 타일 한 변. */
  knownLength = 0.8;
  private heightUi = { height: 1.5 };
  private heightController: Controller | null = null;

  /** 그림자 카메라 범위를 가구에 맞춰 자동으로 정한다(fitShadowCamera, 본인 TODO). */
  autoFitShadow = false;
  /** 가구가 자기 그림자를 받는다. 켜면 bias가 작을 때 줄무늬(shadow acne)가 생긴다. */
  selfShadow = false;
  private sunUi = { azimuth: 0, elevation: 0 };
  /** 새로 놓을 책장의 값이자, 책장을 고르면 그 책장의 값. */
  private shelfUi: BookshelfParams & { mode: BuildMode } = { ...DEFAULT_BOOKSHELF, mode: 'shared' };
  private shelfControllers: Controller[] = [];
  /** true면 실험에서 해제를 생략한다(누수 대조군). */
  benchLeak = false;
  private benchLog: string[] = [];
  private benchBusy = false;
  private sunControllers: Controller[] = [];

  /** 바닥에서 카메라까지 높이(m). 모든 바닥 거리가 이 값에 비례한다. */
  cameraHeight = 1.5;
  /** 마지막으로 누른 바닥 위치 표시. */
  private readonly floorMarker: THREE.Mesh;

  /** 고해상도 폰(DPR 3)에서 픽셀 수가 9배가 되는 것을 막는다. */
  maxPixelRatio = 2;
  /** true면 바뀐 것이 있을 때만 그린다(배터리·발열 절약). */
  onDemand = false;

  private needsRender = true;
  private readonly bufferSize = new THREE.Vector2();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpUv = new THREE.Vector2();
  private readonly tmpUv2 = new THREE.Vector2();

  constructor(private readonly el: AppElements) {
    // 컨텍스트를 직접 만들어 추적기를 먼저 설치한 뒤 렌더러에 넘긴다.
    // (three.js가 생성자 안에서 만드는 GL 객체까지 세려고. 컨텍스트 속성은 three.js 기본값 + antialias)
    const gl = el.canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      depth: true,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'default',
    });
    if (!gl) throw new Error('WebGL2를 쓸 수 없는 브라우저다');
    this.gl = gl;
    const t = tryMine('installGLResourceTracker', () => installGLResourceTracker(gl));
    this.tracker = t.ok ? t.value : null;
    this.gpuTimer = new GpuTimer(gl);
    this.renderer = new THREE.WebGLRenderer({ canvas: el.canvas, context: gl, antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;

    this.camera.position.set(0, this.cameraHeight, 0);
    this.look = new LookControls(this.camera);
    this.pano = new PanoramaView(this.renderer, this.scene);
    this.hud = new PerfHud(el.hud);
    this.minimap = new Minimap(el.minimap);
    this.minimap.onPick = (u, v) => this.onMinimapPick(u, v);
    this.picker = new FloorPicker(this.camera, el.canvas);

    // 바닥 표시: 납작한 고리. 바닥(y = 0)과 겹쳐 깜빡이지 않게 1mm 띄운다.
    this.floorMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.06, 0.09, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }),
    );
    this.floorMarker.position.y = 0.001;
    this.floorMarker.visible = false;
    this.scene.add(this.floorMarker);

    this.lighting = new Lighting(this.renderer, this.scene);
    this.scene.add(this.editor.group);
    this.editor.onChange = () => this.onFurnitureChanged();
    this.measure = new MeasureTool(document.body);
    this.scene.add(this.measure.group);
    this.tray = new Tray(
      [...GLB_FURNITURE.map((f) => ({ id: f.kind as string, label: f.label as string })), { id: 'bookshelf', label: '책장' }, { id: 'measure', label: '거리' }],
      {
        onArm: (id) => {
          if (id === 'measure') toast('바닥에서 시작점과 끝점을 차례로 누른다');
          else if (id) toast('바닥을 누르면 그 자리에 놓는다');
        },
        onRotate: (dir) => this.rotateSelected(dir),
        onDelete: () => this.deleteSelected(),
      },
    );

    new PointerRouter(el.canvas, {
      onTap: (x, y) => this.tap(x, y),
      onDragStart: (x, y) => this.dragStart(x, y),
      onLookDrag: (dx, dy) => this.lookDrag(dx, dy),
      onMoveDrag: (x, y) => this.moveDrag(x, y),
      onDragEnd: (mode: DragMode) => this.dragEnd(mode),
      onZoom: (scale) => this.zoom(scale),
    });
    window.addEventListener('keydown', this.onKey);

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

  private readonly tmpHit = new THREE.Vector3();

  /**
   * 탭 처리 순서
   *  1. 트레이에서 가구를 골라 둔 상태면 → 바닥에 놓는다.
   *  2. 가구를 눌렀으면 → 선택.
   *  3. 바닥을 눌렀으면 → 선택 해제, 바닥 표시.
   */
  private tap(clientX: number, clientY: number): void {
    if (this.tray.armed === 'measure') {
      this.measureTap(clientX, clientY);
      return;
    }
    if (this.tray.armed) {
      void this.placeArmed(clientX, clientY);
      return;
    }
    const item = this.itemAt(clientX, clientY);
    if (item) {
      this.select(item);
      return;
    }
    this.select(null);
    const p = this.picker.floorPoint(clientX, clientY, this.tmpHit);
    if (!p) {
      toast('바닥이 아니다(수평선 위이거나 너무 멀다)');
      return;
    }
    this.floorMarker.position.set(p.x, 0.001, p.z);
    this.floorMarker.visible = true;
    const d = Math.hypot(p.x - this.camera.position.x, p.z - this.camera.position.z);
    toast(`바닥 (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) m · 카메라에서 수평 ${d.toFixed(2)} m`);
    this.requestRender();
  }

  private measureTap(clientX: number, clientY: number): void {
    const p = this.picker.floorPoint(clientX, clientY, new THREE.Vector3());
    if (!p) {
      toast('바닥이 아니다(수평선 위이거나 너무 멀다)');
      return;
    }
    // 1px 민감도: 옆·아래 픽셀의 바닥 점이 얼마나 떨어져 있나
    let s = 0;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const q = this.picker.floorPoint(clientX + dx, clientY + dy, new THREE.Vector3());
      if (q) s = Math.max(s, q.distanceTo(p));
    }
    this.measure.addPoint(p, s);
    this.requestRender();
  }

  /**
   * 마지막 측정이 실제로 knownLength라고 보고 카메라 높이를 고친다.
   * 거리 ∝ h 이므로 h_new = h × (실제 / 잰 값).
   */
  private calibrateHeight(): void {
    const d = this.measure.distance();
    if (d === null || d < 1e-3) {
      toast('먼저 거리를 잰다(거리 재기 → 두 점)');
      return;
    }
    const raw = this.cameraHeight * (this.knownLength / d);
    const h = Math.min(3, Math.max(0.5, raw));
    const before = this.cameraHeight;
    this.setCameraHeight(h);
    toast(
      `카메라 높이 ${before.toFixed(3)} → ${h.toFixed(3)} m` + (h !== raw ? ` (계산값 ${raw.toFixed(3)} m는 범위 0.5~3 m 밖이라 자름)` : ''),
      { ms: 4000 },
    );
  }

  private itemAt(clientX: number, clientY: number): PlacedItem | null {
    const hits = this.picker.pick(clientX, clientY, this.editor.pickables());
    return hits.length > 0 ? this.editor.itemFromObject(hits[0].object) : null;
  }

  private async placeArmed(clientX: number, clientY: number): Promise<void> {
    const armed = this.tray.armed;
    const p = this.picker.floorPoint(clientX, clientY, new THREE.Vector3());
    if (!p) {
      toast('바닥을 눌러야 놓을 수 있다');
      return;
    }
    this.tray.arm(null);
    if (armed === 'bookshelf') {
      const { mode, ...params } = this.shelfUi;
      const shelf = new Bookshelf(params, mode);
      const item = this.editor.add('bookshelf', '책장', shelf, p, this.camera.position, () => shelf.dispose());
      this.select(item);
      toast(`책장 놓음 · 판 ${shelf.partCount}개, 방식 ${mode} · 설정 > 절차적 책장에서 크기 조절`);
      return;
    }
    const kind = armed as GlbKind;
    const label = GLB_FURNITURE.find((f) => f.kind === kind)?.label ?? kind;
    toast(`${label} 불러오는 중…`);
    try {
      const root = await this.library.instantiate(kind);
      const item = this.editor.add(kind, label, root, p, this.camera.position);
      this.select(item);
      toast(`${label} 놓음 · 끌어서 이동, 버튼이나 R 키로 회전`);
    } catch (err) {
      console.error(err);
      toast(`${label} 불러오기 실패`);
    }
  }

  private select(item: PlacedItem | null): void {
    this.editor.select(item);
    this.tray.showSelection(item ? item.label : null);
    if (item && item.root instanceof Bookshelf) {
      Object.assign(this.shelfUi, item.root.params, { mode: item.root.mode });
      for (const c of this.shelfControllers) c.updateDisplay();
    }
  }

  /** 책장 패널 값이 바뀌면, 고른 것이 책장일 때 그 책장을 다시 만든다. */
  private onShelfUiChanged(): void {
    const sel = this.editor.selected;
    if (!sel || !(sel.root instanceof Bookshelf)) return;
    const { mode, ...params } = this.shelfUi;
    const warnings = sel.root.set(params, mode);
    if (warnings.length > 0) {
      toast(warnings.join(' · '));
      Object.assign(this.shelfUi, sel.root.params);
      for (const c of this.shelfControllers) c.updateDisplay();
    }
    this.editor.refreshSelection();
    this.onFurnitureChanged();
  }

  private benchContext(): BenchContext {
    return {
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      library: this.library,
      editor: this.editor,
      pano: this.pano,
      tracker: this.tracker,
      bookshelfMode: this.shelfUi.mode,
    };
  }

  private async runBench(name: string, fn: (ctx: BenchContext, leak: boolean) => Promise<string>): Promise<void> {
    if (this.benchBusy) {
      toast('실험이 진행 중이다');
      return;
    }
    this.benchBusy = true;
    toast(`${name} 실행 중…`, { ms: 60000 });
    try {
      const text = await fn(this.benchContext(), this.benchLeak);
      this.benchLog.unshift(text);
      showResults('해제 검증 실험', [`시각 ${new Date().toLocaleString()}`, ...this.benchLog].join('\n\n'));
      toast(`${name} 끝`);
    } catch (err) {
      console.error(err);
      toast(`${name} 실패: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      this.benchBusy = false;
      this.requestRender();
    }
  }

  private dragStart(clientX: number, clientY: number): DragMode {
    const item = this.itemAt(clientX, clientY);
    if (!item) return 'look';
    this.select(item);
    const p = this.picker.floorPoint(clientX, clientY, new THREE.Vector3());
    // 가구 윗부분을 잡으면 그 픽셀의 바닥 점이 가구 뒤쪽 멀리에 있다. 그래도 오프셋을 쓰면 상대 이동은 맞다.
    if (!p) return 'look';
    const r = tryMine('FurnitureEditor.beginMove', () => this.editor.beginMove(item, p));
    if (!r.ok) {
      toast('이동: FurnitureEditor.beginMove가 아직 비어 있다 (본인 TODO) → 둘러보기로 처리', { once: true });
      return 'look';
    }
    return 'move';
  }

  private moveDrag(clientX: number, clientY: number): void {
    const p = this.picker.floorPoint(clientX, clientY, this.tmpHit);
    if (!p) return; // 수평선 위로 끌면 마지막 위치에 둔다
    const r = tryMine('FurnitureEditor.moveTo', () => this.editor.moveTo(p));
    if (!r.ok) toast('이동: FurnitureEditor.moveTo가 아직 비어 있다 (본인 TODO)', { once: true });
  }

  private dragEnd(mode: DragMode): void {
    if (mode === 'move') {
      this.editor.moving = null;
      this.requestRender();
    }
  }

  private rotateSelected(dir: 1 | -1): void {
    if (!this.editor.selected) return;
    const r = tryMine('FurnitureEditor.rotateSelected', () => this.editor.rotateSelected(dir * ROTATE_STEP));
    if (!r.ok) toast('회전: FurnitureEditor.rotateSelected가 아직 비어 있다 (본인 TODO)', { once: true });
  }

  private deleteSelected(): void {
    const item = this.editor.selected;
    if (!item) return;
    this.editor.remove(item);
    this.tray.showSelection(null);
    toast(`${item.label} 삭제`);
  }

  private onKey = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (e.key === 'Delete' || e.key === 'Backspace') this.deleteSelected();
    else if (e.key === 'r' || e.key === 'R') this.rotateSelected(e.shiftKey ? 1 : -1);
    else if (e.key === 'Escape') {
      this.tray.arm(null);
      this.select(null);
    }
  };

  /**
   * 카메라 높이를 바꾼다. 바닥 위 점은 h · d.xz / (−d.y)라서 h에 정확히 비례한다.
   * 그래서 이미 놓인 것들의 xz를 같은 비율로 옮기면 사진 속 같은 픽셀에 그대로 남는다.
   */
  setCameraHeight(h: number): void {
    const ratio = h / this.cameraHeight;
    this.cameraHeight = h;
    this.camera.position.y = h;
    this.floorMarker.position.x *= ratio;
    this.floorMarker.position.z *= ratio;
    this.editor.scaleFloorPositions(ratio);
    this.measure.scale(ratio);
    this.heightUi.height = h;
    this.heightController?.updateDisplay();
    this.requestRender();
  }

  private selfCheck(): void {
    const text = runSelfCheck({
      camera: this.camera,
      canvas: this.el.canvas,
      floor: this.picker.floor,
      threeRay: (x, y) => this.picker.threeRay(x, y),
    });
    showResults('자체 점검', text);
  }

  /** 미니맵을 누른 곳을 태양 방향으로. 사진에서 태양·창이 보이는 곳을 누르면 그림자 방향이 사진과 맞는다. */
  private onMinimapPick(u: number, v: number): void {
    if (this.setSunFromUv(u, v)) toast(`태양 방향: 미니맵 (${u.toFixed(3)}, ${v.toFixed(3)})`);
  }

  private setSunFromUv(u: number, v: number): boolean {
    const r = tryMine('uvToDir', () => uvToDir(u, v, new THREE.Vector3()));
    if (!r.ok) {
      toast('uvToDir 미구현 (본인 TODO) → 설정 > 조명의 방위각·고도 슬라이더로 정할 수 있다', { once: true });
      return false;
    }
    this.lighting.setSunDirection(r.value);
    this.syncSunUi();
    this.requestRender();
    return true;
  }

  private syncSunUi(): void {
    const a = this.lighting.sunAngles();
    this.sunUi.azimuth = Math.round(a.azimuthDeg);
    this.sunUi.elevation = Math.round(a.elevationDeg);
    for (const c of this.sunControllers) c.updateDisplay();
  }

  // --- 가구·그림자 -------------------------------------------------------------

  private onFurnitureChanged(): void {
    for (const it of this.editor.items) this.applyShadowFlags(it.root);
    this.refitShadow();
    this.requestRender();
  }

  private applyShadowFlags(root: THREE.Object3D): void {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = this.selfShadow;
      }
    });
  }

  /** 자동 맞춤이 켜져 있으면 본인 fitShadowCamera로, 아니면 고정 범위로 그림자 카메라를 정한다. */
  private refitShadow(): void {
    if (this.autoFitShadow && this.editor.items.length > 0) {
      const boxes = this.editor.items.map((it) => new THREE.Box3().setFromObject(it.root));
      const r = tryMine('fitShadowCamera', () => fitShadowCamera(this.lighting.sun, boxes));
      if (!r.ok) {
        toast('fitShadowCamera 미구현 (본인 TODO) → 고정 범위 사용', { once: true });
        this.lighting.applyRange();
      }
    } else {
      this.lighting.applyRange();
    }
    this.lighting.invalidate();
  }

  // --- 파노라마 ---------------------------------------------------------------

  private async loadPanorama(id: PanoramaId): Promise<void> {
    this.el.loading.textContent = `${id} 불러오는 중…`;
    this.el.loading.classList.remove('hidden');
    await this.pano.load(id);
    if (this.pano.image) this.minimap.setImage(this.pano.image);
    // HDR에서 가장 밝은 곳을 태양 후보로. uvToDir가 아직 없으면 기본 방향을 유지한다.
    const b = this.pano.brightest;
    if (b) this.setSunFromUv(b.u, b.v);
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
      this.gpuTimer.begin();
      this.renderer.render(this.scene, this.camera);
      this.gpuTimer.end();
      cpuMs = performance.now() - t0;
      this.needsRender = false;
    }

    this.gpuTimer.poll();
    this.measure.updateLabel(this.camera, this.el.canvas);
    this.updateMinimap();
    this.hud.tick(time, cpuMs);
  };

  private updateMinimap(): void {
    const dots: MinimapDot[] = [];
    this.camera.getWorldDirection(this.tmpDir);
    const view = tryMine('dirToUv', () => dirToUv(this.tmpDir, this.tmpUv));
    if (view.ok) dots.push({ u: view.value.x, v: view.value.y, color: '#ffffff' });
    const b = this.pano.brightest;
    if (b) dots.push({ u: b.u, v: b.v, color: '#ff8a3d' }); // 밝은 곳 후보(본인 함수 없이 UV로 바로)
    const sun = tryMine('dirToUv', () => dirToUv(this.lighting.sunDir, this.tmpUv2));
    if (sun.ok) dots.push({ u: sun.value.x, v: sun.value.y, color: '#ffd54a' });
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
    const maxTex = this.renderer.capabilities.maxTextureSize;
    const info = this.renderer.info;
    this.hud.addLine(() => `three.js r${THREE.REVISION}  ${this.hud.fps.toFixed(0)} fps`);
    this.hud.addLine(() => {
      const g = this.gpuTimer.averageMs();
      const gpu = !this.gpuTimer.supported ? 'gpu 타이머 미지원' : g === null ? 'gpu …' : `gpu ${g.toFixed(2)} ms`;
      return `frame ${this.hud.frameMs.toFixed(1)} ms  cpu ${this.hud.cpuMs.toFixed(2)} ms  ${gpu}`;
    });
    this.hud.addLine(
      () =>
        `draw ${info.render.calls}  tri ${info.render.triangles}  ` +
        `geo ${info.memory.geometries} tex ${info.memory.textures} prog ${info.programs?.length ?? 0}`,
    );
    this.hud.addLine(() => {
      if (!this.tracker) return 'GL 추적: 미구현 (본인)';
      const s = this.tracker.snapshot();
      const mb = (s.bufferBytes + s.textureBytes) / (1024 * 1024);
      return (
        `GL buf ${s.buffers} tex ${s.textures} fbo ${s.framebuffers} rb ${s.renderbuffers} ` +
        `prog ${s.programs} sh ${s.shaders} vao ${s.vertexArrays}  ~${mb.toFixed(1)} MB`
      );
    });
    this.hud.addLine(
      () =>
        `DPR ${+this.renderer.getPixelRatio().toFixed(2)} (device ${+window.devicePixelRatio.toFixed(2)})  ` +
        `buffer ${this.bufferSize.x}×${this.bufferSize.y}`,
    );
    this.hud.addLine(() => `maxTex ${maxTex}  pano ${this.pano.backgroundWidth()}px`);
    this.hud.addLine(() => `본인 함수 ${mineDoneCount()}/${MINE.length} 구현`);
  }

  private setupGui(): void {
    const state = { panorama: 'small_empty_house' as PanoramaId };
    const f = this.gui.addFolder('파노라마');
    f.add(state, 'panorama', Object.fromEntries(PANORAMAS.map((p) => [p.label, p.id])))
      .name('사진')
      .onChange((id: PanoramaId) => void this.loadPanorama(id));

    this.heightUi.height = this.cameraHeight;
    this.heightController = f
      .add(this.heightUi, 'height', 0.5, 3, 0.01)
      .name('카메라 높이 (m)')
      .onChange((h: number) => this.setCameraHeight(h));

    const mf = this.gui.addFolder('측정');
    mf.add(this, 'knownLength', 0.05, 10, 0.01).name('아는 실제 길이 (m)');
    mf.add({ go: () => this.calibrateHeight() }, 'go').name('마지막 측정으로 높이 보정');
    mf.add(
      {
        go: () => {
          this.measure.clear();
          this.requestRender();
        },
      },
      'go',
    ).name('측정 지우기');
    mf.close();

    const ray = { impl: this.picker.impl as RayImpl };
    const rf = this.gui.addFolder('레이');
    rf.add(ray, 'impl', { 'three.js (기준)': 'three', '내 구현': 'mine' })
      .name('계산 방식')
      .onChange((v: RayImpl) => (this.picker.impl = v));

    this.setupLightingGui();
    this.setupShelfGui();
    this.setupBenchGui();

    const r = this.gui.addFolder('렌더링');
    r.add(this, 'maxPixelRatio', [1, 1.5, 2, 3]).name('DPR 상한').onChange(() => this.resize());
    r.add(this, 'onDemand').name('바뀔 때만 그리기');
    r.add({ show: true }, 'show')
      .name('HUD 보기')
      .onChange((v: boolean) => this.el.hud.classList.toggle('hidden', !v));

    if (window.innerWidth < 700) this.gui.close();
  }

  private setupShelfGui(): void {
    const f = this.gui.addFolder('절차적 책장');
    const on = () => this.onShelfUiChanged();
    const L = BOOKSHELF_LIMITS;
    this.shelfControllers = [
      f.add(this.shelfUi, 'width', L.width[0], L.width[1], 0.01).name('폭 (m)').onChange(on),
      f.add(this.shelfUi, 'height', L.height[0], L.height[1], 0.01).name('높이 (m)').onChange(on),
      f.add(this.shelfUi, 'depth', L.depth[0], L.depth[1], 0.01).name('깊이 (m)').onChange(on),
      f.add(this.shelfUi, 'shelves', L.shelves[0], L.shelves[1], 1).name('선반 수').onChange(on),
      f.add(this.shelfUi, 'thickness', L.thickness[0], L.thickness[1], 0.001).name('판 두께 (m)').onChange(on),
      f.addColor(this.shelfUi, 'color').name('색').onChange(on),
      f.add(this.shelfUi, 'mode', {
        '공유 단위 상자': 'shared',
        '판마다 geometry': 'perBox',
        InstancedMesh: 'instanced',
        '병합 geometry': 'merged',
      })
        .name('만드는 방식')
        .onChange(on),
    ];
    f.close();
  }

  private setupBenchGui(): void {
    const f = this.gui.addFolder('실험');
    f.add({ run: () => this.selfCheck() }, 'run').name('자체 점검 (본인 함수 비교)');
    f.add(this, 'benchLeak').name('누수 대조군 (해제 생략)');
    f.add({ run: () => void this.runBench('GLB 불러오기·해제 ×20', (c, l) => benchGlbLoadUnload(c, 20, l)) }, 'run').name('GLB 불러오기·해제 ×20');
    f.add({ run: () => void this.runBench('책장 매개변수 ×100', (c, l) => benchBookshelfChurn(c, 100, l)) }, 'run').name('책장 매개변수 변경 ×100');
    f.add({ run: () => void this.runBench('책장 놓기·지우기 ×100', (c, l) => benchPlaceDelete(c, 100, l)) }, 'run').name('책장 놓기·지우기 ×100');
    f.add({ run: () => void this.runBench('파노라마 교체 ×10', (c, l) => benchPanoramaSwap(c, 10, l)) }, 'run').name('파노라마 교체 ×10');
    f.close();
  }

  private setupLightingGui(): void {
    const L = this.lighting;
    const rerender = () => this.requestRender();
    const lf = this.gui.addFolder('조명');
    const tone = {
      mapping: this.renderer.toneMapping as THREE.ToneMapping,
    };
    lf.add(tone, 'mapping', {
      ACES: THREE.ACESFilmicToneMapping,
      AgX: THREE.AgXToneMapping,
      Neutral: THREE.NeutralToneMapping,
      '없음': THREE.NoToneMapping,
    })
      .name('톤 매핑(가구만)')
      .onChange((v: THREE.ToneMapping) => {
        this.renderer.toneMapping = v;
        rerender();
      });
    lf.add(this.renderer, 'toneMappingExposure', 0.2, 3, 0.01).name('노출').onChange(rerender);
    lf.add(this.scene, 'environmentIntensity', 0, 3, 0.01).name('환경광 세기').onChange(rerender);
    lf.add(L.sun, 'intensity', 0, 8, 0.05).name('태양 세기').onChange(rerender);
    this.syncSunUi();
    const setAngles = () => {
      L.setSunAngles(this.sunUi.azimuth, this.sunUi.elevation);
      rerender();
    };
    this.sunControllers = [
      lf.add(this.sunUi, 'azimuth', -180, 180, 1).name('태양 방위각 (°)').onChange(setAngles),
      lf.add(this.sunUi, 'elevation', 3, 89, 1).name('태양 고도 (°)').onChange(setAngles),
    ];
    lf.add(
      {
        go: () => {
          const b = this.pano.brightest;
          if (b && this.setSunFromUv(b.u, b.v)) toast(`가장 밝은 곳 (${b.u.toFixed(3)}, ${b.v.toFixed(3)}) 휘도 ${b.luminance.toFixed(1)}`);
        },
      },
      'go',
    ).name('가장 밝은 곳을 태양으로');

    const sf = this.gui.addFolder('그림자');
    sf.add({ size: L.sun.shadow.mapSize.x }, 'size', [512, 1024, 2048, 4096])
      .name('그림자 맵 크기')
      .onChange((v: number) => {
        L.setMapSize(v);
        rerender();
      });
    sf.add(L, 'range', 1, 15, 0.1)
      .name('고정 범위 ± (m)')
      .onChange(() => {
        this.refitShadow();
        rerender();
      });
    sf.add(this, 'autoFitShadow')
      .name('자동 맞춤 (본인)')
      .onChange(() => {
        this.refitShadow();
        rerender();
      });
    sf.add(L.sun.shadow, 'bias', -0.005, 0.005, 0.0001).name('bias').onChange(() => {
      L.invalidate();
      rerender();
    });
    sf.add(L.sun.shadow, 'normalBias', 0, 0.1, 0.001).name('normalBias').onChange(() => {
      L.invalidate();
      rerender();
    });
    sf.add(L.floor.material, 'opacity', 0, 1, 0.01).name('바닥 그림자 진하기').onChange(rerender);
    sf.add(this, 'selfShadow')
      .name('가구 자기 그림자')
      .onChange(() => this.onFurnitureChanged());
    sf.add(L.shadowHelper, 'visible')
      .name('그림자 카메라 보기')
      .onChange(() => {
        L.shadowHelper.update();
        rerender();
      });
    sf.close();
  }
}
