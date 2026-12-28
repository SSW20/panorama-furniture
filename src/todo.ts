// 본인 작성 함수 표시와 현황 기록.
//
// CLAUDE.md 규칙: `TODO(본인)` 표시가 있는 함수는 AI가 완성하지 않는다.
// 구현 전에는 호출하면 NotImplemented를 던진다. 앱은 그 기능을 건너뛰거나
// three.js 기본 기능(예: Raycaster)으로 대신 동작하고, HUD에 진행 현황을 보여 준다.

export class NotImplemented extends Error {
  readonly fn: string;
  constructor(fn: string) {
    super(`TODO(본인): ${fn} 미구현`);
    this.name = 'NotImplemented';
    this.fn = fn;
  }
}

/**
 * 본인 작성 함수의 몸체 자리표시. 인자는 noUnusedParameters 경고를 피하려고 받기만 한다.
 * 구현할 때 이 줄을 지우고 실제 코드를 쓴다.
 */
export function todo(fn: string, ..._args: unknown[]): never {
  throw new NotImplemented(fn);
}

/** 본인 작성 대상 목록. HUD와 자체 점검이 이 순서로 보여 준다. */
export const MINE = [
  'LookControls.rotateBy',
  'LookControls.zoomBy',
  'uvToDir',
  'dirToUv',
  'screenToRay',
  'intersectRayPlane',
  'FurnitureEditor.beginMove',
  'FurnitureEditor.moveTo',
  'FurnitureEditor.rotateSelected',
  'fitShadowCamera',
  'installGLResourceTracker',
] as const;
export type MineFn = (typeof MINE)[number];

const status = new Map<MineFn, 'todo' | 'done'>();

export function mineStatus(fn: MineFn): 'todo' | 'done' | 'unknown' {
  return status.get(fn) ?? 'unknown';
}

export function mineDoneCount(): number {
  let n = 0;
  for (const v of status.values()) if (v === 'done') n++;
  return n;
}

export type MineResult<T> = { ok: true; value: T } | { ok: false };

/**
 * 본인 함수를 부르고, 미구현이면 { ok: false }를 돌려준다. 다른 예외는 그대로 던진다.
 * (C++로 치면 std::optional을 돌려주는 래퍼)
 */
export function tryMine<T>(fn: MineFn, call: () => T): MineResult<T> {
  try {
    const value = call();
    status.set(fn, 'done');
    return { ok: true, value };
  } catch (e) {
    if (e instanceof NotImplemented) {
      status.set(fn, 'todo');
      return { ok: false };
    }
    throw e;
  }
}
