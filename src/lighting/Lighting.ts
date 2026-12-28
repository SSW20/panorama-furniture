import {
  CameraHelper,
  DirectionalLight,
  Mesh,
  PCFShadowMap,
  PlaneGeometry,
  ShadowMaterial,
  Vector3,
  type Scene,
  type WebGLRenderer,
} from 'three';

/**
 * 태양(DirectionalLight)과 그림자를 받는 투명 바닥.
 *
 * 바닥 = ShadowMaterial: 그림자가 지는 곳만 어둡게 칠하고 나머지는 투명하다.
 * 그래서 사진 속 실제 바닥 위에 가구 그림자만 얹힌다.
 *
 * 그림자 맵은 바뀔 때만 다시 그린다(shadowMap.autoUpdate = false). 가구·태양·그림자 설정이
 * 바뀌면 invalidate()를 부른다. 정지 화면에서 둘러보기만 할 때는 그림자 패스(가구를 한 번 더
 * 그리는 비용)가 빠진다.
 */
export class Lighting {
  readonly sun = new DirectionalLight(0xffffff, 2.5);
  readonly floor: Mesh<PlaneGeometry, ShadowMaterial>;
  readonly shadowHelper: CameraHelper;
  /** 태양 방향(빛이 오는 쪽, 단위 벡터). */
  readonly sunDir = new Vector3(0.4, 0.8, 0.3).normalize();
  /** 그림자 카메라 고정 범위(반폭, m). 자동 맞춤을 끄면 이 값을 쓴다. */
  range = 4;

  private readonly sunDistance = 20;

  constructor(
    private readonly renderer: WebGLRenderer,
    scene: Scene,
  ) {
    renderer.shadowMap.enabled = true;
    // r187: PCFSoftShadowMap은 폐기되어 PCFShadowMap으로 바뀌며 경고가 난다. 처음부터 PCF를 쓴다.
    renderer.shadowMap.type = PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;

    const s = this.sun;
    s.castShadow = true;
    s.shadow.mapSize.set(2048, 2048);
    s.shadow.bias = -0.0005;
    s.shadow.normalBias = 0.02;
    s.shadow.camera.near = 0.5;
    s.shadow.camera.far = 50;
    scene.add(s);
    scene.add(s.target); // target이 장면에 있어야 matrixWorld가 갱신된다

    this.floor = new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.6 }));
    this.floor.receiveShadow = true;
    this.floor.name = 'shadow-floor';
    scene.add(this.floor);

    this.shadowHelper = new CameraHelper(s.shadow.camera);
    this.shadowHelper.visible = false;
    scene.add(this.shadowHelper);

    this.applyRange();
    this.setSunDirection(this.sunDir);
  }

  /** dir: 빛이 오는 방향(바닥에서 태양 쪽). 아래를 향하면(y ≤ 0) 바닥 그림자가 없으니 살짝 올린다. */
  setSunDirection(dir: Vector3): void {
    this.sunDir.copy(dir).normalize();
    if (this.sunDir.y < 0.05) {
      this.sunDir.y = 0.05;
      this.sunDir.normalize();
    }
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, this.sunDistance);
    this.sun.updateMatrixWorld();
    this.sun.target.updateMatrixWorld();
    this.invalidate();
  }

  /** 방위각(°, +Z에서 +X 쪽으로)과 고도(°)로 태양 방향을 정한다. 미니맵 대신 쓰는 슬라이더용. */
  setSunAngles(azimuthDeg: number, elevationDeg: number): void {
    const az = (azimuthDeg * Math.PI) / 180;
    const el = (elevationDeg * Math.PI) / 180;
    this.setSunDirection(new Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)));
  }

  sunAngles(): { azimuthDeg: number; elevationDeg: number } {
    const d = this.sunDir;
    return {
      azimuthDeg: (Math.atan2(d.x, d.z) * 180) / Math.PI,
      elevationDeg: (Math.asin(Math.min(1, Math.max(-1, d.y))) * 180) / Math.PI,
    };
  }

  /** 고정 범위(±range)를 그림자 카메라에 반영한다. */
  applyRange(): void {
    const c = this.sun.shadow.camera;
    c.left = -this.range;
    c.right = this.range;
    c.bottom = -this.range;
    c.top = this.range;
    c.near = 0.5;
    c.far = 50;
    c.updateProjectionMatrix();
    this.invalidate();
  }

  setMapSize(size: number): void {
    // 기존 그림자 맵 렌더 타깃은 다음 그림자 패스에서 setSize로 크기가 바뀐다(WebGLShadowMap.js).
    this.sun.shadow.mapSize.set(size, size);
    this.invalidate();
  }

  invalidate(): void {
    this.renderer.shadowMap.needsUpdate = true;
    if (this.shadowHelper.visible) this.shadowHelper.update();
  }
}
