"""ตัวถัง ฝาบน ผ้าหมึก ระบบเลื่อนช่อง กระดิ่ง และสกรูทุกตัว"""

import math

from shapes import TAU, at, ball, box, cog, coil, cyl, disc, fillet, lathe, miter, move, plate, ring, rod, screw, spin, strap, turned, wire

SIDE = 13.7  # ข้างเครื่องอยู่ห่างกลางเท่านี้
SPOOL = 10.1
FLAT = spin("X", math.pi / 2)
ACROSS = spin("Z", math.pi / 2)
FACE_X = spin("Y", -math.pi / 2)  # แผ่น (z, y) หนาไปตามแกน x


# ข้างเครื่องเว้าลงตรงที่ลูกกลิ้งกับเฟืองป้อนกระดาษเลื่อนผ่าน เป็นจุด (z, y) กับรัศมีมุม
DIP = [(-0.3, 9.25, 0.2), (-0.42, 7.8, 0.3), (-2.7, 7.8, 0.3), (-2.85, 9.25, 0.2)]
RAILS = (-4.15, -5.0)  # รางแคร่อยู่หลังลูกกลิ้ง


def screws(s, mat, spots, r=0.2, tilt=None):
    for p in spots:
        s.add("body", mat, screw(r), at(*p) @ tilt if tilt else at(*p))


def build(s):
    frame(s)
    deck(s)
    ribbon(s)
    drive(s)
    escapement(s)
    bell(s)
    guide(s)


def frame(s):
    outer = fillet([(17.3, 0.8), (17.5, 2.0, 0.5), (15.2, 2.7, 1.2), (9.0, 5.9, 1.6), (7.7, 7.0, 0.9), (7.4, 9.25, 0.5), *DIP, (-5.4, 9.25, 0.12), (-5.52, 8.75, 0.12), (-6.3, 8.75, 0.5), (-7.6, 7.6, 0.8), (-7.6, 0.8, 0.4)], 0.4)
    window = fillet([(4.9, 2.7), (4.9, 7.1), (-5.2, 7.1), (-5.2, 2.7)], 1.0)
    small = fillet([(6.1, 2.5), (6.1, 5.6), (11.6, 2.9), (11.6, 2.5)], 0.35)
    back = [[(-z, y) for z, y in q] for q in (outer, window, small)]
    lip = plate([(-z, y) for z, y in fillet([(5.3, 2.3), (5.3, 7.5), (-5.6, 7.5), (-5.6, 2.3)], 1.3)], 0.14, [back[1]], 0.05)
    for sign in (-1, 1):
        x = sign * SIDE
        # หมุนให้แกน x ของแผ่นกลายเป็น -z ของเครื่อง
        m = at(x, 0, 0) @ spin("Y", math.pi / 2)
        s.add("body", "enamel", plate(back[0], 1.1, back[1:], 0.16, 4), m)
        s.add("body", "enamel", lip, at(x + sign * 0.6, 0, 0) @ spin("Y", math.pi / 2))
        line = fillet([(16.6, 1.25), (16.7, 1.9), (15.0, 2.25), (12.0, 3.8), (12.0, 1.25)], 0.3)
        s.add("body", "gold", wire([(x + sign * 0.565, y, z) for z, y in [*line, line[0]]], 0.022, 5))
        for z in (-6.2, 6.2, 16.2):
            s.add("body", "nickel", screw(0.24), at(x + sign * 0.56, 1.7 if z > 0 else 8.1, z) @ spin("Z", -sign * math.pi / 2))
        for z, y in ((-6.5, 2.0), (6.8, 6.4), (6.9, 8.4), (-3.6, 8.75), (3.6, 8.75)):
            s.add("body", "nickel", screw(0.18), at(x + sign * 0.56, y, z) @ spin("Z", -sign * math.pi / 2))
        for z in (-6.0, 15.6):
            foot = lathe([(0.75, -0.5), (1.05, -0.42), (0.92, 0.0), (0.7, 0.35)], 28)
            s.add("body", "rubber", foot, at(sign * (SIDE - 0.1), 0.52, z))
            s.add("body", "steel", cyl(0.6, 0.12, 24), at(sign * (SIDE - 0.1), 0.86, z))
    # คานขวางหน้า หลัง และท้องเครื่อง
    s.add("body", "enamel", box(26.6, 1.5, 0.7, 0.2, 3), at(0, 1.6, 17.0))
    s.add("body", "gold", box(25.4, 0.035, 0.03, 0), at(0, 2.05, 17.36))
    s.add("body", "gold", box(25.4, 0.035, 0.03, 0), at(0, 1.15, 17.36))
    s.add("body", "enamel", box(26.6, 1.8, 0.6, 0.2, 3), at(0, 1.7, -7.3))
    s.add("body", "enamel", box(26.6, 1.1, 0.6, 0.2, 3), at(0, 8.4, -7.3))
    s.add("body", "cast", box(26.6, 0.35, 25.2, 0.08), at(0, 0.85, 4.8))
    for z in (-1.0, 6.4):
        s.add("body", "cast", box(26.4, 0.6, 0.9, 0.12), at(0, 6.15 if z > 0 else 1.2, z))
    for x in (-7, 0, 7):
        s.add("body", "cast", box(1.0, 5.6, 0.45, 0.1), at(x, 5.1, -7.25))
    screws(s, "nickel", [(x, 2.0 + dy, 17.36) for x in (-12.6, 12.6) for dy in (-0.4,)], 0.2, spin("X", math.pi / 2))
    screws(s, "nickel", [(x, y, -7.6) for x in (-12.4, -7, 0, 7, 12.4) for y in (1.7, 8.4)], 0.2, spin("X", -math.pi / 2))
    # ยึดฐานก้านพิมพ์กับตัวถัง
    for x in (-2.6, 2.6):
        s.add("body", "cast", strap([(x, 6.5, 1.2), (x * 1.6, 6.4, 3.4), (x * 1.8, 6.4, 6.4)], 0.9, 0.35))
        s.add("body", "nickel", screw(0.2), at(x * 1.8, 6.6, 6.2))
    # ขั้นบันไดกั้นแป้น เป็นแผ่นบางระหว่างแถว
    for r in range(4):
        s.add("body", "cast", box(25.2, 0.12, 0.5, 0.03), at(0, 3.75 - r * 0.62, 9.5 + r * 1.75))


def deck(s):
    """ฝาบนสองข้างรองตลับผ้าหมึก เว้นกลางให้เห็นก้านพิมพ์"""
    for sign in (-1, 1):
        bowl = [(math.sin(a) * 7.0, 0.6 + math.cos(a) * 7.0) for a in [math.radians(q) for q in range(24, 92, 4)]]
        edge = [(x, z) for x, z in bowl if z < 7.3]
        out = [*edge[::-1][:0], *[(x, min(z, 7.2)) for x, z in edge], (7.0, -0.4), (13.3, -0.4), (13.3, 7.2)]
        shape = fillet([(sign * x, z) for x, z in out], 0.12, 3)
        s.add("body", "enamel", plate(shape, 0.42, bevel=0.12, seg=3), at(0, 9.25, 0) @ FLAT)
        rim = [(sign * x, 9.48, z) for x, z in edge]
        s.add("body", "nickel", wire(rim, 0.05, 6))
        # แผ่นหน้าใต้ฝา โค้งรับอ่างก้านพิมพ์
        front = fillet([(4.2, 5.75), (13.3, 5.75), (13.3, 9.1), (7.5, 9.1), (6.7, 7.3), (4.2, 6.6)], 0.5)
        s.add("body", "enamel", plate([(sign * x, y) for x, y in front], 0.4, bevel=0.12, seg=3), at(0, 0, 7.25))
        frame_ = fillet([(8.2, 6.25), (12.8, 6.25), (12.8, 8.65), (8.2, 8.65)], 0.3)
        s.add("body", "gold", wire([(sign * x, y, 7.47) for x, y in [*frame_, frame_[0]]], 0.024, 5))
        inner = fillet([(8.45, 6.5), (12.55, 6.5), (12.55, 8.4), (8.45, 8.4)], 0.22)
        s.add("body", "gold", wire([(sign * x, y, 7.47) for x, y in [*inner, inner[0]]], 0.012, 5))
        screws(s, "nickel", [(sign * x, y, 7.44) for x, y in ((5.0, 6.15), (12.95, 6.0), (12.95, 8.9), (7.95, 8.85))], 0.15, spin("X", math.pi / 2))
        screws(s, "nickel", [(sign * x, 9.46, z) for x, z in ((12.8, 0.1), (12.8, 6.7), (7.6, 0.1), (7.5, 6.7))], 0.17)
    s.add("body", "enamel", plate(fillet([(-4.3, 5.75), (4.3, 5.75), (4.3, 6.6), (-4.3, 6.6)], 0.12), 0.4, bevel=0.1), at(0, 0, 7.25))


def ribbon(s):
    for sign, name in ((-1, "spool_l"), (1, "spool_r")):
        x, z, y = sign * SPOOL, 3.5, 9.46
        cup = lathe([(0.3, 0.02), (2.35, 0.02), (2.45, 0.12), (2.45, 0.62), (2.38, 0.66), (2.33, 0.62), (2.33, 0.16), (0.3, 0.12)], 48)
        s.add("body", "enamel", cup, at(x, y, z))
        s.add("body", "nickel", ring(2.41, 0.045, 48, 8), at(x, y + 0.66, z))
        s.add("body", "steel", cyl(0.16, 1.9, 16), at(x, y + 0.8, z))
        n = s.node(name, (x, y + 0.2, z))
        wheel = [disc(0.2, 16), *[[(px + 1.35 * math.cos(q), py + 1.35 * math.sin(q)) for px, py in disc(0.36, 18)] for q in [TAU * k / 5 for k in range(5)]]]
        for h in (0.24, 1.52):
            s.add(n, "nickel", plate(disc(2.12, 56), 0.07, wheel, 0.025), at(x, y + h, z) @ FLAT)
            s.add(n, "nickel", ring(2.12, 0.05, 56, 8), at(x, y + h, z))
        s.add(n, "steel", cyl(0.62, 1.2, 24), at(x, y + 0.88, z))
        cog(s, n, "steel", at(x, y + 0.2, z) @ FLAT, 1.95, 48, 0.12, 0.08, hole=0.2, hook=0.1)  # ฟันใต้จานผ้าหมึก
        for k in range(9):  # ผ้าหมึกที่พันอยู่ ซ้อนเป็นชั้น
            s.add(n, "ribbon", lathe([(1.0 + k * 0.095, -0.56), (1.085 + k * 0.095, -0.55), (1.085 + k * 0.095, 0.55), (1.0 + k * 0.095, 0.56)], 48), at(x, y + 0.88, z))
        s.add(n, "brass", move(plate(disc(0.36, 6), 0.26, bevel=0.05), FLAT), at(x, y + 1.7, z))
        s.add(n, "brass", ball(0.17, 14), at(x, y + 1.86, z))
        for q in (0.6, 2.7, 4.8):
            s.add(n, "nickel", screw(0.09), at(x + 0.47 * math.cos(q), y + 1.55, z + 0.47 * math.sin(q)))
        # เสานำผ้าหมึก มีลูกกลิ้งบังคับสองตัว
        for gx, gz in ((sign * 7.15, 1.2), (sign * 3.4, 0.46)):  # ตัวในอยู่หลังก้านพิมพ์ที่เหวี่ยงผ่าน
            foot = 9.46 if abs(gx) > 7 else 7.0
            s.add("body", "steel", rod((gx, foot, gz), (gx, 10.75, gz), 0.09))
            s.add("body", "nickel", lathe([(0.2, -0.46), (0.2, -0.4), (0.13, -0.36), (0.13, 0.36), (0.2, 0.4), (0.2, 0.46)], 16), at(gx, 10.2, gz))
            s.add("body", "nickel", ball(0.14, 12), at(gx, 10.8, gz))
            s.add("body", "nickel", cyl(0.24, 0.12, 16), at(gx, foot + 0.04, gz))
        s.add("body", "steel", strap([(sign * 7.4, 9.0, 0.5), (sign * 5.0, 8.6, 0.46), (sign * 3.4, 7.0, 0.46), (sign * 2.9, 6.85, 0.5)], 0.4, 0.14))
    # ส้อมยกผ้าหมึก
    n = s.node("vibrator", (0, 9.6, 0.4))
    for sign in (-1, 1):
        s.add(n, "steel", box(0.09, 1.5, 0.22, 0.02), at(sign * 0.62, 9.75, 0.34))
        s.add(n, "steel", box(0.24, 0.08, 0.26, 0.02), at(sign * 0.56, 10.46, 0.34))
        s.add(n, "steel", box(0.24, 0.08, 0.26, 0.02), at(sign * 0.56, 9.42, 0.34))
        s.add(n, "brass", cyl(0.06, 0.16, 10), at(sign * 0.62, 9.1, 0.42) @ FLAT)
    s.add(n, "steel", box(1.34, 0.22, 0.1, 0.02), at(0, 9.08, 0.36))
    s.add(n, "steel", box(0.26, 2.0, 0.09, 0.02), at(0, 8.1, 0.36))
    s.add(n, "nickel", screw(0.1), at(0, 9.08, 0.41) @ spin("X", math.pi / 2))


MITER, TEETH, DEEP = 0.62, 20, 0.12
LOW, BACK = 4.4, -1.5  # เพลาขับผ้าหมึกอยู่สูงเท่านี้ เพลาขวางอยู่หลังแถวสปริง


def drive(s):
    """เฟืองดอกจอกส่งแรงจากเพลาขวางไปหมุนจานผ้าหมึกสองข้าง เคาะหนึ่งครั้งหมุนพร้อมกันทั้งชุด"""
    along = spin("X", math.pi / 2)

    def up(x, z):
        return at(x, LOW, z)

    c = s.node("drive_c", (0, LOW, BACK))
    s.add(c, "steel", rod((-SPOOL + 0.4, LOW, BACK), (SPOOL + 0.9, LOW, BACK), 0.1, 12))
    for sign, side in ((-1, "l"), (1, "r")):
        x = sign * SPOOL
        v = s.node(f"drive_v_{side}", (x, LOW, 3.5))
        miter(s, v, "brass", up(x, 3.5), MITER, TEETH, DEEP)
        s.add(v, "steel", rod((x, LOW + 0.5, 3.5), (x, 9.5, 3.5), 0.11, 12))
        a = s.node(f"drive_a_{side}", (x, LOW, 0))
        # เฟืองคู่กัน ยอดกรวยอยู่จุดเดียวกัน แกนตั้งฉากกัน เหลื่อมครึ่งซี่จึงขบกันพอดี
        miter(s, a, "steel", up(x, 3.5) @ spin("X", -math.pi / 2), MITER, TEETH, DEEP, 0.5)
        miter(s, a, "steel", up(x, BACK) @ along, MITER, TEETH, DEEP)
        s.add(a, "steel", rod((x, LOW, BACK + 0.5), (x, LOW, 3.0), 0.1, 12))
        miter(s, c, "brass", up(x, BACK) @ spin("Z", -math.pi / 2), MITER, TEETH, DEEP, 0.5)
        for z in (0.2, 1.8):  # แป้นรองเพลา
            s.add("body", "cast", box(0.5, 0.62, 0.3, 0.06), at(x, LOW, z))
            s.add("body", "cast", rod((x, 1.0, z), (x, LOW - 0.25, z), 0.12))
        s.add("body", "nickel", cyl(0.2, 0.3, 16), at(x, 8.7, 3.5))
        s.add("body", "cast", box(0.3, 0.62, 0.5, 0.06), at(sign * 7.6, LOW, BACK))
        s.add("body", "cast", rod((sign * 7.6, 1.0, BACK), (sign * 7.6, LOW - 0.25, BACK), 0.1))


def guide(s):
    """ร่องนำก้านพิมพ์ให้ลงจุดเดียวกันทุกครั้ง ขอบบนโค้งลงข้างตามแนวก้านตอนตีสุด และแผ่นกดกระดาษ อยู่กับตัวถัง ไม่เลื่อนตามแคร่"""
    for sign in (-1, 1):
        s.add("body", "steel", plate(fillet([(sign * 0.2, 9.15), (sign * 0.2, 9.9), (sign * 0.36, 9.84), (sign * 0.62, 9.5), (sign * 0.62, 9.15)], 0.03, 2), 0.1, bevel=0.02, seg=1), at(0, 0, 0.62))
        s.add("body", "steel", strap([(sign * 0.45, 9.22, 0.62), (sign * 0.9, 8.8, 0.8), (sign * 1.5, 8.0, 0.95)], 0.26, 0.12))
    s.add("body", "steel", box(1.3, 0.2, 0.12, 0.03), at(0, 9.22, 0.62))


def escapement(s):
    """รางแคร่ เฟืองที่ขบกับฟันใต้แคร่ ล้อจักร และลานที่ดึงแคร่ไปทางซ้าย"""
    for z in RAILS:
        s.add("body", "steel", box(27.0, 0.3, 0.42, 0.04), at(0, 9.27, z))
        s.add("body", "steel", rod((-13.4, 9.46, z - 0.155), (13.4, 9.46, z - 0.155), 0.06, 8))
        s.add("body", "steel", rod((-13.4, 9.46, z + 0.155), (13.4, 9.46, z + 0.155), 0.06, 8))
        screws(s, "nickel", [(x, 9.27, z - 0.2) for x in (-12.6, -8.4, -4.2, 4.2, 8.4, 12.6)], 0.11, spin("X", -math.pi / 2))  # อยู่ข้างราง ลูกปืนวิ่งข้างบนได้
    n = s.node("escape", (0.4, 8.28, -5.9), radius=0.62)
    cog(s, n, "brass", at(0.4, 8.28, -5.9), 0.68, 16, 0.14, 0.3)
    s.add(n, "steel", rod((0.4, 8.28, -7.0), (0.4, 8.28, -5.4), 0.11))
    cog(s, n, "steel", at(0.4, 8.28, -6.75), 1.25, 20, 0.2, 0.12, hook=0.12)
    s.add(n, "brass", cyl(0.28, 0.2, 16), at(0.4, 8.28, -6.62) @ FLAT)
    d = s.node("dogs", (0.4, 6.55, -6.75))
    s.add(d, "steel", box(1.9, 0.18, 0.22, 0.03), at(0.4, 6.55, -6.75))
    s.add(d, "steel", cyl(0.17, 0.5, 14), at(0.4, 6.55, -6.75) @ FLAT)
    for sign in (-1, 1):
        s.add(d, "steel", box(0.16, 0.55, 0.16, 0.02), at(0.4 + sign * 0.55, 6.86, -6.75))
        s.add("body", "steel", box(0.4, 2.2, 0.3, 0.05), at(0.4 + sign * 1.5, 7.3, -7.0))
        s.add("body", "nickel", screw(0.13), at(0.4 + sign * 1.5, 6.5, -7.15) @ spin("X", -math.pi / 2))
    s.add("body", "steel", box(3.4, 0.35, 0.3, 0.05), at(0.4, 6.2, -7.0))
    # ลานดึงแคร่
    m = s.node("drum", (-9.6, 6.2, -5.6), radius=1.85)
    pot = lathe([(0.2, -0.42), (1.95, -0.42), (1.95, -0.32), (1.8, -0.28), (1.8, 0.28), (1.95, 0.32), (1.95, 0.42), (0.2, 0.42)], 48)
    s.add(m, "brass", pot, at(-9.6, 6.2, -5.6) @ FLAT, uv=turned(pot[0][:, [0, 2, 1]]))
    # ฟันกันลานคลายย้อน กับลิ้นที่ขัดอยู่
    cog(s, m, "steel", at(-9.6, 6.2, -5.08), 1.55, 36, 0.14, 0.12, hole=0.22, hook=0.1)
    s.add("body", "steel", strap([(-7.75, 6.2, -5.08), (-7.9, 7.0, -5.08), (-7.6, 7.8, -5.08)], 0.12, 0.24))
    s.add("body", "nickel", screw(0.13), at(-7.6, 7.8, -4.96) @ FLAT)
    for q in range(6):
        s.add(m, "steel", screw(0.14), at(-9.6 + 1.2 * math.cos(q * TAU / 6), 6.2 + 1.2 * math.sin(q * TAU / 6), -6.02) @ spin("X", -math.pi / 2))
    s.add("body", "steel", cyl(0.2, 1.6, 16), at(-9.6, 6.2, -5.9) @ FLAT)
    s.add("body", "cast", strap([(-9.6, 6.2, -6.6), (-9.6, 4.0, -6.9), (-9.6, 2.4, -7.1)], 1.1, 0.3))


def bell(s):
    x, y, z = 9.4, 5.6, -5.4
    dome = [(0.12, 0.0), *[(1.7 * math.sin(q), -1.25 * (1 - math.cos(q)) - 0.0) for q in [k * 0.13 for k in range(1, 12)]], (1.78, -1.12), (1.74, -1.17), (1.6, -1.05), (0.3, -0.12)]
    s.add("body", "brass", lathe(dome[::-1], 48), at(x, y, z))
    s.add("body", "nickel", screw(0.2), at(x, y, z))
    s.add("body", "steel", rod((x, 2.4, z), (x, y, z), 0.12))
    s.add("body", "cast", box(1.6, 0.4, 1.6, 0.1), at(x, 2.4, z))
    n = s.node("hammer", (x - 3.4, 4.0, z))
    s.add(n, "steel", wire([(x - 3.4, 4.0, z), (x - 3.0, 5.2, z), (x - 2.25, 5.0, z)], 0.06, 8))
    s.add(n, "brass", ball(0.3, 18), at(x - 2.1, 4.95, z))
    s.add(n, "steel", cyl(0.2, 0.4, 14), at(x - 3.4, 4.0, z) @ FLAT)
    s.add("body", "steel", move(coil(0.14, 1.5, 9), spin("Z", 0.5)), at(x - 3.35, 4.0, z + 0.3))
    s.add("body", "cast", box(0.5, 1.8, 0.5, 0.08), at(x - 3.4, 3.1, z))
