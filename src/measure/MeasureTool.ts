import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Vector3,
  type PerspectiveCamera,
} from 'three';

/**
 * 바닥 위 두 점 사이 거리 재기.
 *
 * 바닥 점은 h · d.xz / (−d.y)이므로 모든 거리가 카메라 높이 h에 비례한다.
 * 그래서 h를 모르면 거리의 "비율"만 맞고, 아는 길이 하나(문 폭, 타일 한 변)를 재서
 * h_new = h_old × (실제 길이 / 잰 길이)로 보정한다(app.ts calibrateHeight).
 *
 * 민감도: 끝점을 화면에서 1픽셀 옮겼을 때 바닥 점이 움직이는 거리. 수평선에 가까울수록 커진다.
 * 측정 오차의 크기를 가늠하는 값이지 실제 오차를 잰 것은 아니다.
 */
export class MeasureTool {
  readonly group = new Group();
  readonly a = new Vector3();
  readonly b = new Vector3();
  /** 0: 점 없음, 1: A만, 2: A·B 완료. */
  count = 0;
  /** 끝점별 1px 민감도(m). */
  sensitivity = [0, 0];

  private readonly line: Line;
  private readonly marks: [Mesh, Mesh];
  private readonly label: HTMLDivElement;
  private readonly tmp = new Vector3();

  constructor(container: HTMLElement) {
    this.group.name = 'measure';
    const lineGeo = new BufferGeometry();
    lineGeo.setAttribute('position', new Float32BufferAttribute(new Float32Array(6), 3));
    // depthTest를 끄고 나중에 그려서 가구 뒤에 있어도 보이게 한다
    this.line = new Line(lineGeo, new LineBasicMaterial({ color: 0x4de1ff, depthTest: false }));
    this.line.renderOrder = 10;
    const ringGeo = new RingGeometry(0.03, 0.05, 24).rotateX(-Math.PI / 2);
    const ringMat = new MeshBasicMaterial({ color: 0x4de1ff, depthTest: false });
    this.marks = [new Mesh(ringGeo, ringMat), new Mesh(ringGeo, ringMat)];
    for (const m of this.marks) m.renderOrder = 10;
    this.group.add(this.line, ...this.marks);
    this.group.visible = false;

    this.label = document.createElement('div');
    this.label.id = 'measure-label';
    container.appendChild(this.label);
  }

  /** 바닥 점을 하나 추가. 세 번째 점이면 새 측정을 시작한다. */
  addPoint(p: Vector3, sensitivityM: number): void {
    if (this.count === 0 || this.count === 2) {
      this.a.set(p.x, 0, p.z);
      this.sensitivity = [sensitivityM, 0];
      this.count = 1;
    } else {
      this.b.set(p.x, 0, p.z);
      this.sensitivity[1] = sensitivityM;
      this.count = 2;
    }
    this.sync();
  }

  clear(): void {
    this.count = 0;
    this.sync();
  }

  distance(): number | null {
    return this.count === 2 ? this.a.distanceTo(this.b) : null;
  }

  /** 카메라 높이가 ratio배가 되면 같은 픽셀의 바닥 점도 xz가 ratio배가 된다. */
  scale(ratio: number): void {
    this.a.x *= ratio;
    this.a.z *= ratio;
    this.b.x *= ratio;
    this.b.z *= ratio;
    this.sensitivity = this.sensitivity.map((s) => s * ratio);
    this.sync();
  }

  /** 거리 글자를 선 가운데에 붙인다. 매 프레임 호출(카메라가 돌면 화면 위치가 바뀜). */
  updateLabel(camera: PerspectiveCamera, canvas: HTMLCanvasElement): void {
    const d = this.distance();
    if (d === null) {
      this.label.style.display = this.count === 1 ? 'block' : 'none';
      if (this.count === 1) this.placeLabel(this.a, camera, canvas, '끝점을 누른다');
      return;
    }
    this.label.style.display = 'block';
    const s = Math.max(...this.sensitivity);
    this.tmp.copy(this.a).add(this.b).multiplyScalar(0.5);
    this.placeLabel(this.tmp, camera, canvas, `${d.toFixed(2)} m  (끝점 1px ≈ ${(s * 100).toFixed(1)} cm)`);
  }

  private placeLabel(world: Vector3, camera: PerspectiveCamera, canvas: HTMLCanvasElement, text: string): void {
    const ndc = this.tmp.copy(world).project(camera);
    if (ndc.z > 1) {
      // 카메라 뒤쪽
      this.label.style.display = 'none';
      return;
    }
    const r = canvas.getBoundingClientRect();
    this.label.style.left = `${r.left + ((ndc.x + 1) / 2) * r.width}px`;
    this.label.style.top = `${r.top + ((1 - ndc.y) / 2) * r.height}px`;
    if (this.label.textContent !== text) this.label.textContent = text;
  }

  private sync(): void {
    const pos = this.line.geometry.getAttribute('position') as Float32BufferAttribute;
    const y = 0.003;
    pos.setXYZ(0, this.a.x, y, this.a.z);
    pos.setXYZ(1, this.count === 2 ? this.b.x : this.a.x, y, this.count === 2 ? this.b.z : this.a.z);
    pos.needsUpdate = true;
    this.line.geometry.computeBoundingSphere();
    this.marks[0].position.set(this.a.x, y, this.a.z);
    this.marks[1].position.set(this.b.x, y, this.b.z);
    this.marks[1].visible = this.count === 2;
    this.line.visible = this.count === 2;
    this.group.visible = this.count > 0;
  }
}
