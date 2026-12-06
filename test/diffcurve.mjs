// 工具逐帧变化曲线（与参考同算法：180x320 灰度，立方体区域帧差均值）：node test/diffcurve.mjs out.json [secs] [fps]
import { chromium } from 'playwright-core'; import fs from 'fs';
const [, , out = '/tmp/tooldiff.json', secs = '50', fps = '30'] = process.argv;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1400, height: 1000 } }); await p.addInitScript(() => localStorage.clear());
await p.goto(process.env.URL || 'http://localhost:5173/'); await p.waitForFunction(() => window.__cube && window.__cube.game);
const r = await p.evaluate(([secs, fps]) => {
  const C = window.__cube; C.S.canvasW = 720; C.S.canvasH = 1280; const st = document.getElementById('stage'); st.width = 720; st.height = 1280; C.sc.setSize(720, 1280);
  const cv = document.createElement('canvas'); cv.width = 180; cv.height = 320; const cx = cv.getContext('2d', { willReadFrequently: true });
  C.simulate(0, 1 / 60, 'L28'); let prev = null; const d = [], ev = [];
  const h = C.game.hooks.event; C.game.hooks.event = (n, dd, tm) => { ev.push([n, +(tm || 0).toFixed(3), dd && (dd.id || dd.text || dd.view)]); h && h(n, dd, tm); };
  const n = Math.round(secs * fps);
  for (let i = 1; i <= n; i++) { C.stepN(1 / fps); cx.drawImage(st, 0, 0, 180, 320); const px = cx.getImageData(0, 0, 180, 320).data; const g = new Float32Array(320 * 180); for (let k = 0; k < g.length; k++) g[k] = 0.299 * px[k * 4] + 0.587 * px[k * 4 + 1] + 0.114 * px[k * 4 + 2];
    if (prev) { let s = 0, c = 0; for (let y = 80; y < 270; y++) for (let x = 10; x < 170; x++) { s += Math.abs(g[y * 180 + x] - prev[y * 180 + x]); c++; } d.push([+(i / fps).toFixed(3), +(s / c).toFixed(2)]); } prev = g; }
  return { d, ev };
}, [+secs, +fps]);
fs.writeFileSync(out, JSON.stringify(r)); await b.close(); console.log('ok', r.d.length);
