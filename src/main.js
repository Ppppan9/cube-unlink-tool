import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-700.css';
import './style.css';
import * as THREE from 'three';
import { APP, APP_VERSION, defaults, loadSettings, saveSettings, exportJSON, migrate } from './settings.js';
import { buildPanel, bindSearch, setStatus, toast, panelEntrance } from './panel.js';
import { CubeScene, DW, DH } from './scene.js';
import { Game } from './game.js';
import { AutoPlayer, HAMMER_POS } from './auto.js';
import * as HUD from './hud.js';
import { Sfx } from './audio.js';
import { CanvasRecorder, downloadBlob, stamp } from './record.js';
import { DEFAULT_HAND } from './default_hand.js';
import { getLevel } from './levels.js';
import { exportH5PlayableFromPage, applyPlayableMode, isPlayableNoHand, applyEditorDevicePreview, markH5DeviceCustomIfSizeEdited } from './h5/index.js';
import { createAERecorder } from './ae/recorder.js';
import { export3DPackage } from './export3d/export3d.js';

const S = loadSettings();
const stage = document.getElementById('stage');
const ctx = stage.getContext('2d');
const sc = new CubeScene(S);
const sfx = new Sfx();
const IMG = { hand: null, bg: null };
let game, auto, rec = new CanvasRecorder(stage), aeRec = null, aeLast = null;
let pointer = { x: -1, y: -1, inside: false, down: false };
let sfxLog = [];

function loadImg(src) { return new Promise((res) => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }
async function refreshImages() {
  IMG.hand = isPlayableNoHand() ? null : await loadImg(S.handImage === 'default' || !S.handImage ? DEFAULT_HAND : S.handImage);
  IMG.bg = S.backgroundImage ? await loadImg(S.backgroundImage) : null;
}
function applyCanvasSize() {
  stage.width = S.canvasW; stage.height = S.canvasH; sc.setSize(S.canvasW, S.canvasH);
  const l = document.getElementById('sizeLabel'); if (l) l.textContent = `${S.canvasW}×${S.canvasH}`;
}
function onGameEvent(name, data, t) {
  const map = { pull: 'pull', shatter: 'shatter', blocked: 'blocked', hammerOn: 'hammerOn', hammer: 'hammer', rotate: 'rotate', win: 'win' };
  if (map[name]) { sfx.play(map[name], S); sfxLog.push({ name: map[name], t: clock }); if (aeRec) aeRec.event(map[name], clock); }
  if (name === 'levelEnd') onLevelEnd();
  if (name === 'level' && game && game.level && game.level.hard && S.hardBanner !== false) { sfx.play('banner', S); if (aeRec) aeRec.event('banner', clock); }
  void data; void t;
}
const NEXT = { L28: 'L29' };
let bgKind = 'blue', bgPrev = null, bgMix = 1;
function onLevelEnd() {
  const nxt = NEXT[game.levelId];
  if (S.autoNextLevel && nxt && S.levelId !== 'custom') {
    const hc = game.hammerCount, hu = game.hammerUsed;
    bgPrev = bgKind; game.load(nxt, { hammerCount: hc, hammerUsed: hu }); bgKind = game.level.bg; bgMix = 0;
    if (auto.running) auto.resetLevel();
  } else {
    finished = true; finishedAt = clock;
    if (auto.running) { auto.stop(); autoDone(true); }
  }
}
let finished = false, finishedAt = 0, clock = 0;
function newGame(levelId) {
  finished = false;
  if (!game) game = new Game(sc, S, { event: onGameEvent }); else game.load(levelId || S.levelId);
  bgKind = game.level.bg; bgMix = 1; bgPrev = null;
  updateLevelName();
}
function updateLevelName() { const n = document.getElementById('levelName'); if (n) n.textContent = `${game.level.title}（${game.level.pieces.length} 个零件）`; }

// ---------- 渲染 ----------
let lastTapFx = null;
function compose() {
  const K = S.canvasW / DW;
  ctx.setTransform(K, 0, 0, S.canvasH / DH, 0, 0);
  HUD.drawBackground(ctx, S, bgMix < 1 && bgPrev ? bgPrev : bgKind, IMG.bg, bgMix < 1 ? bgMix : 0, bgKind);
  sc.layout(S, game.introScale(), game.viewOffset());
  sc.render();
  // 立方体投影位置
  const c = sc.project(new THREE.Vector3()); const sz = sc.root.scale.x;
  HUD.drawDim(ctx, game.overlay, S);
  HUD.drawCubeShadow(ctx, S, c.x, c.y, sz);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(sc.canvas, 0, 0, stage.width, stage.height); ctx.restore();
  HUD.drawParticles(ctx, game.particles);
  HUD.drawPraise(ctx, S, game.praises);
  HUD.drawTop(ctx, S, game.level.title, game.level.hard);
  HUD.drawToast(ctx, S, game.overlay);
  HUD.drawBoosters(ctx, S, game);
  HUD.drawHammerFx(ctx, game.hammerFx);
  if (game.banner) HUD.drawBanner(ctx, S, game.banner.t);
  if (finished && S.endCard) drawEndCard(Math.min(1, (clock - finishedAt - (S.endDelay || 0) / 1000) / 0.3));
  if (lastTapFx && S.tapRipple) HUD.drawRipple(ctx, lastTapFx.x, lastTapFx.y, clock - lastTapFx.t);
  const hs = handState();
  if (hs) HUD.drawHand(ctx, S, IMG.hand, hs.x, hs.y, hs.press);
  stage.classList.toggle('nocursor', !!(hs && hs.manual && S.hideCursor !== false));
}
function handState() {
  if (isPlayableNoHand() || !IMG.hand || S.handShow === false) return null;
  if (finished && S.endCard && !S.endCardHand) return null;
  if (auto && auto.running) return { x: auto.hand.x, y: auto.hand.y, press: auto.hand.press, manual: false };
  if (S.manualHand && pointer.inside) return { x: pointer.x, y: pointer.y, press: pointer.down ? 1 : 0, manual: true };
  return null;
}
function drawEndCard(k) {
  if (k <= 0) return;
  ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = 'rgba(30,40,60,0.55)'; ctx.fillRect(0, 0, 720, 1280);
  ctx.fillStyle = '#fff'; ctx.font = `700 54px ${HUD.FONT}`; ctx.textAlign = 'center'; ctx.fillText(S.endTitle || '', 360, 520);
  ctx.fillStyle = '#50b747'; HUD.rr(ctx, 220, 640, 280, 96, 48); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `700 40px ${HUD.FONT}`; ctx.fillText(S.endCta || 'PLAY', 360, 703);
  ctx.restore();
}

// ---------- 主循环 ----------
let lastT = performance.now(), frozen = false;
function step(dt) {
  clock += dt;
  if (bgMix < 1) bgMix = Math.min(1, bgMix + dt / (S.bgFadeDur ?? 0.7)); // 参考 23.88→24.58s 背景约 0.7s 线性过渡
  auto.update(dt); game.update(dt);
  if (aeRec) aeRec.sample(clock);
}
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (!frozen) step(dt);
  compose();
  requestAnimationFrame(frame);
}

// ---------- 输入 ----------
function toDesign(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * DW, y: (e.clientY - r.top) / r.height * DH }; }
const inCard = (p, cx) => Math.abs(p.x - cx) < 48 && Math.abs(p.y - (S.boosterY ?? 1124)) < 48;
let drag = null;
stage.addEventListener('pointerdown', (e) => {
  sfx.ensure(); const p = toDesign(e); pointer = { ...p, inside: true, down: true }; lastTapFx = { ...p, t: clock };
  try { stage.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
  if (auto.running) return;
  if (window.__PLAYABLE__ && finished) return;
  if (S.showBoosters !== false && inCard(p, HAMMER_POS.x)) { game.toggleHammer(); return; }
  if (S.showBoosters !== false && inCard(p, S.rocketX ?? 261.5)) { game.pressRocket(); toast('火箭：参考视频里没有使用过，效果未接入（只做了按下反馈）'); return; }
  if (Math.hypot(p.x - 52.5, p.y - 37) < 30) { newGame(game.levelId); return; }
  if (Math.hypot(p.x - 666.5, p.y - 37) < 30) { toast('设置按钮（参考视频未点开，无功能）'); return; }
  const id = game.pick(p.x, p.y);
  if (id) {
    if (game.hammerMode) { game.tapPiece(id); return; }
    if (game.beginDrag(id)) drag = { id, x0: p.x, y0: p.y, t0: clock, dir: game.pullScreen(id) };
    else game.tapPiece(id); // 卡住 → 抖动
    return;
  }
  drag = { bg: true, x: p.x, y: p.y };
});
stage.addEventListener('pointermove', (e) => {
  const p = toDesign(e); pointer.x = p.x; pointer.y = p.y; pointer.inside = true;
  if (!drag) return;
  if (drag.bg) { game.rotateFree(p.x - drag.x, p.y - drag.y); drag.x = p.x; drag.y = p.y; drag.moved = true; return; }
  const d = drag.dir, k = ((p.x - drag.x0) * d.dx + (p.y - drag.y0) * d.dy) / d.L;
  game.setDrag(drag.id, k);
});
function endPointer(e) {
  const p = toDesign(e); pointer.down = false;
  if (!drag) return;
  if (drag.bg) { if (drag.moved) game.snapToNearestView(); drag = null; return; }
  const moved = Math.hypot(p.x - drag.x0, p.y - drag.y0);
  const d = drag.dir, k = ((p.x - drag.x0) * d.dx + (p.y - drag.y0) * d.dy) / d.L;
  game.endDrag(drag.id, moved < 10 || k > 0.3);
  drag = null;
}
stage.addEventListener('pointerup', endPointer);
stage.addEventListener('pointercancel', endPointer);
stage.addEventListener('pointerleave', () => { pointer.inside = false; });

// ---------- 顶部按钮 ----------
const tools = document.getElementById('tools');
const btn = (id, text, fn) => { const b = document.createElement('button'); b.id = id; b.type = 'button'; b.textContent = text; b.onclick = fn; tools.append(b); return b; };
const bAuto = btn('btnAuto', '▶ 自动通关', () => toggleAuto());
const bRec = btn('btnRec', '⏺ 开始录制', () => toggleRec());
btn('btnRestart', '↻ 重新开始', () => { stopAuto(); newGame(S.levelId); setStatus('已重新开始'); });
btn('btnNew', '🎲 换一局', () => { stopAuto(); S.levelId = S.levelId === 'L28' ? 'L29' : 'L28'; saveSettings(S); rebuildPanel(); newGame(S.levelId); setStatus('切换到 ' + game.level.title); });
btn('btnShot', '📷 截图', () => { compose(); stage.toBlob((b) => downloadBlob(b, `${APP}_shot_${stamp()}.png`), 'image/png'); });
btn('btnExport', '导出设置', () => downloadBlob(new Blob([JSON.stringify(exportJSON(S), null, 2)], { type: 'application/json' }), `${APP}_settings_${stamp()}.json`));
btn('btnImport', '导入设置', () => pickFile('.json', async (f) => { try { const j = JSON.parse(await f.text()); Object.assign(S, migrate(j.settings || j)); saveSettings(S); await applyAll(); toast('已导入设置'); } catch (e) { toast('导入失败：' + e.message); } }));
btn('btnReset', '恢复默认', async () => { if (!confirm('恢复全部默认设置？')) return; Object.keys(S).forEach((k) => delete S[k]); Object.assign(S, defaults()); saveSettings(S); await applyAll(); toast('已恢复默认'); });
function pickFile(accept, fn) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => i.files[0] && fn(i.files[0]); i.click(); }

function toggleAuto() { if (auto.running) stopAuto(); else startAuto(); }
function startAuto() {
  newGame(S.levelId); auto.start(); bAuto.textContent = '■ 停止'; setStatus('自动通关中…');
  if (S.autoRec && !rec.recording) toggleRec();
}
function stopAuto() { if (!auto) return; auto.stop(); bAuto.textContent = '▶ 自动通关'; }
function autoDone(won) {
  bAuto.textContent = '▶ 自动通关'; setStatus(won ? '自动通关完成' : '自动通关结束（没有可执行的步骤）');
  if (rec.recording && S.autoStop) setTimeout(() => { if (rec.recording) toggleRec(); }, (S.tailSec ?? 1.2) * 1000);
}
async function toggleRec() {
  if (rec.recording) {
    const r = await rec.stop(); bRec.textContent = '⏺ 开始录制'; bRec.classList.remove('on');
    if (r) { downloadBlob(r.blob, r.name); setStatus('录制已下载：' + r.name); }
    if (aeRec && S.aeWithRec) await stopAE(true);
    return;
  }
  sfx.ensure();
  rec.start(S, sfx.dest && sfx.dest.stream.getAudioTracks()[0]);
  bRec.textContent = '■ 停止录制'; bRec.classList.add('on'); setStatus('录制中…');
  if (S.aeWithRec && !aeRec) startAE();
}
function startAE() { aeRec = createAERecorder(aeApi()); aeRec.start(clock); aeRec.sample(clock); const b = document.getElementById('_aeToggle'); if (b) b.textContent = '■ 停止并导出（0.0s）'; }
async function stopAE(exportNow = true) {
  if (!aeRec) return; const r = aeRec; aeRec = null; aeLast = r.stop(clock);
  const b = document.getElementById('_aeToggle'); if (b) b.textContent = '● 开始记录';
  if (exportNow) await exportAE();
}
async function exportAE() {
  if (!aeLast) { toast('还没有 AE 记录，先「● 开始记录」或录制视频'); return; }
  setStatus('正在打包 AE 工程…');
  const z = await aeLast.exportZip(S); downloadBlob(z.blob, z.name); setStatus(`AE 工程已导出：${z.name}（${z.stats.layers} 层）`); window.__lastAE = z;
}
function aeApi() { return { S, game: () => game, sc, stage, compose, hud: HUD, IMG, handState, bgKind: () => bgKind, bgState: () => ({ kind: bgKind, prev: bgPrev, mix: bgMix }), levelInfo: (id) => { const l = getLevel(id, S.customLevel); return { title: id === game.levelId ? game.level.title : l.title, hard: l.hard }; }, version: APP_VERSION }; }

// ---------- 设置 ----------
const hooks = {
  set: async (k, v) => {
    if (k === '_canvas') { const [w, h] = String(v).split('x').map(Number); S.canvasW = w; S.canvasH = h; applyCanvasSize(); saveSettings(S); return; }
    S[k] = v; saveSettings(S);
    if (k === 'h5DeviceW' || k === 'h5DeviceH') markH5DeviceCustomIfSizeEdited(S);
    if (k === 'h5Device') applyEditorDevicePreview(S);
    if (['levelId', 'levelLabel', 'tubeScale', 'hammerCount', 'seed'].includes(k)) { stopAuto(); newGame(S.levelId); }
    if (/^(light|cube|cam|shadow|env)/.test(k)) sc.applyLook(S);
    if (k === 'handImage' || k === 'backgroundImage') await refreshImages();
  },
  button: async (k) => {
    if (k === '_bgClear') { S.backgroundImage = ''; saveSettings(S); await refreshImages(); }
    if (k === '_handReset') { S.handImage = 'default'; saveSettings(S); await refreshImages(); }
    if (k === '_levelExport') { const L = getLevel(game.levelId, S.customLevel); downloadBlob(new Blob([JSON.stringify({ app: APP, kind: 'level', version: 1, level: L }, null, 2)], { type: 'application/json' }), `${APP}_${L.id}_${stamp()}.json`); }
    if (k === '_levelImport') pickFile('.json', async (f) => { try { const j = JSON.parse(await f.text()); const L = j.level || j; if (!L.pieces) throw new Error('缺少 pieces'); S.customLevel = L; S.levelId = 'custom'; saveSettings(S); rebuildPanel(); newGame('custom'); toast('已导入关卡：' + (L.title || L.id)); } catch (e) { toast('关卡导入失败：' + e.message); } });
    if (k === '_aeToggle') { if (aeRec) await stopAE(true); else { startAE(); setStatus('AE 记录中…（操作或自动通关后再点停止）'); } }
    if (k === '_aeExport') await exportAE();
    if (k === '_export3d') {
      if (!aeLast) { toast('先录制一段（● 开始记录 或 ⏺ 开始录制），3D 导出复用同一份时间轴'); return; }
      setStatus('正在导出 3D…'); const z = await export3DPackage({ rec: aeLast, S, sc, version: APP_VERSION, IMG, status: setStatus }); downloadBlob(z.blob, z.name); window.__last3D = z; setStatus('3D 已导出：' + z.name);
    }
    if (k === '_exportH5') {
      try { await exportH5PlayableFromPage({ toolId: APP, S: { ...S, handImage: '', handShow: false, manualHand: false, endCardHand: false, hideCursor: false, h5AutoPlay: S.h5AutoPlay === true }, status: setStatus, toast, stripDataUrls: [DEFAULT_HAND] }); }
      catch (e) { toast('H5 导出失败：' + e.message); setStatus('H5 导出失败：' + e.message); }
    }
  },
};
function rebuildPanel() { buildPanel(document.getElementById('panelBody'), S, hooks); }
async function applyAll() { applyCanvasSize(); sc.applyLook(S); await refreshImages(); rebuildPanel(); stopAuto(); newGame(S.levelId); }

// ---------- 启动 ----------
(async function boot() {
  const playable = applyPlayableMode({
    applySettings: (ps) => { Object.assign(S, migrate(ps)); Object.assign(S, { handImage: '', handShow: false, manualHand: false, endCardHand: false }); },
    state: () => (game ? game.stateSig() : ''),
    isEnded: () => finished,
    autoPlay: () => startAuto(),
  });
  applyCanvasSize();
  await refreshImages();
  try { await document.fonts.load(`700 30px Fredoka`); await document.fonts.load(`500 25px Fredoka`); } catch (e) { /* ignore */ }
  newGame(S.levelId);
  auto = new AutoPlayer(() => game, S, { tap: (x, y) => { lastTapFx = { x, y, t: clock }; }, status: setStatus, done: (w) => { stopAuto(); autoDone(w); } });
  if (!playable) { rebuildPanel(); bindSearch(document.getElementById('panelBody')); panelEntrance(); applyEditorDevicePreview(S); }
  if (window.__h5Install === undefined && playable) { /* channel hooks installed by shell */ }
  requestAnimationFrame(frame);
  // 测试 / 截图钩子
  window.__cube = {
    S, get game() { return game; }, get auto() { return auto; }, sc, compose,
    freeze(v = true) { frozen = v; },
    // 从头开始自动通关并以固定步长模拟到 t 秒（参考视频时间轴），然后冻结画面
    simulate(t, dt = 1 / 60, levelId) { frozen = true; if (levelId) S.levelId = levelId; newGame(S.levelId); auto.stop(); auto.start(); clock = 0; let n = Math.round(t / dt); while (n-- > 0) step(dt); compose(); return { t: clock, level: game.levelId, sig: game.stateSig() }; },
    stepN(t, dt = 1 / 60) { let n = Math.round(t / dt); while (n-- > 0) step(dt); compose(); },
    startAE, stopAE: () => stopAE(false), exportAE: async () => { const z = await aeLast.exportZip(S); window.__lastAE = z; return z; },
    export3D: async () => { const z = await export3DPackage({ rec: aeLast, S, sc, version: APP_VERSION, IMG, status: setStatus }); window.__last3D = z; return z; },
    get finished() { return finished; },
  };
})();
