// กล้อง แสง พื้น และตัวแสดงผลของเวทีสามมิติ
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { HIT } from "./machine";

export type Shot = "whole" | "near" | "top" | "gear";
/** ตำแหน่งกล้องกับจุดที่มอง */
export type Eye = { at: T.Vector3Tuple; to: T.Vector3Tuple };

const SHOTS: Record<Shot, [T.Vector3Tuple, T.Vector3Tuple]> = {
  whole: [
    [14, 30, 80],
    [0, 15, 2],
  ],
  near: [
    [2.5, 19, 17],
    [0, 11.6, 0],
  ],
  top: [
    [0, 52, 24],
    [0, 11, 2],
  ],
  gear: [
    [21, 27, 19],
    [0.5, 8, 2],
  ],
};

export class View {
  /** มีอะไรเปลี่ยน ต้องวาดจอใหม่ */
  dirty = true;
  readonly gl: T.WebGLRenderer;
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(32, 1, 0.5, 400);
  private orbit: OrbitControls;
  private watch: ResizeObserver;
  /** แสงสะท้อนรอบห้อง กับดวงอาทิตย์ที่มีแผนที่เงา ต้องคืนเอง */
  private room: T.WebGLRenderTarget;
  private sun = new T.DirectionalLight(0xfff4e2, 2.6);

  constructor(private host: HTMLElement) {
    this.gl = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.gl.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = T.PCFShadowMap;
    this.gl.toneMapping = T.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.18;
    host.append(this.gl.domElement);
    this.gl.domElement.style.display = "block";
    const pm = new T.PMREMGenerator(this.gl);
    const walls = new RoomEnvironment();
    this.room = pm.fromScene(walls, 0.04);
    walls.dispose();
    this.scene.environment = this.room.texture;
    this.scene.environmentIntensity = 0.6;
    pm.dispose();
    this.lights();
    this.orbit = new OrbitControls(this.camera, this.gl.domElement);
    this.orbit.enableDamping = true;
    this.orbit.minDistance = 3; // ซูมเข้าไปดูฟันเฟืองทีละซี่ได้
    this.orbit.maxPolarAngle = Math.PI * 0.52;
    this.orbit.addEventListener("change", () => (this.dirty = true));
    this.look("whole");
    this.watch = new ResizeObserver(() => this.resize());
    this.watch.observe(host);
  }

  private lights() {
    const { sun } = this;
    sun.position.set(-18, 52, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.radius = 4;
    Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 2, far: 130 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.04;
    const fill = new T.DirectionalLight(0xdfe8ff, 0.7);
    fill.position.set(24, 18, 10);
    const floor = new T.Mesh(new T.PlaneGeometry(400, 400), new T.ShadowMaterial({ opacity: 0.2 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(sun, fill, floor);
  }

  look(shot: Shot, mm: [number, number] = [210, 297]) {
    const [eye, to] = SHOTS[shot];
    this.camera.position.set(...eye);
    this.orbit.target.set(...to);
    if (shot === "whole") {
      // ถอยจนเห็นตั้งแต่ฐานเครื่องถึงปลายกระดาษตอนพิมพ์เสร็จ
      const [w, h] = mm;
      const tall = Math.max(44, HIT.y + h / 10 + 8);
      const wide = Math.max(40, w / 5 + 8);
      const half = Math.tan(((this.camera.fov / 2) * Math.PI) / 180);
      const far = Math.max(tall / 2 / half, wide / 2 / half / this.camera.aspect) * 1.12;
      this.orbit.target.set(0, tall * 0.42 - 2, 4);
      this.camera.position
        .normalize()
        .multiplyScalar(far)
        .add(new T.Vector3(0, tall * 0.2, 0));
    }
    this.orbit.maxDistance = 170;
    this.orbit.update();
    this.dirty = true;
  }

  get eye(): Eye {
    return { at: this.camera.position.toArray(), to: this.orbit.target.toArray() };
  }
  set eye({ at, to }: Eye) {
    this.camera.position.set(...at);
    this.orbit.target.set(...to);
    this.orbit.update();
    this.dirty = true;
  }

  /** เมาส์จับเครื่องอยู่ กล้องต้องอยู่นิ่ง */
  hold(on: boolean) {
    this.orbit.enabled = !on;
  }

  draw() {
    this.orbit.update();
    if (!this.dirty || this.gl.domElement.width < 2) return;
    this.dirty = false;
    this.gl.render(this.scene, this.camera);
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (w < 2 || h < 2) return;
    this.gl.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 1.1 ? 44 : 32;
    this.camera.updateProjectionMatrix();
    this.gl.render(this.scene, this.camera);
  }

  /** เอาของออกจากฉากและคืนหน่วยความจำ */
  drop(o: T.Object3D) {
    this.scene.remove(o);
    o.traverse((c) => {
      if (c instanceof T.Mesh) c.geometry.dispose();
    });
  }

  free() {
    this.watch.disconnect();
    this.orbit.dispose();
    this.drop(this.scene);
    this.sun.dispose();
    this.room.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss(); // คืนแรมการ์ดจอเดี๋ยวนี้ ไม่รอเบราว์เซอร์เก็บเอง
    this.gl.domElement.remove();
  }
}
