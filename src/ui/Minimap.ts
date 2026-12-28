// 파노라마 원본(equirect)을 작게 보여 주고 점을 찍는 2D 미니맵.
//
// 쓰임새
//  - 검증: 시선 방향을 dirToUv로 바꿔 흰 점을 찍는다. 점이 화면 중앙의 물체 위에 있으면
//    본인이 작성한 dirToUv가 three.js 배경과 같은 규약이라는 뜻이다.
//  - 입력: 미니맵을 누르면 (u, v)를 돌려준다. app.ts가 uvToDir로 태양 방향을 정한다.

export interface MinimapDot {
  u: number;
  v: number;
  color: string;
}

export class Minimap {
  /** 누른 위치의 UV(u: 왼→오, v: 아래→위). */
  onPick: ((u: number, v: number) => void) | null = null;

  private readonly canvas = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D;
  private readonly cache = document.createElement('canvas'); // 축소한 파노라마를 한 번만 그려 둔다
  private hasImage = false;
  private lastKey = '';

  constructor(container: HTMLElement) {
    container.appendChild(this.canvas);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas를 만들 수 없음');
    this.ctx = ctx;
    this.canvas.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const r = this.canvas.getBoundingClientRect();
      const u = (e.clientX - r.left) / r.width;
      const v = 1 - (e.clientY - r.top) / r.height; // 화면 y는 아래로, v는 위로 증가
      this.onPick?.(u, v);
    });
  }

  setImage(image: CanvasImageSource): void {
    const { w, h } = this.size();
    this.cache.width = w;
    this.cache.height = h;
    this.cache.getContext('2d')?.drawImage(image, 0, 0, w, h);
    this.hasImage = true;
    this.lastKey = '';
  }

  /** 점이 바뀌었을 때만 다시 그린다. */
  draw(dots: MinimapDot[]): void {
    const { w, h } = this.size();
    const key = `${w}x${h}|` + dots.map((d) => `${d.u.toFixed(3)},${d.v.toFixed(3)},${d.color}`).join(';');
    if (key === this.lastKey) return;
    this.lastKey = key;

    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const c = this.ctx;
    c.clearRect(0, 0, w, h);
    if (this.hasImage) c.drawImage(this.cache, 0, 0, w, h);
    const r = Math.max(3, w / 70);
    for (const d of dots) {
      c.beginPath();
      c.arc(d.u * w, (1 - d.v) * h, r, 0, Math.PI * 2);
      c.fillStyle = d.color;
      c.fill();
      c.lineWidth = Math.max(1, r / 3);
      c.strokeStyle = '#000';
      c.stroke();
    }
  }

  private size(): { w: number; h: number } {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    return { w, h: Math.max(1, Math.round(w / 2)) };
  }
}
