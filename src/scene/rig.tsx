// รวมชิ้นที่ขยับได้หลายร้อยชิ้นเป็นไม่กี่ก้อนต่อวัสดุ การ์ดจอวาดทีเดียวจบ แต่ยังสั่งขยับแยกกันได้
import * as T from "three";
import type { Node } from "./model";
import type { Skin, SkinId } from "./skin";

export class Rig {
  readonly root = new T.Group();
  private batches = new Map<SkinId, T.BatchedMesh>();
  private slots = new Map<string, { batch: T.BatchedMesh; id: number }[]>();
  private names = new Map<T.Object3D, string[]>();

  constructor(nodes: [string, Node][], skin: Skin) {
    const bySkin = new Map<SkinId, { name: string; shape: T.BufferGeometry }[]>();
    for (const [name, n] of nodes)
      for (const p of n.parts) bySkin.set(p.skin, [...(bySkin.get(p.skin) ?? []), { name, shape: p.shape }]);
    for (const [id, list] of bySkin) {
      const count = (f: (g: T.BufferGeometry) => number) => list.reduce((s, x) => s + f(x.shape), 0);
      const batch = new T.BatchedMesh(
        list.length,
        count((g) => g.attributes.position!.count),
        count((g) => g.index?.count ?? 0),
        skin[id],
      );
      batch.perObjectFrustumCulled = false;
      batch.sortObjects = false;
      batch.frustumCulled = false;
      batch.castShadow = batch.receiveShadow = true;
      for (const { name, shape } of list) {
        const slot = { batch, id: batch.addInstance(batch.addGeometry(shape)) };
        this.slots.set(name, [...(this.slots.get(name) ?? []), slot]);
        const names = this.names.get(batch) ?? [];
        names[slot.id] = name;
        this.names.set(batch, names);
      }
      this.batches.set(id, batch);
      this.root.add(batch);
    }
    for (const [name, n] of nodes) this.set(name, new T.Matrix4().setPosition(n.origin));
  }

  set(name: string, m: T.Matrix4) {
    for (const s of this.slots.get(name) ?? []) s.batch.setMatrixAt(s.id, m);
  }

  /** ตำแหน่งและมุมตอนนี้ */
  at(name: string) {
    const s = this.slots.get(name)?.[0];
    return s && s.batch.getMatrixAt(s.id, new T.Matrix4());
  }

  /** ชิ้นที่ `id` ของก้อนนี้ชื่ออะไร */
  nameOf(batch: T.Object3D, id = -1) {
    return this.names.get(batch)?.[id];
  }

  free() {
    for (const b of this.batches.values()) b.dispose();
  }
}
