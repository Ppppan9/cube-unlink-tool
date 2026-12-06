// 导出 After Effects 工程（3D 解环立方体）。
// 立方体（含投影、零件、碎块粒子、锤子挥击）是真 3D 渲染，导出为带透明通道的 PNG 序列（一个图层）；
// 背景 / 压暗 / 夸奖字 / 顶部界面 / 提示条 / 道具卡 / Hard Level 横幅 / 手指 为独立 2D 图层（位置/缩放/旋转/不透明度关键帧）。
// 同一份记录里还存了逐帧 3D 状态（立方体朝向、零件位移/旋转/显隐），供「导出 3D 动画」复用。
// 时间轴格式沿用共享 pin-rescue / ring-belt 的 timeline.json（build_ae_project.jsx 读取）。
import * as THREE from 'three';
import { makeZip } from './zip.js';
import JSX_TEXT from './build_ae_project.jsx?raw';
import README_TEXT from './README_AE.md?raw';
import { renderSfxOffline, encodeWav, SFX_NAMES, SFX_DUR } from '../audio.js';
import { PRAISE_COLORS } from '../game.js';

const r3 = (v) => Math.round(v * 1000) / 1000, r4 = (x) => Math.round(x * 10000) / 10000;
export const jsxAscii = (t) => t.replace(/[^\x00-\x7f]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const DW = 720, DH = 1280;
const LABEL = { background: 15, dim: 15, cube: 9, praise: 11, hud: 15, toast: 15, rocket: 5, hammer: 5, hammerglow: 11, banner: 1, hand: 12, audio: 16 };
const NAMES = { background: ['背景', 'Background'], dim: ['锤子模式压暗', 'HammerDim'], cube: ['立方体_3D渲染(PNG序列)', 'Cube3D_PNGSequence'], praise: ['夸奖', 'Praise'], hud: ['顶部界面', 'TopHUD'], toast: ['提示条', 'Toast'], rocket: ['道具_火箭', 'Booster_Rocket'], hammer: ['道具_锤子', 'Booster_Hammer'], hammerglow: ['锤子光晕', 'HammerGlow'], banner: ['HardLevel横幅', 'HardLevelBanner'], hand: ['手指', 'Hand'] };
const FOLDER = { background: 'scene', cube: 'scene', praise: 'fx', hud: 'ui', toast: 'ui', rocket: 'ui', hammer: 'ui', hammerglow: 'ui', banner: 'ui', hand: 'ui' };

export function createAERecorder(api) {
  const S0 = api.S;
  let R = null;
  const cubeCv = document.createElement('canvas');
  function start(clock) {
    const res = Math.max(0.25, Math.min(1, +S0.aeCubeRes || 0.5));
    R = { t0: clock, lastT: -1, frames: 0, fps: +S0.aeFps || 30, next: 0, tracks: new Map(), dim: [], cube: [], s3d: [], sfx: [], praiseIds: new WeakMap(), praiseN: 0, S: { ...S0 }, res, cw: Math.round(S0.canvasW * res / 2) * 2, ch: Math.round(S0.canvasH * res / 2) * 2, levels: new Set(), handSrc: null };
    cubeCv.width = R.cw; cubeCv.height = R.ch;
  }
  function event(name, clock) { if (R) R.sfx.push({ t: Math.max(0, clock - R.t0), name }); }
  function push(id, asset, z, x, y, o = {}) {
    const key = id + '|' + asset; let tr = R.tracks.get(key);
    if (!tr) { tr = { id, asset, z, s: [], order: R.tracks.size }; R.tracks.set(key, tr); }
    tr.s.push([R.cur, r3(x), r3(y), r3(o.sx ?? o.sc ?? 1), r3(o.sy ?? o.sc ?? 1), r3(o.rot || 0), r3(o.op ?? 1), R.frames]);
  }
  function sample(clock) {
    if (!R) return;
    const t = clock - R.t0; if (t + 1e-6 < R.next) return;
    const fi = Math.floor(t * R.fps + 1e-6); R.cur = fi / R.fps; R.next = (fi + 1) / R.fps;
    const g = api.game(), S = api.S, hud = api.hud, sc = api.sc;
    // ---- 3D 立方体帧（投影 + 立方体 + 粒子 + 锤子挥击） ----
    const cx = cubeCv.getContext('2d');
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, R.cw, R.ch);
    cx.setTransform(R.cw / DW, 0, 0, R.ch / DH, 0, 0);
    sc.layout(S, g.introScale(), g.viewOffset()); sc.render();
    const c0 = sc.project(new THREE.Vector3());
    hud.drawCubeShadow(cx, S, c0.x, c0.y, sc.root.scale.x);
    cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(sc.canvas, 0, 0, R.cw, R.ch); cx.restore();
    hud.drawParticles(cx, g.particles); hud.drawHammerFx(cx, g.hammerFx);
    R.cube.push(cubeCv.toDataURL('image/png'));
    // ---- 3D 状态（供 3D 导出） ----
    const P = {};
    for (const [id, b] of sc.pieces) {
      const st = g.pieces.get(id); const gr = b.group;
      P[id] = [r4(gr.position.x), r4(gr.position.y), r4(gr.position.z), r4(gr.quaternion.x), r4(gr.quaternion.y), r4(gr.quaternion.z), r4(gr.quaternion.w), r4(gr.scale.x), st && st.alive ? 1 : 0];
      if (b.beads) P[id + '_beads'] = [r4(b.beads.position.x), r4(b.beads.position.y), r4(b.beads.position.z), r4(b.beads.quaternion.x), r4(b.beads.quaternion.y), r4(b.beads.quaternion.z), r4(b.beads.quaternion.w), 1, 1];
    }
    const q = sc.cube.quaternion, rp = sc.root.position;
    R.s3d.push({ t: R.cur, level: g.levelId, q: [r4(q.x), r4(q.y), r4(q.z), r4(q.w)], rp: [r4(rp.x), r4(rp.y), r4(rp.z)], rs: r4(sc.root.scale.x), p: P });
    R.levels.add(g.levelId);
    // ---- 2D 图层 ----
    const bs = api.bgState();
    if (bs.prev && bs.mix < 1) { push('background_' + bs.prev, 'bg_' + bs.prev, 0, 360, 640); push('background_' + bs.kind, 'bg_' + bs.kind, 0.1, 360, 640, { op: bs.mix }); }
    else push('background_' + bs.kind, 'bg_' + bs.kind, 0, 360, 640);
    R.dim.push([R.cur, r3(g.overlay * (S.dimOpacity ?? 0.62))]);
    for (const p of g.praises) {
      let n = R.praiseIds.get(p); if (!n) { n = ++R.praiseN; R.praiseIds.set(p, n); }
      const life = S.praiseLife ?? 1.7, a = p.t > life - 0.12 ? Math.max(0, (life - p.t) / 0.12) : 1;
      push('praise_' + n, 'praise_' + p.text.replace(/\W/g, '') + '_' + p.color.replace('#', ''), 3, p.x, p.y, { sc: hud.praisePop(p.t), op: a });
    }
    if (S.showHud !== false) push('hud', 'top_' + g.levelId, 4, 360, 45);
    if (g.overlay > 0.01) push('toast', 'toast', 5, 360, 979, { op: Math.min(1, g.overlay * 1.3) });
    if (S.showBoosters !== false) {
      const y = S.boosterY ?? 1124;
      push('rocket', 'rocket', 6, S.rocketX ?? 261.5, y, { sc: hud.boosterPress(g.rocketPress) });
      const sh = hud.boosterPress(g.hammerPress) * (1 + 0.04 * g.overlay), badge = hud.hammerBadgeOf(S, g);
      push('hammer', 'hammer_' + badge, 7, S.hammerX ?? 457.5, y, { sc: sh });
      if (g.overlay > 0.01) push('hammerglow', 'hammerglow_' + badge, 7.5, S.hammerX ?? 457.5, y, { sc: sh, op: g.overlay });
    }
    if (g.banner) { const o = hud.bannerOffset(S, g.banner.t); if (o != null) push('banner', 'banner', 8, 360, (S.bannerY ?? 640) + o, { sx: 1, sy: 1 }); }
    const hs = api.handState();
    if (hs && api.IMG.hand) { R.handSrc = api.IMG.hand; const pr = 1 - (S.pressEnabled === false ? 0 : (S.pressDepth ?? 0.08)) * hs.press; push('hand', 'hand', 9, hs.x, hs.y, { sx: (S.handFlip ? -1 : 1) * pr, sy: pr, rot: (S.handRotation ?? 0) * Math.PI / 180 }); }
    R.lastT = R.cur; R.frames++;
  }
  function stop() { const r = R; R = null; if (!r) return null; return { rec: r, s3d: r.s3d, sfx: r.sfx, fps: r.fps, exportZip: (So) => exportZip(r, So) }; }

  // ---------- 素材绘制 ----------
  function sprite(key, S, K) {
    const hud = api.hud; const mk = (w, h, ax, ay, fn) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * K)); c.height = Math.max(1, Math.round(h * K)); const x = c.getContext('2d'); x.setTransform(K, 0, 0, K, 0, 0); fn(x); return { c, w, h, ax, ay }; };
    if (key.startsWith('bg_')) { const kind = key.slice(3); return mk(DW, DH, 360, 640, (x) => hud.drawBackground(x, S, kind, api.IMG.bg, 0, kind)); }
    if (key.startsWith('top_')) { const lv = api.levelInfo(key.slice(4)); return mk(DW, 90, 360, 45, (x) => hud.drawTop(x, S, lv.title, lv.hard)); }
    if (key === 'toast') return mk(520, 140, 260, 70, (x) => { x.translate(260 - 360, 70 - 979); hud.drawToast(x, S, 1); });
    if (key === 'rocket') return mk(130, 130, 65, 65, (x) => { x.translate(65, 65); hud.drawRocketCard(x); });
    if (key.startsWith('hammerglow_')) { const b = key.slice(11); return mk(170, 170, 85, 85, (x) => { x.translate(85, 85); hud.drawHammerCard(x, b === 'play' ? 'play' : +b, 1); }); }
    if (key.startsWith('hammer_')) { const b = key.slice(7); return mk(130, 130, 65, 65, (x) => { x.translate(65, 65); hud.drawHammerCard(x, b === 'play' ? 'play' : +b, 0); }); }
    if (key === 'banner') return mk(DW, 150, 360, 75, (x) => { x.translate(0, 75 - (S.bannerY ?? 640)); hud.drawBannerStatic(x, S); });
    if (key.startsWith('praise_')) { const [, w, col] = key.split('_'); const word = Object.keys(PRAISE_COLORS).find((k) => k.replace(/\W/g, '') === w) || (w + '!'); return mk(300, 90, 150, 45, (x) => { x.translate(150, 45); hud.drawPraiseWord(x, S, word, '#' + col); }); }
    if (key === 'hand' && R0hand) { const img = R0hand, w = DW * (S.handSize ?? 0.32), h = w * img.height / img.width; return mk(w, h, w * (S.handAnchorX ?? 0.2204), h * (S.handAnchorY ?? 0.0367), (x) => x.drawImage(img, 0, 0, w, h)); }
    return null;
  }
  let R0hand = null;

  async function exportZip(rec, So = null) {
    if (!rec || rec.frames < 2) throw new Error('没有可导出的记录：请先自动通关或手动游玩');
    R0hand = rec.handSrc;
    const S = So ? { ...rec.S, ...So } : rec.S, fps = rec.fps, bake = S.aeSampling === 'bake', zh = S.aeNames !== 'en';
    const [CW, CH] = S.aeSize && S.aeSize !== 'canvas' ? S.aeSize.split('x').map(Number) : [rec.S.canvasW, rec.S.canvasH];
    const K = Math.min(CW / DW, CH / DH), OX = (CW - DW * K) / 2, OY = (CH - DH * K) / 2;
    const D = Math.max(1 / fps, (rec.frames) / fps);
    const folders = [{ id: 'root', name: '3D解环_AE工程' }, { id: 'img', name: '素材', parent: 'root' }, { id: 'scene', name: '场景与立方体', parent: 'img' }, { id: 'fx', name: '特效', parent: 'img' }, { id: 'ui', name: '界面', parent: 'img' }, { id: 'aud', name: '音频', parent: 'root' }, { id: 'pre', name: '预合成', parent: 'root' }];
    if (!zh) for (const f of folders) f.name = { '3D解环_AE工程': 'CubeUnlink_AE', 素材: 'Assets', 场景与立方体: 'SceneCube', 特效: 'FX', 界面: 'UI', 音频: 'Audio', 预合成: 'Precomps' }[f.name] || f.name;
    const assets = [], files = [], used = new Map();
    const b64 = (u) => { const s = atob(u.split(',')[1]); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
    const usedFiles = new Set();
    const safe = (k) => { let b = String(k).replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 70) || 'asset', f = b, i = 2; while (usedFiles.has(f.toLowerCase())) f = b + '_' + i++; usedFiles.add(f.toLowerCase()); return f; };
    function assetFor(key) {
      if (used.has(key)) return used.get(key); const a = sprite(key, S, K); if (!a) return null;
      const file = 'assets/' + safe(key) + '.png', kind = key.split('_')[0];
      const o = { id: key, file, folder: FOLDER[kind] || 'ui', w: a.c.width, h: a.c.height, name: file.slice(7), kx: a.c.width / a.w, ky: a.c.height / a.h, ax: a.ax, ay: a.ay };
      assets.push(o); files.push({ name: file, data: b64(a.c.toDataURL('image/png')) }); used.set(key, o); return o;
    }
    const rnd = (v) => Array.isArray(v) ? v.map((x) => Math.round(x * 100) / 100) : Math.round(v * 100) / 100;
    function prop(s, get, tol) {
      const t = s.map((e) => e[0]), vv = s.map(get), same = (a, b, e) => Array.isArray(a) ? a.every((x, i) => Math.abs(x - b[i]) <= e) : Math.abs(a - b) <= e;
      if (vv.every((x) => same(x, vv[0], 1e-6))) return rnd(vv[0]);
      let keep; if (bake) keep = vv.map((_, i) => i);
      else { keep = [0]; let a = 0; for (let b = 2; b < vv.length; b++) { let ok = true; for (let m = a + 1; m < b && ok; m++) { const u = (t[m] - t[a]) / (t[b] - t[a]); const lin = Array.isArray(vv[a]) ? vv[a].map((x, i) => x + (vv[b][i] - x) * u) : vv[a] + (vv[b] - vv[a]) * u; ok = same(lin, vv[m], tol); } if (!ok) { keep.push(b - 1); a = b - 1; } } if (vv.length > 1) keep.push(vv.length - 1); }
      return { t: keep.map((i) => r4(t[i])), v: keep.map((i) => rnd(vv[i])) };
    }
    const layers = [], comps = [], markers = [];
    // 背景（按段）
    const segs = [];
    for (const tr of rec.tracks.values()) { let a = 0; for (let i = 1; i <= tr.s.length; i++) if (i === tr.s.length || tr.s[i][7] !== tr.s[i - 1][7] + 1) { segs.push({ tr, s: tr.s.slice(a, i) }); a = i; } }
    segs.sort((p, q) => p.tr.z - q.tr.z || p.s[0][0] - q.s[0][0] || p.tr.order - q.tr.order);
    const mkLayer = (g) => {
      const a = assetFor(g.tr.asset); if (!a) return null; const kind = g.tr.id.split('_')[0];
      const tin = g.s[0][0], tout = Math.min(D, g.s[g.s.length - 1][0] + 1 / fps);
      let nm = (NAMES[kind] || [kind, kind])[zh ? 0 : 1];
      if (kind === 'background') nm += '_' + g.tr.id.split('_')[1];
      if (kind === 'praise') nm += '_' + g.tr.asset.split('_')[1] + '_' + g.tr.id.split('_')[1];
      if (kind === 'hammer' || kind === 'hammerglow') nm += '_' + g.tr.asset.split('_')[1];
      if (kind === 'hud') nm += '_' + g.tr.asset.slice(4);
      return { name: nm, src: { asset: a.id }, in: r4(tin), out: r4(tout), label: LABEL[kind] ?? 15, tr: {
        anchor: [rnd(a.ax * a.kx), rnd(a.ay * a.ky)], position: prop(g.s, (e) => [e[1] * K + OX, e[2] * K + OY], 0.25),
        scale: prop(g.s, (e) => [e[3] * K * 100 / a.kx, e[4] * K * 100 / a.ky], 0.25), rotation: prop(g.s, (e) => e[5] * 180 / Math.PI, 0.2), opacity: prop(g.s, (e) => Math.max(0, Math.min(100, e[6] * 100)), 0.5) } };
    };
    let cubeDone = false;
    const pushCube = () => {
      if (cubeDone) return; cubeDone = true;
      // 压暗（纯色层 + 不透明度关键帧），在立方体下面：参考视频里锤子模式只压暗背景
      if (rec.dim.some((d) => d[1] > 0.001)) { const col = (S.dimColor || '#3e4a4f').match(/\w\w/g).map((h) => parseInt(h, 16) / 255); layers.push({ name: NAMES.dim[zh ? 0 : 1], src: { solid: col, w: CW, h: CH }, in: 0, out: D, label: LABEL.dim, tr: { anchor: [CW / 2, CH / 2], position: [CW / 2, CH / 2], opacity: prop(rec.dim, (e) => e[1] * 100, 0.5) } }); }
      const pad = (n) => String(n).padStart(5, '0');
      rec.cube.forEach((u, i) => files.push({ name: `assets/cube3d/cube_${pad(i)}.png`, data: b64(u) }));
      assets.push({ id: 'cube3d', file: 'assets/cube3d/cube_00000.png', folder: 'scene', w: rec.cw, h: rec.ch, name: 'cube_[00000-' + pad(rec.cube.length - 1) + '].png', seq: true, fps });
      const kx = rec.cw / DW;
      layers.push({ name: NAMES.cube[zh ? 0 : 1], src: { asset: 'cube3d' }, in: 0, out: D, label: LABEL.cube, tr: { anchor: [rec.cw / 2, rec.ch / 2], position: [CW / 2, CH / 2], scale: [rnd(K * 100 / kx), rnd(K * 100 / (rec.ch / DH))] } });
    };
    for (const g of segs) { if (g.tr.z >= 1) pushCube(); const L = mkLayer(g); if (L) layers.push(L); }
    pushCube();
    // 音频
    const audioFiles = [], ZH = (n) => (SFX_NAMES[n] || [0, n])[1];
    if (S.aeAudio !== 'none' && rec.sfx.length) try {
      if (S.aeAudio === 'both' || S.aeAudio === 'mixed') { const buf = await renderSfxOffline(rec.sfx, D, S); if (buf) { audioFiles.push({ name: 'audio/mix.wav', data: encodeWav(buf) }); assets.push({ id: 'mix', file: 'audio/mix.wav', folder: 'aud', name: 'mix.wav' }); layers.push({ name: zh ? '混合音轨' : 'Mixed audio', src: { asset: 'mix' }, label: LABEL.audio }); } }
      if (S.aeAudio === 'both' || S.aeAudio === 'events') {
        const kinds = new Set(rec.sfx.map((e) => e.name));
        for (const k of kinds) { const buf = await renderSfxOffline([{ t: 0, name: k }], (SFX_DUR[k] || 0.4) + 0.2, S); if (!buf) continue; audioFiles.push({ name: `audio/sfx_${k}.wav`, data: encodeWav(buf) }); assets.push({ id: 'sfx_' + k, file: `audio/sfx_${k}.wav`, folder: 'aud', name: `sfx_${k}.wav` }); }
        const al = rec.sfx.map((e, i) => { const st = r4(e.t); return { name: `${zh ? '音效' : 'SFX'} ${i + 1} ${zh ? ZH(e.name) : e.name}`, src: { asset: 'sfx_' + e.name }, start: st, in: st, label: LABEL.audio }; });
        comps.push({ id: 'sfx', name: zh ? '音效_逐事件' : 'SFX_events', w: CW, h: CH, duration: D, fps, folder: 'pre', layers: al }); layers.push({ name: zh ? '音效_逐事件' : 'SFX_events', src: { comp: 'sfx' }, label: LABEL.audio });
      }
    } catch (e) { console.warn('audio export', e); }
    for (const e of rec.sfx) markers.push([r4(e.t), zh ? ZH(e.name) : e.name]);
    const d = new Date(), p2 = (x) => String(x).padStart(2, '0'), stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}_${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
    comps.push({ id: 'main', name: zh ? '主合成_3D解环' : 'Main_CubeUnlink', w: CW, h: CH, duration: D, fps, folder: 'root', bg: [0, 0, 0], layers, markers });
    for (const c of comps) { const seen = new Map(); for (const l of c.layers) { const n0 = l.name; let n = n0, i = seen.get(n0) || 1; while (seen.has(n)) n = `${n0} (${++i})`; seen.set(n0, i); seen.set(n, seen.get(n) || 1); l.name = n; } }
    const keyCount = (p) => p && p.t ? p.t.length : 0, stats = { comps: comps.length, layers: 0, keys: 0, cubeFrames: rec.cube.length, sfx: rec.sfx.length, levels: [...rec.levels] };
    for (const c of comps) { stats.layers += c.layers.length; for (const l of c.layers) if (l.tr) for (const k of ['position', 'scale', 'rotation', 'opacity']) { const kc = keyCount(l.tr[k]); if (kc > 1) stats.keys += kc; } }
    const timeline = { meta: { tool: 'cube-unlink-tool', version: api.version || '1.0.0', format: 1, created: d.toISOString(), fps, width: CW, height: CH, duration: D, design: [DW, DH], sampling: bake ? 'bake' : 'reduce', names: zh ? 'zh' : 'en', saveAep: S.aeSaveAep !== false, aepName: `cube-unlink-tool_${stamp}.aep`, newProject: true, stats, cubeSequence: { frames: rec.cube.length, width: rec.cw, height: rec.ch, res: rec.res }, note: '图层从下到上排列；时间单位秒；位置/锚点单位像素；缩放为百分比。立方体为 PNG 序列（透明背景）。' },
      folders, assets: assets.map(({ id, file, folder, w, h, name, seq, fps: f }) => ({ id, file, folder, w, h, name, seq, fps: f })), comps, mainComp: 'main' };
    const enc = new TextEncoder();
    const all = [{ name: 'build_ae_project.jsx', data: enc.encode(jsxAscii(JSX_TEXT)) }, { name: 'timeline.json', data: enc.encode(JSON.stringify(timeline)) }, { name: 'README_AE.md', data: enc.encode(README_TEXT) }, ...files.sort((a, b) => a.name < b.name ? -1 : 1), ...audioFiles];
    return { blob: makeZip(all), name: `cube-unlink-tool_ae_export_${stamp}.zip`, timeline, stats, files: all.length, fileList: all.map((f) => [f.name, f.data.length]) };
  }
  return { start, stop, sample, event, get rec() { return R; } };
}
