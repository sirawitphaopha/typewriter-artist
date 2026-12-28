"""แป้นพิมพ์กับกลไกของแต่ละแป้น คันโยก สปริง ลวดดึง และก้านพิมพ์ที่มีตัวอักษรจริงสองตัว"""

import math

import numpy as np
from mathutils import Matrix, Vector

from shapes import at, box, coil, cyl, disc, fillet, lathe, letter, move, plate, ring, rod, screw, spin, strap, turn, wire

ROWS = ["1234567890-=", "qwertyuiop[]\\", "asdfghjkl;'", "`zxcvbnm,./"]
LOW, HIGH = "1234567890-=[]\\;'`,./", "!@#$%^&*()_+{}|:\"~<>?"
KEYS = [(c, HIGH[LOW.index(c)] if c in LOW else c.upper(), r, i, len(row)) for r, row in enumerate(ROWS) for i, c in enumerate(row)]

HIT = Vector((0, 11, 0))  # จุดที่ก้านพิมพ์ตีลงบนกระดาษ
AXLE = (0, 1.9, -5.6)  # แกนที่คันโยกทุกอันหมุนรอบ
LIFT = 0.62  # กดยกแคร่แล้วกระดาษสูงขึ้นเท่านี้ ตัวใหญ่จึงอยู่สูงกว่าตัวเล็กบนก้านเท่านี้
ARC, ARC_R = Vector((0, 7.5, 0.6)), 2.5  # กลางและรัศมีของแถวแกนก้านพิมพ์
ATLAS = 8  # แผ่นรวมหน้าแป้น 8 × 8 ช่อง


def spot(i):
    """ตำแหน่งแป้นบนขั้นบันไดสี่แถว"""
    _, _, row, col, count = KEYS[i]
    return Vector(((col - (count - 1) / 2) * 1.86 + (-0.3, 0.1, -0.35, -0.6)[row], 6.3 - row * 0.95, 8.6 + row * 1.75))


def slots():
    """แป้นไหนได้ก้านที่เท่าไหร่ เรียงซ้ายไปขวาตามจริง ลวดดึงจึงไม่ไขว้กัน"""
    order = sorted(range(len(KEYS)), key=lambda i: (spot(i).x, KEYS[i][2]))
    return {k: n for n, k in enumerate(order)}


def cap(s, node, x, y, z, cell, r=0.7):
    """แป้นกลม ขอบโลหะ หน้าแป้นอยู่ใต้กระจก"""
    s.add(node, "nickel", lathe([(0.1, -0.2), (r * 0.72, -0.17), (r * 0.98, -0.02), (r * 0.98, 0.03), (0.1, 0.03)], 32), at(x, y, z))
    s.add(node, "nickel", ring(r, 0.075, 36, 10), at(x, y + 0.07, z))
    face, f = lathe([(r * 0.93, 0.055), (r * 0.6, 0.085), (0.02, 0.098)], 32)
    uv = np.stack([(cell % ATLAS + 0.5 + face[:, 0] / (r * 2.06)) / ATLAS, 1 - (cell // ATLAS + 0.5 + face[:, 2] / (r * 2.06)) / ATLAS], 1)
    s.add(node, "label", (face, [*f[:-2], f[-1]]), at(x, y, z), uv=uv)
    for a in (0.5, 2.6, 4.7):  # เขี้ยวรัดขอบ
        s.add(node, "nickel", box(0.13, 0.05, 0.16, 0.015), at(x + math.sin(a) * r * 0.86, y - 0.13, z + math.cos(a) * r * 0.86) @ spin("Y", a))


def build(s, font):
    where = slots()
    for i in range(len(KEYS)):
        key(s, i, where[i], font)
    segment(s)
    extras(s)


def key(s, i, slot, font):
    low, high, row, _, _ = KEYS[i]
    p = spot(i)
    node = s.node(f"key_{i}", AXLE, reach=p.z - AXLE[2])
    cap(s, node, p.x, p.y, p.z, i)
    foot = p.y - 1.75
    s.add(node, "steel", cyl(0.13, 0.22, 14, 0.03), at(p.x, p.y - 0.28, p.z))
    s.add(node, "steel", box(0.1, 1.5, 0.3, 0.02), at(p.x, p.y - 1.1, p.z))
    xs = (slot - (len(KEYS) - 1) / 2) * 0.42
    path = [(p.x, foot, p.z + 0.25), (p.x, foot, p.z - 0.3), (p.x, 2.75, 7.4), (p.x, 2.7, 6.6), (xs, 2.55, 3.0), (xs, 2.5, 2.4), (xs, 1.9, AXLE[2] - 0.4)]
    s.add(node, "steel", strap(path, 0.1, 0.42))
    for y in (-0.42, -1.55):  # หมุดยึดก้านแป้นกับคันโยก
        s.add(node, "brass", cyl(0.075, 0.2, 10, 0.02), at(p.x, p.y + y - 0.05, p.z) @ spin("Z", math.pi / 2))
    s.add(node, "steel", cyl(0.2, 0.16, 14, 0.02), at(xs, 1.9, AXLE[2]) @ spin("Z", math.pi / 2))
    s.add(node, "steel", ring(0.09, 0.022, 10, 5), at(xs, 2.62, -2.4) @ spin("Z", math.pi / 2))

    spring = s.node(f"spring_{i}", (xs, 5.35, -2.4), length=2.65)
    s.add(spring, "steel", coil(0.12, 2.65, 15), at(xs, 5.35, -2.4))

    a = ((slot / (len(KEYS) - 1)) * 2 - 1) * 1.36
    out = Vector((math.sin(a), 0, math.cos(a)))
    pivot = ARC + out * ARC_R
    rest = Vector((out.x, 0.02 + 0.07 * abs(a), out.z)).normalized()
    aim = HIT - pivot
    back = rest.rotation_difference(aim.normalized()).to_matrix()
    heel = pivot - out * 0.62
    link = s.node(f"link_{i}", heel, foot=(xs, 2.72, 1.0))
    s.add(link, "steel", wire([heel[:], (heel + Vector((0, -0.25, 0)))[:], (xs, 3.1, 1.0), (xs, 2.72, 1.0)], 0.035))
    s.add(link, "steel", ring(0.06, 0.02, 10, 5), at(*heel) @ spin("X", math.pi / 2))
    bar(s, i, (low, high), pivot, rest, aim, back @ (-out * 0.62), font)


def bar(s, i, pair, pivot, rest, aim, heel, font):
    """ก้านพิมพ์ ปั้นในท่าที่กำลังตีกระดาษ หน้าเว็บหมุนกลับไปท่านอนเอง"""
    d, n = aim.normalized(), aim.length
    node = s.node(f"bar_{i}", pivot, rest=rest[:], hit=d[:])
    flat = rest.cross(d).normalized()  # ด้านแบนของก้านอยู่ในระนาบที่มันเหวี่ยง จึงลอดร่องได้
    face = d.cross(flat)
    frame = Matrix((flat, d, face)).transposed().to_4x4()
    m = at(*pivot) @ frame
    w = 0.21
    shape = fillet([(-w, -0.18), (w, -0.18), (w * 0.8, n * 0.45), (w * 0.5, n * 0.8), (w * 0.42, n - 0.5), (-w * 0.42, n - 0.5), (-w * 0.5, n * 0.8), (-w * 0.8, n * 0.45)], 0.06, 2)
    s.add(node, "steel", plate(shape, 0.075, [disc(0.05, 10)], 0.012, 1), m @ spin("Y", math.pi / 2))
    down = heel.normalized()
    tail = Matrix((flat, down, flat.cross(down))).transposed().to_4x4()
    s.add(node, "steel", box(0.06, heel.length * 1.12, 0.2, 0.015), at(*(pivot + heel * 0.56)) @ tail)
    s.add(node, "steel", cyl(0.055, 0.09, 8, 0.01), at(*(pivot + heel)) @ turn(flat))
    # หัวตัวอักษร ตั้งตรงเสมอไม่ว่าก้านจะเอียงแค่ไหน
    s.add(node, "steel", box(0.27, 1.14, 0.2, 0.03, 2), at(0, HIT.y + LIFT / 2, 0.2))
    s.add(node, "steel", box(0.12, 0.62, 0.17, 0.02), at(0, HIT.y - 0.3, 0.3) @ turn(Vector((d.x, d.y, 0)).normalized()))
    for ch, up in zip(pair, (0, LIFT)):
        v, f = letter(ch, font, 0.41, 0.05)
        # มองทะลุจากฝั่งคนพิมพ์อ่านได้ปกติ มองจากฝั่งกระดาษจึงกลับซ้ายขวาเหมือนตราปั๊มจริง
        s.add(node, "nickel", (v - np.array([0, 0.09, 0]), f), at(0, HIT.y + up, 0.085))


def segment(s):
    """ฐานครึ่งวงที่ก้านพิมพ์เสียบอยู่ เป็นร่องทีละก้าน"""
    s.node("body")
    n = len(KEYS)
    lay = spin("X", math.pi / 2)

    def arc(r0, r1, a0=-1.5, a1=1.5, seg=60):
        q = [a0 + (a1 - a0) * k / seg for k in range(seg + 1)]
        return [(math.sin(a) * r1, math.cos(a) * r1) for a in q] + [(math.sin(a) * r0, math.cos(a) * r0) for a in q[::-1]]

    s.add("body", "steel", plate(arc(2.0, 3.0), 0.5, bevel=0.05), at(0, 6.4, ARC.z) @ lay)  # ต่ำกว่าส้นก้านที่กวาดลงมา
    s.add("body", "steel", plate(arc(1.35, 1.65), 1.7, bevel=0.04), at(0, 7.05, ARC.z) @ lay)
    for a in (-1.5, 1.5):  # ปิดหัวท้ายให้ผนังในติดกับฐาน
        s.add("body", "steel", box(0.12, 1.7, 1.6, 0.03), at(math.sin(a) * 2.15, 7.05, ARC.z + math.cos(a) * 2.15) @ spin("Y", a))
    for k in range(n + 1):
        a = ((k - 0.5) / (n - 1) * 2 - 1) * 1.36
        lean = math.atan2(ARC.z * math.sin(a), HIT.y - ARC.y)  # ก้านข้าง ๆ เหวี่ยงเอียงเข้าหาจุดตี ร่องต้องเอียงตาม
        s.add("body", "steel", box(0.03, 1.15, 0.78, 0.008), at(math.sin(a) * 2.6, ARC.y, ARC.z + math.cos(a) * 2.6) @ spin("Y", a) @ spin("Z", -lean) @ at(0, -0.3, 0))
    axle = [(math.sin(a) * ARC_R, ARC.y, ARC.z + math.cos(a) * ARC_R) for a in np.linspace(-1.45, 1.45, 50)]
    s.add("body", "nickel", wire(axle, 0.045, 8))
    # ที่พักหัวก้าน หุ้มสักหลาด
    rest = [(math.sin(a) * 6.05, 7.12 + 0.28 * abs(a) ** 1.2 * 0.6, ARC.z + math.cos(a) * 6.05) for a in np.linspace(-1.42, 1.42, 50)]
    s.add("body", "felt", strap(rest, 0.55, 0.2))
    s.add("body", "steel", strap([(x, y - 0.17, z) for x, y, z in rest], 0.7, 0.12))
    for a in (-1.2, -0.45, 0.45, 1.2):
        q = Vector((math.sin(a) * 6.05, 0, ARC.z + math.cos(a) * 6.05))
        s.add("body", "steel", rod((q.x, 5.3, q.z), (q.x, 7.0, q.z), 0.13))
    for x in (-2.2, -0.75, 0.75, 2.2):
        s.add("body", "steel", screw(0.17), at(x, 6.64, ARC.z + math.sqrt(2.78**2 - x * x)))
    # หวีนำคันโยก สองแถว
    for z, y, h in ((3.6, 2.6, 1.5), (-3.6, 2.15, 1.2)):
        for k in range(n + 1):
            s.add("body", "steel", box(0.05, h, 0.35, 0.012), at((k - n / 2) * 0.42, y, z))
        for dy in (-h / 2, h / 2):
            s.add("body", "cast", box(20.4, 0.2, 0.6, 0.04), at(0, y + dy, z))
    s.add("body", "nickel", rod((-11.5, *AXLE[1:]), (11.5, *AXLE[1:]), 0.11, 16))
    s.add("body", "cast", box(20.6, 0.3, 0.5, 0.06), at(0, 5.5, -2.4))
    for k in range(n):
        s.add("body", "steel", ring(0.07, 0.02, 8, 5), at((k - (n - 1) / 2) * 0.42, 5.32, -2.4) @ spin("X", math.pi / 2))


def side_key(s, name, x, y, z, cell, slot_x, r=0.7):
    node = s.node(name, AXLE, reach=z - AXLE[2])
    cap(s, node, x, y, z, cell, r)
    s.add(node, "steel", box(0.12, 1.4, 0.34, 0.02), at(x, y - 0.85, z))
    s.add(node, "steel", strap([(x, y - 1.5, z + 0.25), (x, y - 1.5, z - 0.5), (x, 2.3, 8.2), (slot_x, 2.2, 5.0), (slot_x, 1.9, AXLE[2] - 0.3)], 0.14, 0.46))
    s.add(node, "steel", cyl(0.24, 0.3, 16, 0.02), at(slot_x, 1.9, AXLE[2]) @ spin("Z", math.pi / 2))
    for dy in (-0.4, -1.4):
        s.add(node, "brass", cyl(0.09, 0.24, 10, 0.02), at(x, y + dy, z) @ spin("Z", math.pi / 2))


def extras(s):
    """แป้นยกแคร่ ล็อก ถอยหลัง แท็บ ปลดกั้นหน้า และคานเว้นวรรค"""
    side_key(s, "shift_l", -12.1, 3.45, 13.85, 46, -10.6, 0.78)
    side_key(s, "shift_r", 11.6, 3.45, 13.85, 46, 10.6, 0.78)
    side_key(s, "lock", -12.1, 4.55, 11.9, 47, -11.1, 0.62)
    side_key(s, "back", 12.3, 6.3, 8.6, 48, 11.1, 0.62)
    side_key(s, "tab", 12.45, 4.4, 12.1, 49, 11.5, 0.62)
    side_key(s, "free", -12.3, 6.3, 8.6, 50, -11.5, 0.62)
    node = s.node("space", AXLE, reach=21.5)
    s.add(node, "cast", move(cyl(0.44, 15.4, 24, 0.2), spin("Z", math.pi / 2)), at(0, 2.55, 15.9))
    for x in (-5.2, 5.2):
        s.add(node, "steel", strap([(x, 2.3, 16.0), (x, 1.6, 15.2), (x, 1.5, 8.0), (x, 1.9, AXLE[2] - 0.3)], 0.2, 0.42))
        s.add(node, "steel", cyl(0.28, 0.3, 16, 0.02), at(x, 1.9, AXLE[2]) @ spin("Z", math.pi / 2))
        s.add(node, "brass", screw(0.16), at(x, 2.98, 15.9))
    s.add(node, "steel", rod((-5.2, 1.5, 7.0), (5.2, 1.5, 7.0), 0.12))
