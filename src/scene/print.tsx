// กระดาษที่อยู่บนการ์ดจอ ปั๊มตัวอักษรเพิ่มได้ทีละหลายพันตัวโดยไม่ต้องส่งภาพทั้งแผ่นใหม่
import * as T from "three";
import { type Glyphs, makeStamps } from "../lib/ink";
import type { Sheet } from "../lib/paper";

const GRID = 10; // แผ่นรวมตัวอักษร 10 × 10 ช่อง
const BATCH = 4096;

const VERT = `
attribute vec4 strike;
uniform vec2 page, tile;
varying vec2 vAt;
varying float vForce;
void main() {
  vec2 cell = vec2(mod(strike.z, ${GRID}.0), floor(strike.z / ${GRID}.0));
  vAt = (cell + position.xy) / ${GRID}.0;
  vForce = strike.w / 255.0;
  vec2 at = (strike.xy + position.xy * tile) / page;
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

  constructor(
    private gl: T.WebGLRenderer,
    glyphs: Glyphs,
    sheet: Sheet,
  ) {
    const scale = Math.min(4, 4096 / Math.max(sheet.w, sheet.h));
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
        atlas: { value: atlas(glyphs, scale) },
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
  clear(paper: string, ink: string) {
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
        const i = (order[at + k] ?? 0) * 4;
        this.data[k * 4] = raw[i] ?? 0;
        this.data[k * 4 + 1] = raw[i + 1] ?? 0;
        this.data[k * 4 + 2] = raw[i + 2] ?? 0;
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
    (this.material.uniforms.atlas!.value as T.Texture).dispose();
    this.material.dispose();
    this.shape.dispose();
    this.target.dispose();
  }
}

/** ตัวอักษรทุกตัวในภาพเดียว */
function atlas(g: Glyphs, scale: number) {
  const [w, h] = [Math.ceil(g.tileW * scale), Math.ceil(g.tileH * scale)];
  const c = document.createElement("canvas");
  [c.width, c.height] = [w * GRID, h * GRID];
  const ctx = c.getContext("2d");
  // ตราปั๊มมีขอบกันล้นข้างละหนึ่งพิกเซล ตัดออกให้พอดีช่อง
  makeStamps(g, scale, "#000").tiles.forEach((t, i) => {
    ctx?.drawImage(t, 1, 1, w - 1, h - 1, (i % GRID) * w, Math.floor(i / GRID) * h, w - 1, h - 1);
  });
  const t = new T.CanvasTexture(c);
  t.flipY = false;
  t.generateMipmaps = false;
  t.minFilter = T.LinearFilter;
  return t;
}
