// เครื่องพิมพ์ดีดโบราณ ปั้นด้วยโค้ดทั้งตัว ไม่ใช้โมเดลสำเร็จ ไม่ใส่ยี่ห้อ
import * as T from "three";
import { KEYS } from "./keys";
import { box, label, makeSkin, mesh, plate, rod, ruler } from "./parts";

/** จุดที่ก้านพิมพ์ตีลงบนกระดาษ */
export const HIT = new T.Vector3(0, 11, 0);
export const ROLL = 1.9; // รัศมีลูกกลิ้ง

type Lever = { bar: T.Group; rest: T.Quaternion; hit: T.Quaternion; key: T.Group; keyY: number };

export type Machine = {
  root: T.Group;
  carriage: T.Group;
  platen: T.Object3D;
  ribbon: T.Object3D;
  spools: T.Object3D[];
  setColor: (c: string) => void;
  /** แป้น `i` กดลง `down` และก้านยกขึ้น `swing` ค่า 0 ถึง 1 */
  pose: (i: number, down: number, swing: number) => void;
  shift: (down: number) => void;
};

const UP = new T.Vector3(0, 1, 0);

export function buildMachine(paperW: number, color: string): Machine {
  const skin = makeSkin(color);
  const root = new T.Group();
  frame(root, skin);
  const levers = KEYS.map((_, i) => lever(root, skin, i));
  const shifts = extras(root, skin);
  const spools = [-8.6, 8.6].map((x) => spool(root, skin, x));
  const ribbon = mesh(new T.PlaneGeometry(1.7, 0.5), skin.ribbon, [0, HIT.y - 1.05, 0.2]);
  root.add(ribbon);
  for (const s of [-1, 1]) {
    // ผ้าหมึกจากตลับมาถึงจุดพิมพ์
    const o = mesh(new T.PlaneGeometry(6.5, 0.5), skin.ribbon, [s * 4.0, HIT.y - 1.2, 0.85]);
    o.rotation.y = -s * 0.2;
    root.add(o);
  }
  const { carriage, platen } = makeCarriage(skin, paperW);
  root.add(carriage);
  const q = new T.Quaternion();
  return {
    root,
    carriage,
    platen,
    ribbon,
    spools,
    setColor: (c) => skin.body.color.set(c),
    pose(i, down, swing) {
      const l = levers[i];
      if (!l) return;
      l.key.position.y = l.keyY - down * 0.75;
      l.bar.quaternion.copy(q.slerpQuaternions(l.rest, l.hit, swing));
    },
    shift: (down) => shifts.forEach((s) => (s.position.y = 2.9 - down * 0.5)),
  };
}

function frame(root: T.Group, k: ReturnType<typeof makeSkin>) {
  const side: [number, number][] = [
    [13.4, 0.7],
    [13.9, 1.5],
    [13.4, 2.3],
    [9.5, 3.6],
    [6.6, 5.2],
    [5.2, 7.6],
    [4.0, 9.0],
    [1.8, 9.5],
    [-3.8, 9.3],
    [-6.2, 7.6],
    [-7.0, 4.0],
    [-7.0, 0.7],
  ];
  for (const x of [-14.2, 14.2]) root.add(plate(side, 1.1, k.body, x, 0.25));
  // ท้องเครื่องกับแผ่นหน้าใต้แป้น
  root.add(box(28, 0.8, 20, k.dark, [0, 1.1, 3.2]));
  root.add(
    plate(
      [
        [13.9, 0.8],
        [14.1, 1.7],
        [13.3, 2.0],
        [12.9, 0.8],
      ],
      27.6,
      k.body,
      0,
      0.12,
    ),
  );
  root.add(box(28, 7.6, 0.6, k.body, [0, 5, -6.6]));
  // ฝาบนซ้ายขวา เว้นกลางไว้ให้เห็นก้านพิมพ์
  const deck: [number, number][] = [
    [5.3, 7.4],
    [4.2, 9.0],
    [2.0, 9.4],
    [2.0, 8.9],
    [3.8, 8.5],
    [4.9, 7.2],
  ];
  for (const x of [-9.4, 9.4]) root.add(plate(deck, 8.6, k.body, x, 0.1));
  for (const x of [-9.4, 9.4]) root.add(box(8.6, 4.4, 0.4, k.body, [x, 5.4, 5.5]));
  // เส้นทองบนแผ่นหน้า
  for (const x of [-9.4, 9.4]) {
    for (const [w, h, dx, dy] of [
      [7.2, 0.05, 0, 1.6],
      [7.2, 0.05, 0, -1.2],
      [0.05, 2.8, -3.6, 0.2],
      [0.05, 2.8, 3.6, 0.2],
    ] as const)
      root.add(box(w, h, 0.02, k.brass, [x + dx, 5.4 + dy, 5.72]));
  }
  // อ่างก้านพิมพ์ วงแหวนครึ่งวงที่ก้านเสียบอยู่
  const ring = mesh(new T.TorusGeometry(2.3, 0.34, 14, 60, Math.PI * 1.1), k.steel, [0, 7.5, 1.9]);
  ring.rotation.set(-Math.PI / 2 + 0.35, 0, Math.PI * 1.45 + Math.PI / 2);
  ring.rotation.z = -Math.PI * 1.05;
  root.add(ring);
  root.add(box(9.6, 0.3, 6.4, k.dark, [0, 5.6, 3.4]));
  root.add(box(29.4, 0.7, 0.5, k.steel, [0, 9.75, -3.4])); // รางแคร่
  for (const x of [-12.6, 12.6])
    for (const z of [-5, 11.6]) root.add(mesh(new T.CylinderGeometry(0.9, 1.1, 0.8, 24), k.rubber, [x, 0.4, z]));
}

/** ตำแหน่งแป้นบนขั้นบันไดสี่แถว */
function spot(i: number): [number, number, number] {
  const key = KEYS[i];
  if (!key) return [0, 0, 0];
  const x = (key.col - (key.count - 1) / 2) * 1.86 + [-0.3, 0.1, -0.35, -0.6][key.row]!;
  return [x, 6.0 - key.row * 0.95, 6.9 + key.row * 1.75];
}

function lever(root: T.Group, k: ReturnType<typeof makeSkin>, i: number): Lever {
  const [x, y, z] = spot(i);
  const spec = KEYS[i];
  const key = new T.Group();
  key.position.set(x, y, z);
  const letter = spec && /[a-z]/.test(spec.low);
  const face = new T.MeshPhysicalMaterial({
    map: label(spec ? (letter ? [spec.high] : [spec.high, spec.low]) : [], 54),
    roughness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  key.add(mesh(new T.CylinderGeometry(0.7, 0.7, 0.16, 32), k.steel));
  const top = mesh(new T.CircleGeometry(0.64, 32), face, [0, 0.1, 0]);
  top.rotation.x = -Math.PI / 2;
  const rim = mesh(new T.TorusGeometry(0.7, 0.075, 10, 36), k.steel, [0, 0.08, 0]);
  rim.rotation.x = Math.PI / 2;
  key.add(top, rim, mesh(new T.CylinderGeometry(0.09, 0.09, 1.5, 8), k.steel, [0, -0.8, 0]));
  root.add(key);
  const arm = box(0.14, 0.34, z - 1.5, k.steel, [x * 0.8, y - 1.75, (z + 1.5) / 2]);
  arm.lookAt(x, y - 1.45, z);
  root.add(arm);

  // ก้านพิมพ์ เรียงเป็นพัดรอบจุดที่ตี สลับซ้ายขวาตามคอลัมน์จริง
  const t = (((i * 17) % KEYS.length) / (KEYS.length - 1)) * 2 - 1;
  const a = t * 1.42;
  const pivot = new T.Vector3(Math.sin(a) * 2.3, 7.5 + (1 - Math.cos(a)) * 0.9, 1.5 + Math.cos(a) * 0.75);
  const aim = HIT.clone().sub(pivot);
  const len = aim.length();
  const lie = new T.Vector3(Math.sin(a) * 1.05, 0.12 + Math.abs(t) * 0.42, Math.cos(a) * 0.95 + 0.1).normalize();
  const bar = new T.Group();
  bar.position.copy(pivot);
  const stick = box(0.09, len - 0.3, 0.2, k.steel, [0, (len - 0.3) / 2, 0]);
  const head = box(0.22, 0.62, 0.3, k.steel, [0, len - 0.32, -0.02]);
  bar.add(stick, head);
  const rest = new T.Quaternion().setFromUnitVectors(UP, lie);
  const hit = new T.Quaternion().setFromUnitVectors(UP, aim.normalize());
  bar.quaternion.copy(rest);
  root.add(bar);
  return { bar, rest, hit, key, keyY: y };
}

function extras(root: T.Group, k: ReturnType<typeof makeSkin>) {
  const cream = new T.MeshPhysicalMaterial({ color: 0xf0e8d2, roughness: 0.3, clearcoat: 1 });
  const space = mesh(new T.CapsuleGeometry(0.42, 13, 6, 18), k.dark, [0, 2.25, 13.3]);
  space.rotation.z = Math.PI / 2;
  root.add(space);
  return [-12.2, 11.2].map((x) => {
    const g = new T.Group();
    g.position.set(x, 2.9, 12.15);
    const cap = mesh(new T.CylinderGeometry(0.78, 0.78, 0.2, 32), cream);
    const rim = mesh(new T.TorusGeometry(0.78, 0.09, 10, 36), k.steel, [0, 0.06, 0]);
    rim.rotation.x = Math.PI / 2;
    g.add(cap, rim, mesh(new T.CylinderGeometry(0.1, 0.1, 1.4, 8), k.steel, [0, -0.7, 0]));
    root.add(g);
    return g;
  });
}

function spool(root: T.Group, k: ReturnType<typeof makeSkin>, x: number) {
  const g = new T.Group();
  g.position.set(x, 9.75, 1.9);
  g.add(mesh(new T.CylinderGeometry(2.1, 2.1, 0.12, 40), k.steel, [0, 0.55, 0]));
  g.add(mesh(new T.CylinderGeometry(2.1, 2.1, 0.12, 40), k.steel, [0, -0.35, 0]));
  g.add(mesh(new T.CylinderGeometry(1.6, 1.6, 0.8, 32), k.ribbon, [0, 0.1, 0]));
  g.add(mesh(new T.CylinderGeometry(0.4, 0.4, 0.3, 6), k.brass, [0, 0.72, 0]));
  for (let i = 0; i < 5; i++) {
    const hole = mesh(new T.CylinderGeometry(0.3, 0.3, 0.02, 16), k.dark);
    hole.position.set(Math.cos(i * 1.2566) * 1.25, 0.62, Math.sin(i * 1.2566) * 1.25);
    g.add(hole);
  }
  root.add(g);
  return g;
}

function makeCarriage(k: ReturnType<typeof makeSkin>, paperW: number) {
  const carriage = new T.Group();
  const w = Math.max(24, paperW + 3.5);
  const y = HIT.y;
  const platen = rod(ROLL - 0.03, w, k.rubber, [0, y, -ROLL], 48);
  carriage.add(platen);
  for (const s of [-1, 1]) {
    const cheek: [number, number][] = [
      [0.9, 8.9],
      [1.2, 10.4],
      [0.4, 12.6],
      [-1.6, 13.6],
      [-4.4, 13.0],
      [-5.0, 10.4],
      [-4.4, 8.9],
    ];
    carriage.add(plate(cheek, 0.5, k.body, s * (w / 2 + 0.5), 0.14));
    carriage.add(rod(0.35, 1.6, k.steel, [s * (w / 2 + 1.4), y, -ROLL]));
    const knob = rod(1.35, 1.1, k.rubber, [s * (w / 2 + 2.5), y, -ROLL], 18);
    carriage.add(knob, rod(1.4, 0.12, k.brass, [s * (w / 2 + 3.08), y, -ROLL], 36));
  }
  carriage.add(box(w, 0.5, 1.1, k.steel, [0, 9.55, -4.2]), box(w, 0.35, 0.5, k.dark, [0, 9.35, -0.3]));
  // ไม้บรรทัดหน้าลูกกลิ้ง
  const scale = mesh(
    new T.PlaneGeometry(w, 0.6),
    new T.MeshStandardMaterial({ map: ruler(w), roughness: 0.4, metalness: 0.5 }),
    [0, 9.75, 0.02],
  );
  carriage.add(scale);
  // แผงรองกระดาษด้านหลัง
  const rest = box(w - 1, 6.4, 0.16, k.body, [0, y + 3.7, -6.4]);
  rest.rotation.x = -0.5;
  carriage.add(rest);
  // ราวหนีบกระดาษ
  carriage.add(rod(0.11, w - 0.4, k.steel, [0, y + 2.6, 0.55]));
  for (const s of [-1, 1]) {
    carriage.add(rod(0.36, 1.1, k.rubber, [s * Math.min(paperW / 2 - 1.6, 6), y + 2.6, 0.55]));
    const arm = box(0.16, 3.4, 0.4, k.steel, [s * (w / 2 - 0.2), y + 1.4, -0.25]);
    arm.rotation.x = 0.45;
    carriage.add(arm);
  }
  // คันปัดแคร่
  const pull = new T.Group();
  pull.position.set(-w / 2 - 0.9, y + 1.6, -0.6);
  const blade = box(0.35, 0.16, 6.2, k.steel, [0, 0, 3]);
  const tip = mesh(new T.SphereGeometry(0.5, 20, 14), k.steel, [0, 0, 6.2]);
  tip.scale.set(1, 0.5, 1.5);
  pull.add(blade, tip);
  pull.rotation.set(0.25, -0.5, 0);
  carriage.add(pull);
  return { carriage, platen };
}
