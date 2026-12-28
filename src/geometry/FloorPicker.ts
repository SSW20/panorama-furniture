import {
  Plane,
  Ray,
  Raycaster,
  Vector2,
  Vector3,
  type Intersection,
  type Object3D,
  type PerspectiveCamera,
} from 'three';
import { intersectRayPlane, screenToRay } from './ray';
import { tryMine } from '../todo';
import { toast } from '../ui/toast';

export type RayImpl = 'three' | 'mine';

/**
 * 화면 좌표 → (가구 선택용) 레이, (배치·측정용) 바닥 교차점.
 *
 * 계산 방식을 고를 수 있다.
 *  - 'three': three.js Raycaster.setFromCamera + Ray.intersectPlane (기준 구현)
 *  - 'mine' : 본인이 작성한 screenToRay, intersectRayPlane. 미구현이면 'three'로 대신한다.
 *
 * 공간 가정: 바닥 = 평면 y = 0, 카메라 = (0, h, 0). 사진 한 장에는 깊이가 없으므로
 * 이 가정이 있어야 클릭한 픽셀의 3D 위치가 하나로 정해진다.
 */
export class FloorPicker {
  impl: RayImpl = 'three';
  readonly floor = new Plane(new Vector3(0, 1, 0), 0);
  /** 수평선 근처를 누르면 수십 m 밖 점이 나온다. 실내라 이보다 먼 점은 버린다. */
  maxDistance = 15;

  private readonly raycaster = new Raycaster();
  private readonly ndc = new Vector2();
  private readonly mineRay = new Ray();

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly canvas: HTMLCanvasElement,
  ) {}

  /** three.js 방식 레이(자체 점검의 기준값). */
  threeRay(clientX: number, clientY: number): Ray {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(this.ndc, this.camera);
    return this.raycaster.ray;
  }

  /** 지금 설정된 방식의 레이. 반환값은 내부 객체라 다음 호출 때 덮어써진다. */
  ray(clientX: number, clientY: number): Ray {
    if (this.impl === 'mine') {
      this.camera.updateMatrixWorld();
      const rect = this.canvas.getBoundingClientRect();
      const r = tryMine('screenToRay', () => screenToRay(clientX, clientY, rect, this.camera, this.mineRay));
      if (r.ok) return r.value;
      toast('screenToRay 미구현 → three.js 방식으로 계산', { once: true });
    }
    return this.threeRay(clientX, clientY);
  }

  /** 바닥 교차점. 수평선 위, 너무 먼 곳이면 null. */
  floorPoint(clientX: number, clientY: number, out: Vector3): Vector3 | null {
    const ray = this.ray(clientX, clientY);
    let hit: Vector3 | null = null;
    if (this.impl === 'mine') {
      const r = tryMine('intersectRayPlane', () => intersectRayPlane(ray, this.floor, out));
      if (r.ok) hit = r.value;
      else {
        toast('intersectRayPlane 미구현 → three.js 방식으로 계산', { once: true });
        hit = ray.intersectPlane(this.floor, out);
      }
    } else {
      hit = ray.intersectPlane(this.floor, out);
    }
    if (!hit) return null;
    const dx = hit.x - this.camera.position.x;
    const dz = hit.z - this.camera.position.z;
    return Math.hypot(dx, dz) <= this.maxDistance ? hit : null;
  }

  /** 가구 선택: 지금 방식의 레이로 objects(자식 포함)와 교차 검사. 가까운 순으로 정렬돼 나온다. */
  pick(clientX: number, clientY: number, objects: Object3D[]): Intersection[] {
    const ray = this.ray(clientX, clientY);
    if (ray !== this.raycaster.ray) this.raycaster.ray.copy(ray);
    this.raycaster.camera = this.camera;
    return this.raycaster.intersectObjects(objects, true);
  }
}
