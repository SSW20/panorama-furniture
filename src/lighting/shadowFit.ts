import type { Box3, DirectionalLight } from 'three';
import { todo } from '../todo';

/**
 * TODO(본인): 그림자 카메라(직교)의 범위를 가구 경계 상자들에 딱 맞춘다.
 *
 * 왜: 그림자 맵 해상도(예: 2048²)는 고정이다. 범위를 넓게 잡으면 텍셀 하나가 덮는 바닥 넓이가 커져
 * 그림자가 흐릿하고 계단이 지고, 좁게 잡으면 범위 밖 가구의 그림자가 잘린다.
 *
 * 입력: light(위치·target이 정해진 태양), boxes(놓인 가구의 월드 AABB, 1개 이상)
 * 할 일(개념):
 *  1. 각 상자의 꼭짓점 8개를 빛의 view 공간(light.shadow.camera의 matrixWorldInverse)으로 옮긴다.
 *     → 그 전에 light.shadow.camera가 light 위치에서 target을 보게 행렬을 갱신해야 한다.
 *  2. 그 점들의 x·y 최소·최대로 left/right/bottom/top을, z로 near/far를 정한다(여유 조금).
 *  3. 바닥에 떨어지는 그림자도 범위 안이어야 한다 → 상자 바닥면 점들을 빛 방향으로 바닥(y = 0)까지 늘린 점도 포함?
 *  4. camera.updateProjectionMatrix().
 * 확인: 설정 > 그림자 > '자동 맞춤'과 '그림자 카메라 보기'. 노란 상자가 가구와 그림자를 감싸야 한다.
 * 실험(ROADMAP): 고정 ±4 m vs 자동 맞춤에서 그림자 가장자리 선명도.
 */
export function fitShadowCamera(light: DirectionalLight, boxes: Box3[]): void {
  todo('fitShadowCamera', light, boxes);
}
