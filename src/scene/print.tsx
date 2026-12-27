// กระดาษที่อยู่บนการ์ดจอ ปั๊มตัวอักษรเพิ่มได้ทีละหลายพันตัวโดยไม่ต้องส่งภาพทั้งแผ่นใหม่
import * as T from "three";
import { type Glyphs, makeStamps, type Stamps, turnOf } from "../lib/ink";
import { BLEED, COLS, type InkKind, type Moulds } from "../lib/inkmaker";
import type { Sheet } from "../lib/paper";

const BATCH = 4096;

const VERT = `
attribute vec4 strike;
uniform vec2 page, tile;
uniform float bleed;
uniform vec2 cells; // แผ่นตราปั๊มมีกี่ช่อง
uniform vec2 part; // ตัวอักษรกินที่กี่ส่วนของช่อง
varying vec2 vAt;
varying float vForce;
void main() {
  vec2 cell = vec2(mod(strike.z, cells.x), floor(strike.z / cells.x));
  vAt = (cell + position.xy * part) / cells;
  vForce = strike.w / 255.0;
  vec2 at = (strike.xy + position.xy * (tile + 2.0 * bleed) - bleed) / page;
  gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
}`;
const FRAG = `
uniform sampler2D atlas;
uniform vec3 ink;
varying vec2 vAt;
varying float vForce;
void main() {
  gl_FragColor = vec4(ink, texture2D(atlas, vAt).a * vForce);
}`;

export class Print {
  readonly target: T.WebGLRenderTarget;
  private scene = new T.Scene();
  private eye = new T.Camera();
  private data = new Float32Array(BATCH * 4);
  private strikes = new T.InstancedBufferAttribute(this.data, 4).setUsage(T.DynamicDrawUsage);
  private shape = new T.InstancedBufferGeometry();
  private material: T.ShaderMaterial;
  private glyphs: Glyphs;
  private scale: number;
  private kind: InkKind = "digital";

  constructor(
    private gl: T.WebGLRenderer,
    glyphs: Glyphs,
    sheet: Sheet,
  ) {
    this.glyphs = glyphs;
    const scale = Math.min(4, 4096 / Math.max(sheet.w, sheet.h));
    this.scale = scale;
    this.target = new T.WebGLRenderTarget(Math.round(sheet.w * scale), Math.round(sheet.h * scale), {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      anisotropy: 8,
    });
    this.shape.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3),
    );
    this.shape.setIndex([0, 2, 1, 0, 3, 2]);
    this.shape.setAttribute("strike", this.strikes);
    this.material = new T.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        page: { value: new T.Vector2(sheet.w, sheet.h) },
        tile: { value: new T.Vector2(glyphs.tileW, glyphs.tileH) },
        bleed: { value: BLEED },
        atlas: { value: null },
        cells: { value: new T.Vector2() },
        part: { value: new T.Vector2() },
        ink: { value: new T.Vector3() },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: T.DoubleSide,
    });
    const mesh = new T.Mesh(this.shape, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  /** เริ่มกระดาษแผ่นใหม่ */
  clear(paper: string, ink: string, moulds: Moulds | null) {
    const kind = moulds?.kind ?? "digital";
    const u = this.material.uniforms;
    if (kind !== this.kind || !u.atlas!.value) {
      (u.atlas!.value as T.Texture | null)?.dispose();
      const s = makeStamps(this.glyphs, this.scale, "#000", moulds);
      u.atlas!.value = atlas(s);
      (u.cells!.value as T.Vector2).set(COLS, s.sheet.height / s.h);
      const { tileW, tileH } = this.glyphs;
      (u.part!.value as T.Vector2).set(
        ((tileW + BLEED * 2) * this.scale) / s.w,
        ((tileH + BLEED * 2) * this.scale) / s.h,
      );
    }
    this.kind = kind;
    const c = new T.Color().setStyle(ink, T.LinearSRGBColorSpace); // เก็บค่าสีตามที่ตาเห็น แปลงทีเดียวตอนวาดกระดาษ
    (this.material.uniforms.ink!.value as T.Vector3).set(c.r, c.g, c.b);
    const old = this.gl.getClearColor(new T.Color());
    const alpha = this.gl.getClearAlpha();
    this.gl.setRenderTarget(this.target);
    this.gl.setClearColor(new T.Color().setStyle(paper, T.LinearSRGBColorSpace), 1);
    this.gl.clear(true, false, false);
    this.gl.setRenderTarget(null);
    this.gl.setClearColor(old, alpha);
  }

  /** ปั๊มครั้งที่ `from` ถึงก่อน `to` ตามลำดับ */
  add(raw: Uint16Array, order: Uint32Array, from: number, to: number) {
    const auto = this.gl.autoClear;
    this.gl.autoClear = false;
    this.gl.setRenderTarget(this.target);
    for (let at = from; at < to; at += BATCH) {
      const n = Math.min(BATCH, to - at);
      for (let k = 0; k < n; k++) {
        const id = order[at + k] ?? 0;
        const i = id * 4;
        this.data[k * 4] = raw[i] ?? 0;
        this.data[k * 4 + 1] = raw[i + 1] ?? 0;
        this.data[k * 4 + 2] = (raw[i + 2] ?? 0) + turnOf(this.kind, id) * this.glyphs.paths.length;
        this.data[k * 4 + 3] = raw[i + 3] ?? 0;
      }
      this.strikes.clearUpdateRanges();
      this.strikes.addUpdateRange(0, n * 4);
      this.strikes.needsUpdate = true;
      this.shape.instanceCount = n;
      this.gl.render(this.scene, this.eye);
    }
    this.gl.setRenderTarget(null);
    this.gl.autoClear = auto;
  }

  free() {
    (this.material.uniforms.atlas!.value as T.Texture | null)?.dispose();
    this.material.dispose();
    this.shape.dispose();
    this.target.dispose();
  }
}

function atlas(s: Stamps) {
  const t = new T.CanvasTexture(s.sheet);
  t.flipY = false;
  t.generateMipmaps = false;
  t.minFilter = T.LinearFilter;
  return t;
}
