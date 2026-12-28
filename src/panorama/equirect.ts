import type { Vector2, Vector3 } from 'three';
import { todo } from '../todo';

// equirectangular(경위도) 파노라마의 UV ↔ 3D 방향 변환.
//
// UV 규약(three.js 텍스처 UV와 같다, flipY = true):
//   u: 0 → 1 = 이미지 왼쪽 → 오른쪽
//   v: 0 → 1 = 이미지 아래 → 위
// 방향 벡터는 월드 좌표(+Y 위, 오른손 좌표계)이고 길이 1이다.
//
// 이 규약은 three.js가 배경을 그릴 때 쓰는 매핑과 같아야 한다. 다르면 미니맵의 점이
// 화면에 보이는 물체와 다른 곳에 찍힌다.
// 참고: node_modules/three/src/renderers/shaders/ShaderChunk/common.glsl.js 의 equirectUv.

/**
 * TODO(본인): UV → 방향. (u, v)를 경도·위도로 바꾸고, 구면 좌표 → 직교 좌표로.
 * 쓰는 곳: 미니맵을 클릭해 태양 방향 정하기(app.ts).
 * 확인: 자체 점검의 왕복 오차(dirToUv(uvToDir(u, v)) ≈ (u, v)), 길이가 1인지.
 */
export function uvToDir(u: number, v: number, out: Vector3): Vector3 {
  return todo('uvToDir', u, v, out);
}

/**
 * TODO(본인): 방향 → UV. 결과는 u ∈ [0, 1), v ∈ [0, 1].
 * 쓰는 곳: 미니맵에 시선 방향·태양 방향 점 찍기.
 * 확인: 둘러보는 동안 미니맵의 흰 점이 화면 중앙에 보이는 물체 위에 있어야 한다.
 */
export function dirToUv(dir: Vector3, out: Vector2): Vector2 {
  return todo('dirToUv', dir, out);
}
