"""เก็บชิ้นส่วนแยกตามกลุ่มที่ขยับด้วยกันและวัสดุ แล้วรวมเป็นไฟล์เดียวให้หน้าเว็บ"""

import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

COLORS = {
    "enamel": (0.012, 0.012, 0.014),
    "cast": (0.02, 0.021, 0.024),
    "steel": (0.62, 0.63, 0.65),
    "nickel": (0.78, 0.77, 0.74),
    "brass": (0.72, 0.5, 0.2),
    "rubber": (0.015, 0.015, 0.016),
    "ribbon": (0.01, 0.01, 0.012),
    "label": (0.9, 0.86, 0.75),
    "gold": (0.8, 0.55, 0.2),
    "felt": (0.03, 0.03, 0.03),
}


class Store:
    def __init__(self):
        self.parts = {}
        self.nodes = {}
        self.count = 0
        self.each = {}

    def node(self, name, origin=(0, 0, 0), **extra):
        self.nodes[name] = (origin, extra)
        self.each[name] = 0
        return name

    def add(self, node, mat, shape, m=None, uv=None, pieces=1):
        """uv คือจุดบนแผ่นลายของทุกจุด ไม่ใส่คือฉายจากทิศที่หน้านั้นหัน"""
        v, f = shape
        if m is not None:
            a = np.array(m, dtype=float)
            v = v @ a[:3, :3].T + a[:3, 3]
            if np.linalg.det(a[:3, :3]) < 0:
                f = [q[::-1] for q in f]
        bucket = self.parts.setdefault((node, mat), {"v": [], "f": [], "uv": [], "n": 0})
        n = bucket["n"]
        bucket["v"].append(v)
        bucket["uv"].append(np.full((len(v), 2), np.nan) if uv is None else uv)
        bucket["f"] += [[i + n for i in q] for q in f]
        bucket["n"] += len(v)
        self.count += pieces
        self.each[node] += pieces

    def build(self):
        root = bpy.data.objects.new("machine", None)
        bpy.context.collection.objects.link(root)
        empties = {}
        for name, (o, extra) in self.nodes.items():
            e = bpy.data.objects.new(name, None)
            e.location = (o[0], -o[2], o[1])
            e.parent = root
            e["pieces"] = self.each[name]
            for k, val in extra.items():
                e[k] = val
            bpy.context.collection.objects.link(e)
            empties[name] = e
        mats = {k: _material(k) for k in COLORS}
        for (node, mat), b in self.parts.items():
            o = self.nodes[node][0]
            v = np.concatenate(b["v"]) - np.array(o, dtype=float)
            me = bpy.data.meshes.new(f"{node}|{mat}")
            me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], b["f"])
            me.materials.append(mats[mat])
            me.shade_smooth()
            me.set_sharp_from_angle(angle=math.radians(34))
            _wrap(me, np.concatenate(b["uv"]))
            ob = bpy.data.objects.new(f"{node}|{mat}", me)
            ob.parent = empties[node]
            bpy.context.collection.objects.link(ob)
        root["pieces"] = self.count
        return root


def _wrap(me, given):
    """ฉายลายลงผิวตามทิศที่หน้านั้นหัน หนึ่งหน่วยคือหนึ่งเซนติเมตร"""
    n = len(me.loops)
    vi, normal, co = np.empty(n, int), np.empty(len(me.polygons) * 3), np.empty(len(me.vertices) * 3)
    me.loops.foreach_get("vertex_index", vi)
    me.polygons.foreach_get("normal", normal)
    me.vertices.foreach_get("co", co)
    totals = np.empty(len(me.polygons), int)
    me.polygons.foreach_get("loop_total", totals)
    axis = np.repeat(np.abs(normal.reshape(-1, 3)).argmax(1), totals)
    p = co.reshape(-1, 3)[vi]
    uv = np.where(axis[:, None] == 0, p[:, [1, 2]], np.where(axis[:, None] == 1, p[:, [0, 2]], p[:, [0, 1]]))
    own = given[vi]
    uv = np.where(np.isnan(own), uv, own)
    layer = me.uv_layers.new(name="uv")
    layer.uv.foreach_set("vector", uv.astype(np.float32).ravel())


def _material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    s = m.node_tree.nodes["Principled BSDF"]
    s.inputs["Base Color"].default_value = (*COLORS[name], 1)
    s.inputs["Metallic"].default_value = float(name in ("steel", "nickel", "brass", "gold"))
    s.inputs["Roughness"].default_value = {"enamel": 0.25, "nickel": 0.2, "steel": 0.35, "brass": 0.3, "gold": 0.3}.get(name, 0.8)
    return m


def shade(samples=48, reach=4.0, wide=10, inch=2.54):
    """อบเงาตามซอกลงสีของจุด ชิ้นที่ซ่อนอยู่ข้างในจะมืดเหมือนของจริง

    รวมทั้งเครื่องเป็นก้อนเดียวในท่าพักก่อนอบ เร็วกว่าอบทีละชิ้นมาก แล้วค่อยแจกสีคืนเจ้าของ
    แคร่ถูกยืดและต่อท่อนไว้บังแสงด้วย แต่ตัวมันเองเลื่อนไปมา จึงไม่เก็บเงาของตัวเอง
    """
    owners, verts, faces, n = [], [], [], 0

    def put(me, m):
        nonlocal n
        co = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get("co", co)
        a = np.array(m)
        verts.append(co.reshape(-1, 3) @ a[:3, :3].T + a[:3, 3])
        faces.extend([[i + n for i in p.vertices] for p in me.polygons])
        n += len(me.vertices)

    bpy.context.view_layer.update()
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    for o in meshes:
        node = o.parent
        m = node.matrix_world.copy()
        if "rest" in node:
            hit, rest = (Vector((v[0], -v[2], v[1])) for v in (node["hit"], node["rest"]))
            m = m @ hit.rotation_difference(rest).to_matrix().to_4x4()
        half = wide * inch / 2
        name = node.name
        if name in ("c_stretch", "platen"):
            put(o.data, m @ Matrix.Diagonal((half * 2, 1, 1, 1)))
        elif name == "c_mid":
            for k in range(wide):
                put(o.data, Matrix.Translation(((k - (wide - 1) / 2) * inch, 0, 0)) @ m)
        elif name in ("c_l", "turn_l", "return", "feed_0", "feed_1", "c_r", "turn_r"):
            put(o.data, Matrix.Translation((half if name.endswith("r") else -half, 0, 0)) @ m)
        elif not name.startswith(("bail", "stop")):
            if not o.name.endswith(("|gold", "|label")):  # เส้นทองกับหน้าแป้นอยู่ผิวนอก ไม่มีเงา
                owners.append((o.data, n))
            put(o.data, m)
    me = bpy.data.meshes.new("whole")
    me.from_pydata(np.concatenate(verts).tolist(), [], faces)
    me.color_attributes.new("ao", "FLOAT_COLOR", "POINT")
    whole = bpy.data.objects.new("whole", me)
    bpy.context.collection.objects.link(whole)
    for o in bpy.data.objects:
        o.select_set(o == whole)
        o.hide_render = o != whole
    bpy.context.view_layer.objects.active = whole
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.world = sc.world or bpy.data.worlds.new("w")
    sc.world.light_settings.distance = reach
    sc.render.bake.target = "VERTEX_COLORS"
    bpy.ops.object.bake(type="AO")
    out = np.empty(n * 4)
    me.color_attributes["ao"].data.foreach_get("color", out)
    light = out.reshape(-1, 4)[:, 0]
    print(f"เงาตามซอก เฉลี่ย {light.mean():.2f} มืดสุด {light.min():.2f}")
    for o in meshes:
        o.data.color_attributes.new("ao", "FLOAT_COLOR", "POINT")
        o.data.color_attributes["ao"].data.foreach_set("color", np.ones(len(o.data.vertices) * 4))
    for mesh, start in owners:
        v = 0.3 + 0.7 * light[start : start + len(mesh.vertices)] ** 0.6
        mesh.color_attributes["ao"].data.foreach_set("color", np.stack([v, v, v, np.ones_like(v)], 1).ravel())
    bpy.data.objects.remove(whole)
