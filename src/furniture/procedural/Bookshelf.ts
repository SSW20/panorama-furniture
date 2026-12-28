import {
  BoxGeometry,
  BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * 같은 책장을 네 가지 방식으로 만든다. 모양은 같고 GPU에 올라가는 방식만 다르다.
 *
 *  shared    : 단위 상자 geometry 1개를 모든 판이 공유, 판마다 Mesh(크기 = scale).  draw = 판 수, geometry 1
 *  perBox    : 판마다 크기가 다른 BoxGeometry.                                    draw = 판 수, geometry = 판 수
 *  instanced : 단위 상자 1개 + InstancedMesh(판마다 행렬).                        draw 1, geometry 1
 *  merged    : 판들을 한 geometry로 합침(mergeGeometries).                         draw 1, geometry 1, 정점 수는 perBox와 같음
 *
 * 리소스 소유: 이 책장이 만든 geometry·material은 이 책장이 소유한다(템플릿과 공유하지 않음).
 * 매개변수를 바꾸면 rebuild()가 이전 것을 해제하고 새로 만든다.
 *
 * 좌표: 원점 = 바닥면 중심, 앞(열린 쪽) = +Z, 뒤판 = −Z.
 */
export type BuildMode = 'shared' | 'perBox' | 'instanced' | 'merged';

export interface BookshelfParams {
  width: number;
  height: number;
  depth: number;
  shelves: number;
  thickness: number;
  color: string;
}

export const BOOKSHELF_LIMITS = {
  width: [0.4, 2.0],
  height: [0.4, 2.4],
  depth: [0.2, 0.6],
  shelves: [0, 8],
  thickness: [0.012, 0.05],
} as const;

export const DEFAULT_BOOKSHELF: BookshelfParams = {
  width: 0.9,
  height: 1.8,
  depth: 0.32,
  shelves: 4,
  thickness: 0.02,
  color: '#b08458',
};

interface Part {
  center: Vector3;
  size: Vector3;
}

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));

/**
 * 범위를 벗어난 값을 고치고, 고친 내용을 돌려준다.
 * 선반 칸 높이(안쪽 높이 / 칸 수)가 판 두께의 3배보다 작으면 선반 수를 줄인다.
 */
export function validateBookshelf(p: BookshelfParams): { params: BookshelfParams; warnings: string[] } {
  const w: string[] = [];
  const q = { ...p };
  for (const k of ['width', 'height', 'depth', 'thickness'] as const) {
    const c = clamp(q[k], BOOKSHELF_LIMITS[k]);
    if (c !== q[k]) w.push(`${k} ${q[k]} → ${c}`);
    q[k] = c;
  }
  const n = Math.round(clamp(q.shelves, BOOKSHELF_LIMITS.shelves));
  if (n !== q.shelves) w.push(`shelves ${q.shelves} → ${n}`);
  q.shelves = n;
  const inner = q.height - 2 * q.thickness;
  while (q.shelves > 0 && (inner - q.shelves * q.thickness) / (q.shelves + 1) < 3 * q.thickness) {
    q.shelves--;
    w.push(`칸이 너무 낮아 선반 수를 ${q.shelves}로 줄임`);
  }
  return { params: q, warnings: w };
}

function layout(p: BookshelfParams): Part[] {
  const { width: W, height: H, depth: D, shelves: n, thickness: t } = p;
  const parts: Part[] = [];
  const add = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) =>
    parts.push({ center: new Vector3(cx, cy, cz), size: new Vector3(sx, sy, sz) });
  const back = Math.max(0.004, t * 0.3); // 뒤판은 얇게
  add(-(W - t) / 2, H / 2, 0, t, H, D); // 왼쪽 옆판
  add((W - t) / 2, H / 2, 0, t, H, D); // 오른쪽 옆판
  const innerW = W - 2 * t;
  add(0, t / 2, 0, innerW, t, D); // 바닥판
  add(0, H - t / 2, 0, innerW, t, D); // 윗판
  add(0, H / 2, -(D - back) / 2, innerW, H - 2 * t, back); // 뒤판
  const innerH = H - 2 * t;
  const gap = (innerH - n * t) / (n + 1);
  for (let i = 1; i <= n; i++) {
    add(0, t + i * gap + (i - 0.5) * t, back / 2, innerW, t, D - back); // 선반(뒤판 앞까지)
  }
  return parts;
}

export class Bookshelf extends Group {
  params: BookshelfParams;
  mode: BuildMode;
  partCount = 0;
  /** true면 rebuild할 때 이전 리소스를 해제하지 않는다(누수 대조 실험용). */
  leakControl = false;

  private geometries: BufferGeometry[] = [];
  private material: MeshStandardMaterial | null = null;
  private instanced: InstancedMesh | null = null;

  constructor(params: BookshelfParams = DEFAULT_BOOKSHELF, mode: BuildMode = 'shared') {
    super();
    this.name = 'bookshelf';
    this.params = validateBookshelf(params).params;
    this.mode = mode;
    this.rebuild();
  }

  /** 매개변수·방식을 바꾸고 다시 만든다. 고친 값이 있으면 경고를 돌려준다. */
  set(params: Partial<BookshelfParams>, mode: BuildMode = this.mode): string[] {
    const v = validateBookshelf({ ...this.params, ...params });
    this.params = v.params;
    this.mode = mode;
    this.rebuild();
    return v.warnings;
  }

  rebuild(): void {
    if (!this.leakControl) this.disposeOwned();
    this.clear();
    this.geometries = [];
    this.instanced = null;

    const parts = layout(this.params);
    this.partCount = parts.length;
    const mat = new MeshStandardMaterial({ color: new Color(this.params.color), roughness: 0.7, metalness: 0 });
    this.material = mat;

    switch (this.mode) {
      case 'shared': {
        const unit = new BoxGeometry(1, 1, 1);
        this.geometries.push(unit);
        for (const p of parts) {
          const m = new Mesh(unit, mat);
          m.position.copy(p.center);
          m.scale.copy(p.size);
          this.add(m);
        }
        break;
      }
      case 'perBox': {
        for (const p of parts) {
          const g = new BoxGeometry(p.size.x, p.size.y, p.size.z);
          this.geometries.push(g);
          const m = new Mesh(g, mat);
          m.position.copy(p.center);
          this.add(m);
        }
        break;
      }
      case 'instanced': {
        const unit = new BoxGeometry(1, 1, 1);
        this.geometries.push(unit);
        const im = new InstancedMesh(unit, mat, parts.length);
        const mtx = new Matrix4();
        parts.forEach((p, i) => im.setMatrixAt(i, mtx.makeScale(p.size.x, p.size.y, p.size.z).setPosition(p.center)));
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingBox();
        im.computeBoundingSphere();
        this.instanced = im;
        this.add(im);
        break;
      }
      case 'merged': {
        const boxes = parts.map((p) => new BoxGeometry(p.size.x, p.size.y, p.size.z).translate(p.center.x, p.center.y, p.center.z));
        const merged = mergeGeometries(boxes, false);
        for (const b of boxes) b.dispose(); // 합치는 데만 쓴 임시 geometry(GPU에 올라간 적 없음)
        if (!merged) throw new Error('mergeGeometries 실패');
        this.geometries.push(merged);
        this.add(new Mesh(merged, mat));
        break;
      }
    }
    this.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh) m.castShadow = true;
    });
  }

  /** 이 책장이 소유한 GPU 리소스를 모두 해제한다. 장면에서 뺀 뒤 부른다. */
  dispose(): void {
    if (this.leakControl) return;
    this.disposeOwned();
    this.clear();
  }

  private disposeOwned(): void {
    for (const g of this.geometries) g.dispose();
    this.material?.dispose();
    this.instanced?.dispose(); // instanceMatrix 버퍼 해제
    this.geometries = [];
    this.material = null;
    this.instanced = null;
  }
}
