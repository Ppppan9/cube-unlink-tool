# 3D 解环核玩工具（cube-unlink-tool）

3D 立方体解环核玩工具，对齐参考广告里的第 28、29 关。**这是高仿复刻，不是完美复刻。**

- 仓库：https://github.com/Ppppan9/cube-unlink-tool
- 在线试玩：https://ppppan9.github.io/cube-unlink-tool/

## 运行
- Windows：双击 `启动.cmd`。第一次会先 `npm install`，然后打开 http://localhost:5173
- 命令行：`npm install && npm run dev`
- 单文件版：`npm run build`，得到 `dist/index.html`，可以直接双击打开

## 功能
- 工具栏（统一规范）：▶自动通关/■停止、⏺开始录制、↻重新开始、🎲换一局、📷截图、导出设置、导入设置、恢复默认
- GSAP 设置面板，含 `高级设置`。设置存在 localStorage 里，带版本号和迁移
- 背景跟随关卡；也可以用自定义背景图，支持 X/Y/缩放
- 关卡 JSON 可以导入和导出
- 默认手指使用统一的 DEFAULT_HAND，也可以上传手套 PNG
- 玩法：点圆环或弧会让它在面内绕圆心转动。带滑珠的件只有珠子沿环滑动。被挡住或需要点多次（taps）时会小幅转动，并显示青白描边。解开后整组碎成方形粒子。直管沿 pull.dir 平移
- 立方体可以滑动转面（F/R/T/L/B/D）。每个视角有自己的偏移和灯光，转动时插值过渡
- 锤子：点锤子卡后进入选择模式（压暗，提示“Pick a piece to shatter”），点任意件把它直接敲碎。L28 在 10.0s 用到，L29 在关内 14.7s 用到
- 火箭：只有 UI 和按压动画。参考视频里没用过火箭，所以效果没有接入
- 导出
  - 录制：MP4（h264+opus），1080×1920
  - AE 工程包：立方体是 PNG 序列，2D 层带关键帧。包里有 `build_ae_project.jsx`、timeline.json、音频和音效
  - 3D 包：GLB 带动画，另有 scene3d.json、timeline.json 和 `blender_import.py`（可导出 FBX 或渲染）
  - H5 试玩：8 个渠道，不带手指，默认不自动播放

## 测试
- `npm run test:all`：依次做构建、打开冒烟（按钮顺序、自动通关、录制 MP4）、H5 导出（8 渠道冒烟）、AE 导出、3D 导出
