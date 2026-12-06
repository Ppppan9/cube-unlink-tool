// 视角拟合：在页面里渲染，和参考帧的「立方体颜色」掩码做 IoU，网格搜索 rx/ry/cubeX/cubeY/cubeScale
import { chromium } from 'playwright-core';
import fs from 'fs';
const [, , refPath, level = 'L28', viewName = 'iso', simT = '0.6', grid = '{}'] = process.argv;
const ref = 'data:image/png;base64,' + fs.readFileSync(refPath).toString('base64');
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
await page.addInitScript(() => localStorage.clear());
await page.goto('http://localhost:5173/');
await page.waitForFunction(() => window.__cube && window.__cube.game);
const res = await page.evaluate(async ([ref, level, viewName, simT, grid]) => {
  const C = window.__cube; const S = C.S; S.canvasW = 720; S.canvasH = 1280; S.handShow = false;
  const st = document.getElementById('stage'); st.width = 720; st.height = 1280; C.sc.setSize(720, 1280);
  const im = new Image(); im.src = ref; await im.decode();
  const cv = document.createElement('canvas'); cv.width = 720; cv.height = 1280; const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0, 720, 1280);
  const mask = (d) => { const m = new Uint8Array(720 * 1280); for (let i = 0, j = 0; i < d.length; i += 4, j++) { const r = d[i], g = d[i + 1], b = d[i + 2]; m[j] = (r > 175 && r - b >= 28 && g > 150 && Math.abs((r - g) - (g - b)) < 30 && r - g < 40 && j > 720 * 120 && j < 720 * 1040) ? 1 : 0; } return m; };
  const R = mask(cx.getImageData(0, 0, 720, 1280).data);
  C.simulate(+simT, 1 / 60, level); C.auto.stop();
  const G = JSON.parse(grid); const keys = Object.keys(G);
  const lv = C.game.level; const base = lv.views[viewName].slice();
  const combos = [{}]; for (const k of keys) { const out = []; for (const c of combos) for (const v of G[k]) out.push({ ...c, [k]: v }); combos.splice(0, combos.length, ...out); }
  const results = [];
  for (const c of combos) {
    const v = base.slice(); if (c.rx != null) v[0] = c.rx; if (c.ry != null) v[1] = c.ry; if (c.rz != null) v[2] = c.rz;
    lv.views[viewName] = v; C.game.setView(viewName, 0.0001); C.game.update(0.001);
    for (const k of ['cubeX', 'cubeY', 'cubeScale', 'camFov']) if (c[k] != null) S[k] = c[k];
    if (c.camFov != null) C.sc.applyLook(S);
    C.compose();
    const T = mask(st.getContext('2d').getImageData(0, 0, 720, 1280).data);
    let inter = 0, uni = 0; for (let i = 0; i < T.length; i++) { inter += T[i] & R[i]; uni += T[i] | R[i]; }
    results.push({ ...c, iou: +(inter / uni).toFixed(4) });
  }
  results.sort((a, b) => b.iou - a.iou); return results.slice(0, 6);
}, [ref, level, viewName, simT, grid]);
console.log(JSON.stringify(res));
await browser.close();
