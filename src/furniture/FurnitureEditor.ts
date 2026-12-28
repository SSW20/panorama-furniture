import { Box3, Box3Helper, Group, MathUtils, Vector3, type Object3D } from 'three';
import { todo } from '../todo';

export interface PlacedItem {
  id: number;
  kind: string;
  label: string;
  root: Object3D;
  /** 이 가구만 소유한 GPU 리소스를 해제한다(절차적 가구). GLB clone은 없음. */
  dispose?: () => void;
}

/**
 * 놓인 가구 목록과 선택 상태. 장면에서는 group 아래에 가구 루트들이 있다.
 *
 * 좌표 규약: 가구 루트의 원점 = 바닥면 중심(FurnitureLibrary가 정규화). position.y = 0이면 바닥에 붙는다.
 * 바닥 가구라 회전은 Y축만 쓴다.
 */
export class FurnitureEditor {
  readonly group = new Group();
  readonly items: PlacedItem[] = [];
  selected: PlacedItem | null = null;

  /** 가구를 추가·삭제·이동·회전했을 때 불린다(다시 그리기, 그림자 갱신). */
  onChange: () => void = () => {};

  // 드래그 이동 상태. beginMove/moveTo(본인 작성)가 쓴다.
  /** 지금 끌고 있는 가구. */
  moving: PlacedItem | null = null;
  /** 잡은 바닥 지점과 가구 원점의 차이. 이걸 유지해야 잡는 순간 가구가 튀지 않는다. */
  readonly grabOffset = new Vector3();

  private nextId = 1;
  private readonly selectionBox = new Box3();
  private readonly selectionHelper = new Box3Helper(this.selectionBox, 0xffd54a);

  constructor() {
    this.group.name = 'furniture';
    this.selectionHelper.visible = false;
    this.group.add(this.selectionHelper);
  }

  /** 가구 루트를 floorPoint에 놓는다. 앞면(+Z)이 카메라를 보게 돌린다. */
  add(kind: string, label: string, root: Object3D, floorPoint: Vector3, cameraPos: Vector3, dispose?: () => void): PlacedItem {
    root.position.set(floorPoint.x, 0, floorPoint.z);
    root.rotation.set(0, Math.atan2(cameraPos.x - floorPoint.x, cameraPos.z - floorPoint.z), 0);
    root.userData.itemId = this.nextId;
    const item: PlacedItem = { id: this.nextId++, kind, label, root, dispose };
    this.items.push(item);
    this.group.add(root);
    this.onChange();
    return item;
  }

  remove(item: PlacedItem): void {
    const i = this.items.indexOf(item);
    if (i < 0) return;
    this.items.splice(i, 1);
    this.group.remove(item.root);
    item.dispose?.(); // GLB clone은 템플릿과 리소스를 공유하므로 여기서 해제하지 않는다
    if (this.selected === item) this.select(null);
    if (this.moving === item) this.moving = null;
    this.onChange();
  }

  clear(): void {
    for (const item of [...this.items]) this.remove(item);
  }

  select(item: PlacedItem | null): void {
    this.selected = item;
    this.refreshSelection();
    this.onChange();
  }

  /** 레이가 맞은 메시에서 부모를 따라 올라가 가구 루트를 찾는다. */
  itemFromObject(obj: Object3D | null): PlacedItem | null {
    for (let o = obj; o; o = o.parent) {
      const id = o.userData.itemId as number | undefined;
      if (id !== undefined) return this.items.find((it) => it.id === id) ?? null;
    }
    return null;
  }

  pickables(): Object3D[] {
    return this.items.map((it) => it.root);
  }

  /** 선택 상자를 가구의 현재 월드 경계에 맞춘다. 이동·회전 뒤에 부른다. */
  refreshSelection(): void {
    if (!this.selected) {
      this.selectionHelper.visible = false;
      return;
    }
    this.selected.root.updateMatrixWorld(true);
    this.selectionBox.setFromObject(this.selected.root);
    this.selectionHelper.visible = true;
  }

  /** 카메라 높이가 ratio배가 되면 바닥 위 점은 사진에서 같은 픽셀에 남으려면 xz가 ratio배가 돼야 한다. */
  scaleFloorPositions(ratio: number): void {
    for (const it of this.items) {
      it.root.position.x *= ratio;
      it.root.position.z *= ratio;
    }
    this.refreshSelection();
    this.onChange();
  }

  /**
   * TODO(본인): 드래그 이동 시작. item을 floorPoint(잡은 곳의 바닥 교차점)에서 잡았다.
   * 할 일: this.moving과 this.grabOffset을 정한다. 가구 원점과 잡은 지점이 다르다는 점에 주의.
   * 확인: 가구 가장자리를 잡아 끌어도 잡는 순간 가구가 튀지 않아야 한다.
   */
  beginMove(item: PlacedItem, floorPoint: Vector3): void {
    todo('FurnitureEditor.beginMove', item, floorPoint);
  }

  /**
   * TODO(본인): 드래그 중. floorPoint = 지금 손가락 아래의 바닥 교차점.
   * 할 일: this.moving의 위치를 갱신(y는 0 유지), this.refreshSelection(), this.onChange().
   * 실험(ROADMAP): 오프셋을 무시하면? 수평선 가까이 끌면?
   */
  moveTo(floorPoint: Vector3): void {
    todo('FurnitureEditor.moveTo', floorPoint);
  }

  /**
   * TODO(본인): 선택한 가구를 Y축으로 deltaRad만큼 돌린다. 회전 버튼·R 키가 부른다.
   * 할 일: 회전 갱신, this.refreshSelection(), this.onChange(). (원하면 15° 단위 스냅)
   * 생각할 점: 회전하면 선택 상자(AABB)가 커지는 이유는?
   */
  rotateSelected(deltaRad: number): void {
    todo('FurnitureEditor.rotateSelected', deltaRad);
  }
}

export const ROTATE_STEP = MathUtils.degToRad(15);
