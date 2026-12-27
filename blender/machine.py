"""ปั้นเครื่องพิมพ์ดีดโบราณทั้งเครื่อง แล้วส่งออกเป็น src/scene/model/machine.glb

รัน  "D:/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P blender/machine.py
แป้น คันโยก สปริง ลวดดึง ก้านพิมพ์ แคร่ และระบบเลื่อนช่อง เป็นชิ้นของตัวเอง หน้าเว็บสั่งขยับได้ทีละชิ้น
"""

import sys
from pathlib import Path

import bpy

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))

import body  # noqa: E402
import carriage  # noqa: E402
import keys  # noqa: E402
from store import Store, shade  # noqa: E402

OUT = HERE.parent / "src" / "scene" / "model" / "machine.glb"


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = Store()
    keys.build(s, str(HERE.parent / "src" / "fonts" / "CourierPrime.ttf"))
    body.build(s)
    carriage.build(s)
    s.build()
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
    print(f"ชิ้นส่วน {s.count:,} ชิ้น กลุ่มที่ขยับได้ {len(s.nodes)} กลุ่ม สามเหลี่ยม {tris:,}")
    if "--fast" not in sys.argv:
        shade()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT),
        export_format="GLB",
        export_yup=True,
        export_extras=True,
        export_apply=False,
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_draco_color_quantization=8,
    )
    print(f"ไฟล์ {OUT.stat().st_size / 1e6:.2f} MB")


main()
