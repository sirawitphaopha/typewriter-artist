// ชิ้นส่วนย่อยที่ใช้ซ้ำของเครื่องพิมพ์ดีด หน่วยเป็นเซนติเมตร
import * as T from "three";

export type Skin = {
  body: T.MeshPhysicalMaterial;
  dark: T.MeshStandardMaterial;
  steel: T.MeshStandardMaterial;
  brass: T.MeshStandardMaterial;
  rubber: T.MeshStandardMaterial;
  ribbon: T.MeshStandardMaterial;
};

export function makeSkin(color: string): Skin {
  return {
    body: new T.MeshPhysicalMaterial({
      color,
      roughness: 0.32,
      metalness: 0.1,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
    }),
    dark: new T.MeshStandardMaterial({ color: 0x15161a, roughness: 0.75, metalness: 0.3 }),
    steel: new T.MeshStandardMaterial({ color: 0xc3c6cc, roughness: 0.28, metalness: 0.95 }),
    brass: new T.MeshStandardMaterial({ color: 0xc9a35a, roughness: 0.35, metalness: 0.9 }),
    rubber: new T.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.92 }),
    ribbon: new T.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.9, side: T.DoubleSide }),
  };
}

export function mesh(g: T.BufferGeometry, m: T.Material, at: [number, number, number] = [0, 0, 0]) {
  const o = new T.Mesh(g, m);
  o.position.set(...at);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}

export const box = (w: number, h: number, d: number, m: T.Material, at?: [number, number, number]) =>
  mesh(new T.BoxGeometry(w, h, d), m, at);

/** แท่งกลมนอนขวาง */
export function rod(r: number, len: number, m: T.Material, at?: [number, number, number], sides = 28) {
  const o = mesh(new T.CylinderGeometry(r, r, len, sides), m, at);
  o.rotation.z = Math.PI / 2;
  return o;
}

/** แผ่นที่มีรูปร่างด้านข้างตามจุด (z, y) หนาไปตามแกน x */
export function plate(points: [number, number][], thick: number, m: T.Material, x: number, bevel = 0.18) {
  const s = new T.Shape(points.map(([z, y]) => new T.Vector2(-z, y)));
  const g = new T.ExtrudeGeometry(s, {
    depth: thick,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 4,
    curveSegments: 12,
  });
  g.translate(0, 0, -thick / 2);
  g.rotateY(Math.PI / 2);
  return mesh(g, m, [x, 0, 0]);
}

export function label(lines: string[], ring: number): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#f4ecd6";
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "#2a2620";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(64, 64, ring, 0, 7);
    ctx.stroke();
    ctx.fillStyle = "#1d1a16";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const one = lines.length === 1;
    ctx.font = `600 ${one ? 62 : 44}px Georgia, serif`;
    lines.forEach((t, i) => ctx.fillText(t, 64, one ? 68 : 42 + i * 48));
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** ไม้บรรทัดบนแคร่ */
export function ruler(width: number): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 48;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#b8b4a6";
    ctx.fillRect(0, 0, 2048, 48);
    ctx.fillStyle = "#1c1b18";
    ctx.font = "600 20px Georgia, serif";
    ctx.textAlign = "center";
    const n = Math.floor(width / 0.254);
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * 2048;
      ctx.fillRect(x - 0.8, 0, 1.6, i % 10 === 0 ? 20 : i % 5 === 0 ? 14 : 8);
      if (i % 10 === 0 && i > 0 && i < n) ctx.fillText(String(i), x, 42);
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
