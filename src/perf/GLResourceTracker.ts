import { todo } from '../todo';

/** 지금 살아 있는 WebGL 객체 수와 대략적인 GPU 메모리(바이트). */
export interface GLResourceSnapshot {
  buffers: number;
  textures: number;
  framebuffers: number;
  renderbuffers: number;
  programs: number;
  shaders: number;
  vertexArrays: number;
  /** bufferData로 올린 바이트 합(살아 있는 버퍼만). */
  bufferBytes: number;
  /** texImage2D·texStorage2D 등으로 잡은 바이트 추정(밉맵 포함 여부는 구현에서 정하고 기록). */
  textureBytes: number;
}

export interface GLResourceTracker {
  snapshot(): GLResourceSnapshot;
}

/**
 * TODO(본인): WebGL2 컨텍스트의 생성·삭제 함수를 감싸서 살아 있는 객체 수와 메모리를 센다.
 * gdm PR #15(C++ OpenGL 리소스 추적기)를 브라우저로 옮기는 작업.
 *
 * 할 일(개념):
 *  1. gl.createBuffer / deleteBuffer, createTexture / deleteTexture, createFramebuffer / deleteFramebuffer,
 *     createRenderbuffer / deleteRenderbuffer, createProgram / deleteProgram, createShader / deleteShader,
 *     createVertexArray / deleteVertexArray를 원래 함수를 부르는 래퍼로 바꾼다.
 *     → JS에서는 gl.createBuffer = (...) => { ... } 처럼 인스턴스의 함수를 덮어쓸 수 있다. 원래 함수는 bind해서 보관.
 *  2. 살아 있는 객체는 Set(또는 Map: 객체 → 바이트)에 넣고 뺀다. 같은 객체를 두 번 delete하거나 null을 delete하는 경우?
 *  3. 바이트: bufferData(target, sizeOrData, usage)가 불릴 때 그 target에 바인딩된 버퍼가 누구인지 알아야 한다
 *     → bindBuffer도 감싸서 target별 현재 버퍼를 기억한다. 텍스처는 activeTexture + bindTexture를 기억하고
 *       texImage2D / texStorage2D에서 폭·높이·형식으로 바이트를 추정한다.
 *  4. snapshot()은 지금 값을 복사해 돌려준다.
 *
 * 설치 시점: 렌더러를 만들기 전(app.ts). three.js가 생성자 안에서 만드는 빈 텍스처도 세려고.
 * 확인: HUD의 'GL' 줄, 7단계 반복 실험의 전후 값. info.memory(three.js 자체 집계)와 비교하면
 *       three.js가 세지 않는 것(셰이더, 그림자 맵 FBO, PMREM 렌더 타깃 등)이 보인다.
 */
export function installGLResourceTracker(gl: WebGL2RenderingContext): GLResourceTracker {
  return todo('installGLResourceTracker', gl);
}
