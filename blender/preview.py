"""ประกอบเครื่องในท่าพัก แล้วถ่ายภาพดูหน้าตา ไม่ใช้กับหน้าเว็บ

blender.exe -b --factory-startup -P blender/preview.py -- <โฟลเดอร์ภาพ> [ชื่อมุม ...]
"""

import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
import body  # noqa: E402
import carriage  # noqa: E402
import keys  # noqa: E402
from store import Store  # noqa: E402

VIEWS = {  # กล้องอยู่ไหน มองไปไหน (แกนแบบหน้าเว็บ) เลนส์
    "whole": ((22, 34, 52), (0, 7.5, 3), 50),
    "near": ((2.5, 19, 17), (0, 11, 0), 40),
    "side": ((46, 14, 6), (0, 7, 3), 50),
    "back": ((-24, 26, -44), (0, 8, 0), 50),
    "basket": ((0, 26, 16), (0, 8, 3.5), 45),
    "keys": ((6, 16, 30), (0, 4, 11), 50),
    "feed": ((-17.5, 14.5, -13), (-14.2, 9.9, -2.4), 80),
    "drive": ((-12.9, 6.8, -0.6), (-9.9, 4.3, 3.2), 32),
    "miter": ((-7.2, 6.6, 0.8), (-10.1, 4.4, -1.4), 40),
    "under": ((30, 9, -8), (6, 6, -3), 45),
}


def to_b(p):
    return Vector((p[0], -p[2], p[1]))


def main():
    args = sys.argv[sys.argv.index("--") + 1 :]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = Store()
    keys.build(s, str(Path(__file__).parents[1] / "src" / "fonts" / "CourierPrime.ttf"))
    body.build(s)
    carriage.build(s)
    s.build()
    o = bpy.data.objects
    for i in range(len(keys.KEYS)):
        b = o[f"bar_{i}"]
        b.rotation_mode = "QUATERNION"
        b.rotation_quaternion = to_b(b["hit"]).rotation_difference(to_b(b["rest"]))
    n = 10
    half = n * carriage.INCH / 2
    for name in ("c_stretch", "platen"):
        o[name].scale.x = half * 2
    for k in range(1, n):
        for c in o["c_mid"].children:
            d = c.copy()
            bpy.context.collection.objects.link(d)
            d.location.x = (k - (n - 1) / 2) * carriage.INCH
            d.parent = None
    o["c_mid"].location.x = -(n - 1) / 2 * carriage.INCH
    for name, x in (("c_l", -half), ("c_r", half), ("turn_l", -half), ("turn_r", half), ("return", -half), ("feed_0", -half), ("feed_1", -half), ("bail_l", -6), ("bail_r", 6), ("stop_l", -9), ("stop_r", 9)):
        o[name].location.x += x
    sc = bpy.context.scene
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.85, 0.95, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.5
    sc.world = w
    for loc, size, power in (((-20, -40, 60), 30, 60000), ((50, -10, 40), 25, 30000), ((0, 40, 50), 30, 25000)):
        light = bpy.data.lights.new("a", "AREA")
        light.size, light.energy = size, power
        lo = bpy.data.objects.new("a", light)
        lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 5)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        bpy.context.collection.objects.link(lo)
    bpy.ops.mesh.primitive_plane_add(size=400)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    bpy.context.collection.objects.link(cam)
    cam.data.clip_start, cam.data.clip_end = 0.05, 1000
    sc.camera = cam
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = 1400, 900
    sc.view_settings.view_transform = "AgX"
    for name in args[1:] or VIEWS:
        eye, look, lens = VIEWS[name]
        cam.location = to_b(eye)
        cam.rotation_euler = (to_b(look) - to_b(eye)).to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = lens
        sc.render.filepath = str(Path(args[0]) / f"{name}.png")
        bpy.ops.render.render(write_still=True)


main()
