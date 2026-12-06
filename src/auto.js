// 自动通关：按参考视频脚本或通用求解驱动「手指」，所有操作都走与手动相同的 game 接口（受真实卡扣约束）
import { mulberry } from './game.js';

const ease = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
export const HAMMER_POS = { x: 457.5, y: 1124 };

export class AutoPlayer {
  constructor(getGame, S, hooks = {}) {
    this.getGame = getGame; this.S = S; this.hooks = hooks;
    this.running = false; this.hand = { x: 392, y: 880, press: 0, visible: true };
    this.task = null; this.stepIdx = 0; this.mode = 'script'; this.rand = mulberry((S.seed || 1) * 7 + 3);
  }
  start() { this.running = true; this.resetLevel(); }
  stop() { this.running = false; this.task = null; this.hand.press = 0; }
  resetLevel() {
    const g = this.getGame(); this.stepIdx = 0; this.task = null;
    this.mode = this.S.autoMode === 'solver' || !g.level.script ? 'solver' : 'script';
    this.nextFree = g.time + 0.5 / this.sp();
  }
  sp() { return Math.max(0.05, this.S.autoSpeed || 1); }
  rnd(a, b) { return a + (b - a) * this.rand(); }
  moveDur() { const S = this.S; return this.rnd(S.moveMin ?? 300, Math.max(S.moveMin ?? 300, S.moveMax ?? 520)) / 1000 / this.sp(); }
  gap() { const S = this.S; let d = this.rnd(S.delayMin ?? 150, Math.max(S.delayMin ?? 150, S.delayMax ?? 380)) / 1000; if (this.rand() < (S.thinkChance ?? 0)) d += this.rand() * (S.thinkMax ?? 0) / 1000; return d / this.sp(); }
  jit() { const j = this.S.jitter || 0; return [(this.rand() - 0.5) * 2 * j, (this.rand() - 0.5) * 2 * j]; }
  // ---------- 计划下一步 ----------
  plan() {
    const g = this.getGame();
    if (g.won) return null;
    if (this.mode === 'script') {
      const steps = g.level.script;
      while (this.stepIdx < steps.length) {
        const st = steps[this.stepIdx];
        if (st.tap) {
          const ps = g.pieces.get(st.tap);
          if (!ps || !ps.alive) { this.stepIdx++; continue; }
          const busy = g.hammerPending || [...g.pieces.values()].some((q) => q.state === 'pull' || q.state === 'smash'); // 正在拔出的件会在点按前碎掉，留到按下时再判断
          if (!busy && !g.hammerMode && !st.nudge && g.isBlocked(st.tap)) { this.mode = 'solver'; this.hooks.status && this.hooks.status('脚本步被卡住，切换为通用求解'); return this.plan(); }
        }
        this.stepIdx++;
        const at = st.at / this.sp();
        return { ...st, fromScript: true, at: Math.max(at, g.time + 0.05) };
      }
      this.mode = 'solver';
    }
    // 通用求解（有件正在拔出时先等它碎掉，避免最后一步刚拔出就误开锤子）
    if (g.hammerPending || [...g.pieces.values()].some((q) => q.state === 'pull' || q.state === 'smash')) return { idle: true, at: g.time + 0.05 };
    const at = Math.max(this.nextFree || 0, g.time + 0.05);
    const free = g.freeUnits();
    const vis = free.filter((u) => g.visibleOnScreen(u[0]));
    if (vis.length) {
      vis.sort((a, b) => (g.grabPoint(a[0])?.y || 0) - (g.grabPoint(b[0])?.y || 0));
      return { tap: vis[0][0], at };
    }
    if (free.length) {
      const face = g.pieces.get(free[0][0]).def.parts[0].f;
      const v = g.bestViewForFace(face) || this.viewForPiece(g, free[0][0]);
      if (v && v !== g.viewName) return { view: v, at, swipe: [-1, 0] };
    }
    const alive = [...g.pieces.entries()].filter(([, s]) => s.alive);
    if (alive.length && g.hammerCount > 0 && this.S.autoUseHammer !== false) {
      const visA = alive.filter(([id]) => g.visibleOnScreen(id));
      if (!visA.length) { const v = g.bestViewForFace(alive[0][1].def.parts[0].f); if (v && v !== g.viewName) return { view: v, at, swipe: [-1, 0] }; }
      if (!g.hammerMode) return { hammer: true, at };
      return { tap: (visA[0] || alive[0])[0], at };
    }
    return null;
  }
  viewForPiece(g, id) { const f = g.pieces.get(id).def.parts[0].f; return Object.keys(g.level.views).find((k) => g.level.views[k][3] === f && k !== 'iso'); }
  // ---------- 每帧 ----------
  update(dt) {
    if (!this.running) return;
    const g = this.getGame(), h = this.hand, S = this.S;
    if (!this.task) {
      const st = this.plan();
      if (!st) { if (g.won) return; this.hooks.done && this.hooks.done(false); this.running = false; return; }
      this.task = this.makeTask(st);
    }
    const T = this.task; const t = g.time;
    if (T.idle) { if (t >= T.at) this.task = null; return; }
    // 参考 9.73s：手飞向锤子前约 0.52s，锤子角标由紫色 ▶ 变为数字（相当于“已解锁”）
    if (T.kind === 'hammer' && !g.hammerUsed && t >= T.at - (S.hammerBadgeLead ?? 0.55)) g.hammerUsed = true;
    if (T.phase === 'wait') { if (t >= T.moveStart) { T.phase = 'move'; T.from = { x: h.x, y: h.y }; } else return; }
    if (T.phase === 'move') {
      const to = this.targetPos(T);
      const k = Math.min(1, (t - T.moveStart) / Math.max(0.001, T.at - T.moveStart));
      h.x = T.from.x + (to.x - T.from.x) * ease(k); h.y = T.from.y + (to.y - T.from.y) * ease(k);
      if (k >= 1) { T.phase = 'press'; T.pt = t; this.act(T); }
      return;
    }
    if (T.phase === 'press') {
      // 参考视频：点下后约 0.15s 就抬手并立即飞向下一个目标（0.97 点红钩 → 1.27 到绿环 → 1.33 点）
      const pd = (T.kind === 'view' ? (S.swipeLead ?? 0.04) + (S.viewDur ?? 0.28) * 0.8 : T.fromScript ? (S.tapHold ?? 0.16) : T.kind === 'pull' ? (S.pullDur ?? 0.3) + 0.04 : 0.14);
      const k = (t - T.pt) / pd;
      h.press = k < 0.25 ? k / 0.25 : k > 0.8 ? Math.max(0, (1 - k) / 0.2) : 1;
      if (T.kind === 'view' && T.viewAt != null && t >= T.viewAt) { g.setView(T.view, T.dur); T.viewAt = null; }
      if (T.kind === 'view' && T.swipe) { const e = ease(Math.min(1, k)); h.x = T.sx + T.swipe[0] * (this.S.swipeLen ?? 150) * e; h.y = T.sy + T.swipe[1] * (this.S.swipeLen ?? 150) * e; }
      if (T.kind === 'pull' && T.id) { const gp = g.pieces.get(T.id); if (gp && gp.off && gp.alive) { const q0 = g.sc.project(gp.def && g.sc.pieces.get(T.id).center.clone()); const q1 = g.sc.project(g.sc.pieces.get(T.id).center.clone().add(gp.off)); h.x = T.px + (q1.x - q0.x); h.y = T.py + (q1.y - q0.y); } }
      if (k >= 1) { h.press = 0; this.nextFree = t + (T.fromScript ? 0 : this.gap()); this.task = null; }
    }
  }
  makeTask(st) {
    const g = this.getGame(); const md = this.moveDur();
    const kind = st.view ? 'view' : st.hammer ? 'hammer' : 'pull';
    return { ...st, kind, id: st.tap, phase: 'wait', moveStart: Math.max(g.time, st.at - md), at: Math.max(st.at, g.time + 0.001), j: this.jit() };
    // 注：at 为按下时刻；移动在此之前完成
  }
  targetPos(T) {
    const g = this.getGame();
    if (T.kind === 'hammer') return { x: HAMMER_POS.x + 8 + T.j[0], y: HAMMER_POS.y + 6 + T.j[1] };
    if (T.kind === 'view') { const sw = T.swipe || [-1, 0]; return { x: 360 - sw[0] * (this.S.swipeStartX ?? 240) + T.j[0], y: 690 - sw[1] * (this.S.swipeStartY ?? 150) + T.j[1] }; } // 参考 4.3s：手从右侧面（x≈600）向左划
    const gp = g.grabPoint(T.id); if (!gp) return { x: this.hand.x, y: this.hand.y };
    return { x: gp.x + T.j[0], y: gp.y + T.j[1] };
  }
  act(T) {
    const g = this.getGame(), h = this.hand;
    this.hooks.tap && this.hooks.tap(h.x, h.y);
    if (T.kind === 'hammer') { g.toggleHammer(); return; }
    if (T.kind === 'view') { T.sx = h.x; T.sy = h.y; if (this.S.autoSwipe === false) T.swipe = null; if (this.S.praiseDismissOnRotate) g.dismissPraise(); T.viewAt = g.time + (this.S.swipeLead ?? 0.04); return; }
    T.px = h.x; T.py = h.y;
    const r = g.tapPiece(T.id, { praise: T.fromScript && this.S.praiseMode === 'script' ? (T.praise || null) : undefined });
    if (r === 'blocked' && !T.nudge) this.mode = 'solver';
  }
}
