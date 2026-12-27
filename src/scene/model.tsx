// เปิดไฟล์เครื่องพิมพ์ดีดที่ปั้นจาก Blender แล้วแยกเป็นกลุ่มที่ขยับด้วยกัน
import * as T from "three";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import url from "./model/machine.glb?url";
import type { SkinId } from "./skin";

/** origin คือจุดหมุน · data คือค่าที่ blender/keys.py ฝากมา เช่น ทิศตอนพักกับตอนตี */
export type Node = {
  origin: T.Vector3;
  data: Record<string, number | number[]>;
  parts: { skin: SkinId; shape: T.BufferGeometry }[];
};
export type Model = { nodes: Map<string, Node>; pieces: number };

async function open(): Promise<Model> {
  const draco = new DRACOLoader();
  try {
    const { scene } = await new GLTFLoader().setDRACOLoader(draco).loadAsync(url);
    const root = scene.getObjectByName("machine");
    if (!root) throw new Error("ไฟล์เครื่องพิมพ์ดีดไม่ครบ");
    const nodes = new Map<string, Node>();
    for (const n of root.children) {
      const parts = n.children.flatMap((c) =>
        c instanceof T.Mesh
          ? [{ skin: (c.material as T.Material).name as SkinId, shape: c.geometry as T.BufferGeometry }]
          : [],
      );
      nodes.set(n.name, { origin: n.position.clone(), data: n.userData, parts });
    }
    return { nodes, pieces: Number(root.userData.pieces) };
  } finally {
    draco.dispose();
  }
}

let once: Promise<Model> | undefined;
/** โหลดครั้งเดียว ใช้ซ้ำทุกครั้งที่เปลี่ยนกระดาษ ล้มแล้วลองใหม่ได้ */
export const loadModel = () =>
  (once ??= open().catch((e: unknown) => {
    once = undefined;
    throw e;
  }));
