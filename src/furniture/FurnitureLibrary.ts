import { Box3, Group, Vector3, type Material, type Mesh, type Object3D, type Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * heightM: Poly Haven 정보 API(api.polyhaven.com/info/<id>)의 dimensions 중 높이(mm → m).
 * 모델 파일의 단위가 틀린 경우가 있어서(steel_frame_shelves_01은 파일 안에서 21.4 단위 = 10배)
 * 불러온 뒤 경계 상자 높이를 이 값에 맞춘다. 나머지 셋은 파일 높이와 같아 배율 1이 된다.
 */
export const GLB_FURNITURE = [
  { kind: 'sofa', label: '소파', file: 'sofa_02.glb', heightM: 0.709 },
  { kind: 'chair', label: '암체어', file: 'modern_arm_chair_01.glb', heightM: 1.023 },
  { kind: 'table', label: '테이블', file: 'wooden_table_02.glb', heightM: 0.800 },
  { kind: 'shelf', label: '철제 선반', file: 'steel_frame_shelves_01.glb', heightM: 2.141 },
] as const;
export type GlbKind = (typeof GLB_FURNITURE)[number]['kind'];

/**
 * GLB 가구를 한 번만 불러 "템플릿"으로 보관하고, 놓을 때마다 clone을 준다.
 *
 * 리소스 소유 규칙
 *  - 템플릿의 geometry·material·texture는 이 라이브러리가 소유한다.
 *  - clone(true)은 Object3D 계층만 복사하고 geometry·material은 공유한다.
 *    그래서 놓인 가구를 지울 때는 장면에서 빼기만 하고 dispose하지 않는다.
 *    (dispose하면 같은 종류의 다른 가구가 깨진다.)
 *  - unload(kind)를 부를 때만 GPU 리소스를 해제한다.
 *
 * 피벗 정규화: 모델마다 원점이 제각각이라, 경계 상자 바닥면의 중심이 원점이 되게 옮긴다.
 * 그래야 바닥 교차점에 그대로 놓으면 바닥에 붙는다.
 * 크기 정규화: 경계 상자 높이를 실제 높이(heightM)에 맞춘다.
 */
export class FurnitureLibrary {
  /** true면 unload해도 GPU 리소스를 해제하지 않는다(누수 대조 실험용). */
  leakControl = false;

  private readonly loader = new GLTFLoader();
  private readonly templates = new Map<GlbKind, Promise<Group>>();
  private readonly files = new Map<GlbKind, Promise<ArrayBuffer>>();
  private readonly base = import.meta.env.BASE_URL;

  /** 템플릿(캐시). 처음 부를 때 내려받고 파싱한다. */
  template(kind: GlbKind): Promise<Group> {
    let t = this.templates.get(kind);
    if (!t) {
      t = this.parse(kind);
      this.templates.set(kind, t);
    }
    return t;
  }

  /** 놓을 가구 하나. geometry·material은 템플릿과 공유한다. */
  async instantiate(kind: GlbKind): Promise<Group> {
    const t = await this.template(kind);
    return t.clone(true);
  }

  /** 템플릿을 버리고 GPU 리소스를 해제한다. 이 종류의 clone이 장면에 남아 있으면 안 된다. */
  async unload(kind: GlbKind): Promise<void> {
    const t = this.templates.get(kind);
    if (!t) return;
    this.templates.delete(kind);
    const root = await t;
    if (!this.leakControl) disposeHierarchy(root);
  }

  private async parse(kind: GlbKind): Promise<Group> {
    const { file, heightM } = GLB_FURNITURE.find((f) => f.kind === kind)!;
    let buf = this.files.get(kind);
    if (!buf) {
      // 원본 바이트는 캐시해 둔다. 반복 생성·삭제 실험에서 네트워크를 빼고 파싱·업로드 비용만 보려고.
      buf = fetch(`${this.base}models/${file}`).then((r) => {
        if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`);
        return r.arrayBuffer();
      });
      this.files.set(kind, buf);
    }
    const gltf = await this.loader.parseAsync(await buf, `${this.base}models/`);
    const model = gltf.scene;
    model.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = false; // 자기 그림자는 설정에서 켠다(아크네 실험)
      }
    });

    let box = new Box3().setFromObject(model);
    const fileHeight = box.max.y - box.min.y;
    const scale = fileHeight > 0 ? heightM / fileHeight : 1;
    if (Math.abs(scale - 1) > 0.02) {
      console.info(`[furniture] ${file}: 파일 높이 ${fileHeight.toFixed(3)} → 실제 ${heightM} m, 배율 ${scale.toFixed(4)}`);
      model.scale.multiplyScalar(scale);
      model.updateMatrixWorld(true);
      box = new Box3().setFromObject(model);
    }
    const center = box.getCenter(new Vector3());
    model.position.set(-center.x, -box.min.y, -center.z);

    const root = new Group();
    root.name = `template:${kind}`;
    root.add(model);
    root.updateMatrixWorld(true);
    return root;
  }
}

/** 계층 안의 geometry·material·texture를 모두 해제한다. 공유 리소스는 한 번만 해제된다. */
export function disposeHierarchy(root: Object3D): void {
  const textures = new Set<Texture>();
  const materials = new Set<Material>();
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) materials.add(mat);
  });
  for (const mat of materials) {
    // material.dispose()는 텍스처를 해제하지 않는다. 재질이 가진 텍스처를 따로 모은다.
    for (const v of Object.values(mat)) if (v && (v as Texture).isTexture) textures.add(v as Texture);
    mat.dispose();
  }
  for (const t of textures) t.dispose();
}
