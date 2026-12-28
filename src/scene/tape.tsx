// ผ้าหมึกที่ขึงจากม้วนซ้าย ผ่านเสา ผ่านส้อมยก ไปม้วนขวา ยืดตามส้อมที่ยกขึ้นทุกครั้งที่พิมพ์
import * as T from "three";

const HIGH = 0.98;
const REST = 9.94;
/** x, z, ความสูงตอนพัก และขยับตามส้อมแค่ไหน (0 ไม่ขยับ 1 ขยับเต็มที่) */
const HALF: [number, number, number, number][] = [
  [0.0, 0.3, REST, 1],
  [0.58, 0.3, REST, 1],
  [1.6, 0.3, 10.02, 0.66],
  [3.4, 0.31, 10.2, 0],
  [5.2, 0.66, 10.2, 0],
  [7.15, 1.05, 10.2, 0],
  [8.3, 1.45, 10.27, 0],
  [9.6, 1.93, 10.34, 0],
];
const PATH = [
  ...HALF.slice(1)
    .reverse()
    .map(([x, z, y, k]) => [-x, z, y, k] as const),
  ...HALF,
];

export function makeTape(material: T.Material) {
  const g = new T.PlaneGeometry(1, 1, PATH.length - 1, 1);
  const pos = g.attributes.position as T.BufferAttribute;
  const uv = g.attributes.uv as T.BufferAttribute;
  g.setAttribute("color", new T.BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3));
  const side = material.clone();
  side.side = T.DoubleSide;
  const mesh = new T.Mesh(g, side);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const lift = (up: number) => {
    PATH.forEach(([x, z, y, k], i) => {
      for (const row of [0, 1]) {
        const at = row * PATH.length + i;
        // ยกแล้วแนบเข้าหากระดาษ ก้านพิมพ์จะได้ตีผ่านผ้า
        pos.setXYZ(at, x, y + up * k + (0.5 - row) * HIGH, z - Math.min(1, up) * k * 0.2);
        uv.setXY(at, x, row * HIGH);
      }
    });
    pos.needsUpdate = uv.needsUpdate = true;
    g.computeVertexNormals();
  };
  lift(0);
  return { mesh, lift };
}
