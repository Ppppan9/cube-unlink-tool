// 关卡数据：立方体六个面，零件坐标 = 该面正视时的像素坐标（720×1280 参考画面，面中心为原点，u 向右、v 向上，面半宽≈251px）。
// 超出 ±251 的坐标会沿圆角棱“展开”到相邻面（用于跨面的杆/臂）。
// 面: F 前(+Z) R 右(+X) T 顶(+Y) L 左(-X) B 后(-Z) D 底(-Y)。
// 零件 part 类型：ring(O 环) arc(C 钩) path(折管/杆) clip(夹块) knob(圆球钮) sleeve(灰色套管) peg(插进立方体的短柱) hole(孔洞)。
// piece: { id, name, color, group?, blockers?:[pieceId], pull?:{dir:'n'|[du,dv], dist}, parts:[...] }
//   group 相同的零件一起拔出 / 一起碎；blockers 中任一零件仍在 → 拔不出（卡住）。锤子无视 blockers，敲碎整组。
// script: 参考视频里的操作顺序（自动通关默认按它走；无效时回退到通用求解）。

export const COLORS = {
  green: '#7fe021', blue: '#1585fa', purple: '#8c3dfd', red: '#f24a39', orange: '#ffa50f',
  teal: '#22d3ae', pink: '#ff4b9f', lime: '#8fe22a', knob: '#7383c4', pin: '#ffc72e', sleeve: '#7b8198',
};

const ring = (f, c, r, extra = {}) => ({ t: 'ring', f, c, r, ...extra });
const arc = (f, c, r, gapCenter, gapHalf, extra = {}) => ({ t: 'arc', f, c, r, a0: gapCenter + gapHalf, a1: gapCenter - gapHalf + 360, ...extra });
const path = (f, pts, extra = {}) => ({ t: 'path', f, pts, ...extra });
const clip = (f, c, ang, extra = {}) => ({ t: 'clip', f, c, ang, ...extra });
const knob = (f, c, extra = {}) => ({ t: 'knob', f, c, ...extra });
const sleeve = (f, c, ang, extra = {}) => ({ t: 'sleeve', f, c, ang, stay: true, ...extra });
const peg = (f, c, extra = {}) => ({ t: 'peg', f, c, ...extra });
const onRing = (c, r, deg) => [c[0] + r * Math.cos(deg * Math.PI / 180), c[1] + r * Math.sin(deg * Math.PI / 180)];

// ---------------- Level 28 ----------------
function level28() {
  const P = [];
  // 前面 F：绿 O + 蓝钮、蓝 O 夹在绿环上；紫 O 挂在红 C 上
  const gC = [-118, 45], /* v0.9 t0.5 量：绿环中心 tool(167,637) vs ref(170.5,631.5) → 右 3 上 5 */ bC = [-5, 104], pC = [132, 48], rC = [132, -88]; // v0.4：紫环+红钩右移 28（参考 21.6s 正视） // 按 t1 iso 画面圆拟合修正（v0.3：整体下移）
  // 蓝钮是套在绿环上的珠子，随环一起转（1.4s 第一次点绿环：转约 80° 卡住；2.7s 再点：转出并与蓝环一起碎）
  P.push({ id: 'greenO', name: '绿环', color: COLORS.green, group: 'g1', taps: 2, spin: { nudge: 82, deg: 60 }, pfx: { rngIso: true, arcRails: { dr: [-5, 5], range: [[90, 300]] }, scale: 0.85, away: 0, out: 40, gk: 0.8 }, parts: [ring('F', gC, 53, { tubeMul: 1.1 /* v0.9 参考 0.5s 等距：外径 128 vs 123、内孔同 89 → 管径 +11%（该环参考从不正视） */ }), knob('F', onRing(gC, 52, 131), { pinDir: [0.85, -0.5], color: COLORS.knob, out: 3 })] });
  P.push({ id: 'blueO', name: '蓝环', color: COLORS.blue, group: 'g1', pfx: { rngIso: true, arcRails: { dr: [-5, 5], range: [[0, 140], [290, 360]] }, scale: 0.85, away: 0, out: 40, gk: 0.8 }, parts: [ring('F', bC, 53, { tubeMul: 1.1 /* 同绿环：参考 0.5s 壁厚 19–20 vs 18 */ }), path('F', [onRing(bC, 52, 222), onRing(gC, 52, 28)]), clip('F', onRing(gC, 52, 28), 32, { blockLen: 19, blockW: 22, sink: -0.15 /* 宿主绿环管径 ×1.1，块顶抬高免被环顶吞没 */ })] });
  // 红钩与黄钩上的红杆互相锁死（g2 ↔ g5），广告里用锤子解开
  P.push({ id: 'purpleO', name: '紫环', color: COLORS.purple, group: 'g2', blockers: ['yellowC'], pfx: { rngIso: true, arcRails: { dr: [-5, 5] }, scale: 0.85, away: 30, gk: 0.7, clipGrid: [5, 6], byPart: { neck: { per: 10, kv: 0.7, gk: 0.45 }, clip: { per: 3, scale: 1.15, kv: 0.6, gk: 0.45 } } }, parts: [ring('F', pC, 52), path('F', [[pC[0], pC[1] - 52], [rC[0], rC[1] + 52]]), clip('F', [rC[0], rC[1] + 52], 0, { blockLen: 26, blockW: 26 /* 参考 21.6s：8× 栅格宽 26、沿颈更高 */ })] });
  P.push({ id: 'redC', name: '红钩', color: COLORS.red, group: 'g2', pfx: { rngIso: true, arcRails: { dr: [-5, 5] }, scale: 0.85, away: 0, out: 75, gk: 0.7 }, parts: [arc('F', rC, 52, 193, 40) /* 缺口按参考 21.6s（点击卡住后转 32°）对齐 */] });
  // 右面 R：黄 L 管 + 灰套、黄 C（带红杆跨到前面红钩）、青 C、红 O + 蓝钮、粉 C
  // 参考 4.9s 右面正视量的像素：红 O 右上、粉色短柄+夹块挂在红 O 底部往下连粉 C；青 C 开口朝下，左下被黄钩夹住、右端带夹块挂在粉 C 左上
  const yC = [-138, -75], /* v0.4 上移 27；v0.9 参考 5.2s 栅格比对 C/红杆/套箍整组再下移 10 */ tC = [-16, -4], r2 = [112, 65], kC = [108, -88];
  P.push({ id: 'redO2', name: '红环', color: COLORS.red, group: 'g3', pfx: { rngIso: true, arcRails: { dr: [-6, 0, 6] }, scale: 0.85, out: 90 }, parts: [ring('R', r2, 54), knob('R', onRing(r2, 54, 178), { pinDir: [-0.5, -0.86], color: COLORS.knob })] });
  P.push({ id: 'pinkC', name: '粉钩', color: COLORS.pink, group: 'g3', pfx: { rngIso: true, arcRails: { dr: [-6, 0, 6], range: [90, 280] }, scale: 0.85, out: 90, gk: 1.2 }, parts: [arc('R', kC, 54, -8, 68), path('R', [[r2[0], r2[1] - 54], [r2[0], kC[1] + 52]]), clip('R', [r2[0], r2[1] - 54], 0)] });
  P.push({ id: 'Ltube', name: '黄L管', color: COLORS.orange, group: 'g4', pfx: { rngIso: true, pathRails: { dr: [-7, 0, 7] }, scale: 0.85, out: 50 }, sleevePfx: { scale: 0.8, speed: 35, out: 55, gk: 0.4 }, pull: { dir: [0, 1], dist: 90, dur: 0.19, hold: 0.06, ease: 'inOut' }, parts: [path('R', [[-199, 139], [-144, 139], [-144, -61]], { bend: 14, tubeMul: 1.13 /* 参考 L管竖臂 ~18px，比环管粗 */ }), sleeve('R', [-144, 10], 90, { color: COLORS.sleeve, len: 30, w: 34 /* 5× 栅格：参考高 ~31 vs 35 */ })] });
  P.push({ id: 'tealC', name: '青钩', color: COLORS.teal, blockers: ['pinkC'], pfx: { rngIso: { per: 5 }, arcRails: { dr: [-6, 0, 6], range: [60, 230] }, clipGrid: [4, 4], byPart: { neck: { per: 6 } }, per: 3, scale: 0.8, out: 35, speed: 45, away: 0, vx0: -15, vy0: 20, gk: 1.2, life: 0.9 } /* v0.9.2 参考 9.15–9.75：青C 碎后外扩成更大一团并向右漂 ~60px，只此件 */, parts: [arc('R', tC, 57, -80, 36), path('R', [onRing(tC, 57, -44), [54, -60]]), clip('R', [54, -60], -15, { blockLen: 26, blockW: 22 /* v0.9 参考 5.2s：块沿青环切向（近水平）更长 */ })] });
  P.push({ id: 'yellowC', name: '黄钩', color: COLORS.orange, group: 'g5', blockers: ['redC', 'Ltube', 'tealC'], parts: [arc('R', yC, 53, 92, 49, { /* 左端 141° 不变，右端 39→43°（参考右臂更收） */ ry: 59, /* v0.9 2×栅格+逐行：参考外宽 126、高 116（非正圆）→ 横 53 / 竖 59 */ tubeMul: 1.025 /* v0.9 径向量：参考 ~16.3 vs 15.7 */ }) /* v0.9 参考 5.2s 逐行量：外宽 131 vs 125 → r 57；两臂顶等高（662/662）→ 缺口居中 90±45 */, path('R', [[yC[0] + 53 * Math.cos(32 * Math.PI / 180), yC[1] + 59 * Math.sin(32 * Math.PI / 180)], [-68, -30]]), clip('R', [-68, -30], 30, { blockLen: 25, blockW: 29 /* v0.9 参考 5.2s 6× 只量块：沿颈 20.5 × 横跨 24.6（23→可见 18.7，25→~20.3）；横向长是黄颈并进去的视觉 */ })] });
  P.push({ id: 'redRod', name: '红杆', color: COLORS.red, group: 'g5', blockers: ['redC'], hammerSlide: { dir: [-1, 0], dist: 45, delay: 0, dur: 0.35 }, parts: [path('R', [[-191, -80], [-349, -80]], { neck: false, tubeMul: 10.5 / 15.5 }), clip('R', [-191, -80], 0, { blockLen: 22, blockW: 26, blockD: 24, round: 0.2, sink: 0, sideShade: 0.7, topShade: 1.08, shape: 'box' }) /* 参考 5.2s 量得方形红夹块 ~22×26 压在黄钩上，无缝 */] });
  // 顶面 T（顶面正视时：前面在左、右面在下）
  const T0 = [7, -12]; // v0.4：顶面整组右移 7、下移 12（参考 14.0s）；青钩2 再下移 8
  const oC = [-66 + T0[0], 129 + T0[1]], t2 = [80 + T0[0], 117 + T0[1]], b2 = [-145 + T0[0], T0[1] + 11], u2 = [3 + T0[0], T0[1]], g2 = [66 + T0[0], -126 + T0[1]]; // 蓝环2/绿钩2 按 14.0s 圆心再校
  P.push({ id: 'orangeO', name: '橙环', color: COLORS.orange, group: 'g6', pfx: { per: 4, scale: 1.2, dy: 4, gk: 0.8, clipGrid: [5, 6], ringArc: { a0: -50, a1: 35, n: 12 }, byPart: { neck: { per: 24, scale: 1.25, gk: 0.6, kv: 0.7 }, clip: { per: 8, scale: 1.35, gk: 0.6, kv: 0.3 }, ringJ: { per: 6, scale: 1.3, gk: 0.6, kv: 0.4 }, ring: { scale: 0.85 } } } /* v0.9.14 环其余部分方块 ×0.85（只改大小，不动随机序列），参考环更细更散；v0.9.12 环靠颈 −50°…35° 弧额外 12 个碎块采样点（只碎块用），橙团和环右侧连成一片；v0.9.11 扣块顶面铺 5×6 个碎块采样点（只碎块用），交界处成一整团、原地慢落；v0.9.10 参考 15.27–15.63：橙环颈/夹块处一团密碎块原地长大（环本身不加密）；v0.9.7 参考 15.27–15.63：橙碎块更密（像素数 6.7k→9.3k）、下沿低 4px、慢落；仅此件 */, parts: [ring('T', oC, 55), path('T', [[oC[0] + 55, oC[1] - 2], [t2[0] - 55, t2[1]]]), clip('T', [t2[0] - 55, t2[1]], 0, { off: [0, 3], blockLen: 20, blockW: 27 /* v0.9 参考 14.0s 6× 只量块：21 横 × 26 竖（沿青长） */ }) /* 参考 14.0s：沿颈 22 × 沿环 ~26 */] });
  P.push({ id: 'tealC2', name: '青钩2', color: COLORS.teal, group: 'g6', pfx: { away: 0, vx0: -15, vy0: -70, scale: 1.1, per: 4, dx: -12, gk: 0.9 } /* v0.9.9 参考 15.43–15.63：青碎块更密、贴到橙环右上（dx −12 生成偏移，vx0 −15 保质心 ~430，vy0 −70/gk 0.9 让 cy 贴参考、下沿不超）；v0.9.8 参考 15.27–15.63：青碎块质心不右漂（~430 不动）、左沿外扩进橙环、方块略大；去掉默认 away（质心在立方体中心右侧会往右推）；仅此件 */, parts: [arc('T', t2, 55, 10, 35)] });
  P.push({ id: 'blueO2', name: '蓝环2', color: COLORS.blue, group: 'g7', blockers: ['greenC2'], pfx: { rngIso: true, arcRails: { dr: [-5, 5] }, scale: 0.85, away: 0, out: 40, gk: 0.8 }, parts: [ring('T', b2, 55), path('T', [[b2[0] + 55, b2[1]], [u2[0] - 56, u2[1]]]), clip('T', [u2[0] - 56, u2[1]], 0, { off: [0, 3], blockLen: 20, blockW: 27 /* v0.9 列 x318：636–663 = 参考 */ /* 5× 栅格：参考 20×30（沿环更长）；30 实测 32 → 28 */ }) /* 参考 14.0s：沿颈 21.5 × 沿环 25 */] });
  P.push({ id: 'purpleC2', name: '紫钩2', color: COLORS.purple, group: 'g7', blockers: ['greenC2'], pfx: { rngIso: true, arcRails: { dr: [-5, 5], range: [[140, 280], [350, 416]] }, scale: 0.85, away: 0, out: 40, gk: 0.8 }, parts: [arc('T', u2, 58, 98, 42.5), path('T', [onRing(u2, 58, -62), [g2[0] - 4, g2[1] + 50]]), clip('T', [g2[0] - 4, g2[1] + 50], -60)] });
  P.push({ id: 'greenC2', name: '绿钩2', color: COLORS.green, pfx: { rngIso: true, arcRails: { dr: [-5, 5], range: [50, 270] }, scale: 0.85, away: 0, out: 40, gk: 0.8 }, parts: [arc('T', g2, 50, 15, 35), path('T', [[g2[0], g2[1] - 50], [g2[0] + 2, g2[1] - 84]]), peg('T', [g2[0] + 2, g2[1] - 84])] });
  return {
    id: 'L28', title: 'Level 28', hard: false, bg: 'blue',
    pieces: P,
    views: {
      iso: [12, -16.5, 0, 'F', { x: 18.5, y: -0.6, s: 1.0326, fov: 14, dist: 22.6, /* v0.9 iso-only 长焦（fov 31.5→14、dist 10→22.6，s 自动保持 z=0 尺寸）：紫 O +12→+4、右面红 O 露出 1817→2522 px（参考 3485）、顶环高 35→44（参考 50）；绿/蓝不变；轮廓右移 ~6 */ /* v0.9 iso-only：俯仰 10→12、偏航 -16→-16.5、s 1.04→1.015、x 25→22、y 8→3（紫 O +20→+12、红 C +38→+30、轮廓 641/649 vs 参考 643/646；顶环高 32→35，参考 50——更高俯仰会拉开前链与顶环、压扁前链竖向，已试 14–22 均更差） */ /* v0.5 按参考 0.5s 剪影+前面环拟合：俯仰 13→10、偏航 -15→-16、缩放 1.05→1.04 */ light: [20, -50, 0.525, 0.244, 40, -70, 0.461] }], F: [-1, 0, 0, 'F', { x: 10, y: 6, s: 0.99, path: 'eulerXYZ' }], R: [-1, 0, 0, 'R', { x: 0, y: 6, s: 0.99, cull: 0.15 }], T: [-1, 0, 1.8, 'T', { x: 14, y: 14, s: 0.99 }],
    },
    start: 'iso',
    script: [
      { at: 0.95, tap: 'redC', nudge: true },
      { at: 1.33, tap: 'greenO' },
      { at: 2.73, tap: 'greenO', praise: 'Great!' },
      { at: 4.46, view: 'R', swipe: [-1, 0], dur: 0.26 },
      { at: 5.75, tap: 'redO2', praise: 'Great!' },
      { at: 7.63, tap: 'Ltube' },
      { at: 8.9, tap: 'tealC', praise: 'Excellent!' },
      { at: 10.25, hammer: true },
      { at: 11.2, tap: 'yellowC' },
      { at: 13.06, view: 'T', swipe: [0, 1], dur: 0.34 },
      { at: 14.95, tap: 'tealC2', praise: 'Great!' },
      { at: 17.05, tap: 'greenC2' /* v0.9.5 参考首粒子 17.37 vs 工具 17.47：-0.10 */ },
      { at: 18.6, tap: 'purpleC2', praise: 'Excellent!' /* v0.9.5 参考 18.90 vs 工具 19.00：-0.10 */ },
      { at: 20.15, view: 'F', swipe: [1, 0], dur: 0.45 },
      { at: 22.17, tap: 'redC', praise: 'Great!' },
    ],
    endAt: 23.6,
  };
}

// ---------------- Level 29 ----------------
function level29() {
  const P = [];
  // 前面 F：红 C ← 蓝 C ← 紫 C ← 绿 C 依次挂；顶面橙 C 的柄翻过前棱夹住红 C（前面坐标 v>251 = 顶面）
  // 由参考 25.5s 等角视图拟合圆心、再按工具同一相机反投影到前面坐标量得（红/蓝/紫/绿/橙）
  const FV = 24; const r = [-63, 133 + FV], b = [42, 71 + FV], p = [153, 34 + FV], g = [159, -94 + FV], o = [-55, 320]; /* v0.9 顶面橙 C：参考更大、缺口朝后 */ // v0.9 前面链整体上移 FV（俯仰 13 后保持屏幕位置；该面参考从不正视） // v0.5 按 25.7s 等角残差微调
  P.push({ id: 'greenF', name: '绿钩', color: COLORS.green, pfx: { rngIso: true, arcRails: { dr: [-5, 5], range: [100, 250] }, scale: 0.85, out: 30, gk: 0.6 }, parts: [arc('F', g, 42, 0, 45)] });
  P.push({ id: 'purpleF', name: '紫钩', color: COLORS.purple, blockers: ['greenF'], pfx: { rngIso: true, arcRails: { dr: [-5, 5] }, per: 3, scale: 0.7, away: 0, out: 40, gk: 0.7, life: 0.8 }, parts: [arc('F', p, 42, -10, 45), path('F', [[p[0], p[1] - 42], [g[0], g[1] + 42]]), clip('F', [g[0], g[1] + 42], 0)] });
  P.push({ id: 'blueF', name: '蓝钩', color: COLORS.blue, blockers: ['purpleF'], pfx: { rngIso: true, arcRails: { dr: [-5, 5], range: [85, 280] }, scale: 0.85, away: 0, out: 40, gk: 0.8 }, parts: [arc('F', b, 42, 45, 40), path('F', [onRing(b, 42, -35), onRing(p, 42, 160)]), clip('F', onRing(p, 42, 160), -30)] });
  P.push({ id: 'redF', name: '红钩', color: COLORS.red, group: 'h1', blockers: ['blueF'], pfx: { rngIso: true, arcRails: { dr: [-5, 5], range: [[225, 280], [365, 495]] }, scale: 0.85, away: 0, out: 40, gk: 0.8 }, parts: [arc('F', r, 42, 180, 45), path('F', [onRing(r, 42, -40), onRing(b, 42, 140)]), clip('F', onRing(b, 42, 140), -45)] });
  P.push({ id: 'orangeT', name: '橙钩(顶)', color: COLORS.orange, group: 'h1', blockers: ['blueF'], pfx: { rngIso: true, arcRails: { dr: [-5, 5] }, pathRails: { dr: [-5, 5] }, scale: 0.85, away: 0, out: 40, gk: 0.8 }, parts: [arc('F', o, 47, 90, 55), path('F', [[o[0], o[1] - 47], [r[0] + 4, r[1] + 42]]), clip('F', [r[0] + 4, r[1] + 42], 90, { blockLen: 19, blockW: 21 /* 参考 25.7s 6× 栅格只量块：21×20（不含橙竖管） */ })] });
  // 右面 R：顶面青钩的 T 形柄 → 绿 C → 橙 C → 青 C → 粉 C；红色斜 L 管 + 灰套
  const gr = [81, 158], orr = [-24, 93], tr = [-127, 36], pr = [-127, -78], TR = 46.5, TRY = TR; // v0.9 参考 33.5s 2×栅格+逐列扫：青 C 外宽 ~108、高 ~102（原 ~99×95）→ r 46.5 正圆（试过 ry 50.5 过高）；粉环上移 14，青颈 ~20px（原 38）
  const trPt = (a) => [tr[0] + TR * Math.cos(a * Math.PI / 180), tr[1] + TRY * Math.sin(a * Math.PI / 180)];
  P.push({ id: 'greenR', name: '绿钩(右)', color: COLORS.green, group: 'h2', blockers: ['tealT'], parts: [arc('R', gr, 40, 0, 45), path('R', [onRing(gr, 40, 195), onRing(orr, 42, 35)]), clip('R', onRing(orr, 42, 35), 44)] }); // v0.9 参考 33.5s：绿颈扣在橙钩右臂上
  P.push({ id: 'orangeR', name: '橙钩(右)', color: COLORS.orange, group: 'h2', blockers: ['tealT'], parts: [arc('R', orr, 42, -45, 45), path('R', [onRing(orr, 42, 195), trPt(40)]), clip('R', trPt(40), 33)] }); // v0.9 参考：橙颈扣在青钩上
  P.push({ id: 'tealR', name: '青钩(右)', color: COLORS.teal, blockers: ['pinkR'], pfx: { rngIso: true, arcRails: { dr: [-5, 5], range: [[182, 250], [410, 478]] }, scale: 0.85, out: 25, gk: 0.5 }, parts: [arc('R', tr, TR, 150, 32, { ry: TRY }), path('R', [[tr[0], tr[1] - TRY], [pr[0], pr[1] + 42]]), clip('R', [pr[0], pr[1] + 42], 0, { blockLen: 22.5, blockW: 18 /* v0.9 参考 33.5s 6× 栅格只量块：~22.7 宽 × 18 高（原默认 26×21） */ })] }); // v0.9 参考 33.5s：青颈向下扣在粉环顶（原为粉颈+灰扣），缺口 118–182°
  P.push({ id: 'pinkR', name: '粉钩(右)', color: COLORS.pink, blockers: ['redTube'], pfx: { rngIso: true, arcRails: { dr: [-5, 5], range: [80, 200] }, scale: 0.85, out: 45, gk: 0.8 }, parts: [arc('R', pr, 42, -60, 50)] });
  P.push({ id: 'redTube', name: '红L管', color: COLORS.red, pfx: { rngIso: true, pathRails: { dr: [-7, 0, 7], tmax: 0.88 }, scale: 0.85, out: 50 }, sleevePfx: { life: 0.62 } /* v0.9.2 参考 34.07→~34.67 灰团已散，比 L28 套管短 */, pull: { dir: [0.707, -0.707], dist: 70 }, parts: [path('R', [[-10, 86], [153, -74], [181, -56]], { bend: 10 }), sleeve('R', [37, 36], -45, { color: COLORS.sleeve, slide: 0 })] });
  // 顶面 T（顶面正视：左面在上、右面在下、前面在左）。青钩 tealT 的柄翻过右棱（T 坐标 v<-251 = 右面）
  const pu = [-98, -32], rc = [-46, -132], bc = [22, -22], pk = [143, -28], tc = [100, -162]; // v0.5 顶面视图 rz 改为 +6.7 后按 41.6s 校正
  P.push({ id: 'purpleT', name: '紫环(顶)', color: COLORS.purple, group: 'h3', pfx: { rngIso: true, arcRails: { dr: [-5, 5] }, pathRails: { dr: [-5, 5] }, scale: 0.85, away: 0, out: 40, gk: 0.8 }, parts: [ring('T', pu, 46), path('T', [onRing(pu, 46, -60), onRing(rc, 44, 110)]), clip('T', onRing(rc, 44, 110), -44 /* v0.9 参考 42s：块边 ±45° 菱形（原 -60 边 -28/62°） */)] });
  P.push({ id: 'redT', name: '红钩(顶)', color: COLORS.red, group: 'h3', pfx: { rngIso: true, arcRails: { dr: [-5, 5], range: [10, 210] }, scale: 0.85, away: 0, out: 40, gk: 0.8 }, parts: [arc('T', rc, 44, -76, 48)] });
  // 参考 41.6s：粉L管更斜（≈-55°），管端伸进粉钩缺口更深
  P.push({ id: 'pinkL', name: '粉L管', color: COLORS.pink, pull: { dir: [-0.574, 0.819], dist: 70 }, parts: [path('T', [[50, 185], [16, 171], [144, -10]], { bend: 10 }), sleeve('T', [109, 41], -55, { color: COLORS.sleeve, slide: 0 })] });
  P.push({ id: 'tealT', name: '青钩(顶)', color: COLORS.teal, blockers: ['pinkL'], parts: [arc('T', tc, 40, 180, 45), path('T', [[tc[0], tc[1] - 40], [90, -296]]), path('T', [[45, -252], [135, -252]]), clip('T', [90, -296], 90)] });
  P.push({ id: 'blueT', name: '蓝钩(顶)', color: COLORS.blue, group: 'h4', blockers: ['tealT'], pfx: { rngIso: true, arcRails: { dr: [-5, 5] }, pathRails: { dr: [-5, 5] }, scale: 0.85, out: 40, gk: 0.8 }, parts: [arc('T', bc, 45, 225, 40), path('T', [onRing(bc, 45, -2), onRing(pk, 44, 185)]), clip('T', onRing(pk, 44, 185), 0)] });
  P.push({ id: 'pinkT', name: '粉钩(顶)', color: COLORS.pink, group: 'h4', blockers: ['tealT'], pfx: { rngIso: true, arcRails: { dr: [-5, 5], range: [[160, 300], [390, 426]] }, scale: 0.85, out: 40, gk: 0.8 }, parts: [arc('T', pk, 44, 113, 47.5), path('T', [onRing(pk, 44, -8), [219, -37]]), peg('T', [219, -37])] });
  // 左面 L：参考视频只在 41.6s 顶面视图的上沿露出绿/红/蓝的边，没有正面镜头——以下为推测摆放（guess）
  const lg = [-60, 40], lr = [60, 40], lb = [0, -90];
  P.push({ id: 'greenL', name: '绿钩(左·推测)', color: COLORS.green, guess: true, parts: [arc('L', lg, 46, 180, 40)] });
  P.push({ id: 'redL', name: '红钩(左·推测)', color: COLORS.red, guess: true, blockers: ['greenL'], parts: [arc('L', lr, 46, 0, 40), path('L', [onRing(lr, 46, 180), onRing(lg, 46, 0)]), clip('L', onRing(lg, 46, 0), 0)] });
  P.push({ id: 'blueL', name: '蓝环(左·推测)', color: COLORS.blue, guess: true, blockers: ['redL'], parts: [ring('L', lb, 46), path('L', [[lb[0], lb[1] + 46], onRing(lr, 46, 235)]), clip('L', onRing(lr, 46, 235), 60)] });
  return {
    tubeMul: 0.9, // 参考 L29 正视面管粗 ~14px（L28 ~15.5px）
    id: 'L29', title: 'Level 29', hard: true, bg: 'peach',
    pieces: P,
    views: {
      iso: [14, -20, 0, 'F', { x: 24, y: 10, s: 0.975, /* v0.9 iso 偏航 -15→-20（多露右面，右轮廓 641/638/636 vs 参考 639/637/635），俯仰 13→14，x 5→24、y 15→10、s 1→0.975 补偿前链（红/蓝/紫 227/297/417 vs 参考 229/296/412）；橙 C 顶 395→398（参考 406）。 v0.9 俯仰 9→13：参考 25.7s 顶面后沿 400/前沿 470、粉杆 378（原 408/454/382）；前面链随之上移放置补偿 */ light: [20, -50, 0.525, 0.244, 40, -70, 0.461] }], F: [6, -10, 0, 'F', { y: 6, s: 0.99 }], R: [2, 0, 0, 'R', { x: 15, y: 6, s: 0.99 }], T: [2, 0, 6.7, 'T', { x: 23, y: 14, s: 0.99 }], L: [2, 0, 0, 'L'],
    },
    start: 'iso',
    script: [
      { at: 1.43, tap: 'greenF' /* v0.9.3 参考点按 ~25.30 vs 工具 25.70：提前 0.37 */ },
      { at: 2.95, tap: 'purpleF' /* v0.9.3 -0.25 */ },
      { at: 4.6, tap: 'blueF', praise: 'Good!' /* v0.9.3 -0.30 */ },
      { at: 6.37, tap: 'orangeT', praise: 'Excellent!' /* v0.9.3 -0.23 */ },
      { at: 8.54, view: 'R', swipe: [-1, 0], dur: 0.3 },
      { at: 9.9, tap: 'redTube', praise: 'Great!' },
      { at: 11.9, tap: 'pinkR' /* v0.9.3 -0.30 */ },
      { at: 13.43, tap: 'tealR' /* v0.9.3 -0.17 */ },
      { at: 14.7, hammer: true },
      { at: 15.6, tap: 'orangeR', praise: 'Excellent!' },
      { at: 17.11, view: 'T', swipe: [0, 1], dur: 0.5 },
      { at: 19.3, tap: 'redT', praise: 'Great!' /* v0.9.3 -0.10 */ },
      { at: 21.1, tap: 'pinkL' /* v0.9.4 参考首粒子 45.27 vs 工具 45.37：-0.10 */ },
      { at: 22.7, tap: 'tealT', praise: 'Excellent!' /* v0.9.4 46.90 vs 47.00：-0.10 */ },
      { at: 24.37, tap: 'blueT' /* v0.9.4 48.57 vs 48.80：-0.23 */ },
      // —— 参考视频到此结束（49.8s）。以下为补全通关的推测部分 ——
      { at: 26.4, view: 'L', swipe: [0, -1], guess: true },
      { at: 27.8, tap: 'greenL', guess: true },
      { at: 29.0, tap: 'redL', praise: 'Great!', guess: true },
      { at: 30.2, tap: 'blueL', praise: 'Excellent!', guess: true },
    ],
    endAt: 31.6,
  };
}

export const LEVELS = { L28: level28, L29: level29 };
export const LEVEL_LIST = [['L28', 'Level 28（默认·参考开场）'], ['L29', 'Level 29（Hard Level）']];
export function getLevel(id, custom) {
  if (id === 'custom' && custom && custom.pieces) return JSON.parse(JSON.stringify(custom));
  return (LEVELS[id] || LEVELS.L28)();
}
