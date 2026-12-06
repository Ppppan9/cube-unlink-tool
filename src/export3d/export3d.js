// 导出 3D 动画（cube-unlink 3D/1）：glTF 2.0 二进制 scene.glb（真实立方体 + 零件网格 + 相机 + 主光 + 动画）
// + blender_import.py（Blender 4.x：导入、设相机/帧率/环境光/音频，可一键另存 .blend 并导出 scene.fbx 给 C4D / UE5）
// + scene3d.json（时间、零件、碎裂时刻、灯光参数）+ timeline.json（逐帧 3D 状态）+ 音频。
// 复用 AE 记录器同一份逐帧采样（rec.s3d）。坐标与网页一致：立方体边长 2（1 单位 = 半个面宽 ≈ 参考画面 251px），Y 轴向上，相机在 +Z。
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { makeZip } from '../ae/zip.js';
import { buildPiece, RC } from '../geom.js';
import { getLevel } from '../levels.js';
import { renderSfxOffline, encodeWav, SFX_DUR } from '../audio.js';
import PY_TEXT from './blender_import.py?raw';
import README_TEXT from './README_3D.md?raw';

const SAFE = (s) => String(s).replace(/[^A-Za-z0-9_-]+/g, '_');
const r5 = (x) => Math.round(x * 1e5) / 1e5;
function reduceKeys(times, vals, n) {
  const T = [], V = [], same = (i, j) => { for (let k = 0; k < n; k++) if (Math.abs(vals[i * n + k] - vals[j * n + k]) > 1e-6) return false; return true; };
  for (let i = 0; i < times.length; i++) { if (i > 0 && i < times.length - 1 && same(i, i - 1) && same(i, i + 1)) continue; T.push(times[i]); for (let k = 0; k < n; k++) V.push(vals[i * n + k]); }
  return { T, V };
}

export async function export3DPackage({ rec, S, version, status }) {
  const R = rec && (rec.s3d ? rec : rec.rec);
  const frames = R && R.s3d; if (!frames || frames.length < 2) throw new Error('没有可导出的 3D 记录：请先录制或「● 开始记录」后自动通关');
  const fps = R.fps || 30, NF = frames.length, D = NF / fps;
  const times = frames.map((f, i) => r5(i / fps));
  status && status('3D：搭建场景…');
  const scene = new THREE.Scene(); scene.name = 'CubeUnlink';
  const cam = new THREE.PerspectiveCamera(S.camFov ?? 31.5, S.canvasW / S.canvasH, 0.1, 100); cam.name = 'Camera'; cam.position.set(0, 0, S.camDist ?? 10); cam.lookAt(0, 0, 0); scene.add(cam);
  const d2r = Math.PI / 180, el = (S.lightElev ?? 30) * d2r, az = (S.lightAzim ?? -35) * d2r;
  const keyDir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const key = new THREE.DirectionalLight(0xffffff, (S.lightKey ?? 0.48) * Math.PI); key.name = 'KeyLight'; key.position.set(keyDir[0] * 8, keyDir[1] * 8, keyDir[2] * 8); key.target.position.set(0, 0, 0); scene.add(key); key.add(key.target);
  const root = new THREE.Group(); root.name = 'CubeRoot'; scene.add(root);
  const cube = new THREE.Group(); cube.name = 'CubeRotate'; root.add(cube);
  const cubeMesh = new THREE.Mesh(new RoundedBoxGeometry(2, 2, 2, 8, RC), new THREE.MeshStandardMaterial({ color: new THREE.Color(S.cubeColor || '#ffefdf'), roughness: S.cubeRoughness ?? 0.92, metalness: 0 }));
  cubeMesh.name = 'Cube'; cubeMesh.material.name = 'CubeBody'; cube.add(cubeMesh);
  const tracks = [];
  const add = (name, prop, vals, n, interp) => { const { T, V } = reduceKeys(times, vals, n); if (T.length === 1) { T.push(times[times.length - 1]); for (let k = 0; k < n; k++) V.push(V[k]); } const Tr = prop === 'quaternion' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack; tracks.push(new Tr(name + '.' + prop, T, V, interp)); };
  add('CubeRoot', 'position', frames.flatMap((f) => f.rp), 3);
  add('CubeRoot', 'scale', frames.flatMap((f) => [f.rs, f.rs, f.rs]), 3);
  add('CubeRotate', 'quaternion', frames.flatMap((f) => f.q), 4);
  // 每关一组零件
  const levelIds = [...new Set(frames.map((f) => f.level))];
  const info = { levels: [], pieces: [] };
  for (const lv of levelIds) {
    const level = getLevel(lv, S.customLevel); const gname = 'Level_' + SAFE(lv);
    const lg = new THREE.Group(); lg.name = gname; cube.add(lg);
    const idx = frames.map((f, i) => (f.level === lv ? i : -1)).filter((i) => i >= 0);
    info.levels.push({ id: lv, title: level.title, from: r5(idx[0] / fps), to: r5((idx[idx.length - 1] + 1) / fps), node: gname });
    add(gname, 'scale', frames.flatMap((f) => (f.level === lv ? [1, 1, 1] : [0, 0, 0])), 3, THREE.InterpolateDiscrete);
    const firstOf = (id) => { for (const i of idx) if (frames[i].p[id]) return frames[i].p[id]; return null; };
    for (const def of level.pieces) {
      const b = buildPiece(def, { tubeScale: S.tubeScale || 1, lift: S.pieceLift ?? 2.2 });
      const pn = `${SAFE(lv)}_${SAFE(def.id)}`; b.group.name = pn; lg.add(b.group);
      b.group.traverse((m) => { if (m.isMesh) { m.name = m.name || pn + '_mesh'; if (m.material && !m.material.name) m.material.name = 'Plastic_' + (def.color || '').replace('#', ''); } });
      if (b.beads) b.beads.name = pn + '_beads';
      // 套管跟随零件显隐；孔洞贴片永远留在立方体上
      const holes = b.stay.children.filter((c) => c.userData.hole); holes.forEach((h, i) => { h.name = pn + '_hole' + i; lg.add(h); });
      b.stay.name = pn + '_stay'; lg.add(b.stay);
      let last = firstOf(def.id) || [0, 0, 0, 0, 0, 0, 1, 1, 1];
      const per = frames.map((f) => { const v = f.level === lv && f.p[def.id] ? f.p[def.id] : last; last = v; return v; });
      add(pn, 'position', per.flatMap((v) => [v[0], v[1], v[2]]), 3);
      add(pn, 'quaternion', per.flatMap((v) => [v[3], v[4], v[5], v[6]]), 4);
      add(pn, 'scale', per.flatMap((v) => { const s = v[8] ? Math.max(1e-4, v[7]) : 0; return [s, s, s]; }), 3);
      add(pn + '_stay', 'scale', per.flatMap((v) => { const s = v[8] ? Math.max(1e-4, v[7]) : 0; return [s, s, s]; }), 3);
      if (b.beads) {
        let lb = firstOf(def.id + '_beads') || [0, 0, 0, 0, 0, 0, 1, 1, 1];
        const pb = frames.map((f) => { const v = f.level === lv && f.p[def.id + '_beads'] ? f.p[def.id + '_beads'] : lb; lb = v; return v; });
        add(pn + '_beads', 'position', pb.flatMap((v) => [v[0], v[1], v[2]]), 3);
        add(pn + '_beads', 'quaternion', pb.flatMap((v) => [v[3], v[4], v[5], v[6]]), 4);
      }
      let gone = null; for (const i of idx) { const v = frames[i].p[def.id]; if (v && !v[8]) { gone = r5(i / fps); break; } }
      info.pieces.push({ level: lv, id: def.id, name: def.name, color: def.color, node: pn, group: def.group || null, shatteredAt: gone, guess: !!def.guess });
    }
  }
  const clip = new THREE.AnimationClip('CubeUnlink', D, tracks);
  status && status('3D：写 glTF…');
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true, animations: [clip], onlyVisible: false, trs: true });
  const sfx = R.sfx || [];
  const scene3d = {
    meta: { tool: 'cube-unlink-tool', version: version || '1.0.0', format: 'cube-unlink-3d/1', created: new Date().toISOString(), fps, frames: NF, duration: r5(D), width: S.canvasW, height: S.canvasH, units: '立方体边长 2 单位（1 单位 = 半个面宽，参考画面里约 251px）；Y 轴向上；相机在 +Z 看向原点' },
    camera: { node: 'Camera', fov: S.camFov ?? 31.5, distance: S.camDist ?? 10, aspect: S.canvasW / S.canvasH },
    lights: { key: { node: 'KeyLight', dir: keyDir.map(r5), intensityThree: r5((S.lightKey ?? 0.48) * Math.PI) }, ambient: { intensityThree: r5((S.lightAmbient ?? 0.66) * Math.PI), note: 'glTF 不支持环境光，blender_import.py 用世界背景颜色补上' } },
    cube: { node: 'Cube', color: S.cubeColor || '#ffefdf', roughness: S.cubeRoughness ?? 0.92 },
    levels: info.levels, pieces: info.pieces, sfx: sfx.map((e) => ({ t: r5(e.t), name: e.name })),
    notInScene: ['背景渐变/用户背景图', '碎块粒子', '夸奖字', '顶部界面/道具卡/提示条/横幅', '手指'],
    stats: { tracks: tracks.length, pieces: info.pieces.length, levels: levelIds.length },
  };
  const timeline = { meta: scene3d.meta, frames };
  const enc = new TextEncoder();
  const out = [{ name: 'scene.glb', data: new Uint8Array(glb) }, { name: 'scene3d.json', data: enc.encode(JSON.stringify(scene3d, null, 1)) }, { name: 'timeline.json', data: enc.encode(JSON.stringify(timeline)) }, { name: 'blender_import.py', data: enc.encode(PY_TEXT) }, { name: 'README_3D.md', data: enc.encode(README_TEXT) }];
  if (sfx.length) try {
    status && status('3D：渲染音频…');
    const mix = await renderSfxOffline(sfx, D, S); if (mix) out.push({ name: 'audio/mix.wav', data: encodeWav(mix) });
    for (const k of new Set(sfx.map((e) => e.name))) { const b = await renderSfxOffline([{ t: 0, name: k }], (SFX_DUR[k] || 0.4) + 0.2, S); if (b) out.push({ name: `audio/sfx_${k}.wav`, data: encodeWav(b) }); }
  } catch (e) { console.warn('3d audio', e); }
  const d = new Date(), p2 = (x) => String(x).padStart(2, '0'), stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}_${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
  return { blob: makeZip(out), name: `cube-unlink-tool_3d_export_${stamp}.zip`, stats: scene3d.stats, duration: D, fps, glbSize: glb.byteLength, scene3d };
}
