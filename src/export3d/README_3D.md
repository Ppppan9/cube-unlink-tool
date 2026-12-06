# 3D 解环核玩工具 · 3D 动画导出说明

zip 里有：
- `scene.glb` — glTF 2.0 二进制：圆角立方体 `Cube`、每关一组零件（`Level_L28` / `Level_L29`，节点名 `L28_greenO` 这种）、相机 `Camera`、主光 `KeyLight`，一条动画 `CubeUnlink`（立方体转面、入场缩放、零件拔出/转动、套在环上的蓝钮滑动、碎裂时缩放为 0 消失、换关时整组显隐）。
- `blender_import.py` — Blender 4.x 导入脚本（设相机、帧率、分辨率、环境光、音频；可另存 .blend、导出 FBX、渲染核对帧）。
- `scene3d.json` — 时间、关卡时间段、每个零件的节点名 / 颜色 / 碎裂时刻、灯光与相机参数、音效时间点。
- `timeline.json` — 逐帧原始 3D 状态（立方体四元数、根节点位置缩放、每个零件的位移/旋转/缩放/是否存在）。
- `audio/mix.wav` + `audio/sfx_*.wav`。

## Blender
`blender --background --python blender_import.py -- --save --fbx`（或在 Scripting 面板里直接 Run Script）。生成 `scene.blend` 与 `scene.fbx`。

## UE5 / C4D
- 直接导入 `scene.glb`（UE5 5.1+ 有 glTF 导入；C4D 2023+ 支持 glTF），或者先用上面的 Blender 命令转出 `scene.fbx` 再导入（FBX 里是烘焙好的逐帧动画）。
- 单位：立方体边长 2 个单位。UE5 导入 FBX 时可把 Import Uniform Scale 设为 100 左右。

## 已知限制（如实说明）
- 只导出 3D 部分。背景、碎块粒子、夸奖字、顶部界面/道具卡/提示条/Hard Level 横幅、手指都不在 3D 场景里——这些在「导出 AE 工程」里有。
- 碎裂在 3D 里是零件缩放到 0 瞬间消失（页面上是 2D 方块粒子）。
- 网页的环境反射（RoomEnvironment）与软阴影没有带进 glTF；Blender 脚本用世界背景颜色近似环境光。
- 材质是 glTF 标准 PBR（塑料：粗糙度 0.32 + 清漆），不同软件里看起来会略有差别。
