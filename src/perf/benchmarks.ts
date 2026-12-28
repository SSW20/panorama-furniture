import { Vector3, type WebGLRenderer, type Scene, type PerspectiveCamera } from 'three';
import type { FurnitureLibrary, GlbKind } from '../furniture/FurnitureLibrary';
import { GLB_FURNITURE } from '../furniture/FurnitureLibrary';
import type { FurnitureEditor } from '../furniture/FurnitureEditor';
import { Bookshelf, BOOKSHELF_LIMITS, type BuildMode } from '../furniture/procedural/Bookshelf';
import type { PanoramaView, PanoramaId } from '../panorama/PanoramaView';
import { PANORAMAS } from '../panorama/PanoramaView';
import type { GLResourceTracker, GLResourceSnapshot } from './GLResourceTracker';

// 반복 생성·삭제 실험. 반복 사이마다 실제로 그려서(텍스처·버퍼가 GPU에 올라가게) 전후 값을 비교한다.
//
// "누수 대조군"(leak = true)은 일부러 해제를 빼고 같은 실험을 돌린다. 대조군에서 숫자가 늘어나야
// 이 실험이 누수를 잡아낼 수 있다는 뜻이고, 그때 정상 실행에서 숫자가 그대로면 해제가 맞다는 근거가 된다.
// 대조군이 남긴 리소스는 페이지를 새로 고칠 때까지 남는다.

export interface BenchContext {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  library: FurnitureLibrary;
  editor: FurnitureEditor;
  pano: PanoramaView;
  tracker: GLResourceTracker | null;
  bookshelfMode: BuildMode;
}

interface Sample {
  geometries: number;
  textures: number;
  programs: number;
  gl: GLResourceSnapshot | null;
}

function sample(ctx: BenchContext): Sample {
  const m = ctx.renderer.info.memory;
  return {
    geometries: m.geometries,
    textures: m.textures,
    programs: ctx.renderer.info.programs?.length ?? 0,
    gl: ctx.tracker ? ctx.tracker.snapshot() : null,
  };
}

function render(ctx: BenchContext): void {
  ctx.renderer.render(ctx.scene, ctx.camera);
}

const yieldUi = () => new Promise<void>((r) => setTimeout(r, 0));

function report(title: string, n: number, leak: boolean, before: Sample, after: Sample, ms: number, note = ''): string {
  const row = (name: string, a: number, b: number) => `  ${name.padEnd(14)} ${String(a).padStart(8)} → ${String(b).padEnd(8)} (${b - a >= 0 ? '+' : ''}${b - a})`;
  const lines = [
    `[${title}] ${n}회${leak ? '  ※ 누수 대조군(해제 생략)' : ''}  ${(ms / 1000).toFixed(2)} s`,
    '  three.js info  전 → 후',
    row('geometries', before.geometries, after.geometries),
    row('textures', before.textures, after.textures),
    row('programs', before.programs, after.programs),
  ];
  if (before.gl && after.gl) {
    lines.push('  GL 추적기(본인)');
    for (const k of Object.keys(before.gl) as Array<keyof GLResourceSnapshot>) {
      lines.push(row(k, before.gl[k], after.gl[k]));
    }
  } else {
    lines.push('  GL 추적기: 미구현 (installGLResourceTracker)');
  }
  if (note) lines.push(`  ${note}`);
  return lines.join('\n');
}

/** GLB 템플릿 불러오기 → 놓기 → 그리기 → 지우기 → 템플릿 해제를 n번. 장면에 놓인 종류는 건너뛴다. */
export async function benchGlbLoadUnload(ctx: BenchContext, n: number, leak: boolean): Promise<string> {
  const inUse = new Set(ctx.editor.items.map((it) => it.kind));
  const kinds = GLB_FURNITURE.map((f) => f.kind).filter((k) => !inUse.has(k)) as GlbKind[];
  if (kinds.length === 0) return '[GLB 불러오기·해제] 건너뜀: 모든 종류가 장면에 놓여 있다(템플릿을 해제하면 놓인 가구가 깨진다)';
  // 지금 캐시된 템플릿 중 실험할 종류는 먼저 해제해 출발점을 맞춘다.
  for (const k of kinds) await ctx.library.unload(k);
  render(ctx);
  ctx.library.leakControl = leak;
  const before = sample(ctx);
  const t0 = performance.now();
  try {
    for (let i = 0; i < n; i++) {
      const kind = kinds[i % kinds.length];
      const root = await ctx.library.instantiate(kind);
      const item = ctx.editor.add(kind, kind, root, new Vector3(0, 0, -3), ctx.camera.position);
      render(ctx);
      ctx.editor.remove(item);
      await ctx.library.unload(kind);
      render(ctx);
      if (i % 5 === 4) await yieldUi();
    }
  } finally {
    ctx.library.leakControl = false;
  }
  const after = sample(ctx);
  return report('GLB 불러오기·해제', n, leak, before, after, performance.now() - t0, `종류: ${kinds.join(', ')} (파일 바이트는 캐시, 파싱·업로드는 매번)`);
}

/** 책장 하나의 매개변수를 무작위로 n번 바꾼다(바꿀 때마다 geometry·material 재생성). */
export async function benchBookshelfChurn(ctx: BenchContext, n: number, leak: boolean): Promise<string> {
  const shelf = new Bookshelf(undefined, ctx.bookshelfMode);
  const item = ctx.editor.add('bookshelf', '책장(실험)', shelf, new Vector3(0.8, 0, -2.5), ctx.camera.position, () => shelf.dispose());
  render(ctx);
  const before = sample(ctx);
  shelf.leakControl = leak;
  const t0 = performance.now();
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const lerp = ([a, b]: readonly [number, number]) => a + (b - a) * rand();
  for (let i = 0; i < n; i++) {
    shelf.set({
      width: lerp(BOOKSHELF_LIMITS.width),
      height: lerp(BOOKSHELF_LIMITS.height),
      depth: lerp(BOOKSHELF_LIMITS.depth),
      shelves: Math.round(lerp(BOOKSHELF_LIMITS.shelves)),
      thickness: lerp(BOOKSHELF_LIMITS.thickness),
    });
    render(ctx);
    if (i % 10 === 9) await yieldUi();
  }
  const after = sample(ctx);
  shelf.leakControl = false;
  ctx.editor.remove(item);
  render(ctx);
  return report(`책장 매개변수 변경 (${ctx.bookshelfMode})`, n, leak, before, after, performance.now() - t0, '책장 1개를 놓은 상태에서 전후 비교(그 1개의 리소스는 양쪽에 다 있음)');
}

/** 책장 놓기 → 그리기 → 지우기를 n번. */
export async function benchPlaceDelete(ctx: BenchContext, n: number, leak: boolean): Promise<string> {
  render(ctx);
  const before = sample(ctx);
  const t0 = performance.now();
  for (let i = 0; i < n; i++) {
    const shelf = new Bookshelf(undefined, ctx.bookshelfMode);
    shelf.leakControl = leak;
    const item = ctx.editor.add('bookshelf', '책장(실험)', shelf, new Vector3(-0.8, 0, -2.5), ctx.camera.position, () => shelf.dispose());
    render(ctx);
    ctx.editor.remove(item);
    if (i % 10 === 9) await yieldUi();
  }
  render(ctx);
  const after = sample(ctx);
  return report(`책장 놓기·지우기 (${ctx.bookshelfMode})`, n, leak, before, after, performance.now() - t0);
}

/** 파노라마를 n번 번갈아 바꾼다(배경 텍스처 + PMREM 렌더 타깃 교체). */
export async function benchPanoramaSwap(ctx: BenchContext, n: number, leak: boolean): Promise<string> {
  const start = ctx.pano.current;
  render(ctx);
  const before = sample(ctx);
  ctx.pano.leakControl = leak;
  const t0 = performance.now();
  try {
    for (let i = 0; i < n; i++) {
      const id: PanoramaId = PANORAMAS[(PANORAMAS.findIndex((p) => p.id === ctx.pano.current) + 1) % PANORAMAS.length].id;
      await ctx.pano.load(id);
      render(ctx);
    }
    // 짝수 번이면 처음 사진으로 돌아와 있다. 홀수면 한 번 더 바꿔 원래대로.
    if (start && ctx.pano.current !== start) {
      await ctx.pano.load(start);
      render(ctx);
    }
  } finally {
    ctx.pano.leakControl = false;
  }
  const after = sample(ctx);
  return report('파노라마 교체', n, leak, before, after, performance.now() - t0, '네트워크 시간 포함(브라우저 캐시). 시간보다 전후 개수를 볼 것');
}
