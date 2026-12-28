import { MathUtils, Plane, Ray, Vector2, Vector3, type PerspectiveCamera } from 'three';
import { intersectRayPlane, screenToRay } from '../geometry/ray';
import { dirToUv, uvToDir } from '../panorama/equirect';
import { MINE, mineStatus, tryMine } from '../todo';

// 본인 작성 함수를 three.js 기준 구현과 수치로 비교한다.
// 결과는 글자로 돌려주고, 앱이 결과 패널에 띄운다. 난수는 시드를 고정해 매번 같은 점을 쓴다.

function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const N = 1000;
const fmt = (x: number) => (Number.isFinite(x) ? x.toExponential(2) : String(x));

export interface SelfCheckContext {
  camera: PerspectiveCamera;
  canvas: HTMLCanvasElement;
  floor: Plane;
  /** three.js 방식 레이(Raycaster.setFromCamera). */
  threeRay(clientX: number, clientY: number): Ray;
}

export function runSelfCheck(ctx: SelfCheckContext): string {
  const out: string[] = [];
  out.push(`시각 ${new Date().toLocaleString()}  화면 ${ctx.canvas.clientWidth}×${ctx.canvas.clientHeight}`);
  out.push('');
  checkScreenToRay(ctx, out);
  out.push('');
  checkRayPlane(ctx, out);
  out.push('');
  checkEquirect(out);
  out.push('');
  out.push('본인 함수 현황');
  for (const fn of MINE) {
    const s = mineStatus(fn);
    out.push(`  ${s === 'done' ? '■ 구현' : s === 'todo' ? '□ TODO' : '· 아직 안 불림'}  ${fn}`);
  }
  return out.join('\n');
}

function checkScreenToRay(ctx: SelfCheckContext, out: string[]): void {
  out.push(`[screenToRay] 화면 무작위 ${N}점, three.js Raycaster.setFromCamera와 비교`);
  const rand = mulberry32(1);
  const rect = ctx.canvas.getBoundingClientRect();
  ctx.camera.updateMatrixWorld();
  const mine = new Ray();
  let maxAngleDeg = 0;
  let maxOriginDist = 0;
  let worst = { x: 0, y: 0 };
  for (let i = 0; i < N; i++) {
    const x = rect.left + rand() * rect.width;
    const y = rect.top + rand() * rect.height;
    const ref = ctx.threeRay(x, y).clone();
    const r = tryMine('screenToRay', () => screenToRay(x, y, rect, ctx.camera, mine));
    if (!r.ok) {
      out.push('  미구현 (TODO 본인)');
      return;
    }
    const angle = MathUtils.radToDeg(ref.direction.angleTo(r.value.direction));
    // three.js 레이의 원점은 카메라 위치다. 내 구현이 near 평면 위 점을 원점으로 써도 같은 직선이면 맞다.
    const originOffLine = ref.distanceToPoint(r.value.origin);
    if (angle > maxAngleDeg) {
      maxAngleDeg = angle;
      worst = { x: x - rect.left, y: y - rect.top };
    }
    maxOriginDist = Math.max(maxOriginDist, originOffLine);
  }
  out.push(`  방향 최대 각도 차이 ${maxAngleDeg.toFixed(6)}°  (가장 큰 곳: 캔버스 ${worst.x.toFixed(0)}, ${worst.y.toFixed(0)} px)`);
  out.push(`  원점이 기준 레이 직선에서 벗어난 최대 거리 ${fmt(maxOriginDist)} m`);
  out.push(`  판정: ${maxAngleDeg < 0.01 && maxOriginDist < 1e-4 ? '일치' : '차이 있음 → 부호·행렬 순서 확인'}`);
}

function checkRayPlane(ctx: SelfCheckContext, out: string[]): void {
  out.push(`[intersectRayPlane] 같은 레이 ${N}개로 Ray.intersectPlane과 비교 + 경계 케이스`);
  const rand = mulberry32(2);
  const rect = ctx.canvas.getBoundingClientRect();
  const a = new Vector3();
  const b = new Vector3();
  let maxDiff = 0;
  let mismatch = 0;
  let hits = 0;
  for (let i = 0; i < N; i++) {
    const ray = ctx.threeRay(rect.left + rand() * rect.width, rect.top + rand() * rect.height).clone();
    const ref = ray.intersectPlane(ctx.floor, a);
    const r = tryMine('intersectRayPlane', () => intersectRayPlane(ray, ctx.floor, b));
    if (!r.ok) {
      out.push('  미구현 (TODO 본인)');
      return;
    }
    if (!!ref !== !!r.value) mismatch++;
    else if (ref && r.value) {
      hits++;
      maxDiff = Math.max(maxDiff, ref.distanceTo(r.value));
    }
  }
  out.push(`  교차 ${hits}개에서 위치 최대 차이 ${fmt(maxDiff)} m, 교차 여부가 다른 경우 ${mismatch}개`);

  const cases: Array<[string, Ray, Plane]> = [
    ['평행(레이가 수평)', new Ray(new Vector3(0, 1.5, 0), new Vector3(1, 0, 0)), ctx.floor],
    ['평면이 뒤쪽(위를 봄)', new Ray(new Vector3(0, 1.5, 0), new Vector3(0, 1, 0)), ctx.floor],
    ['바로 아래', new Ray(new Vector3(0, 1.5, 0), new Vector3(0, -1, 0)), ctx.floor],
    ['시작점이 평면 위, 평행', new Ray(new Vector3(0, 0, 0), new Vector3(0, 0, -1)), ctx.floor],
    ['기운 평면', new Ray(new Vector3(0, 1, 0), new Vector3(0.5, -1, 0.2).normalize()), new Plane(new Vector3(0.3, 1, 0.1).normalize(), -0.2)],
  ];
  for (const [name, ray, plane] of cases) {
    const ref = ray.intersectPlane(plane, new Vector3());
    const r = tryMine('intersectRayPlane', () => intersectRayPlane(ray, plane, new Vector3()));
    const mine = r.ok ? r.value : undefined;
    const show = (v: Vector3 | null | undefined) => (v ? `(${v.x.toFixed(3)}, ${v.y.toFixed(3)}, ${v.z.toFixed(3)})` : String(v));
    const same = (ref === null && mine === null) || (!!ref && !!mine && ref.distanceTo(mine) < 1e-6);
    out.push(`  ${same ? '같음' : '다름'}  ${name}: three ${show(ref)} / 내 구현 ${show(mine)}`);
  }
  out.push('  (시작점이 평면 위인 평행 레이는 three.js가 시작점을 돌려준다. 다르게 정했다면 이유를 기록)');
}

function checkEquirect(out: string[]): void {
  out.push(`[equirect] 무작위 방향 ${N}개: dirToUv → uvToDir 왕복`);
  const rand = mulberry32(3);
  const d = new Vector3();
  const back = new Vector3();
  const uv = new Vector2();
  let maxAngle = 0;
  let outOfRange = 0;
  let maxLenErr = 0;
  for (let i = 0; i < N; i++) {
    // 구 위에 고르게: z를 균등, 경도를 균등
    const z = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const s = Math.sqrt(1 - z * z);
    d.set(s * Math.cos(phi), z, s * Math.sin(phi));
    const r1 = tryMine('dirToUv', () => dirToUv(d, uv));
    if (!r1.ok) {
      out.push('  dirToUv 미구현 (TODO 본인)');
      return;
    }
    if (uv.x < 0 || uv.x > 1 || uv.y < 0 || uv.y > 1) outOfRange++;
    const r2 = tryMine('uvToDir', () => uvToDir(uv.x, uv.y, back));
    if (!r2.ok) {
      out.push('  uvToDir 미구현 (TODO 본인)');
      return;
    }
    maxAngle = Math.max(maxAngle, d.angleTo(back));
    maxLenErr = Math.max(maxLenErr, Math.abs(back.length() - 1));
  }
  out.push(`  왕복 최대 각도 오차 ${MathUtils.radToDeg(maxAngle).toFixed(6)}°, 길이 오차 ${fmt(maxLenErr)}, UV 범위 밖 ${outOfRange}개`);
  const up = new Vector2();
  const down = new Vector2();
  tryMine('dirToUv', () => dirToUv(new Vector3(0, 1, 0), up));
  tryMine('dirToUv', () => dirToUv(new Vector3(0, -1, 0), down));
  out.push(`  위(0,1,0) → v=${up.y.toFixed(3)} (1이어야 함), 아래 → v=${down.y.toFixed(3)} (0이어야 함)`);
  out.push('  왕복이 맞아도 three.js 배경과 규약이 다를 수 있다 → 미니맵의 흰 점이 화면 중앙 물체 위에 있는지 눈으로 확인');
}
