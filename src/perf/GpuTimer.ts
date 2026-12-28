/**
 * GPU 실행 시간 측정(EXT_disjoint_timer_query_webgl2).
 *
 * CPU 쪽 renderer.render() 시간은 명령을 쌓는 시간일 뿐이라 GPU가 얼마나 바쁜지 모른다.
 * 타이머 쿼리는 GPU가 begin~end 사이 명령을 실제로 실행한 시간을 준다. 결과는 몇 프레임 뒤에 나온다.
 *
 * 지원: 브라우저·OS·드라이버에 따라 없을 수 있다(보안상 끄는 경우가 있음). 없으면 supported = false.
 * disjoint: 측정 중 GPU 클럭 변경 등으로 값이 무효가 되면 GPU_DISJOINT_EXT가 true가 된다 → 그 값은 버린다.
 */
interface TimerQueryExt {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}

export class GpuTimer {
  readonly supported: boolean;
  private readonly ext: TimerQueryExt | null;
  private readonly pending: WebGLQuery[] = [];
  private active: WebGLQuery | null = null;
  private readonly samples: number[] = [];
  /** 버린(disjoint) 결과 수. */
  discarded = 0;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerQueryExt | null;
    this.supported = this.ext !== null;
  }

  begin(): void {
    if (!this.ext || this.active || this.pending.length > 6) return; // 결과가 밀리면 새로 재지 않는다
    const q = this.gl.createQuery();
    if (!q) return;
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q);
    this.active = q;
  }

  end(): void {
    if (!this.ext || !this.active) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.pending.push(this.active);
    this.active = null;
  }

  /** 끝난 쿼리 결과를 모은다. 매 프레임 한 번. */
  poll(): void {
    if (!this.ext) return;
    const gl = this.gl;
    const disjoint = gl.getParameter(this.ext.GPU_DISJOINT_EXT) as boolean;
    while (this.pending.length > 0) {
      const q = this.pending[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      const ns = gl.getQueryParameter(q, gl.QUERY_RESULT) as number;
      this.pending.shift();
      gl.deleteQuery(q);
      if (disjoint) {
        this.discarded++;
        continue;
      }
      this.samples.push(ns / 1e6);
      if (this.samples.length > 60) this.samples.shift();
    }
  }

  /** 최근 결과(최대 60개)의 평균 ms. 결과가 없으면 null. */
  averageMs(): number | null {
    if (this.samples.length === 0) return null;
    let s = 0;
    for (const v of this.samples) s += v;
    return s / this.samples.length;
  }
}
