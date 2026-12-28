import type { PerspectiveCamera, Plane, Ray, Vector3 } from 'three';
import { todo } from '../todo';

/**
 * TODO(본인): 화면 픽셀 좌표 → 월드 공간 레이.
 *
 * 입력
 *   clientX, clientY : PointerEvent 좌표(CSS 픽셀, 페이지 왼쪽 위가 원점)
 *   rect             : canvas.getBoundingClientRect()
 *   camera           : 행렬이 최신인 카메라(FloorPicker가 부르기 전에 updateMatrixWorld를 해 둔다)
 * 출력
 *   out.origin    = 레이 시작점(월드)
 *   out.direction = 단위 방향(월드)
 *   out을 채워서 돌려준다.
 *
 * 순서(개념): 픽셀 → NDC → 클립 공간의 near·far 두 점 → 역투영 → 월드 → 원근 나눗셈 → 두 점의 차.
 * 쓰지 말 것: Raycaster.setFromCamera, Vector3.unproject (이것들과 비교하는 것이 목적).
 *
 * 확인: 설정 > 레이 > 계산 방식을 '내 구현'으로 바꾸고 '자체 점검' 실행.
 *       three.js와의 최대 각도 차이가 0에 가까워야 한다. 실험(ROADMAP): NDC y 부호를 뒤집으면?
 */
export function screenToRay(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  camera: PerspectiveCamera,
  out: Ray,
): Ray {
  return todo('screenToRay', clientX, clientY, rect, camera, out);
}

/**
 * TODO(본인): 레이와 평면의 교차점.
 *
 * 평면은 three.js Plane: normal · x + constant = 0. 바닥은 normal (0, 1, 0), constant 0.
 * 반환: 교차점(out에 채워서 돌려줌). 레이가 평면과 평행하거나 평면이 레이 뒤쪽이면 null.
 * 쓰지 말 것: Ray.intersectPlane, Ray.distanceToPlane.
 *
 * 확인: 자체 점검의 경계 케이스(평행, 뒤쪽, 시작점이 평면 위)와 무작위 1,000개 비교.
 *       앱에서 수평선 위를 누르면 아무 일도 없어야 한다.
 */
export function intersectRayPlane(ray: Ray, plane: Plane, out: Vector3): Vector3 | null {
  return todo('intersectRayPlane', ray, plane, out);
}
