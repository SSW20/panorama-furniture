import * as THREE from 'three';
import './style.css';

// 고해상도 모바일(DPR 3 이상)에서 프래그먼트 수가 9배로 늘어나는 것을 막는다.
// 2를 넘으면 화질 차이는 작고 비용만 커진다.
const MAX_PIXEL_RATIO = 2;

function $<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`element not found: ${selector}`);
  return el;
}

const canvas = $<HTMLCanvasElement>('#app');
const hud = $<HTMLDivElement>('#hud');

// --- Renderer ---------------------------------------------------------------
// OpenGL 대응: GL 컨텍스트 생성 + 기본 프레임버퍼. 셰이더 컴파일, VBO 업로드, draw call은
// renderer.render() 안에서 three.js가 대신 해 준다.
// 출력 색공간은 기본이 sRGB다(r152+). 셰이더는 선형 공간에서 계산하고 마지막에 sRGB로
// 인코딩한다. GL_FRAMEBUFFER_SRGB를 켠 것과 같은 효과.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b1d22);

// --- Camera -----------------------------------------------------------------
// OpenGL 대응: glm::perspective(fovY, aspect, near, far) + glm::lookAt.
// three.js도 오른손 좌표계, 카메라는 -Z를 바라보고 +Y가 위다(OpenGL과 같음).
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
camera.position.set(2, 1.5, 3);
camera.lookAt(0, 0, 0);

// --- Lights -----------------------------------------------------------------
// HemisphereLight: 위(하늘색)와 아래(땅색)를 법선 방향으로 섞는 간단한 환경광.
// 다음 단계에서 파노라마 기반 환경광(PMREM)으로 바꾼다.
scene.add(new THREE.HemisphereLight(0xffffff, 0x445066, 1.0));

// DirectionalLight: 평행광. 빛 방향은 position → target(기본 원점) 벡터로 정해진다.
const sun = new THREE.DirectionalLight(0xffffff, 2.0);
sun.position.set(3, 5, 2);
scene.add(sun);

// --- Mesh -------------------------------------------------------------------
// OpenGL 대응: Geometry = VAO/VBO, Material = 셰이더 프로그램 + 유니폼,
// Mesh = 둘을 묶고 model 행렬(position/rotation/scale)을 가진 draw 단위.
const cube = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0x4f8cff, roughness: 0.45, metalness: 0.1 }),
);
scene.add(cube);

// --- Resize -----------------------------------------------------------------
// 캔버스의 CSS 크기는 style.css가 정하고, 여기서는 그에 맞춰 drawing buffer 크기와
// 투영 행렬만 바꾼다. (OpenGL: 백버퍼 크기 변경 + glViewport + 투영 행렬 재계산)
const bufferSize = new THREE.Vector2();

function resize(): void {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width === 0 || height === 0) return;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
  renderer.setSize(width, height, false); // false: canvas의 CSS 크기는 건드리지 않는다
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.getDrawingBufferSize(bufferSize);
}

resize();
new ResizeObserver(resize).observe(canvas);

// --- HUD (FPS, 해상도 배율) ---------------------------------------------------
// 모바일 FPS와 해상도 배율 제한이 실제로 적용되는지 화면에서 바로 확인하기 위한 표시.
let frameCount = 0;
let fpsWindowStart = performance.now();

function updateHud(fps: number): void {
  hud.textContent =
    `three.js r${THREE.REVISION}\n` +
    `${fps.toFixed(0)} fps\n` +
    // devicePixelRatio는 2.0000000298처럼 float 오차가 섞여 올 수 있어 자릿수를 자른다
    `DPR ${+renderer.getPixelRatio().toFixed(2)} (device ${+window.devicePixelRatio.toFixed(2)})\n` +
    `buffer ${bufferSize.x}×${bufferSize.y}`;
}

// --- Loop -------------------------------------------------------------------
// setAnimationLoop은 requestAnimationFrame 래퍼(WebXR에서도 동작). time은 ms 단위.
// 회전을 프레임 수가 아니라 경과 시간으로 정해서 60Hz/120Hz 화면에서 속도가 같다.
renderer.setAnimationLoop((time: number) => {
  const t = time / 1000;
  cube.rotation.set(t * 0.4, t * 0.7, 0);
  renderer.render(scene, camera);

  frameCount++;
  const now = performance.now();
  if (now - fpsWindowStart >= 500) {
    updateHud((frameCount * 1000) / (now - fpsWindowStart));
    frameCount = 0;
    fpsWindowStart = now;
  }
});
