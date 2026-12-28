"""รูปทรงพื้นฐานของเครื่องพิมพ์ดีด ทุกตัวคืน (จุด, หน้า) หน่วยเซนติเมตร แกน y ชี้ขึ้น z ชี้เข้าหาคนพิมพ์"""

import math
from functools import lru_cache

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

TAU = math.tau


def turn(to, start=(0, 1, 0)):
    """หมุนจากทิศ start ไปทิศ to"""
    return Vector(start).rotation_difference(Vector(to)).to_matrix().to_4x4()


def spin(axis, angle):
    return Matrix.Rotation(angle, 4, axis)


def at(x, y, z):
    return Matrix.Translation((x, y, z))


def move(shape, m):
    v, f = shape
    a = np.array(m, dtype=float)
    return v @ a[:3, :3].T + a[:3, 3], f


def join(*shapes):
    vs, fs, n = [], [], 0
    for v, f in shapes:
        vs.append(v)
        fs += [[i + n for i in q] for q in f]
        n += len(v)
    return np.concatenate(vs), fs


def _from_bm(bm):
    bm.verts.index_update()
    out = np.array([v.co[:] for v in bm.verts]), [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    return out


@lru_cache(maxsize=None)
def box(w, h, d, r=0.04, seg=1):
    """กล่องลบมุม"""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    r = min(r, min(w, h, d) * 0.45)
    if r > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, affect="EDGES", profile=0.5)
    return _from_bm(bm)


def lathe(profile, seg=24, closed=False):
    """หมุนเส้น (รัศมี, สูง) รอบแกน y"""
    v, f = [], []
    n = len(profile)
    for r, y in profile:
        v += [(r * math.sin(TAU * k / seg), y, r * math.cos(TAU * k / seg)) for k in range(seg)]
    for i in range(n if closed else n - 1):
        a, b = i * seg, (i + 1) % n * seg
        f += [[a + k, a + (k + 1) % seg, b + (k + 1) % seg, b + k] for k in range(seg)]
    if not closed:
        f.append([*range(seg)][::-1])
        f.append([(n - 1) * seg + k for k in range(seg)])
    return np.array(v, dtype=float), f


@lru_cache(maxsize=None)
def cyl(r, h, seg=20, b=0.02):
    """แท่งกลมลบขอบ ตั้งตามแกน y"""
    b = min(b, r * 0.4, h * 0.4)
    return lathe([(r - b, -h / 2), (r, -h / 2 + b), (r, h / 2 - b), (r - b, h / 2)], seg)


@lru_cache(maxsize=None)
def ring(big, small, seg=32, sides=10, squash=1.0):
    pts = [(big + small * math.cos(TAU * k / sides), small * squash * math.sin(TAU * k / sides)) for k in range(sides)]
    return lathe(pts, seg, closed=True)


@lru_cache(maxsize=None)
def ball(r, seg=16, squash=1.0):
    n = seg // 2
    pts = [(r * math.sin(math.pi * k / n), -r * squash * math.cos(math.pi * k / n)) for k in range(1, n)]
    return lathe(pts, seg)


def rod(a, b, r, seg=12, bevel=0.015):
    """แท่งกลมจากจุด a ถึง b"""
    a, b = Vector(a), Vector(b)
    return move(cyl(r, round((b - a).length, 4), seg, bevel), at(*((a + b) / 2)) @ turn(b - a))


def sweep(path, section, close=True):
    """ลากหน้าตัดไปตามเส้น หน้าตัดเป็นจุด (ข้าง, บน)"""
    p = [Vector(q) for q in path]
    n = len(section)
    v, f = [], []
    side = None
    for i, q in enumerate(p):
        d = (p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]).normalized()
        if side is None:
            side = d.cross(Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0)))
        side = (side - d * side.dot(d)).normalized()
        up = side.cross(d)
        v += [(q + side * s + up * u)[:] for s, u in section]
        if i:
            a, b = (i - 1) * n, i * n
            f += [[a + k, a + (k + 1) % n, b + (k + 1) % n, b + k] for k in range(n)]
    if close:
        f += [[*range(n)][::-1], [(len(p) - 1) * n + k for k in range(n)]]
    return np.array(v), f


def round_section(r, sides=6):
    return [(r * math.cos(TAU * k / sides), r * math.sin(TAU * k / sides)) for k in range(sides)]


def flat_section(w, t, b=0.02):
    x, y, b = w / 2, t / 2, min(b, w * 0.3, t * 0.3)
    return [(x, -y + b), (x, y - b), (x - b, y), (-x + b, y), (-x, y - b), (-x, -y + b), (-x + b, -y), (x - b, -y)]


def wire(path, r, sides=6):
    return sweep(path, round_section(r, sides))


def strap(path, w, t):
    return sweep(path, flat_section(w, t))


def coil(r, length, turns, wire_r=0.022, per=14, sides=6):
    """สปริงขดตามแกน y จาก 0 ถึง -length มีขอเกี่ยวหัวท้าย"""
    n = turns * per
    pts = [(0, 0, 0), (0, -length * 0.08, 0)]
    pts += [
        (r * math.sin(TAU * k / per), -length * (0.1 + 0.8 * k / n), r * math.cos(TAU * k / per)) for k in range(n + 1)
    ]
    pts += [(0, -length * 0.92, 0), (0, -length, 0)]
    return wire(pts, wire_r, sides)


def fillet(points, r, seg=5):
    """ลบมุมของรูปหลายเหลี่ยมให้โค้ง จุดที่สามของแต่ละมุมกำหนดรัศมีเองได้"""
    out = []
    n = len(points)
    for i, p in enumerate(points):
        c = Vector(p[:2])
        rad = p[2] if len(p) > 2 else r
        a, b = Vector(points[i - 1][:2]) - c, Vector(points[(i + 1) % n][:2]) - c
        half = a.angle(b) / 2
        cut = min(rad / math.tan(half) if half > 0.01 else 0, a.length * 0.49, b.length * 0.49)
        if rad <= 0 or cut < 1e-4 or abs(half - math.pi / 2) < 1e-3:
            out.append(c[:])
            continue
        p0, p1 = c + a.normalized() * cut, c + b.normalized() * cut
        for k in range(seg + 1):
            t = k / seg
            out.append(((1 - t) ** 2 * p0 + 2 * t * (1 - t) * c + t * t * p1)[:])
    return out


def plate(outline, thick, holes=(), bevel=0.06, seg=2):
    """แผ่นตามรูปร่าง 2 มิติ (x, y) หนาตามแกน z อยู่กึ่งกลาง เจาะรูได้"""
    c = bpy.data.curves.new("plate", "CURVE")
    c.dimensions, c.fill_mode = "2D", "BOTH"
    bevel = min(bevel, thick * 0.45)
    c.extrude, c.bevel_depth, c.offset, c.bevel_resolution = thick / 2 - bevel, bevel, -bevel, seg - 1
    for pts in (outline, *holes):
        s = c.splines.new("POLY")
        s.points.add(len(pts) - 1)
        for q, p in zip(s.points, pts):
            q.co = (p[0], p[1], 0, 1)
        s.use_cyclic_u = True
    return _curve_mesh(c)


def _curve_mesh(c):
    o = bpy.data.objects.new("tmp", c)
    bpy.context.collection.objects.link(o)
    m = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    bm = bmesh.new()
    bm.from_mesh(m)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    out = _from_bm(bm)
    bpy.data.objects.remove(o)
    bpy.data.curves.remove(c)
    return out


@lru_cache(maxsize=None)
def letter(ch, font, size, depth):
    """ตัวอักษรนูนจากฟอนต์จริง กึ่งกลางอยู่ที่ศูนย์ หันหน้าไปทาง +z"""
    c = bpy.data.curves.new("letter", "FONT")
    c.body, c.size, c.extrude, c.resolution_u = ch, size, depth / 2, 2
    c.font = next((f for f in bpy.data.fonts if f.filepath == font), None) or bpy.data.fonts.load(font)
    c.align_x = "CENTER"
    return _curve_mesh(c)


def disc(r, seg=32, start=0.0):
    return [(r * math.cos(TAU * k / seg + start), r * math.sin(TAU * k / seg + start)) for k in range(seg)]


@lru_cache(maxsize=None)
def tooth(r, teeth, deep, thick, hook=0.0):
    """ฟันหนึ่งซี่ของเฟืองตรง โคนกว้างปลายแคบแบบฟันจริง แคบกว่าร่องนิดหน่อยให้หมุนผ่านกันได้ hook คือเอียงไปทางเดียวแบบฟันกันย้อน"""
    step = TAU / teeth
    low, mid, top = r - deep, r - deep * 0.45, r
    if hook:
        side = [(low, -0.36), (top, 0.3), (top, 0.4), (low, 0.42)]
    else:
        side = [(low, -0.3), (mid, -0.215), (top - deep * 0.1, -0.12), (top, -0.08), (top, 0.08), (top - deep * 0.1, 0.12), (mid, 0.215), (low, 0.3)]
    out = [(q * math.cos(a * step), q * math.sin(a * step)) for q, a in side]
    return plate(out, thick, bevel=min(0.012, deep * 0.12), seg=1)


@lru_cache(maxsize=None)
def wheel(r, thick, hole=0.12, arms=5):
    """จานของเฟือง เจาะช่องระหว่างซี่ล้อเมื่อใหญ่พอ"""
    holes = [disc(hole, 16)]
    if r > 0.55:
        holes += [[(x + r * 0.55 * math.cos(q), y + r * 0.55 * math.sin(q)) for x, y in disc(r * 0.18, 12)] for q in [0.4 + TAU * k / arms for k in range(arms)]]
    return plate(disc(r, 64), thick, holes, bevel=0.012, seg=1)


def turned(v):
    """รอยกลึงวนรอบแกน z ของชิ้นกลม ลายวิ่งตามมุม ไม่วิ่งตรงเป็นเส้นเดียวทั้งแผ่น"""
    far = np.hypot(v[:, 0], v[:, 1])
    return np.stack([np.abs(np.arctan2(v[:, 1], v[:, 0])) * far.max() * 0.6, far + v[:, 2] * 0.5], 1)


def cog(s, node, mat, m, r, teeth, deep, thick, hole=0.12, hook=0.0, phase=0.0):
    """เฟืองทั้งตัว จานหนึ่งชิ้น ฟันซี่ละชิ้น phase คือหมุนไปกี่ส่วนของหนึ่งซี่ ให้ขบกับเฟืองคู่ของมันพอดี"""
    face = wheel(r - deep * 0.96, thick, hole)
    s.add(node, mat, face, m, uv=turned(face[0]))
    one = tooth(r, teeth, deep, thick * 0.98, hook)
    for k in range(teeth):
        s.add(node, mat, one, m @ spin("Z", (k + phase) * TAU / teeth))


def miter(s, node, mat, m, r, teeth, deep, phase=0.0, face=0.34):
    """เฟืองดอกจอก 45 องศา ยอดกรวยอยู่ที่ศูนย์ แกนชี้ไปทาง +y ฟันซี่ละชิ้น เรียวเข้าหายอดกรวย"""
    q = math.sqrt(0.5)
    core = [(0.1, r + deep * 0.9), (r * 0.62, r + deep * 0.9), (r - deep * q, r + deep * q), ((r - deep * q) * (1 - face), (r + deep * q) * (1 - face)), (0.1, (r + deep * q) * (1 - face))]
    cone = lathe(core[::-1], 40)
    s.add(node, mat, cone, m, uv=turned(cone[0][:, [0, 2, 1]]))
    step = TAU / teeth
    ends = []
    for k in (1.0, 1 - face):
        for up, a in ((-1, -0.31), (0.1, -0.17), (0.6, -0.08), (0.6, 0.08), (0.1, 0.17), (-1, 0.31)):
            rad, y = (r + up * deep * q) * k, (r - up * deep * q) * k
            ends.append((rad * math.sin(a * step), y, rad * math.cos(a * step)))
    n = 6
    faces = [[*range(n)], [*range(n, 2 * n)][::-1]] + [[i, i + n, (i + 1) % n + n, (i + 1) % n] for i in range(n)]
    one = (np.array(ends), faces)
    for k in range(teeth):
        s.add(node, mat, one, m @ spin("Y", (k + phase) * step))


@lru_cache(maxsize=None)
def screw(r=0.2):
    """หัวสกรูผ่าร่อง หันขึ้นตามแกน y ฐานอยู่ที่ศูนย์"""
    base = move(cyl(r, r * 0.25, 18, r * 0.06), at(0, r * 0.125, 0))
    half = [(r * 0.97 * math.cos(q), r * 0.97 * math.sin(q)) for q in np.linspace(0.12, math.pi - 0.12, 10)]
    lid = plate(half, r * 0.4, bevel=r * 0.09, seg=1)
    flat = move(lid, at(0, r * 0.4, 0) @ spin("X", -math.pi / 2))
    return join(base, flat, move(flat, spin("Y", math.pi)))
