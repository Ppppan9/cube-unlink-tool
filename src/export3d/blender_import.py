# -*- coding: utf-8 -*-
"""3D 解环核玩工具（cube-unlink-tool）· 3D 动画导入脚本（Blender 4.x）

用法（任选其一）：
  1) Blender → Scripting → 打开本文件 → Run Script（本文件要和 scene.glb、scene3d.json 在同一个文件夹）
  2) 命令行：blender --background --python blender_import.py -- [--fbx] [--save] [--render 0,30,60] [--out DIR] [--engine EEVEE|CYCLES]

做的事：新建空场景 → 导入 scene.glb（立方体、零件、相机 Camera、主光 KeyLight、动画 CubeUnlink）→
帧率 / 帧范围 / 分辨率与网页一致 → 相机设为活动相机 → 用世界背景颜色补上环境光（glTF 不带环境光）→
audio/*.wav 放进视频序列编辑器（混合音轨）→ 可选：另存 scene.blend、导出 scene.fbx（给 C4D / UE5，烘焙动画）、渲染几帧做核对。
"""
import bpy, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() and __file__ else os.getcwd()
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
def arg(name, default=None):
    if name in argv:
        i = argv.index(name)
        return argv[i + 1] if i + 1 < len(argv) and not argv[i + 1].startswith("--") else True
    return default
DIR = arg("--dir", HERE)
OUT = arg("--out", DIR)
DO_FBX = bool(arg("--fbx", False))
DO_SAVE = bool(arg("--save", False))
ENGINE = str(arg("--engine", "EEVEE")).upper()
RENDER = arg("--render", None)

meta = json.load(open(os.path.join(DIR, "scene3d.json"), encoding="utf-8"))
M = meta["meta"]

# ---------- 空场景 ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.fps = int(M["fps"])
scn.frame_start = 0
scn.frame_end = max(1, int(M["frames"]) - 1)
scn.render.resolution_x = int(M["width"])
scn.render.resolution_y = int(M["height"])
scn.render.resolution_percentage = 100
try:
    scn.render.engine = "BLENDER_EEVEE_NEXT" if ENGINE == "EEVEE" else "CYCLES"
except Exception:
    scn.render.engine = "CYCLES"
scn.view_settings.view_transform = "Standard"

# ---------- 导入 glTF ----------
bpy.ops.import_scene.gltf(filepath=os.path.join(DIR, "scene.glb"))
objs = {o.name: o for o in bpy.data.objects}
cam = next((o for o in bpy.data.objects if o.type == "CAMERA"), None)
if cam:
    scn.camera = cam
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle = meta["camera"]["fov"] * 3.141592653589793 / 180.0
# 动作：把导入的动画都挂上（glTF 导入器会为每个节点建 action）
for o in bpy.data.objects:
    if o.animation_data and o.animation_data.action:
        o.animation_data.action.use_fake_user = True

# ---------- 灯光：主光强度换算 + 世界环境光 ----------
key = next((o for o in bpy.data.objects if o.type == "LIGHT"), None)
if key and key.data.type == "SUN":
    key.data.energy = float(meta["lights"]["key"]["intensityThree"]) / 3.14159 * 3.0
    key.data.angle = 0.12
world = bpy.data.worlds.new("CubeUnlinkWorld"); scn.world = world; world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
amb = float(meta["lights"]["ambient"]["intensityThree"]) / 3.14159
if bg:
    bg.inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
    bg.inputs[1].default_value = amb

# ---------- 音频 ----------
mix = os.path.join(DIR, "audio", "mix.wav")
if os.path.exists(mix):
    if not scn.sequence_editor:
        scn.sequence_editor_create()
    try:
        scn.sequence_editor.sequences.new_sound("mix", mix, 1, 0)
    except Exception as e:
        print("[cube-unlink] 音频：", e)

# ---------- 核对信息 ----------
anim_objs = [o.name for o in bpy.data.objects if o.animation_data and o.animation_data.action]
print("[cube-unlink] objects=%d animated=%d frames=%d fps=%d camera=%s" % (len(bpy.data.objects), len(anim_objs), int(M["frames"]), int(M["fps"]), cam.name if cam else None))

os.makedirs(OUT, exist_ok=True)
if DO_SAVE:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "scene.blend"))
    print("[cube-unlink] saved scene.blend")
if DO_FBX:
    bpy.ops.export_scene.fbx(filepath=os.path.join(OUT, "scene.fbx"), use_selection=False, object_types={"EMPTY", "MESH", "CAMERA", "LIGHT"},
                             bake_anim=True, bake_anim_use_all_actions=False, bake_anim_use_nla_strips=False, bake_anim_step=1.0, bake_anim_simplify_factor=0.0,
                             add_leaf_bones=False, path_mode="COPY", embed_textures=True, axis_forward="-Z", axis_up="Y")
    print("[cube-unlink] exported scene.fbx")
if RENDER:
    for f in [int(x) for x in str(RENDER).split(",") if x.strip()]:
        scn.frame_set(f)
        scn.render.filepath = os.path.join(OUT, "render_%04d.png" % f)
        bpy.ops.render.render(write_still=True)
        print("[cube-unlink] rendered frame", f)
