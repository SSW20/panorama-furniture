// 화면 좌하단 HUD. 0.5초마다 한 번 글자를 바꾼다(매 프레임 DOM을 바꾸면 그 자체가 비용).
//
// 프레임 시간은 두 가지를 잰다.
//  - frame: requestAnimationFrame 콜백 사이 간격. vsync(60·120Hz)에 묶이므로 GPU가 남아도 16.7ms 근처.
//  - cpu: renderer.render() 호출에 걸린 CPU 시간. GPU 실행 시간은 아니다(명령을 쌓는 시간).

export class PerfHud {
  private readonly lines: Array<() => string> = [];
  private frames = 0;
  private windowStart = performance.now();
  private lastFrame = 0;
  private frameMsSum = 0;
  private cpuMsSum = 0;
  private cpuSamples = 0;
  fps = 0;
  frameMs = 0;
  cpuMs = 0;

  constructor(private readonly el: HTMLElement) {}

  addLine(fn: () => string): void {
    this.lines.push(fn);
  }

  /** 매 프레임 호출. cpuMs는 이번 프레임에 render()가 걸린 시간(안 그렸으면 null). */
  tick(now: number, cpuMs: number | null): void {
    if (this.lastFrame > 0) this.frameMsSum += now - this.lastFrame;
    this.lastFrame = now;
    this.frames++;
    if (cpuMs !== null) {
      this.cpuMsSum += cpuMs;
      this.cpuSamples++;
    }

    const elapsed = now - this.windowStart;
    if (elapsed < 500) return;
    this.fps = (this.frames * 1000) / elapsed;
    this.frameMs = this.frameMsSum / Math.max(1, this.frames);
    this.cpuMs = this.cpuSamples > 0 ? this.cpuMsSum / this.cpuSamples : 0;
    this.frames = 0;
    this.frameMsSum = 0;
    this.cpuMsSum = 0;
    this.cpuSamples = 0;
    this.windowStart = now;
    this.el.textContent = this.lines.map((f) => f()).join('\n');
  }
}
