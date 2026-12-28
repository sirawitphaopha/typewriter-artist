"""แคร่ แบ่งเป็นท่อนละหนึ่งนิ้วให้หน้าเว็บต่อยาวตามกระดาษ กับหัวท้ายและชิ้นที่ยืดได้"""

import math

from body import RAILS
from shapes import at, ball, box, cog, cyl, disc, fillet, lathe, plate, ring, rod, screw, spin, strap, sweep, wire

INCH = 2.54
Y, ROLL = 11.0, 1.9  # แกนลูกกลิ้งอยู่สูงเท่าจุดพิมพ์ และถอยหลังเท่ารัศมี
# แคร่กวาดผ่านฝาบน รางแคร่ และข้างเครื่อง ทุกชิ้นของมันจึงต้องอยู่สูงกว่านี้ เว้นชุดลูกยางหน้าที่ลอดร่องข้างเครื่อง
CLEAR = 9.65
MODULE = 0.0604  # ขนาดฟันของชุดเฟืองป้อนกระดาษ สามตัวใช้ขนาดเดียวกันจึงขบกันได้
BIG = 46  # ฟันของเฟืองบนแกนลูกกลิ้ง
FEED = [(10.55, 30), (8.853, 27)]  # แกนลูกยางหลังกับหน้า สูงเท่าไหร่ และเฟืองกี่ฟัน


def feeder(k):
    """แกนลูกยางอยู่ตรงไหน (y, z) ห่างจากแกนลูกกลิ้งเท่าที่ฟันขบกันพอดี กับรัศมีลูกยางที่แตะกระดาษ"""
    y, teeth = FEED[k]
    far = MODULE * (BIG + teeth) / 2
    return y, -ROLL + (1 if k else -1) * math.sqrt(far**2 - (Y - y) ** 2), far - ROLL - 0.055
ACROSS = spin("Z", math.pi / 2)
FACE_X = spin("Y", math.pi / 2)  # แผ่น (-z, y) หนาไปตามแกน x


def build(s):
    stretch(s)
    module(s)
    for sign, name in ((-1, "l"), (1, "r")):
        end(s, sign, name)
    lever(s)


def bar(s, y, z, h, d, mat="steel", r=0.0):
    """คานที่ยืดตามความกว้างแคร่ ยาวหนึ่งหน่วย"""
    s.add("c_stretch", mat, box(1.0, h, d, r), at(0, y, z))


def stretch(s):
    s.node("c_stretch")
    s.add("c_stretch", "steel", rod((-0.5, Y + 2.6, 0.55), (0.5, Y + 2.6, 0.55), 0.11, 16, 0.001))
    for k in (0, 1):  # แกนลูกยางป้อนกระดาษ
        y, z, _ = feeder(k)
        s.add("c_stretch", "steel", rod((-0.5, y, z), (0.5, y, z), 0.11, 12, 0.001))
    bar(s, 9.72, -4.84, 0.24, 1.98)
    bar(s, 9.42, -5.75, 0.42, 0.16)
    bar(s, 10.7, -5.95, 0.42, 0.14, "nickel")
    bar(s, 10.05, -6.25, 0.34, 0.14)
    s.add("c_stretch", "steel", rod((-0.5, 11.35, -6.1), (0.5, 11.35, -6.1), 0.12, 12, 0.001))
    p = s.node("platen", (0, Y, -ROLL))
    tube = lathe([(ROLL - 0.03, -0.5), (ROLL - 0.03, 0.5)], 72)
    s.add(p, "rubber", tube, at(0, Y, -ROLL) @ ACROSS)
    # แผงรองกระดาษ ขอบบนม้วน
    path = [(0, Y + 0.7, -5.05), (0, Y + 1.5, -5.35), (0, Y + 4.2, -6.75), (0, Y + 6.4, -7.95), (0, Y + 6.75, -8.35), (0, Y + 6.55, -8.65), (0, Y + 6.3, -8.55)]
    q = [(z, y) for _, y, z in path]
    skin = [(a - 0.05, b - 0.08) for a, b in q[::-1]]
    v, f = sweep([(-0.5, 0, 0), (0.5, 0, 0)], [(z, y) for z, y in [*q, *skin]], close=False)
    s.add("c_stretch", "enamel", (v, f))


def module(s):
    n = s.node("c_mid")
    # ฟันรางใต้แคร่ โคนกว้างปลายแคบ ขบกับเฟืองเลื่อนช่อง
    side = [(-0.1, 0.1), (0.1, 0.1), (0.045, -0.11), (-0.045, -0.11)]
    tooth_rack = plate(side, 0.3, bevel=0.012, seg=1)
    # ฟันใต้แคร่ ขบกับเฟืองเลื่อนช่อง หนึ่งช่องพิมพ์ต่อหนึ่งฟัน
    for k in range(10):
        x = (k - 4.5) * INCH / 10
        s.add(n, "steel", tooth_rack, at(x, 9.14, -5.8))
        s.add(n, "steel", box(0.05, 0.12, 0.2, 0.01), at(x, 10.94, -5.95))
        s.add(n, "nickel", plate(fillet([(-0.05, -0.3), (0.05, -0.3), (0.05, 0.26), (0, 0.36), (-0.05, 0.26)], 0.01, 1), 0.3, bevel=0.012, seg=1), at(x, 10.36, -6.25))
    for z in RAILS:  # ลูกปืนใต้แคร่ กับรังลูกปืน
        for x in (-0.63, 0.63):
            s.add(n, "nickel", ball(0.12, 14), at(x, 9.56, z))
            s.add(n, "brass", ring(0.17, 0.025, 14, 6), at(x, 9.57, z))
    for x in (-0.9, 0.9):
        s.add(n, "nickel", screw(0.11), at(x, 9.84, -4.6))
    for k in (0, 1):  # ลูกยางกดกระดาษแนบลูกกลิ้ง
        y, z, r = feeder(k)
        s.add(n, "rubber", cyl(r, 1.7, 24, 0.05), at(0, y, z) @ ACROSS)
        for x in (-0.95, 0.95):
            s.add(n, "steel", cyl(0.17, 0.08, 14), at(x, y, z) @ ACROSS)
    s.add(n, "nickel", screw(0.12), at(0, Y + 5.6, -7.42) @ spin("X", 0.5 + math.pi / 2 - 0.0))
    s.add(n, "nickel", screw(0.12), at(0, Y + 1.9, -5.45) @ spin("X", 0.5 + math.pi / 2))


def end(s, sign, name):
    n = s.node(f"c_{name}")
    under = -feeder(1)[1]  # หูที่ห้อยลงไปรับแกนลูกยางหน้า
    lug = [(under + 0.45, CLEAR, 0.2), (under + 0.3, 8.5, 0.25), (under - 0.3, 8.5, 0.25), (under - 0.45, CLEAR, 0.2)]
    cheek = fillet([(-0.1, CLEAR, 0.25), (-0.1, 11.4, 0.6), (-0.6, 12.4, 0.7), (1.4, 13.5), (4.2, 13.2), (5.6, 11.6), (6.6, 10.8), (6.6, CLEAR, 0.4), *lug], 0.9)
    hole = fillet([(4.65, 10.0), (4.65, 11.7), (5.7, 10.7), (5.7, 10.0)], 0.3)
    s.add(n, "enamel", plate(cheek, 0.55, [hole], 0.16, 4), at(sign * 0.5, 0, 0) @ FACE_X)
    s.add(n, "gold", wire([(sign * 0.79, y, -z) for z, y in _loop(fillet([(0.5, 9.95), (0.35, 11.3), (0.2, 12.1), (1.6, 12.9), (3.4, 12.8), (3.4, 9.95)], 0.5))], 0.02, 5))
    for z, y in ((0.17, 9.95), (6.1, 9.95), (6.0, 10.6), (4.4, 12.6)):
        s.add(n, "nickel", screw(0.16), at(sign * 0.78, y, -z) @ spin("Z", -sign * math.pi / 2))
    # แขนราวหนีบกระดาษ
    s.add(n, "steel", strap([(sign * 0.15, Y - 0.2, -0.05), (sign * 0.15, Y + 1.2, 0.75), (sign * 0.15, Y + 2.75, 0.55)], 0.12, 0.4))
    s.add(n, "nickel", screw(0.17), at(sign * 0.2, Y - 0.1, 0.0) @ spin("Z", -sign * math.pi / 2))
    s.add(n, "nickel", ball(0.24, 18), at(sign * 0.15, Y + 2.65, 0.55))
    # คันปลดกระดาษกับคันปลดแคร่
    s.add(n, "steel", strap([(sign * 1.0, 11.8, -4.4), (sign * 1.1, 13.4, -4.2), (sign * 1.5, 14.3, -3.6)], 0.16, 0.42))
    s.add(n, "nickel", ball(0.32, 18, 0.7), at(sign * 1.55, 14.4, -3.5))
    # คันปลดแคร่ต้องสูงพ้นม้วนผ้าหมึก เพราะเลื่อนข้ามม้วนทุกบรรทัด
    s.add(n, "steel", strap([(sign * 0.7, 11.72, -0.3), (sign * 1.2, 11.8, 0.4), (sign * 1.7, 11.95, 1.4), (sign * 1.95, 12.0, 2.0)], 0.5, 0.14))
    s.add(n, "nickel", cyl(0.42, 0.12, 24), at(sign * 2.02, 12.06, 2.2))
    # ฐานแคร่กับแกนลูกยางหน้ายื่นเข้ามาเสียบหัวแคร่
    s.add(n, "steel", box(0.5, 0.2, 1.9, 0.03), at(sign * 0.1, 9.75, -4.84))
    if sign > 0:
        for k in (0, 1):
            y, z, _ = feeder(k)
            s.add(n, "steel", rod((-0.02, y, z), (0.85, y, z), 0.11, 12))
    # ชิ้นที่หมุนไปกับลูกกลิ้ง
    t = s.node(f"turn_{name}", (0, Y, -ROLL))
    s.add(t, "steel", plate(disc(ROLL - 0.02, 64), 0.06, bevel=0.02), at(sign * 0.036, Y, -ROLL) @ FACE_X)
    s.add(t, "steel", rod((sign * 0.01, Y, -ROLL), (sign * 3.6, Y, -ROLL), 0.3, 20))
    cog(s, t, "rubber", at(sign * 2.7, Y, -ROLL) @ FACE_X, 1.42, 44, 0.09, 1.2, hole=0.3)
    for x in (2.02, 3.38):
        s.add(t, "nickel", ring(1.3, 0.1, 44, 10), at(sign * x, Y, -ROLL) @ ACROSS)
        s.add(t, "nickel", plate(disc(1.28, 44), 0.08, bevel=0.03), at(sign * (x + (0.02 if x > 3 else -0.02)), Y, -ROLL) @ FACE_X)
    s.add(t, "brass", screw(0.3), at(sign * 3.44, Y, -ROLL) @ spin("Z", -sign * math.pi / 2))
    if sign < 0:
        cog(s, t, "steel", at(-0.12, Y, -ROLL) @ FACE_X, 1.55, 32, 0.17, 0.1, hook=0.1)
        feeders(s, t)
    r = s.node(f"bail_{name}", (0, Y + 2.6, 0.55))
    s.add(r, "rubber", cyl(0.36, 1.1, 28, 0.06), at(0, Y + 2.6, 0.55) @ ACROSS)
    for x in (-0.6, 0.6):
        s.add(r, "nickel", ring(0.17, 0.05, 18, 8), at(x, Y + 2.6, 0.55) @ ACROSS)
    m = s.node(f"stop_{name}", (0, 11.35, -6.1))  # ตัวกั้นหน้าและกั้นหลัง
    s.add(m, "nickel", box(0.7, 0.62, 0.5, 0.07, 2), at(0, 11.35, -6.1))
    s.add(m, "nickel", plate(fillet([(-0.3, 0), (0.3, 0), (0.18, 0.7), (-0.18, 0.7)], 0.1), 0.14, bevel=0.03), at(0, 11.6, -6.1))
    s.add(m, "steel", box(0.12, 0.7, 0.16, 0.02), at(0, 10.98, -5.95))


def feeders(s, turn_l):
    """เฟืองบนแกนลูกกลิ้งขับลูกยางป้อนกระดาษสองแถว หมุนลูกบิดแล้วหมุนตามกันทั้งชุด"""
    x, big = -1.6, BIG
    deep = MODULE * 2.2
    cog(s, turn_l, "brass", at(x, Y, -ROLL) @ FACE_X, big * MODULE / 2 + MODULE, big, deep, 0.26, hole=0.28)
    for k, (_, teeth) in enumerate(FEED):
        y, z, _ = feeder(k)
        n = s.node(f"feed_{k}", (0, y, z), ratio=big / teeth)
        # หันซี่ฟันของตัวนี้ให้ลงร่องของตัวใหญ่พอดี ตรงเส้นที่ลากระหว่างแกนทั้งสอง
        # แผ่นหันหน้าออกข้าง แกน x ของแผ่นจึงคือ -z ของเครื่อง
        toward = math.atan2(y - Y, -(z + ROLL))
        a = toward / math.tau * big
        b = (toward + math.pi) / math.tau * teeth
        phase = (b + a + 0.5) % 1
        cog(s, n, "steel", at(x, y, z) @ FACE_X, teeth * MODULE / 2 + MODULE, teeth, deep, 0.26, phase=phase)
        s.add(n, "steel", rod((x - 0.25, y, z), (-0.01, y, z), 0.11, 12))
        s.add(n, "nickel", screw(0.15), at(x - 0.2, y, z) @ spin("Z", math.pi / 2))


def _loop(points):
    return [*points, points[0]]


def lever(s):
    """คันปัดแคร่ขึ้นบรรทัดใหม่ อยู่ฝั่งซ้าย"""
    p = (-1.25, Y + 1.7, -0.9)
    n = s.node("return", p)
    s.add(n, "nickel", strap([p, (-1.5, Y + 1.85, 0.5), (-2.6, Y + 1.9, 3.0), (-4.1, Y + 1.7, 5.0), (-4.7, Y + 1.6, 5.7)], 0.62, 0.17))
    s.add(n, "nickel", ball(0.42, 20, 0.55), at(-4.85, Y + 1.58, 5.9))
    s.add(n, "nickel", cyl(0.42, 0.24, 24), at(*p))
    s.add(n, "brass", screw(0.24), at(p[0], p[1] + 0.12, p[2]))
    s.add("c_l", "steel", rod((p[0], Y + 0.4, p[2]), (p[0], p[1] + 0.05, p[2]), 0.16))
    s.add("c_l", "steel", box(0.94, 0.24, 0.7, 0.06), at(-0.97, Y + 0.45, -0.9))
