// 마우스·터치·펜 입력을 Pointer Events 하나로 받아 제스처로 나눈다.
//
//  - 탭: 거의 움직이지 않고 뗐다.            → onTap
//  - 드래그: 한 손가락(또는 마우스)으로 끌었다. → 시작할 때 onDragStart가 'look'/'move'를 고른다
//  - 핀치: 두 손가락 사이 거리가 바뀌었다.      → onZoom
//  - 휠:                                       → onZoom
//
// OpenGL 프로그램의 GLFW 콜백(cursor_pos, mouse_button, scroll)을 브라우저에서 한 군데로 모은 것.

export type DragMode = 'look' | 'move' | 'none';

export interface PointerHandlers {
  onTap(clientX: number, clientY: number): void;
  /** 드래그가 시작된 위치(누른 곳)를 보고 무엇을 끌지 정한다. */
  onDragStart(clientX: number, clientY: number): DragMode;
  onLookDrag(dx: number, dy: number): void;
  onMoveDrag(clientX: number, clientY: number): void;
  onDragEnd(mode: DragMode): void;
  /** scale > 1이면 확대. */
  onZoom(scale: number): void;
}

const TAP_SLOP_PX = 6;

interface Tracked {
  x: number;
  y: number;
  startX: number;
  startY: number;
}

export class PointerRouter {
  private readonly pointers = new Map<number, Tracked>();
  private dragMode: DragMode | null = null; // null = 아직 드래그 아님
  private pinchDist = 0;
  private pinched = false; // 이번 접촉에서 핀치를 했으면 손을 뗄 때 탭으로 치지 않는다

  constructor(
    private readonly el: HTMLElement,
    private readonly h: PointerHandlers,
  ) {
    el.addEventListener('pointerdown', this.down);
    el.addEventListener('pointermove', this.move);
    el.addEventListener('pointerup', this.up);
    el.addEventListener('pointercancel', this.cancel);
    // passive: false여야 preventDefault로 페이지 스크롤·확대를 막을 수 있다
    el.addEventListener('wheel', this.wheel, { passive: false });
  }

  private down = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.el.setPointerCapture(e.pointerId); // 캔버스 밖으로 나가도 move/up을 받는다
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY });

    if (this.pointers.size === 1) {
      this.dragMode = null;
      this.pinched = false;
    } else if (this.pointers.size === 2) {
      // 두 번째 손가락: 진행 중이던 드래그를 끝내고 핀치로 전환
      this.endDrag();
      this.pinched = true;
      this.pinchDist = this.twoFingerDistance();
    }
  };

  private move = (e: PointerEvent): void => {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;

    if (this.pointers.size >= 2) {
      const d = this.twoFingerDistance();
      if (this.pinchDist > 0 && d > 0) this.h.onZoom(d / this.pinchDist);
      this.pinchDist = d;
      return;
    }
    if (this.pinched) return;

    if (this.dragMode === null) {
      const moved = Math.hypot(e.clientX - p.startX, e.clientY - p.startY);
      if (moved < TAP_SLOP_PX) return;
      this.dragMode = this.h.onDragStart(p.startX, p.startY);
    }
    if (this.dragMode === 'look') this.h.onLookDrag(dx, dy);
    else if (this.dragMode === 'move') this.h.onMoveDrag(e.clientX, e.clientY);
  };

  private up = (e: PointerEvent): void => {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size > 0) return;

    if (this.dragMode === null && !this.pinched) this.h.onTap(e.clientX, e.clientY);
    this.endDrag();
  };

  private cancel = (e: PointerEvent): void => {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size === 0) this.endDrag();
  };

  private wheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.h.onZoom(Math.exp(-e.deltaY * 0.001));
  };

  private endDrag(): void {
    if (this.dragMode) this.h.onDragEnd(this.dragMode);
    this.dragMode = null;
  }

  private twoFingerDistance(): number {
    const [a, b] = [...this.pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }
}
