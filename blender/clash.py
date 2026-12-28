"""หาชิ้นส่วนที่ทะลุกัน ขยับเครื่องทุกท่าที่หน้าเว็บสั่งได้ แล้วดูว่าผิวของชิ้นที่ขยับคนละกลุ่มตัดกันไหม

"D:/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P blender/clash.py
"""

import linecache
import math
import re
import sys
from collections import defaultdict
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))

import body  # noqa: E402
import carriage  # noqa: E402
import keys  # noqa: E402
from shapes import at, spin  # noqa: E402
from store import Store  # noqa: E402

FONT = str(HERE.parent / "src" / "fonts" / "CourierPrime.ttf")
TAPE = HERE.parent / "src" / "scene" / "tape.tsx"
NEAR = 1.75  # หัวแคร่เข้าใกล้กลางเครื่องที่สุดเท่านี้ (machine.tsx เผื่อแคร่ยาวกว่ากระดาษ 3.5)
FAR = 16.5  # ไกลกว่านี้พ้นตัวเครื่องแล้ว
STEP = 0.1
ENDS = ("c_", "turn_", "feed_", "return")
FINE = [  # เสียบหรือแตะกันจริง คู่ละสองแบบ เทียบกับ ชื่อกลุ่ม ที่อยู่ และโค้ดบรรทัดที่ปั้น
    (r"^spool", r"cyl\(0\.16, 1\.9"),  # ม้วนผ้าหมึกเสียบแกน
    (r"^(spool|vibrator)", r"^tape"),  # ผ้าหมึกออกจากม้วน และร้อยอยู่ในส้อม
    (r"^(drive_|escape).*rod\(", r"^body"),  # เพลาลอดฝากับแป้นรอง
    (r"^escape", r"^dogs"),  # เขี้ยวจักรขัดฟันอยู่
    (r"^drum", r"cyl\(0\.2, 1\.6"),
    (r"^hammer", r"box\(0\.5, 1\.8"),
    (r"^c_[lr].*plate\(cheek", r"^(turn|feed).*rod\("),  # แกนลอดหัวแคร่
    (r"^c_l.*rod\(", r"^return"),  # แกนหมุนของคันปัดแคร่
    (r"^bar_", r"segment.*wire\(axle"),  # ก้านพิมพ์เสียบแกนโค้ง
]


class Pieces(Store):
    """จำแต่ละชิ้นพร้อมบรรทัดที่ปั้นมัน"""

    def __init__(self):
        super().__init__()
        self.made = defaultdict(lambda: ([], [], 0))

    def add(self, node, mat, shape, m=None, uv=None, pieces=1):
        super().add(node, mat, shape, m, uv, pieces)
        f = sys._getframe(1)
        while f.f_code.co_name in ("cog", "miter", "screws", "bar") and f.f_back:
            f = f.f_back
        key = (node, f"{Path(f.f_code.co_filename).stem}.{f.f_code.co_name}:{f.f_lineno} {linecache.getline(f.f_code.co_filename, f.f_lineno).strip()}")
        v = shape[0]
        if m is not None:
            a = np.array(m, dtype=float)
            v = v @ a[:3, :3].T + a[:3, 3]
        vs, fs, n = self.made[key]
        self.made[key] = ([*vs, v], [*fs, *([i + n for i in q] for q in shape[1])], n + len(v))


class Crowd:
    """หลายชิ้นรวมเป็นก้อนเดียว ยังรู้ว่าหน้าไหนเป็นของใคร"""

    def __init__(self, items):
        vs, self.faces, self.who, n = [], [], [], 0
        for key, v, f in items:
            vs.append(v)
            self.faces += [[i + n for i in q] for q in f]
            self.who += [key] * len(f)
            n += len(v)
        self.v = np.concatenate(vs)
        self.kept = None

    def tree(self, m=None):
        if m is None and self.kept:
            self.now = self.v
            return self.kept
        a = np.array(m if m is not None else Matrix(), dtype=float)
        self.now = self.v @ a[:3, :3].T + a[:3, 3]
        tree = BVHTree.FromPolygons(self.now.tolist(), self.faces)
        if m is None:
            self.kept = tree
        return tree


def tape():
    """ผ้าหมึกของหน้าเว็บ อ่านจุดจากไฟล์จริง"""
    text = TAPE.read_text(encoding="utf8")
    high, rest = (float(re.search(rf"const {n} = ([\d.]+)", text)[1]) for n in ("HIGH", "REST"))
    rows = re.findall(r"\[([\d.]+), ([\d.]+), (REST|[\d.]+), ([\d.]+)\]", text)
    half = [(float(x), float(z), rest if y == "REST" else float(y)) for x, z, y, _ in rows]
    path = [(-x, z, y) for x, z, y in half[:0:-1]] + half
    v = np.array([(x, y + s * high / 2, z) for s in (1, -1) for x, z, y in path])
    n = len(path)
    return ("tape", "tape.tsx"), v, [[i, i + 1, i + 1 + n, i + n] for i in range(n - 1)]


def ruler():
    """แถบตัวเลขหน้าลูกกลิ้งที่หน้าเว็บวาดเอง ติดไปกับแคร่"""
    text = (TAPE.parent / "machine.tsx").read_text(encoding="utf8")
    y, z = (float(c) for c in re.search(r"scale\.position\.set\(0, ([\d.]+), ([\d.]+)\)", text).groups())
    tall = float(re.search(r"PlaneGeometry\(half \* 2, ([\d.]+)\)", text)[1]) / 2
    lean = float(re.search(r"scale\.rotation\.x = (-?[\d.]+)", text)[1])
    v = [(x, y + s * tall * math.cos(lean), z + s * tall * math.sin(lean)) for s, x in ((1, -0.5), (1, 0.5), (-1, 0.5), (-1, -0.5))]
    return ("c_stretch", "machine.tsx"), np.array(v), [[0, 1, 2, 3]]


def paper():
    """กระดาษที่พันลูกกลิ้ง ตั้งแต่จุดพิมพ์อ้อมข้างล่างไปโผล่ข้างหลัง (sheet.tsx)"""
    r = carriage.ROLL + 0.03
    path = [(carriage.Y - r * math.sin(a), 0.03 - r + r * math.cos(a)) for a in np.linspace(0, math.pi * 1.12, 60)]
    v = np.array([(x, y, z) for x in (-0.5, 0.5) for y, z in path])
    n = len(path)
    return ("platen", "sheet.tsx"), v, [[i, i + 1, i + 1 + n, i + n] for i in range(n - 1)]


def rest_of(node):
    o, extra = node
    if "rest" not in extra:
        return Matrix()
    turn = Vector(extra["hit"]).rotation_difference(Vector(extra["rest"])).to_matrix().to_4x4()
    return at(*o) @ turn @ at(*[-c for c in o])


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = Pieces()
    keys.build(s, FONT)
    body.build(s)
    carriage.build(s)
    items = []
    for (node, where), (vs, f, _) in s.made.items():
        a = np.array(rest_of(s.nodes[node]))
        items.append(((node, where), np.concatenate(vs) @ a[:3, :3].T + a[:3, 3], f))
    items += [tape(), ruler(), paper()]
    hits = {}

    def look(kind, a, ma, b, mb, note):
        ta, tb = a.tree(ma), b.tree(mb)
        seen = {(a.who[i], b.who[j]): i for i, j in ta.overlap(tb)}
        for (x, y), i in seen.items():
            hits.setdefault((kind, x, y), []).append((note, a.now[a.faces[i]].mean(0)))

    moving = lambda n: n.startswith(ENDS) or n in ("platen",) or n.startswith(("bail", "stop"))
    # แคร่อยู่สูงกว่า y 7.5 ชิ้นที่อยู่ต่ำกว่านั้นไม่ต้องเอามาเทียบ
    still = Crowd([i for i in items if not moving(i[0][0]) and i[1][:, 1].max() > 7.5])
    pick = lambda names: Crowd([i for i in items if i[0][0] in names])
    for up in (0, keys.LIFT):
        for side, names in (("l", ("c_l", "turn_l", "feed_0", "feed_1", "return")), ("r", ("c_r", "turn_r"))):
            end = pick(names)
            for x in np.arange(NEAR, FAR, STEP):
                look("แคร่", end, at(-x if side == "l" else x, up, 0), still, None, f"หัวแคร่ {side} ที่ {x:.1f} ยก {up}")
        look("แคร่", pick(("c_stretch", "platen")), at(0, up, 0) @ Matrix.Diagonal((60, 1, 1, 1)), still, None, f"คานแคร่ ยก {up}")
        mid = pick(("c_mid",))
        for k in range(-6, 7):
            for d in (0, 0.127):
                look("แคร่", mid, at(k * carriage.INCH + d, up, 0), still, None, f"ท่อนแคร่ {k} ยก {up}")
    # คันปัดแคร่เหวี่ยงผ่านม้วนผ้าหมึก
    p = s.nodes["return"][0]
    for back in (0.25, 0.5, 0.75, 1):
        for x in np.arange(NEAR, FAR, STEP):
            m = at(-x, 0, 0) @ at(*p) @ spin("Y", -back * 0.55) @ at(*[-c for c in p])
            look("ปัดแคร่", pick(("return",)), m, still, None, f"ปัด {back} ที่ {x:.1f}")
    # ในแคร่เอง หัวแคร่กับท่อนที่ติดกัน
    for side, names in (("l", ("c_l", "turn_l", "feed_0", "feed_1", "return")), ("r", ("c_r", "turn_r"))):
        x = -5 * carriage.INCH if side == "l" else 5 * carriage.INCH
        long = Crowd([(k, v @ np.diag([10 * carriage.INCH, 1, 1]), f) for k, v, f in items if k[0] in ("c_stretch", "platen")])
        turns = [n for n in names if not n.startswith("c_")]  # หัวแคร่ คาน และท่อนยึดติดกัน ไม่นับว่าทะลุ
        look("ในแคร่", pick(turns), at(x, 0, 0), long, None, f"หัวแคร่ {side}")
        look("ในแคร่", pick(turns), at(x, 0, 0), pick(("c_mid",)), at(x + (1.27 if side == "l" else -1.27), 0, 0), f"หัวแคร่ {side}")
        for i, a in enumerate(names):
            for b in names[i + 1 :]:
                look("ในแคร่", pick((a,)), None, pick((b,)), None, f"หัวแคร่ {side}")
    look("ในแคร่", pick(("c_mid",)), None, pick(("platen",)), Matrix.Diagonal((2.54, 1, 1, 1)), "ท่อนแคร่")
    # เฟืองที่ขบกัน หมุนไปทีละน้อยจนครบหนึ่งซี่
    def roll(name, axis, angle):
        o = s.nodes[name][0]
        return at(*o) @ spin(axis, angle) @ at(*[-c for c in o])

    for t in np.linspace(0, math.tau / carriage.BIG, 9):
        for f in ("feed_0", "feed_1"):
            look("เฟือง", pick(("turn_l",)), roll("turn_l", "X", -t), pick((f,)), roll(f, "X", t * s.nodes[f][1]["ratio"]), f"หมุน {t:.3f}")
    for t in np.linspace(0, math.tau / body.TEETH, 9):
        for c in "lr":
            a, v = f"drive_a_{c}", f"drive_v_{c}"
            look("เฟือง", pick((a,)), roll(a, "Z", t), pick((v,)), roll(v, "Y", t), f"หมุน {t:.3f}")
            look("เฟือง", pick(("drive_c",)), roll("drive_c", "X", -t), pick((a,)), roll(a, "Z", t), f"หมุน {t:.3f}")
    # ชิ้นที่หมุนกับที่ในตัวถัง
    turning = [n for n in s.nodes if n.startswith(("spool", "drive")) or n in ("escape", "dogs", "drum", "hammer", "vibrator")]
    for i, n in enumerate(turning):
        look("ตัวถัง", pick((n,)), None, Crowd([k for k in items if not moving(k[0][0]) and k[0][0] not in turning[: i + 1]]), None, "ท่าพัก")
    # ก้านพิมพ์เหวี่ยงขึ้นไปตี ห้ามเฉี่ยวตัวถังกับแคร่
    near = Crowd([i for i in items if not i[0][0].startswith(("bar_", "key_", "link_", "spring_", "c_", "turn", "feed", "return", "bail", "stop", "platen", "tape", "vibrator"))])
    for i in range(len(keys.KEYS)):
        o, extra = s.nodes[f"bar_{i}"]
        lie = Vector(extra["hit"]).rotation_difference(Vector(extra["rest"]))
        # items อยู่ในท่านอนแล้ว ย้อนกลับมาท่าตีก่อนค่อยหมุนตามจังหวะ
        for t in (0.25, 0.5, 0.75, 0.9, 1):
            m = at(*o) @ (lie.slerp(Quaternion(), t) @ lie.inverted()).to_matrix().to_4x4() @ at(*[-c for c in o])
            look("ก้านพิมพ์", pick((f"bar_{i}",)), m, near, None, f"แป้น {i} เหวี่ยง {t}")
    # ผ่านได้ เพราะเป็นของที่เสียบหรือแตะกันจริง
    bad = {k: v for k, v in hits.items() if not any(re.search(x, f"{k[1][0]} {k[1][1]}") and re.search(y, f"{k[2][0]} {k[2][1]}") for x, y in FINE)}
    if "--all" in sys.argv:
        bad = hits
    for (kind, a, b), at_ in sorted(bad.items(), key=lambda h: (h[0][0], -len(h[1]))):
        ps = np.array([q for _, q in at_])
        lo, hi = ps.min(0), ps.max(0)
        print(f"@@ {kind} | {a[0]} {a[1][:46]} x {b[0]} {b[1][:46]} | {len(at_)} | x {lo[0]:.2f}..{hi[0]:.2f} y {lo[1]:.2f}..{hi[1]:.2f} z {lo[2]:.2f}..{hi[2]:.2f} | {at_[0][0]}")
    print(f"@@ ทะลุกัน {len(bad)} คู่ · เสียบหรือแตะกันตามปกติ {len(hits) - len(bad)} คู่")
    if bad:
        sys.exit("มีชิ้นส่วนทะลุกัน")


main()
