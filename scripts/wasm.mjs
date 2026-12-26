// คอมไพล์ตัววาด (Rust) เป็น WebAssembly แล้วสร้างตัวเชื่อมให้หน้าเว็บ
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const engine = join(dirname(fileURLToPath(import.meta.url)), "..", "engine");
const env = { ...process.env, RUSTFLAGS: "-C target-feature=+simd128" };
const run = (cmd, args) => execFileSync(cmd, args, { cwd: engine, stdio: "inherit", env });

run("cargo", ["build", "--release", "--lib", "--target", "wasm32-unknown-unknown", "--target-dir", "target"]);
run("wasm-bindgen", ["--target", "web", "--out-dir", "target/pkg", "target/wasm32-unknown-unknown/release/typist.wasm"]);
