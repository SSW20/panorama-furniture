import { MathUtils, type PerspectiveCamera } from 'three';
import { todo } from '../todo';

/**
 * 파노라마 둘러보기. 카메라는 제자리(0, h, 0)에서 회전만 한다.
 *
 * 왜 회전만? 배경 파노라마는 무한히 먼 곳에 있는 것처럼 그려진다(시선 방향으로만 샘플링).
 * 카메라를 옮기면 배경은 그대로인데 가구만 움직여서 사진과 3D가 어긋난다.
 *
 * OpenGL 대응: view 행렬 = (회전 R(yaw, pitch))⁻¹. three.js에서는 camera.rotation(Euler)만 정하면
 * renderer가 matrixWorld와 그 역행렬(matrixWorldInverse = view)을 계산한다.
 */
export class LookControls {
  /** 라디안. 위에서 내려다볼 때 반시계 방향(+Y축 기준 오른손 회전)이 +. */
  yaw = MathUtils.degToRad(-90); // 첫 화면: small_empty_house에서 현관문과 창이 보이는 쪽
  /** 라디안. 위를 보면 +. 처음엔 바닥이 보이게 조금 내려다본다. */
  pitch = MathUtils.degToRad(-20);

  readonly minPitch = MathUtils.degToRad(-85);
  readonly maxPitch = MathUtils.degToRad(85);
  readonly minFov = 30;
  readonly maxFov = 90;

  /** 바뀌었으면 App이 다음 프레임을 다시 그린다(온디맨드 렌더링). */
  changed = true;

  constructor(readonly camera: PerspectiveCamera) {
    this.apply();
  }

  /**
   * TODO(본인): 드래그 이동량(픽셀)만큼 yaw·pitch를 바꾼다.
   *
   * 정할 것:
   *  1. 감도: 화면 높이만큼 끌면 세로 시야각(camera.fov, 도 단위)만큼 돌게 하면 손가락 아래 장면이
   *     따라오는 느낌이 난다. 화면 높이는 this.camera가 아니라 캔버스에서 얻어야 한다 → 인자로 받도록
   *     시그니처를 바꿔도 된다(호출하는 곳: app.ts의 onLookDrag).
   *  2. 방향: 오른쪽으로 끌면 장면이 오른쪽으로 따라와야 한다. yaw의 부호는?
   *  3. pitch를 minPitch..maxPitch로 제한한다.
   *  4. this.apply()와 this.changed = true.
   *
   * 확인: 배포본에서 드래그. 실험(ROADMAP): pitch 제한을 풀면? 감도를 FOV에 비례 vs 고정으로 하면?
   */
  rotateBy(dxPx: number, dyPx: number): void {
    todo('LookControls.rotateBy', dxPx, dyPx);
  }

  /**
   * TODO(본인): 핀치·휠 배율만큼 시야각을 바꾼다. scale > 1이면 확대(FOV 감소).
   *
   * 정할 것: FOV를 minFov..maxFov로 제한, 바꾼 뒤 투영 행렬 갱신(무엇을 불러야 하나?),
   * this.changed = true.
   */
  zoomBy(scale: number): void {
    todo('LookControls.zoomBy', scale);
  }

  /** yaw·pitch를 카메라에 반영한다. Euler 순서 YXZ: 먼저 Y(yaw), 그다음 X(pitch). */
  apply(): void {
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
