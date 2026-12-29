// เครื่องพิมพ์ดีดโบราณที่ปั้นจาก Blender ต่อแคร่ให้ยาวตามกระดาษ และสั่งกลไกทุกชิ้นให้ขยับตามกัน
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { KEYS } from "./keys";
import type { Model, Node } from "./model";
import { Rig } from "./rig";
import { makeSkin, ruler, SKINS } from "./skin";
import { makeTape } from "./tape";
import { type Part, partOf } from "./pick";

/** จุดที่ก้านพิมพ์ตีลงบนกระดาษ */
export const HIT = new T.Vector3(0, 11, 0);
export const ROLL = 1.9; // รัศมีลูกกลิ้ง
/** กดยกแคร่แล้วกระดาษสูงขึ้นเท่านี้ ตรงกับ LIFT ใน blender/keys.py */
export const LIFT = 0.62;
const INCH = 2.54;
const TRAVEL = 0.75; // แป้นกดลงลึกสุด

export type Machine = {
  root: T.Group;
  carriage: T.Group;
  /** จำนวนชิ้นส่วนของเครื่องที่ต่อแคร่แล้ว */
  pieces: number;
  setColor: (c: string) => void;
  /** แป้น `i` กดลง `down` และก้านยกขึ้น `swing` ค่า 0 ถึง 1 */
  pose: (i: number, down: number, swing: number) => void;
  /** กลไกรวม ค่า 0 ถึง 1 · x กับ feed คือตำแหน่งแคร่กับกระดาษเป็นเซนติเมตร · typed คือพิมพ์ไปแล้วกี่ครั้ง */
  move: (m: {
    x: number;
    feed: number;
    peak: number;
    shift: number;
    space: number;
    back: number;
    ring: number;
    typed: number;
  }) => void;
  /** กดแป้นข้างเครื่อง ถอยหลัง แท็บ ล็อก ปลดกั้นหน้า `down` 0 ถึง 1 */
  tap: (name: string, down: number) => void;
  /** เส้นสายตานี้โดนชิ้นไหนที่สั่งได้ */
  find: (ray: T.Raycaster) => Part | null;
  /** ชิ้นชื่อนี้อยู่ตรงไหน หันมุมไหน ใช้ตอนตรวจ */
  at: (name: string) => T.Matrix4 | undefined;
  free: () => void;
};

const X = new T.Vector3(1, 0, 0);
const Y = new T.Vector3(0, 1, 0);
const Z = new T.Vector3(0, 0, 1);
const vec = (v: number | number[] | undefined) => new T.Vector3(...(v as T.Vector3Tuple));

/** รวมชิ้นที่ไม่ขยับเทียบกันเป็นก้อนเดียวต่อวัสดุ */
function weld(list: { node: Node; at: T.Matrix4 }[], skins: ReturnType<typeof makeSkin>) {
  const group = new T.Group();
  for (const id of SKINS) {
    const shapes = list.flatMap(({ node, at }) =>
      node.parts.filter((p) => p.skin === id).map((p) => p.shape.clone().applyMatrix4(at)),
    );
    if (shapes.length === 0) continue;
    const mesh = new T.Mesh(mergeGeometries(shapes), skins[id]);
    shapes.forEach((s) => s.dispose());
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

export function buildMachine({ nodes, pieces }: Model, paperW: number, color: string, thai = false): Machine {
  const skins = makeSkin(color, thai);
  const need = (name: string) => {
    const n = nodes.get(name);
    if (!n) throw new Error(`เครื่องพิมพ์ดีดขาดชิ้น ${name}`);
    return n;
  };
  const place = (name: string, x = 0, wide = 1) => {
    const n = need(name);
    return { node: n, at: new T.Matrix4().makeScale(wide, 1, 1).setPosition(n.origin.x + x, n.origin.y, n.origin.z) };
  };

  // แคร่ยาวเป็นท่อน ท่อนละหนึ่งนิ้ว
  const inches = Math.ceil(Math.max(24, paperW + 3.5) / INCH);
  const half = (inches * INCH) / 2;
  const bail = Math.min(paperW / 2 - 1.6, 6);
  const mids = Array.from({ length: inches }, (_, i) => place("c_mid", (i + 0.5) * INCH - half));
  const carriage = weld(
    [
      place("c_stretch", 0, half * 2),
      place("platen", 0, half * 2),
      ...mids,
      place("c_l", -half),
      place("c_r", half),
      place("bail_l", -bail),
      place("bail_r", bail),
      place("stop_l", -Math.min(paperW / 2, half - 1)),
      place("stop_r", Math.min(paperW / 2, half - 1)),
    ],
    skins,
  );
  carriage.name = "carriage";
  const scale = new T.Mesh(
    new T.PlaneGeometry(half * 2, 0.56),
    new T.MeshStandardMaterial({ map: ruler(half * 2), roughness: 0.42, metalness: 0.5 }),
  );
  scale.position.set(0, 9.9, 0.02); // ขอบล่างพ้นฝาบนกับหัวสกรู
  scale.rotation.x = -0.25;
  carriage.add(scale);
  const rolls = (["turn_l", "turn_r"] as const).map((name, i) => {
    const g = weld([{ node: need(name), at: new T.Matrix4() }], skins);
    g.position.copy(need(name).origin).setX(i ? half : -half);
    g.name = name;
    carriage.add(g);
    return g;
  });
  // เฟืองลูกยางป้อนกระดาษ ขบอยู่กับเฟืองบนแกนลูกกลิ้ง จึงหมุนกลับทางกัน
  const feeders = (["feed_0", "feed_1"] as const).map((name) => {
    const n = need(name);
    const g = weld([{ node: n, at: new T.Matrix4() }], skins);
    g.position.copy(n.origin).setX(-half);
    carriage.add(g);
    return { g, ratio: Number(n.data.ratio) };
  });
  const handle = weld([{ node: need("return"), at: new T.Matrix4() }], skins);
  handle.name = "return";
  handle.position.copy(need("return").origin);
  handle.position.x -= half;
  carriage.add(handle);

  const still = new Set([
    "body",
    "c_stretch",
    "platen",
    "c_mid",
    "c_l",
    "c_r",
    "turn_l",
    "turn_r",
    "return",
    "feed_0",
    "feed_1",
    "bail_l",
    "bail_r",
    "stop_l",
    "stop_r",
  ]);
  const rig = new Rig(
    [...nodes].filter(([n]) => !still.has(n)),
    skins,
  );
  const tape = makeTape(skins.ribbon);
  const root = new T.Group();
  const body = weld([place("body")], skins);
  root.add(body, rig.root, tape.mesh, carriage);

  const m = new T.Matrix4();
  const q = new T.Quaternion();
  const one = new T.Vector3(1, 1, 1);
  const none = new T.Quaternion();
  /** หมุนกลุ่มรอบจุดหมุนของมันเอง และเลื่อนขึ้นได้ */
  const rotate = (name: string, axis: T.Vector3, angle: number, up = 0) => {
    const o = need(name).origin;
    rig.set(name, m.compose(new T.Vector3(o.x, o.y + up, o.z), q.setFromAxisAngle(axis, angle), one));
  };
  /** กดคันโยก คืนมุมที่หมุนไป */
  const press = (name: string, down: number) => {
    const angle = Math.atan((down * TRAVEL) / Number(need(name).data.reach));
    rotate(name, X, angle);
    return angle;
  };

  const levers = KEYS.map((_, i) => {
    const [bar, link] = [need(`bar_${i}`), need(`link_${i}`)];
    return {
      rest: new T.Quaternion().setFromUnitVectors(vec(bar.data.hit), vec(bar.data.rest)),
      pivot: bar.origin,
      heel: link.origin.clone().sub(bar.origin),
      foot: vec(link.data.foot),
      axle: need(`key_${i}`).origin,
    };
  });
  const [heel, foot, was] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  const swingQ = new T.Quaternion();
  const linkQ = new T.Quaternion();
  const pose: Machine["pose"] = (i, down, swing) => {
    const l = levers[i];
    if (!l) return;
    const angle = press(`key_${i}`, down);
    swingQ.slerpQuaternions(l.rest, none, swing);
    rig.set(`bar_${i}`, m.compose(l.pivot, swingQ, one));
    // ลวดดึงวิ่งจากส้นก้านพิมพ์ไปที่คันโยก ปลายทั้งสองขยับคนละทาง
    heel.copy(l.heel).applyQuaternion(q.copy(l.rest).invert().premultiply(swingQ)).add(l.pivot);
    foot.copy(l.foot).sub(l.axle).applyAxisAngle(X, angle).add(l.axle);
    was.copy(l.foot).sub(l.pivot).sub(l.heel);
    foot.sub(heel);
    linkQ.setFromUnitVectors(was.clone().normalize(), foot.clone().normalize());
    const k = foot.length() / was.length();
    rig.set(`link_${i}`, m.compose(heel, linkQ, new T.Vector3(1, k, 1)));
    const spring = need(`spring_${i}`);
    const long = Number(spring.data.length);
    const drop = Math.sin(angle) * (spring.origin.z - l.axle.z);
    rig.set(`spring_${i}`, m.compose(spring.origin, none, new T.Vector3(1, (long + drop) / long, 1)));
  };
  KEYS.forEach((_, i) => pose(i, 0, 0));

  const gear = Number(need("escape").data.radius);
  const drum = Number(need("drum").data.radius);
  return {
    root,
    carriage,
    pieces: pieces + (inches - 1) * Number(need("c_mid").data.pieces),
    setColor: (c) => skins.enamel.color.set(c),
    pose,
    move({ x, feed, peak, shift, space, back, ring, typed }) {
      carriage.position.set(x, shift * LIFT, 0);
      for (const r of rolls) r.rotation.x = -feed / ROLL;
      for (const f of feeders) f.g.rotation.x = (feed / ROLL) * f.ratio;
      handle.rotation.y = -back * 0.55;
      press("shift_l", shift);
      press("shift_r", shift);
      press("space", space * 0.8);
      const up = Math.min(1, peak * 1.5) * (0.98 + shift * LIFT);
      rotate("vibrator", X, 0, up);
      tape.lift(up);
      rotate("escape", Z, x / gear);
      rotate("dogs", Z, Math.sin(peak * Math.PI) * 0.16);
      rotate("drum", Z, x / drum);
      rotate("hammer", Z, Math.sin(ring * Math.PI) * -0.16);
      // เพลาขับผ้าหมึก เฟืองดอกจอกทุกคู่ฟันเท่ากัน จึงหมุนเท่ากัน ต่างแค่ทิศ
      const turn = typed * 0.01;
      for (const s of ["spool_l", "spool_r", "drive_v_l", "drive_v_r"]) rotate(s, Y, turn);
      for (const s of ["drive_a_l", "drive_a_r"]) rotate(s, Z, turn);
      rotate("drive_c", X, -turn);
    },
    tap: (name, down) => void press(name, down),
    find(ray) {
      const hit = ray.intersectObjects([rig.root, carriage], true)[0];
      if (!hit) return null;
      // ตัวถังบังอยู่ข้างหน้า คนใช้เห็นแผ่นเหล็ก ไม่ใช่แป้นข้างใน นับเป็นที่ว่าง
      const { far } = ray;
      ray.far = hit.distance - 0.01;
      const hidden = ray.intersectObject(body, true).length > 0;
      ray.far = far;
      if (hidden) return null;
      const name = rig.nameOf(hit.object, hit.batchId);
      if (name) return partOf(name);
      if (hit.object.name === "paper" && hit.uv && hit.face) {
        // ส่วนที่ยังไม่ได้พิมพ์พาดอยู่หลังลูกกลิ้ง หันหลังให้คนดู กดแล้วชี้จุดพิมพ์ไม่ได้
        const front = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).dot(ray.ray.direction) < 0;
        return front ? { id: "paper", x: hit.uv.x, y: 1 - hit.uv.y } : { id: "carriage" };
      }
      return partOf(hit.object.parent?.name ?? "") ?? { id: "carriage" };
    },
    at: (name) => {
      const i = ["feed_0", "feed_1"].indexOf(name);
      return i < 0 ? rig.at(name) : feeders[i]!.g.matrixWorld.clone();
    },
    free() {
      rig.free();
      // three.js ไม่คืนลายตามวัสดุให้ ต้องไล่คืนเอง ไม้บรรทัดกับผ้าหมึกมีวัสดุของตัวเอง
      for (const m of [...Object.values(skins), scale.material, tape.mesh.material]) {
        for (const v of Object.values(m)) if (v instanceof T.Texture) v.dispose();
        m.dispose();
      }
    },
  };
}
