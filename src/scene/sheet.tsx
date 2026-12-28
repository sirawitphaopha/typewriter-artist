// แผ่นกระดาษที่พันรอบลูกกลิ้ง ขอบบนลอยพ้นเครื่องขึ้นมา ส่วนที่ยังไม่ได้พิมพ์ห้อยอยู่ข้างหลัง
import * as T from "three";
import { HIT, ROLL } from "./machine";

const STEPS = 110;
const GAP = 0.03;

export type PaperMesh = { mesh: T.Mesh; feed: (cm: number) => void; free: () => void };

/** จุดบนแนวกระดาษที่ห่างจากจุดพิมพ์ `s` เซนติเมตร ค่าบวกคือเหนือจุดพิมพ์ */
function track(s: number, out: T.Vector2) {
  const r = ROLL + GAP;
  if (s >= 0) {
    // ขึ้นตรงก่อน แล้วเอนไปข้างหลังทีละน้อย
    const bend = 0.036;
    const lean = Math.min(s * bend, 0.3);
    const turn = 0.3 / bend;
    const c = Math.min(s, turn);
    const y = Math.sin(c * bend) / bend;
    const z = -(1 - Math.cos(c * bend)) / bend;
    const more = Math.max(0, s - turn);
    return out.set(y + more * Math.cos(lean), z - more * Math.sin(lean));
  }
  const a = -s / r;
  const end = Math.PI * 1.12;
  if (a <= end) return out.set(-r * Math.sin(a), -r + r * Math.cos(a));
  const more = (a - end) * r;
  const lean = 0.5;
  return out.set(-r * Math.sin(end) + more * Math.cos(lean), -r + r * Math.cos(end) - more * Math.sin(lean));
}

export function makeSheet(w: number, h: number, map: T.Texture): PaperMesh {
  const g = new T.PlaneGeometry(w, h, 1, STEPS);
  const front = new T.MeshStandardMaterial({ map, roughness: 0.95, side: T.DoubleSide });
  // ภาพบนกระดาษเก็บค่าสีตามที่ตาเห็น ต้องแปลงเป็นค่าของแสงก่อน และด้านหลังกระดาษไม่มีหมึก
  front.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <map_fragment>",
      "vec4 seen = gl_FrontFacing ? texture2D(map, vMapUv) : textureLod(map, vec2(0.001), 0.0); diffuseColor.rgb *= pow(seen.rgb, vec3(2.2));",
    );
  };
  const mesh = new T.Mesh(g, front);
  mesh.name = "paper";
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const pos = g.attributes.position as T.BufferAttribute;
  const at = new T.Vector2();
  return {
    mesh,
    feed(cm) {
      for (let i = 0; i <= STEPS; i++) {
        track(cm - (i / STEPS) * h, at);
        for (let j = 0; j < 2; j++) pos.setXYZ(i * 2 + j, (j - 0.5) * w, HIT.y + at.x, HIT.z + GAP + at.y);
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
    },
    free() {
      g.dispose();
      front.dispose();
    },
  };
}
