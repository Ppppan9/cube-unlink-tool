// 2D 图层：背景、投影、界面(HUD)、道具卡、提示条、Hard Level 横幅、粒子、夸奖字、锤子特效、手指
// 全部用 Canvas 绘制（不裁剪参考视频）。坐标 = 720×1280 设计坐标。
export const FONT = '"Fredoka", "Baloo 2", "Nunito", "Arial Rounded MT Bold", "Segoe UI", sans-serif';

export const BG = {
  blue: [[0, '#c5e8ff'], [0.42, '#d2f1fb'], [0.62, '#e2f9f1'], [1, '#d0f0e6']],
  peach: [[0, '#fff2ec'], [0.45, '#fff6f1'], [0.7, '#fff1ea'], [1, '#ffeee6']],
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function drawBackground(ctx, S, kind, bgImg, mix = 0, kind2) {
  const paint = (k, a) => {
    const stops = BG[k] || BG.blue;
    const g = ctx.createLinearGradient(0, 0, 0, 1280); stops.forEach(([o, c]) => g.addColorStop(o, c));
    ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, 0, 720, 1280);
    // 柔和的中心提亮（参考里中下部更亮）
    const rg = ctx.createRadialGradient(360, 760, 40, 360, 760, 620);
    rg.addColorStop(0, k === 'peach' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,250,0.5)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, 720, 1280);
    if (k === 'blue') {
      // 参考底部：立方体下方 (360,~975) 有暖白光斑 (255,254,244)，向左右/向下衰减，底角偏青 (166,213,216)
      ctx.save(); ctx.translate(360, S.bgGlowY ?? 985); ctx.scale(1, 0.78);
      const wg = ctx.createRadialGradient(0, 0, 0, 0, 0, S.bgGlowR ?? 400);
      wg.addColorStop(0, `rgba(255,254,240,${S.bgGlow ?? 0.95})`); wg.addColorStop(0.35, `rgba(255,253,238,${(S.bgGlow ?? 0.95) * 0.62})`); wg.addColorStop(1, 'rgba(255,253,238,0)');
      ctx.fillStyle = wg; ctx.fillRect(-400, -1300, 800, 2600); ctx.restore();
      // 参考 23.73–23.83s 立方体缩没时露出的中心底色接近白（242,253,251），四周偏蓝（187,233,250）
      ctx.save(); ctx.translate(360, S.bgCenterY ?? 660); ctx.scale(1, 1.15);
      const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, S.bgCenterR ?? 460);
      const ca = S.bgCenterGlow ?? 0.9; cg.addColorStop(0, `rgba(244,255,252,${ca})`); cg.addColorStop(0.55, `rgba(240,255,252,${ca * 0.7})`); cg.addColorStop(1, 'rgba(240,255,252,0)');
      ctx.fillStyle = cg; ctx.fillRect(-400, -700, 800, 1400); ctx.restore();
      const eg = ctx.createLinearGradient(0, 0, 720, 0); const ea = S.bgEdgeBlue ?? 0.3;
      eg.addColorStop(0, `rgba(150,215,245,${ea})`); eg.addColorStop(0.18, 'rgba(150,215,245,0)'); eg.addColorStop(0.82, 'rgba(150,215,245,0)'); eg.addColorStop(1, `rgba(150,215,245,${ea})`);
      ctx.fillStyle = eg; ctx.fillRect(0, 0, 720, 900);
      const vg = ctx.createRadialGradient(360, 900, 300, 360, 900, 760);
      vg.addColorStop(0, 'rgba(120,190,200,0)'); vg.addColorStop(1, `rgba(120,190,200,${S.bgVignette ?? 0.8})`);
      ctx.fillStyle = vg; ctx.fillRect(0, 860, 720, 420);
    }
    if (k === 'peach') { // 两侧略粉
      const lg = ctx.createLinearGradient(0, 0, 720, 0); lg.addColorStop(0, 'rgba(255,214,205,0.35)'); lg.addColorStop(0.25, 'rgba(255,214,205,0)'); lg.addColorStop(0.75, 'rgba(255,214,205,0)'); lg.addColorStop(1, 'rgba(255,214,205,0.35)');
      ctx.fillStyle = lg; ctx.fillRect(0, 0, 720, 1280);
    }
    ctx.globalAlpha = 1;
  };
  paint(kind, 1);
  if (mix > 0 && kind2) paint(kind2, mix);
  if (bgImg && bgImg.width) {
    const sc = (S.bgScale ?? 100) / 100, w = 720 * sc, h = w * bgImg.height / bgImg.width;
    const hh = Math.max(h, 1280 * sc), ww = hh === h ? w : hh * bgImg.width / bgImg.height;
    ctx.drawImage(bgImg, (720 - ww) / 2 + (S.bgX || 0), (1280 - hh) / 2 + (S.bgY || 0), ww, hh);
  }
}

export function drawCubeShadow(ctx, S, cx, cy, size) {
  if (S.dropShadow === false) return;
  const a = S.dropShadowOpacity ?? 0.22;
  ctx.save();
  const x = cx + (S.dropShadowX ?? 10) * size, y = cy + (S.dropShadowY ?? 255) * size;
  ctx.translate(x, y); ctx.scale(1, 0.32);
  const r = 300 * size;
  const g = ctx.createRadialGradient(0, 0, 10, 0, 0, r);
  g.addColorStop(0, `rgba(120,120,140,${a})`); g.addColorStop(0.5, `rgba(120,120,140,${a * 0.5})`); g.addColorStop(1, 'rgba(120,120,140,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawDim(ctx, k, S) {
  if (k <= 0.002) return;
  ctx.save(); ctx.globalAlpha = k * (S.dimOpacity ?? 0.62); ctx.fillStyle = S.dimColor || '#3e4a4f'; ctx.fillRect(0, 0, 720, 1280); ctx.restore();
}

// ---------- 顶部 ----------
function roundBtn(ctx, cx, cy, icon) {
  // 参考 t1：直径约 62px；外圈灰蓝描边、底部厚边（约 5px），面色偏粉白 (251,235,232)；
  // 图标填充 (146,156,209)、上沿高光 (167,177,230)、深蓝描边 (32,35,76)
  const R = 32.5; cy += 0.5;
  ctx.save();
  ctx.fillStyle = '#6a83a8'; ctx.beginPath(); ctx.arc(cx, cy + 2, R + 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b9bfd6'; ctx.beginPath(); ctx.arc(cx, cy + 1.5, R - 0.6, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(0, cy - R, 0, cy + R); g.addColorStop(0, '#fff0e9'); g.addColorStop(0.7, '#fbebe8'); g.addColorStop(1, '#f2e3e4');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy - 1, R - 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(cx, cy - 1, R - 3.5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  const OUT = '#20234c', FILL = '#9098d2', HI = '#a9b1e6';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (icon === 'undo') {
    const ox = cx, oy = cy;
    // 参考：C 形从 12 点顺时针绕到 9 点，箭头在 12 点端指向左
    const arcP = () => { ctx.beginPath(); ctx.arc(ox, oy + 0.5, 13.5, -Math.PI / 2, Math.PI * 0.97); };
    const head = () => { ctx.beginPath(); ctx.moveTo(ox - 17, oy - 13); ctx.lineTo(ox + 0.5, oy - 21.5); ctx.lineTo(ox + 0.5, oy - 4.5); ctx.closePath(); };
    ctx.strokeStyle = OUT; ctx.lineWidth = 10.5; arcP(); ctx.stroke(); ctx.lineWidth = 4.5; head(); ctx.stroke(); ctx.fillStyle = OUT; ctx.fill();
    ctx.translate(0, 2); ctx.strokeStyle = OUT; ctx.lineWidth = 8; arcP(); ctx.stroke(); ctx.translate(0, -2); // 下侧厚边
    ctx.strokeStyle = FILL; ctx.lineWidth = 6.5; arcP(); ctx.stroke(); ctx.fillStyle = FILL; head(); ctx.fill();
    ctx.strokeStyle = HI; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(ox, oy - 0.5, 15, -Math.PI * 0.42, Math.PI * 0.05); ctx.stroke();
  } else {
    const lobe = () => { ctx.beginPath(); const n = 6; for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2 - Math.PI / 2; const rr = 14 + 5.2 * Math.pow((1 + Math.cos(a * n)) / 2, 0.38); const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); };
    ctx.save(); ctx.translate(0, 2); lobe(); ctx.fillStyle = OUT; ctx.fill(); ctx.restore();
    lobe(); ctx.strokeStyle = OUT; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = FILL; ctx.fill();
    ctx.save(); lobe(); ctx.clip(); ctx.fillStyle = HI; ctx.fillRect(cx - 20, cy - 20, 40, 7); ctx.restore();
    ctx.fillStyle = '#fbefec'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, cy, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function skull(ctx, x, y, s, fill = '#ffffff', eye = '#2b1d1d') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = fill; ctx.strokeStyle = 'rgba(214,120,120,0.55)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, -2, 10, Math.PI * 0.9, Math.PI * 2.1); ctx.lineTo(7, 6); ctx.lineTo(-7, 6); ctx.closePath(); ctx.fill();
  rr(ctx, -5.5, 4, 11, 6, 2); ctx.fill();
  ctx.fillStyle = eye; ctx.beginPath(); ctx.ellipse(-4.2, -1, 3.6, 4, 0, 0, Math.PI * 2); ctx.ellipse(4.2, -1, 3.6, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, 2.5); ctx.lineTo(-1.5, 5); ctx.lineTo(1.5, 5); ctx.fill();
  ctx.fillRect(-2.6, 7.5, 1, 2.5); ctx.fillRect(1.6, 7.5, 1, 2.5);
  ctx.restore();
}

export function drawTop(ctx, S, title, hard) {
  if (S.showHud === false) return;
  roundBtn(ctx, 53, 37, 'undo');
  roundBtn(ctx, 667, 37, 'gear');
  ctx.save();
  ctx.font = `700 ${S.titleSize ?? 34}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = S.titleColor || '#15314d';
  const w = ctx.measureText(title).width;
  const off = hard ? -14 : 0;
  ctx.lineWidth = 1.2; ctx.strokeStyle = ctx.fillStyle; ctx.strokeText(title, 360 + off, 47); ctx.fillText(title, 360 + off, 47);
  if (hard) { skull(ctx, 360 + off + w / 2 + 24, 33, 1.35, '#fff3f1', '#5a1616'); }
  ctx.restore();
}

// ---------- 道具卡 ----------
function card(ctx, x, y, w, h, glow) {
  ctx.save();
  if (glow > 0) {
    // 锤子模式：卡片外一圈暖黄光晕（参考 10.5s）
    const tr = ctx.getTransform(); const k = Math.hypot(tr.a, tr.b) || 1;
    for (let i = 5; i >= 1; i--) { ctx.fillStyle = `rgba(255,205,60,${0.07 * glow})`; rr(ctx, x - i * 4, y - i * 4, w + i * 8, h + i * 8, 22 + i * 4); ctx.fill(); }
    ctx.shadowColor = `rgba(255,214,70,${0.9 * glow})`; ctx.shadowBlur = 30 * glow * k;
  }
  ctx.fillStyle = '#a6a1b6'; rr(ctx, x, y + 5, w, h, 22); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#c96f3e'; rr(ctx, x, y, w, h, 22); ctx.fill();
  ctx.fillStyle = '#e9934f'; rr(ctx, x + 2, y + 2, w - 4, h - 4, 20); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#f3e6e4'); g.addColorStop(1, '#eadbd9');
  ctx.fillStyle = g; rr(ctx, x + 5, y + 5, w - 10, h - 10, 17); ctx.fill();
  ctx.restore();
}
function playBadge(ctx, cx, cy) {
  // 参考：圆形紫色角标 + 白边，中间白色圆角框里一个 ▶
  ctx.save();
  ctx.fillStyle = 'rgba(70,40,140,0.25)'; ctx.beginPath(); ctx.arc(cx, cy + 1.5, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(0, cy - 13, 0, cy + 13); g.addColorStop(0, '#b38cf5'); g.addColorStop(1, '#7646d6');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.ellipse(cx, cy - 6, 9, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; rr(ctx, cx - 7.5, cy - 6.5, 15, 13, 3.5); ctx.fill();
  ctx.fillStyle = '#7646d6'; ctx.beginPath(); ctx.moveTo(cx - 2.2, cy - 3.6); ctx.lineTo(cx + 3.6, cy); ctx.lineTo(cx - 2.2, cy + 3.6); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function countBadge(ctx, cx, cy, n) {
  ctx.save();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(0, cy - 12, 0, cy + 12); g.addColorStop(0, '#ef5a55'); g.addColorStop(1, '#c92f33');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 12.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = `700 18px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), cx, cy + 1);
  ctx.restore();
}
export function drawRocket(ctx, cx, cy, s = 1) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI / 4); ctx.scale(s * 1.18, s * 1.18);
  const OL = '#3a2287';
  // 火焰（外橙内黄）
  let g = ctx.createLinearGradient(0, 18, 0, 44); g.addColorStop(0, '#ffb23a'); g.addColorStop(1, 'rgba(255,110,20,0.0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-8.5, 19); ctx.quadraticCurveTo(-4, 34, 0, 44); ctx.quadraticCurveTo(4, 34, 8.5, 19); ctx.closePath(); ctx.fill();
  g = ctx.createLinearGradient(0, 18, 0, 36); g.addColorStop(0, '#fff6b8'); g.addColorStop(1, '#ffc533');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-4.5, 19); ctx.quadraticCurveTo(0, 38, 4.5, 19); ctx.fill();
  // 尾翼（白 + 紫边）
  for (const sx of [-1, 1]) {
    g = ctx.createLinearGradient(sx * 8, 0, sx * 22, 22); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d9d3f3');
    ctx.fillStyle = g; ctx.strokeStyle = OL; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(sx * 9, -1); ctx.quadraticCurveTo(sx * 24, 8, sx * 21, 26); ctx.quadraticCurveTo(sx * 15, 19, sx * 8, 17); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // 机身（紫，左亮右暗）
  const body = () => { ctx.beginPath(); ctx.moveTo(0, -31); ctx.bezierCurveTo(15, -21, 15, 6, 9.5, 20); ctx.lineTo(-9.5, 20); ctx.bezierCurveTo(-15, 6, -15, -21, 0, -31); ctx.closePath(); };
  g = ctx.createLinearGradient(-13, 0, 13, 0); g.addColorStop(0, '#8d68f2'); g.addColorStop(0.35, '#6f45e3'); g.addColorStop(0.8, '#4a2bb5'); g.addColorStop(1, '#3a2296');
  ctx.fillStyle = g; body(); ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.ellipse(-7, -4, 2.2, 13, 0.08, 0, Math.PI * 2); ctx.fill();
  // 鼻锥（金橙）
  ctx.save(); body(); ctx.clip();
  g = ctx.createLinearGradient(-10, -30, 10, -16); g.addColorStop(0, '#ffe27a'); g.addColorStop(0.5, '#ffb52e'); g.addColorStop(1, '#f0851a');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-16, -15); ctx.quadraticCurveTo(0, -20, 16, -15); ctx.lineTo(16, -40); ctx.lineTo(-16, -40); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(160,80,0,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-14, -15.5); ctx.quadraticCurveTo(0, -20, 14, -15.5); ctx.stroke();
  ctx.restore();
  // 舷窗（白框 + 蓝玻璃 + 高光）
  ctx.fillStyle = '#f4f2ff'; ctx.beginPath(); ctx.arc(0, -3, 8.6, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 1.1; ctx.stroke();
  g = ctx.createRadialGradient(-2.5, -5.5, 1, 0, -3, 6.6); g.addColorStop(0, '#c9f4ff'); g.addColorStop(0.6, '#3bb6f5'); g.addColorStop(1, '#1d7fd6');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -3, 6.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(-2.4, -5.6, 2.2, 1.3, -0.6, 0, Math.PI * 2); ctx.fill();
  // 尾部环
  g = ctx.createLinearGradient(-10, 0, 10, 0); g.addColorStop(0, '#6b4ad8'); g.addColorStop(1, '#2c1a7a');
  ctx.fillStyle = g; rr(ctx, -9.5, 15.5, 19, 5.5, 2.5); ctx.fill();
  ctx.restore();
}
export function drawHammer(ctx, cx, cy, s = 1, rot = 0) {
  // 参考：蓝色锤头 + 银色端盖，紫色循环箭头圆标；深蓝握把带银色箍，柄朝左下
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(0.62 + rot); ctx.scale(s * 1.08, s * 1.08);
  const OL = 'rgba(30,40,80,0.55)';
  // 柄
  let g = ctx.createLinearGradient(-6, 0, 6, 0); g.addColorStop(0, '#3a4470'); g.addColorStop(0.45, '#5b679a'); g.addColorStop(1, '#232947');
  ctx.fillStyle = g; rr(ctx, -7.5, 0, 15, 38, 6); ctx.fill();
  for (const yy of [12, 26]) { g = ctx.createLinearGradient(-7, 0, 7, 0); g.addColorStop(0, '#d9dcee'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#9ca3c2'); ctx.fillStyle = g; rr(ctx, -7, yy, 14, 3.6, 1.6); ctx.fill(); }
  g = ctx.createLinearGradient(-8, 0, 8, 0); g.addColorStop(0, '#c8ccdd'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#8e95ae');
  ctx.fillStyle = g; rr(ctx, -7.5, 35, 15, 8, 3.5); ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 0.8; ctx.stroke();
  // 颈
  g = ctx.createLinearGradient(-7, 0, 7, 0); g.addColorStop(0, '#9aa3b8'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#8a92a8');
  ctx.fillStyle = g; rr(ctx, -6.5, -6, 13, 10, 3); ctx.fill();
  // 锤头
  g = ctx.createLinearGradient(0, -27, 0, -3); g.addColorStop(0, '#8fdcff'); g.addColorStop(0.35, '#3fb0f5'); g.addColorStop(0.75, '#1f86dc'); g.addColorStop(1, '#155fae');
  ctx.fillStyle = g; rr(ctx, -21, -26, 42, 22, 5); ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 0.9; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; rr(ctx, -18, -24, 36, 4, 2); ctx.fill();
  for (const sx of [-1, 1]) {
    const x0 = sx > 0 ? 18 : -29;
    g = ctx.createLinearGradient(0, -29, 0, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#dfe3ee'); g.addColorStop(1, '#8f97b0');
    ctx.fillStyle = g; rr(ctx, x0, -29, 11, 28, 4); ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.fillStyle = 'rgba(120,130,160,0.55)'; rr(ctx, sx > 0 ? 18 : -21, -28, 3, 26, 1.5); ctx.fill();
  }
  // 紫色循环箭头圆标
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, -15, 8.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7d5ad9'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.arc(0, -15, 5, 0.5, Math.PI * 1.75); ctx.stroke();
  ctx.fillStyle = '#7d5ad9'; ctx.beginPath(); ctx.moveTo(3.2, -21.5); ctx.lineTo(7.6, -15.8); ctx.lineTo(1.4, -15.2); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export const boosterPress = (t) => t ? 1 - 0.08 * Math.sin(Math.min(1, t / 0.3) * Math.PI) : 1;
// 单张卡片（以卡片中心为原点绘制），AE 导出也复用
export function drawRocketCard(ctx) { card(ctx, -45.5, -44, 91, 87, 0); drawRocket(ctx, -1, 1, 0.86); playBadge(ctx, 35, -35); }
// 参考 10.25–10.6s：点锤子后，卡内锤子先顺时针甩约 16° 再回摆 −5° 后停住
const SWING_KEYS = [[0, 0], [0.067, 14], [0.133, 16], [0.2, 0], [0.267, -5], [0.35, 0]];
export function hammerSwingAngle(t) {
  if (!t || t <= 0 || t >= 0.35) return 0;
  for (let i = 1; i < SWING_KEYS.length; i++) { const [a, va] = SWING_KEYS[i - 1], [b, vb] = SWING_KEYS[i]; if (t <= b) return (va + (vb - va) * (t - a) / (b - a)) * Math.PI / 180; }
  return 0;
}
export function drawHammerCard(ctx, badge, glow = 0, swing = 0) {
  card(ctx, -45.5, -44, 91, 87, glow);
  if (swing) { ctx.save(); ctx.translate(2, 2); ctx.rotate(swing); ctx.translate(-2, -2); drawHammer(ctx, 2, 2, 0.92); ctx.restore(); } else drawHammer(ctx, 2, 2, 0.92);
  if (badge === 'play') playBadge(ctx, 35, -35); else countBadge(ctx, 35, -35, badge);
}
export function hammerBadgeOf(S, g) { return g.hammerUsed || S.hammerBadge === 'count' ? g.hammerCount : 'play'; }
export function drawBoosters(ctx, S, g) {
  if (S.showBoosters === false) return;
  const rx = S.rocketX ?? 261.5, hx = S.hammerX ?? 457.5, y = S.boosterY ?? 1124;
  const glow = g.overlay;
  ctx.save(); ctx.translate(rx, y); const sr = boosterPress(g.rocketPress); ctx.scale(sr, sr); drawRocketCard(ctx); ctx.restore();
  ctx.save(); ctx.translate(hx, y); const sh = boosterPress(g.hammerPress) * (1 + 0.04 * glow); ctx.scale(sh, sh); drawHammerCard(ctx, hammerBadgeOf(S, g), glow, hammerSwingAngle(g.hammerSwing)); ctx.restore();
}

export function drawToast(ctx, S, k) {
  if (k <= 0.01) return;
  ctx.save(); ctx.globalAlpha = Math.min(1, k * 1.3);
  const x = 116, y = 924, w = 488, h = 110;
  ctx.fillStyle = 'rgba(120,80,60,0.25)'; rr(ctx, x, y + 3, w, h, 14); ctx.fill();
  ctx.fillStyle = '#c9a99a'; rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.fillStyle = '#fff8f3'; rr(ctx, x + 2.5, y + 2.5, w - 5, h - 5, 12); ctx.fill();
  ctx.fillStyle = S.toastColor || '#5e4b44'; ctx.font = `500 ${S.toastSize ?? 25}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(S.toastText || 'Pick a piece to shatter', 360, y + h / 2 + 1);
  ctx.restore();
}

// 参考 24.017–25.48s 逐帧量出的横幅中心 y（相对静止位置的偏移；t 从横幅开始计）：
// 从屏幕底部快速上滑 → 0.2s 冲过头 77px → 0.33s 落定 → 0.47–1.03s 轻微上浮 19px 再回落 → 1.13s 起先上提 78px 再向下滑出屏幕
const BANNER_KEYS = [[0, 703], [0.033, 457], [0.067, 221], [0.1, 67], [0.133, -35], [0.167, -69], [0.2, -77], [0.233, -63], [0.267, -38], [0.3, -12], [0.333, 0],
  [0.467, 0], [0.6, -8], [0.733, -19], [0.8, -18], [0.9, -9], [1.033, 0], [1.133, 0], [1.167, -6], [1.2, -33], [1.233, -58], [1.267, -78], [1.3, -62], [1.333, -5], [1.367, 190], [1.4, 331], [1.433, 637], [1.467, 703]];
export const BANNER_LEN = 1.467;
export function bannerOffset(S, t0) {
  const delay = S.bannerDelay ?? 0.17, hold = Math.max(0, (S.bannerDur ?? BANNER_LEN) - BANNER_LEN); let t = t0 - delay;
  if (t < 0 || t > BANNER_LEN + hold) return null;
  if (t > 1.133) t = Math.max(1.133, t - hold);
  for (let i = 1; i < BANNER_KEYS.length; i++) { const [ta, ya] = BANNER_KEYS[i - 1], [tb, yb] = BANNER_KEYS[i]; if (t <= tb) return ya + (yb - ya) * (t - ta) / (tb - ta); }
  return null;
}
export function drawBanner(ctx, S, t0) {
  const off = bannerOffset(S, t0); if (off == null) return;
  const y = (S.bannerY ?? 640) + off;
  ctx.save();
  ctx.fillStyle = S.bannerColor || '#cd3a2c'; ctx.fillRect(-10, y - 63, 740, 126);
  ctx.font = `700 ${S.bannerSize ?? 50}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = '#5a1712'; ctx.strokeText(S.bannerText || 'Hard Level', 360, y + 2);
  ctx.fillStyle = '#ffffff'; ctx.fillText(S.bannerText || 'Hard Level', 360, y);
  const w = ctx.measureText(S.bannerText || 'Hard Level').width;
  skull(ctx, 360 - w / 2 - 50, y, 2.3); skull(ctx, 360 + w / 2 + 50, y, 2.3);
  ctx.restore();
}

export function drawBannerStatic(ctx, S) { drawBanner(ctx, { ...S, bannerDelay: 0, bannerDur: 10 }, 0.5); }
export function drawPraiseWord(ctx, S, text, color) {
  ctx.save(); ctx.font = `700 ${S.praiseSize ?? 31}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = '#ffffff'; ctx.strokeText(text, 0, 0); ctx.fillStyle = color; ctx.fillText(text, 0, 0); ctx.restore();
}
export function praisePop(t) { return t < 0.12 ? 0.4 + 0.75 * (t / 0.12) : t < 0.22 ? 1.15 - 0.15 * ((t - 0.12) / 0.1) : 1; }
export function bannerScaleY(S, t0) { return bannerOffset(S, t0) == null ? 0 : 1; }
export function drawParticles(ctx, parts) {
  for (const p of parts) {
    const k = p.t / p.life, a = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4, s = p.s * (1 - 0.3 * k);
    ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = `rgb(${p.col[0]},${p.col[1]},${p.col[2]})`; ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }
}

export function drawPraise(ctx, S, list) {
  for (const p of list) {
    const life = p.life ?? S.praiseLife ?? 1.42; const t = p.t;
    const pop = t < 0.12 ? 0.4 + 0.75 * (t / 0.12) : t < 0.22 ? 1.15 - 0.15 * ((t - 0.12) / 0.1) : 1;
    // 收尾：参考 4.37→4.47s 字缩小消失（约 0.1s），不是淡出
    const tEnd = p.out != null ? p.out + 0.1 : life; const ko = t > tEnd - 0.1 ? Math.min(1, (t - (tEnd - 0.1)) / 0.1) : 0;
    const a = ko > 0.85 ? Math.max(0, (1 - ko) / 0.15) : 1, sc = pop * (1 - 0.75 * ko);
    if (ko >= 1) continue;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y); ctx.scale(sc, sc);
    ctx.font = `700 ${S.praiseSize ?? 31}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = '#ffffff'; ctx.strokeText(p.text, 0, 0);
    ctx.fillStyle = p.color; ctx.fillText(p.text, 0, 0);
    ctx.restore();
  }
}

export function drawHammerFx(ctx, fx) {
  if (!fx) return;
  // 参考 11.37–11.47s：锤子只在砸中那一刻出现在点击处右下方（锤头水平），约 0.1s 后消失
  // 参考 11.37–11.63s：砸中后锤子留在点击处约 0.13s 并顺时针挥约 45°，再 0.13s 淡出
  const hit = fx.hitAt ?? 0.16, t = fx.t - hit; if (t < -0.02 || t > 0.27) return;
  const a = t > 0.14 ? Math.max(0, 1 - (t - 0.14) / 0.13) : 1, e = Math.min(1, Math.max(0, t) / 0.2), swing = -0.35 + 0.8 * (1 - (1 - e) * (1 - e));
  ctx.save(); ctx.globalAlpha = a; drawHammer(ctx, fx.x + 10, fx.y + 30, 1.55, swing); ctx.restore();
}

export function drawHand(ctx, S, img, x, y, press) {
  if (!img || !img.width) return;
  const w = 720 * (S.handSize ?? 0.32), h = w * img.height / img.width, f = S.handFlip ? -1 : 1;
  const sc = 1 - (S.pressEnabled === false ? 0 : (S.pressDepth ?? 0.08)) * press;
  ctx.save(); ctx.translate(x, y); ctx.rotate((S.handRotation ?? 0) * Math.PI / 180); ctx.scale(f * sc, sc);
  ctx.drawImage(img, -w * (S.handAnchorX ?? 0.2204), -h * (S.handAnchorY ?? 0.0367), w, h);
  ctx.restore();
}
export function drawRipple(ctx, x, y, t) {
  // 参考 13.13–13.27s、1.3–1.4s：指尖处出现白色细圈，约 0.2s 内半径 11→21px 并淡出
  const D = 0.2; if (t < 0 || t > D) return; const k = t / D;
  ctx.save(); ctx.globalAlpha = 0.7 * (1 - k); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4 - 1.4 * k; ctx.beginPath(); ctx.arc(x, y, 11 + 10 * (1 - (1 - k) * (1 - k)), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
}
export { rr };
