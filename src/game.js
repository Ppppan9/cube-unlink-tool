// 游戏逻辑：拔出 / 卡住 / 碎裂粒子 / 夸奖 / 锤子模式 / 视角旋转 / 入场 / 过关
import * as THREE from 'three';
import { getLevel } from './levels.js';
import { viewQuat, DW, DH } from './scene.js';
import { pullVector, spinInfo, PX } from './geom.js';

const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOutBack = (t, s = 1.6) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
const clamp01 = (t) => Math.max(0, Math.min(1, t));

export const PRAISE_COLORS = { 'Good!': '#50b747', 'Great!': '#2f94cf', 'Excellent!': '#925cd9' };

function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

export class Game {
  constructor(scene, S, hooks = {}) {
    this.sc = scene; this.S = S; this.hooks = hooks;
    this.rand = mulberry(S.seed || 1);
    this.load(S.levelId);
  }
  emit(name, data) { if (this.hooks.event) this.hooks.event(name, data, this.time); }
  load(levelId, opts = {}) {
    const S = this.S;
    this.levelId = levelId;
    this.level = getLevel(levelId, S.customLevel);
    if (S.levelLabel && levelId === S.levelId && S.levelLabel.trim()) this.level.title = S.levelLabel;
    this.sc.buildLevel(this.level, S);
    this.time = 0; this.levelTime = 0;
    this.pieces = new Map();
    for (const p of this.level.pieces) this.pieces.set(p.id, { def: p, alive: true, state: 'idle', t: 0, off: new THREE.Vector3(), rot: 0, ang: 0, taps: 0, hl: 0, spin: spinInfo(p), mat: new THREE.Matrix4(), pop: S.intro === false ? 1 : 0, popDelay: this.rand() * (S.introStagger ?? 0.14) });
    this.particles = []; this.praises = []; this.hammerFx = null;
    this.viewName = this.level.start || 'iso';
    this.q = viewQuat(this.level.views[this.viewName]); this.qFrom = this.q.clone(); this.qTo = this.q.clone(); this.rotT = 1; this.rotDur = 0.6;
    this.sc.setCubeQuat(this.q);
    this.hammerMode = false; this.overlay = 0; this.hammerUsed = !!opts.hammerUsed; if (opts.hammerCount == null) this.hammerCount = S.hammerCount ?? 3; else this.hammerCount = opts.hammerCount;
    this.removedCount = 0; this.won = false; this.wonAt = 0; this.ended = false;
    this.intro = S.intro === false ? 1 : 0;
    this.banner = this.level.hard && S.hardBanner !== false ? { t: 0 } : null;
    this.outro = 0; this.bgMix = 0;
    this.drag = null;
    this.hammerPress = 0; this.rocketPress = 0;
    this.blockShake = new Map();
    this.emit('level', { id: levelId });
  }
  get units() {
    const m = new Map();
    for (const [id, st] of this.pieces) { if (!st.alive) continue; const g = st.def.group || id; if (!m.has(g)) m.set(g, []); m.get(g).push(id); }
    return m;
  }
  unitOf(id) { const st = this.pieces.get(id); if (!st) return []; const g = st.def.group; if (!g) return [id]; return [...this.pieces.entries()].filter(([, s]) => s.alive && s.def.group === g).map(([k]) => k); }
  isBlocked(id) {
    const unit = this.unitOf(id);
    for (const pid of unit) for (const b of (this.pieces.get(pid).def.blockers || [])) {
      if (unit.includes(b)) continue;
      const bs = this.pieces.get(b); if (bs && bs.alive) return b;
    }
    return null;
  }
  freeUnits() { return [...this.units.values()].filter((u) => !this.isBlocked(u[0]) && u.every((id) => this.pieces.get(id).state === 'idle')); }
  // ---------- 视角 ----------
  // 新的滑动手势按下时，上一个夸奖字缩小消失（参考 4.37s）
  dismissPraise() { for (const p of this.praises) if (p.out == null) p.out = p.t; }
  // 转面路径：slerp=最短路径；euler<ORDER>=按欧拉角逐轴插值（参考 20.23–20.6s T→F 先偏航再落下，中途露出顶面）
  viewPathQuat(k) {
    const o = this.level.views[this.viewName] && this.level.views[this.viewName][4];
    const mode = (o && o.path) || this.S.viewPath || 'slerp';
    if (!mode.startsWith('euler')) return this.qFrom.clone().slerp(this.qTo, k);
    const ord = mode.slice(5) || 'XYZ';
    const a = new THREE.Euler().setFromQuaternion(this.qFrom, ord), b = new THREE.Euler().setFromQuaternion(this.qTo, ord);
    const w = (x, y) => { let d = y - x; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return x + d * k; };
    return new THREE.Quaternion().setFromEuler(new THREE.Euler(w(a.x, b.x), w(a.y, b.y), w(a.z, b.z), ord));
  }
  setView(name, dur) {
    if (!this.level.views[name]) return;
    // 参考 20.2–20.43s：转面时夸奖字不提前收起，按自身寿命结束
    if (this.S.praiseDismissOnRotate) this.dismissPraise(); this.prevView = this.viewName; this.viewName = name; this.qFrom = this.sc.cube.quaternion.clone(); this.qTo = viewQuat(this.level.views[name]);
    this.rotT = 0; this.rotDur = dur ?? (this.S.viewDur ?? 0.32);
    this.emit('rotate', { view: name });
  }
  // 转面缓动：参考 4.53→4.78s 近似 easeOutQuad（4.6s≈40%、4.67s≈80%、4.73s≈98%）
  viewEase(t) { const e = this.S.viewEase || 'outQuad'; return e === 'inOut' ? easeInOut(t) : e === 'outCubic' ? 1 - Math.pow(1 - t, 3) : e === 'linear' ? t : 1 - (1 - t) * (1 - t); }
  // 视角附带的画面偏移（views[name][4] = {x,y,s[,fov,dist]}），转面时插值；fov/dist 省略时用全局 camFov/camDist
  viewOffset() {
    const S = this.S, L0 = [S.lightElev ?? 30, S.lightAzim ?? -35, S.lightAmbient ?? 0.66, S.lightKey ?? 0.48, -8, 34, S.lightFill ?? 0];
    const gf = S.camFov ?? 31.5, gd = S.camDist ?? 10;
    const o = (n) => { const v = this.level.views[n]; const e = (v && v[4]) || {}; return { x: e.x || 0, y: e.y || 0, s: e.s || 1, fov: e.fov ?? gf, dist: e.dist ?? gd, persp: e.fov != null || e.dist != null, light: S.viewLight !== false && e.light ? [...e.light, ...L0.slice(e.light.length)] : L0 }; };
    const b = o(this.viewName); if (this.rotT >= 1 || !this.prevView) return b;
    const a = o(this.prevView), k = this.viewEase(this.rotT);
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, s: a.s + (b.s - a.s) * k, fov: a.fov + (b.fov - a.fov) * k, dist: a.dist + (b.dist - a.dist) * k, persp: a.persp || b.persp, light: a.light.map((x, i) => x + (b.light[i] - x) * k) };
  }
  faceOfView(name) { const v = this.level.views[name]; return v ? v[3] : 'F'; }
  bestViewForFace(face) {
    if (this.faceOfView(this.viewName) === face) return this.viewName;
    const e = Object.entries(this.level.views).find(([k, v]) => v[3] === face && k !== 'iso');
    return e ? e[0] : null;
  }
  rotateFree(dx, dy) { // 手动拖动背景旋转
    const d = (this.S.dragRotateSpeed ?? 0.4) * Math.PI / 180;
    const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dx * d);
    const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), dy * d);
    const q = qx.multiply(qy).multiply(this.sc.cube.quaternion);
    this.sc.cube.quaternion.copy(q); this.qTo.copy(q); this.rotT = 1;
  }
  snapToNearestView() {
    let best = null, bd = -2;
    for (const [k, v] of Object.entries(this.level.views)) { if (k === 'iso') continue; const d = Math.abs(viewQuat(v).dot(this.sc.cube.quaternion)); if (d > bd) { bd = d; best = k; } }
    if (best) this.setView(best, 0.35);
  }
  // ---------- 命中 ----------
  screenSamples(id) {
    const b = this.sc.pieces.get(id), st = this.pieces.get(id); const out = [];
    for (const s of b.samples) { if (!this.sc.facing(s)) continue; const w = s.p.clone().applyMatrix4(st.mat); const q = this.sc.project(w); out.push(q); }
    return out;
  }
  pick(x, y, tol) {
    tol = tol ?? (this.S.hitTol ?? 26);
    let best = null, bd = tol * tol;
    for (const [id, st] of this.pieces) {
      if (!st.alive || st.state !== 'idle') continue;
      for (const q of this.screenSamples(id)) { const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; best = id; } }
    }
    return best;
  }
  grabPoint(id) {
    const pts = this.screenSamples(id); if (!pts.length) return null;
    const unit = this.unitOf(id); let cx = 0, cy = 0, n = 0;
    for (const u of unit) for (const q of this.screenSamples(u)) { cx += q.x; cy += q.y; n++; }
    cx /= n || 1; cy /= n || 1;
    // 取靠近零件右下侧的一点（参考视频手指一般点在环身右下）
    let best = pts[0], bs = -1e9;
    for (const q of pts) { const s = (q.x - cx) * 0.6 + (q.y - cy) * 0.8 - Math.hypot(q.x - cx, q.y - cy) * 0.2; if (s > bs) { bs = s; best = q; } }
    const own = pts.reduce((a, q) => ({ x: a.x + q.x / pts.length, y: a.y + q.y / pts.length }), { x: 0, y: 0 });
    return { x: best.x * 0.55 + own.x * 0.45, y: best.y * 0.55 + own.y * 0.45, snapX: best.x, snapY: best.y };
  }
  visibleOnScreen(id) { return this.screenSamples(id).length >= 4; }
  // ---------- 操作 ----------
  tapPiece(id, opts = {}) {
    const st = this.pieces.get(id); if (!st || !st.alive || (st.state !== 'idle' && st.state !== 'drag')) return 'none';
    this.pendingPraise = opts.praise;
    if (this.hammerMode) { this.hammerSmash(id); return 'hammer'; }
    const blk = this.isBlocked(id);
    st.taps++;
    const needMore = st.taps < (st.def.taps || 1);
    if (blk || needMore) {
      // 卡住：环/钩绕圆心转一下并停在新角度（参考 1.0s 红钩 / 1.4s 绿环）；直管类抖一下
      if (st.spin) { st.state = 'nudge'; st.t = 0; st.rotFrom = st.rot; st.rotTo = st.rot + st.spin.nudge * st.spin.dir; st.hl = 1; }
      else for (const u of this.unitOf(id)) this.blockShake.set(u, 0);
      this.emit('blocked', { id, by: blk || 'taps' }); return blk ? 'blocked' : 'nudge';
    }
    const unit = this.unitOf(id);
    for (const u of unit) { const s = this.pieces.get(u); const k0 = s.state === 'drag' ? (s.dragK || 0) : 0; s.state = 'pull'; s.mover = u === id; s.vec = s.mover ? pullVector(s.def) : new THREE.Vector3(); s.dragK = 0; s.t = (1 - Math.cbrt(1 - Math.min(0.99, k0))) * (this.S.pullDur ?? 0.3); }
    st.hl = 1;
    this.emit('pull', { id, unit });
    return 'pull';
  }
  beginDrag(id) {
    const st = this.pieces.get(id); if (!st || !st.alive || st.state !== 'idle' || this.hammerMode) return false;
    if (this.isBlocked(id)) return false;
    if (this.pieces.get(id).taps + 1 < (this.pieces.get(id).def.taps || 1)) return false;
    for (const u of this.unitOf(id)) { const s = this.pieces.get(u); s.state = 'drag'; s.dragK = 0; s.mover = u === id; s.vec = s.mover ? pullVector(s.def) : new THREE.Vector3(); }
    return true;
  }
  setDrag(id, k) { for (const u of this.unitOf(id)) { const s = this.pieces.get(u); if (s.state === 'drag') s.dragK = Math.max(0, Math.min(1, k)); } }
  endDrag(id, commit, opts = {}) {
    if (commit) return this.tapPiece(id, opts);
    for (const u of this.unitOf(id)) { const s = this.pieces.get(u); if (s.state === 'drag') { s.state = 'idle'; s.dragK = 0; s.off.set(0, 0, 0); } }
    return 'cancel';
  }
  // 拖动方向（屏幕）与满程长度(px)
  pullScreen(id) {
    const st = this.pieces.get(id), b = this.sc.pieces.get(id);
    const a = this.sc.project(b.center.clone()), c = this.sc.project(b.center.clone().add(pullVector(st.def)));
    const dx = c.x - a.x, dy = c.y - a.y, L = Math.hypot(dx, dy);
    return L < 6 ? { dx: 0, dy: -1, L: 60 } : { dx: dx / L, dy: dy / L, L };
  }
  // 手动拖动：返回当前拖动比例
  dragPiece(id, k) { for (const u of this.unitOf(id)) { const s = this.pieces.get(u); if (s.state === 'pull') s.dragK = Math.max(s.dragK || 0, k); } }
  shatter(unit, byHammer) {
    const S = this.S; const bbox = [1e9, 1e9, -1e9, -1e9];
    for (const id of unit) {
      const st = this.pieces.get(id); if (!st.alive) continue;
      st.alive = false; st.state = 'gone';
      const b = this.sc.pieces.get(id); b.group.visible = false; b.stay.children.forEach((c) => { if (!c.userData.hole) c.visible = false; });
      const rgb = hexToRgb(st.def.color);
      const pts = []; for (const s of (b.pfxSamples && b.pfxSamples.length ? b.samples.concat(b.pfxSamples) : b.samples)) { const q = this.sc.project(s.p.clone().applyMatrix4(st.mat)); q.pt = s.pt; if (s.po) q.po = true; if (this.sc.facing(s)) pts.push(q); }
      const bbx = st.def.pfx && st.def.pfx.rngIso; // v0.9.15 rngIso 件：夸奖框只按原采样算（po 补点不挪夸奖位置）
      for (const q of pts) { if (bbx && q.po) continue; bbox[0] = Math.min(bbox[0], q.x); bbox[1] = Math.min(bbox[1], q.y); bbox[2] = Math.max(bbox[2], q.x); bbox[3] = Math.max(bbox[3], q.y); }
      const inh = !byHammer && st.mover && !st.spin && st.def.pull ? this.pullScreen(id) : null; // 参考 7.9–8.1s：拔出的管碎后碎块继续沿拔出方向漂约 20px
      if (S.particles !== false) { this._pScale = byHammer ? (S.hammerParticleScale ?? 1.3) : 1; this._pOpts = byHammer ? { out: S.hammerParticleOut ?? 85, speed: S.hammerParticleSpeed ?? 90, up: S.hammerParticleUp ?? 40, life: S.hammerParticleLife ?? 1.0, gsp: 0.9 } : inh ? { vx0: inh.dx * (S.particleInherit ?? 80), vy0: inh.dy * (S.particleInherit ?? 80) } : null; if (!byHammer && st.def.pfx) { this._pOpts = { ...(this._pOpts || {}), ...st.def.pfx }; if (st.def.pfx.scale) this._pScale = st.def.pfx.scale; } this.spawnParticles(pts, rgb, st.def, byHammer ? Math.round((S.particleDensity ?? 1.6) * (S.hammerParticleDensity ?? 1.1)) : (st.def.pfx && st.def.pfx.per) || undefined); this._pScale = 1; this._pOpts = null; }
      // 套管也碎（灰色）
      for (const c of b.stay.children) if (!c.userData.hole && c.userData.sleeve && (c.userData.sleeveBody || (c.geometry && c.geometry.type === 'CylinderGeometry'))) {
        const q = this.sc.project(c.position.clone()); const g = [], ns = S.sleeveParticles ?? 36;
        // v0.9 参考 7.95–8.35s：灰套碎成一圈（空心环）慢慢外扩、随黄管一起漂，0.4s 后才散——沿套管轮廓取点、外扩为主、少乱飞
        // v0.9.1 参考 7.9s 起始是一块实心灰块（不是空心圈）：在套管外形内均匀铺点（外圈稍多），外扩后自然变成环团
        for (let i = 0; i < ns; i++) { const a = (i / ns) * Math.PI * 2 + this.rand() * 0.2; g.push({ x: q.x + Math.cos(a) * 13 + (this.rand() - 0.5) * 3, y: q.y + Math.sin(a) * 12 + (this.rand() - 0.5) * 3 }); }
        const ni = S.sleeveParticlesInner ?? 40; for (let i = 0; i < ni; i++) { const a = this.rand() * Math.PI * 2, rr = Math.sqrt(this.rand()); g.push({ x: q.x + Math.cos(a) * 11 * rr, y: q.y + Math.sin(a) * 10 * rr }); }
        // 灰团不随拔出方向上漂（参考 L28 7.9–8.4 灰团原地外扩后下落）；但向下/横向拔出时随管漂（参考 L29 34.1–34.5 红杆灰套沿杆向右下漂）
        if (S.particles !== false) { this._pScale = (st.def.sleevePfx && st.def.sleevePfx.scale) || (S.sleeveParticleScale ?? 1.15); /* v0.9.16 sleevePfx.scale 只给该件套管碎块 */ this._pOpts = { out: S.sleeveParticleOut ?? 60, speed: S.sleeveParticleSpeed ?? 14, up: 0, away: 0, gk: S.sleeveParticleGrav ?? 0.55, white: 0.03, vx0: inh ? inh.dx * (S.particleInherit ?? 80) : 0, vy0: inh ? Math.max(0, inh.dy) * (S.particleInherit ?? 80) : 0, life: S.sleeveParticleLife ?? 0.82, ...(st.def.sleevePfx || {}) }; this.spawnParticles(g, [128, 134, 155], st.def, 3); this._pScale = 1; this._pOpts = null; }
      }
    }
    this.removedCount++;
    this.emit('shatter', { unit, hammer: !!byHammer });
    let word = this.pendingPraise; this.pendingPraise = undefined;
    if (word === undefined) word = this.autoPraiseWord();
    if (word && S.praise !== false && bbox[0] < 1e8) {
      const cx = (bbox[0] + bbox[2]) / 2 + (S.praiseOffsetX ?? 0), cy = (bbox[1] + bbox[3]) / 2 + (S.praiseOffsetY ?? -34);
      // 参考：Great! 约 1.42s（3.03→4.45、6.07→7.5），Excellent! 约 1.65s（9.25→10.9）
      const life = word.startsWith('Excellent') ? (S.praiseLifeExcellent ?? 1.65) : (S.praiseLife ?? 1.42);
      this.praises = [{ text: word, color: S['praiseColor_' + word.replace('!', '')] || PRAISE_COLORS[word] || '#2f94cf', x: cx, y: cy, t: 0, life }];
      this.emit('praise', { text: word });
    }
    if (![...this.pieces.values()].some((s) => s.alive)) { this.won = true; this.wonAt = this.time; this.emit('win', {}); }
  }
  autoPraiseWord() {
    const every = Math.max(1, this.S.praiseEvery ?? 2);
    if (this.removedCount % every !== 0) return null;
    const words = (this.S.praiseWords || 'Great!,Great!,Excellent!').split(',').map((s) => s.trim()).filter(Boolean);
    return words[(Math.floor(this.removedCount / every) - 1 + words.length) % words.length];
  }
  spawnParticles(pts, rgb, def, per) {
    const S = this.S, n = per ?? (S.particleDensity ?? 4), sz = (S.particleSize ?? 7) * (this._pScale || 1);
    let cx = 0, cy = 0; pts.forEach((q) => { cx += q.x; cy += q.y; }); cx /= pts.length || 1; cy /= pts.length || 1;
    // 参考 3.07–3.6s：碎块整体背离立方体中心飘散并下落（绿环质心 0.5s 内左移 ~57px、下移 ~100px）
    const oc = this.sc.project(new THREE.Vector3(0, 0, 0)); const ax = cx - oc.x, ay = cy - oc.y, al = Math.hypot(ax, ay) || 1, away = (this._pOpts && this._pOpts.away != null) ? this._pOpts.away : (S.particleAway ?? 90);
    // 参考：碎块成簇（同一采样点的几块一起飞，速度只差 ±clump），锤碎（11.37–11.73）外扩更猛、上抛后下落
    const O = this._pOpts || {}, outV = O.out ?? (S.particleOut ?? 55), spd = O.speed ?? (S.particleSpeed ?? 70), up = O.up ?? (S.particleUp ?? 30), cj = S.particleClump ?? 0.25;
    const csz = Math.max(1, Math.round(S.particleClumpSize ?? 2)), gsp = O.gsp ?? (S.particleGravSpread ?? 0.9); let ba = 0, bsp = 0, bgk = 1, qi = 0;
    // v0.9.14 pfx.rngIso：本件碎块随便调，结束后把共享随机序列推进到“原默认设置（只含非 po 采样、默认密度）会走到的位置” → 后续碎裂与之前逐像素相同
    const iso0 = O.rngIso && this.rand.getState ? this.rand.getState() : null;
    let isoSave = null; // v0.9.13 ringJ（只碎块用的环弧补点）照常取随机数，但结束后把共享随机序列恢复到它们之前 → 后面青C2/后续碎裂与 R7 相同
    for (const q of pts) {
      if (q.pt === 'ringJ' && isoSave == null && this.rand.getState) isoSave = this.rand.getState();
      if (qi++ % csz === 0) { ba = this.rand() * Math.PI * 2; bsp = spd * (0.3 + this.rand()); bgk = (1 - gsp / 2 + this.rand() * gsp) * (O.gk ?? 1); }
      const pb = O.byPart && q.pt ? O.byPart[q.pt] : null, nq = pb && pb.per != null ? pb.per : n, kq = pb && pb.scale ? pb.scale : 1, vq = pb && pb.kv != null ? pb.kv : 1, gq = pb && pb.gk != null ? pb.gk : 1; // v0.9.10 按零件（ring/neck/clip…）的密度/大小/速度倍率，只有设了 pfx.byPart 的件用
      for (let i = 0; i < nq; i++) {
      const white = this.rand() < (O.white ?? (S.particleWhite ?? 0.12));
      const lt = this.rand() * 0.35;
      const col = white ? [255, 255, 255] : rgb.map((c) => Math.round(c + (255 - c) * lt * 0.6));
      const a = ba + (this.rand() - 0.5) * cj * 2, sp = bsp * (1 + (this.rand() - 0.5) * cj * 2);
      const ox = q.x - cx, oy = q.y - cy, ol = Math.hypot(ox, oy) || 1;
      this.particles.push({ x: q.x + (O.dx || 0) + (this.rand() - 0.5) * 8, y: q.y + (O.dy || 0) + (this.rand() - 0.5) * 8, vx: (Math.cos(a) * sp + ox / ol * outV + ax / al * away + (O.vx0 || 0)) * vq, vy: (Math.sin(a) * sp + oy / ol * outV + ay / al * away * 0.5 - up + (O.vy0 || 0)) * vq, s: sz * kq * (0.6 + this.rand() * 0.6), gk: bgk * gq * (0.9 + this.rand() * 0.2), rot: (this.rand() - 0.5) * (S.particleSpin ?? 0.8), vr: (this.rand() - 0.5) * 3, life: (O.life ?? (S.particleLife ?? 0.68)) * (0.8 + this.rand() * 0.3), t: 0, col });
      }
    }
    if (isoSave != null) this.rand.setState(isoSave);
    if (iso0 != null) { this.rand.setState(iso0); const nb = pts.filter((q) => !q.po).length, n0 = Math.ceil(O.rngIso.per ?? (S.particleDensity ?? 4)); let d = 0; for (let k = 0; k < nb; k++) { if (k % csz === 0) d += 3; d += n0 * 11; } while (d-- > 0) this.rand(); }
  }
  toggleHammer() {
    if (this.won) return;
    this.hammerPress = 0.0001;
    if (this.hammerMode) { this.hammerMode = false; this.emit('hammerOff', {}); return; }
    if (this.hammerCount <= 0) { this.emit('blocked', { id: 'hammer' }); return; }
    this.hammerMode = true; this.hammerUsed = true; this.hammerSwing = 0.0001; this.emit('hammerOn', {});
  }
  pressRocket() { this.rocketPress = 0.0001; this.emit('rocket', {}); }
  hammerSmash(id) {
    const unit = this.unitOf(id);
    const gp = this.grabPoint(id) || { x: 360, y: 640 };
    this.hammerFx = { x: gp.x, y: gp.y, t: 0, unit, done: false };
    this.hammerMode = false; this.hammerPending = true; // 参考 11.2→11.35s：锤子砸下前卡片保持高亮、遮罩不撤、数字仍为 3，命中时才减 1
    // 参考 11.37–11.73s：被锤的同组“杆”不碎，先留 0.3s 再沿盒面滑出消失（红杆）
    for (const u of unit) { const s = this.pieces.get(u), hs = s.def.hammerSlide; if (hs && u !== id) { s.state = 'hslide'; s.t = -((hs.delay ?? 0.3) + (this.S.hammerHitAt ?? 0.16)); s.vec = pullVector({ ...s.def, pull: { dir: hs.dir || [-1, 0], dist: hs.dist ?? 40 } }); } else s.state = 'smash'; }
    this.hammerFx.unit = unit.filter((u) => this.pieces.get(u).state === 'smash');
    this.emit('hammer', { id, unit });
  }
  // ---------- 每帧 ----------
  update(dt) {
    const S = this.S; this.time += dt;
    if (this.intro < 1) { this.introWait = (this.introWait || 0) + dt; if (this.introWait > (S.introDelay ?? 0.05)) this.intro = Math.min(1, this.intro + dt / (S.introDuration ?? 0.16)); }
    for (const st of this.pieces.values()) if (st.pop < 1 && this.intro > 0.3) { st.popDelay -= dt; if (st.popDelay <= 0) st.pop = Math.min(1, st.pop + dt / 0.16); }
    if (this.banner) { this.banner.t += dt; if (this.banner.t > (S.bannerDelay ?? 0.17) + Math.max(1.467, S.bannerDur ?? 1.467) + 0.05) this.banner = null; }
    // 视角
    if (this.rotT < 1) { this.rotT = Math.min(1, this.rotT + dt / this.rotDur); this.sc.setCubeQuat(this.viewPathQuat(this.viewEase(this.rotT))); }
    // 视角可选的零件裁剪（views[name][4].cull = 深度阈值；参考 R 视角看不到 F 面紫环/红钩、T 面蓝环）
    { const o = this.level.views[this.viewName] && this.level.views[this.viewName][4]; this.sc.cullDepth = o && o.cull != null && this.rotT > 0.6 ? o.cull : null; }
    // 拔出 → 碎
    const pullDur = S.pullDur ?? 0.3; const done = new Set();
    for (const [id, st] of this.pieces) {
      const b = this.sc.pieces.get(id);
      st.ang = st.rot;
      if (st.state === 'pull') {
        st.t += dt; const pp = st.def.pull || {}, pd = pp.dur ?? pullDur, kr = clamp01(st.t / pd); const k = Math.max(pp.ease === 'linear' ? kr : pp.ease === 'inOut' ? kr * kr * (3 - 2 * kr) : easeOut(kr), st.dragK || 0); st.pk = k;
        if (st.mover && st.spin) { st.off.set(0, 0, 0); st.ang = st.rot + st.spin.deg * st.spin.dir * k; } else st.off.copy(st.vec).multiplyScalar(k);
        if (st.t >= ((st.def.pull && st.def.pull.dur) ?? pullDur) + ((st.def.pull && st.def.pull.hold) || 0)) done.add(st.def.group || id);
      } else if (st.state === 'drag') {
        if (st.mover && st.spin) { st.off.set(0, 0, 0); st.ang = st.rot + st.spin.deg * st.spin.dir * (st.dragK || 0); } else st.off.copy(st.vec).multiplyScalar(st.dragK || 0);
      } else if (st.state === 'hslide') {
        st.t += dt; const hs = st.def.hammerSlide, k = clamp01(st.t / (hs.dur ?? 0.07)); st.off.copy(st.vec).multiplyScalar(k * k);
        if (st.t >= (hs.dur ?? 0.07) && st.alive) { st.alive = false; st.state = 'gone'; b.group.visible = false; b.stay.visible = false; if (![...this.pieces.values()].some((q) => q.alive)) { this.won = true; this.wonAt = this.time; this.emit('win', {}); } }
      } else if (st.state === 'nudge') {
        st.t += dt; const k = clamp01(st.t / (S.nudgeDur ?? 0.24));
        st.ang = st.rotFrom + (st.rotTo - st.rotFrom) * easeOutBack(k, 1.2);
        if (k >= 1) { st.rot = st.rotTo; st.ang = st.rot; st.state = 'idle'; }
      } else if (this.blockShake.has(id)) {
        let t = this.blockShake.get(id) + dt; this.blockShake.set(id, t);
        const v = pullVector(st.def).normalize().multiplyScalar((S.blockedShake ?? 8) / PX * Math.sin(t * 38) * Math.max(0, 1 - t / 0.32));
        st.off.copy(v); if (t > 0.32) { this.blockShake.delete(id); st.off.set(0, 0, 0); }
      }
      // 变换：绕圆心转 st.ang 度 + 平移 st.off
      // 有珠子(蓝钮)的环：环不动、珠子沿环滑动（参考 5.9–6.0s 红环柄不动、钮滑到左下）；无珠子的钩：整体绕圆心转
      b.group.position.copy(st.off); b.group.quaternion.identity();
      if (st.spin) {
        const q = new THREE.Quaternion().setFromAxisAngle(st.spin.n, (st.ang || 0) * Math.PI / 180);
        const T = b.beads || b.group;
        if (b.beads) { T.position.set(0, 0, 0); T.quaternion.identity(); }
        if (st.ang) { T.quaternion.copy(q); T.position.add(st.spin.P.clone().sub(st.spin.P.clone().applyQuaternion(q))); }
        // 参考 2.83–2.97s：最后一下珠子边滑边抬离盒面（影子留在原处）
        if (b.beads && st.state === 'pull' && st.mover) T.position.addScaledVector(st.spin.n, (S.beadLift ?? 0.07) * (st.pk || 0));
      }
      const sc = st.pop < 1 ? Math.max(0.001, easeOutBack(st.pop)) : 1;
      if (sc !== 1) { b.group.scale.setScalar(sc); b.group.position.add(b.center.clone().multiplyScalar(1 - sc)); } else b.group.scale.setScalar(1);
      b.group.updateMatrix(); st.mat.copy(b.group.matrix);
      // 选中描边（参考 2.7s / 5.9s 环身出现青白色描边）
      if (st.state === 'pull' || st.state === 'nudge' || st.state === 'drag') st.hl = 1; else st.hl = Math.max(0, st.hl - dt * 6);
      if (S.selectOutline !== false) this.sc.setOutline(id, st.alive ? st.hl : 0, S.outlineColor || '#9ff5e4');
      b.stay.scale.copy(b.group.scale); b.stay.position.set(0, 0, 0); if (sc !== 1) b.stay.position.copy(b.center.clone().multiplyScalar(1 - sc));
      b.stay.children.forEach((c) => { if (c.userData.slide) c.position.add(new THREE.Vector3()); });
      if (st.alive) { const vis = !this.sc.culled(id, S); b.group.visible = vis; b.stay.visible = vis; }
    }
    for (const g of done) { const unit = [...this.pieces.entries()].filter(([k, s]) => s.state === 'pull' && (s.def.group || k) === g).map(([k]) => k); if (unit.length) this.shatter(unit); }
    // 锤子特效
    if (this.hammerFx) {
      const h = this.hammerFx; h.t += dt;
      if (!h.done && h.t >= (S.hammerHitAt ?? 0.16)) { h.done = true; this.hammerPending = false; this.hammerCount = Math.max(0, this.hammerCount - 1); this.shatter(h.unit, true); }
      if (h.t > 0.55) this.hammerFx = null;
    }
    if (this.hammerSwing) { this.hammerSwing += dt; if (this.hammerSwing > 0.4) this.hammerSwing = 0; }
    this.overlay += ((this.hammerMode || this.hammerPending ? 1 : 0) - this.overlay) * Math.min(1, dt * 14);
    if (this.hammerPress) { this.hammerPress += dt; if (this.hammerPress > 0.3) this.hammerPress = 0; }
    if (this.rocketPress) { this.rocketPress += dt; if (this.rocketPress > 0.3) this.rocketPress = 0; }
    // 粒子
    const gr = S.particleGravity ?? 650, dr = Math.pow(S.particleDrag ?? 0.45, dt);
    for (const p of this.particles) { p.t += dt; p.vx *= dr; p.vy = p.vy * dr + gr * (p.gk ?? 1) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
    this.particles = this.particles.filter((p) => p.t < p.life);
    for (const p of this.praises) p.t += dt;
    this.praises = this.praises.filter((p) => p.t < (p.out != null ? p.out + 0.1 : (p.life ?? S.praiseLife ?? 1.42)));
    if (this.won && !this.ended && this.time - this.wonAt > (S.winHold ?? 1.0)) {
      this.outro = Math.min(1, this.outro + dt / (S.outroDur ?? 0.35));
      // 参考 23.5–23.73s：空盒放大到 ~1.15 并左右快速摆动（约 ±9°，周期 ~0.1s），随后 0.12s 缩没
      const k = this.outro, wob = k < 0.53 ? Math.sin(k / 0.53 * Math.PI * 4) * (S.outroWobble ?? 26) * Math.sin(Math.min(1, k / 0.53) * Math.PI) : 0;
      const q = this.qTo.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), wob * Math.PI / 180)); this.sc.setCubeQuat(q);
      if (this.outro >= 1) { this.ended = true; this.emit('levelEnd', {}); }
    }
  }
  introScale() {
    // 参考：新关从 ~0.45 倍在 0.16s 内长到 1（23.87→24.0s、0.07→0.2s），基本无回弹
    const i = clamp01(this.intro), k = 1 - (1 - i) * (1 - i);
    const s0 = this.S.introFrom ?? 0.45;
    const o = this.outro, pk = (this.S.outroPeak ?? 1.22) - 1, os = o < 0.53 ? 1 + pk * Math.sin(Math.min(1, o / 0.28) * Math.PI / 2) : (1 + pk) * Math.max(0.02, 1 - Math.pow((o - 0.53) / 0.47, 1.6)); // 参考 23.47–23.84s：先放大到约 1.22 并左右摆，再缩没
    return (s0 + (1 - s0) * k) * os;
  }
  stateSig() { return [...this.pieces.values()].map((s) => (s.alive ? 1 : 0)).join('') + (this.hammerMode ? 'H' : '') + this.hammerCount; }
}

export function mulberry(a) { const f = function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.getState = () => a; f.setState = (v) => { a = v; }; return f; } // v0.9.13 可存/恢复状态（只给 ringJ 隔离随机序列用）
export { DW, DH };
