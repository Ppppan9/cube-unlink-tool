// L29 逐帧（1/30s）工具渲染：T0=起始全局秒 N=帧数 OUT=输出目录（手指隐藏）
import { chromium } from 'playwright-core'; import fs from 'fs';
const T0 = +(process.env.T0 || 24), N = +(process.env.N || 630), OUT = process.env.OUT || '/tmp/l29t'; fs.mkdirSync(`${OUT}/tool`, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
await page.addInitScript(() => localStorage.clear());
await page.goto('http://localhost:5173/'); await page.waitForFunction(() => window.__cube && window.__cube.game);
const fix = () => page.evaluate(() => { const C = window.__cube; C.S.canvasW = 720; C.S.canvasH = 1280; const s = document.getElementById('stage'); if (s.width !== 720) { s.width = 720; s.height = 1280; } C.sc.setSize(720, 1280); });
await fix(); await page.evaluate((t0) => { window.__cube.simulate(t0, 1 / 60, 'L28'); window.__cube.S.handShow = false; }, T0);
const ev = [];
for (let i = 0; i <= N; i++) {
  if (i) await page.evaluate(() => window.__cube.stepN(1 / 30));
  await fix();
  const r = await page.evaluate(() => { const C = window.__cube, g = C.game; return { d: document.getElementById('stage').toDataURL('image/png'), t: g.time, pr: g.praises.map((p) => p.text + '@' + p.t.toFixed(2) + '@' + Math.round(p.x) + ',' + Math.round(p.y)).join('|'), sig: g.stateSig(), view: g.view || g.curView || '', np: g.particles.length }; });
  fs.writeFileSync(`${OUT}/tool/${String(i).padStart(4, '0')}.png`, Buffer.from(r.d.split(',')[1], 'base64'));
  ev.push([i, (T0 + i / 30).toFixed(3), r.t.toFixed(3), r.sig, r.pr, r.view, r.np].join('\t'));
}
fs.writeFileSync(`${OUT}/tool_ev.tsv`, ev.join('\n')); await browser.close();
