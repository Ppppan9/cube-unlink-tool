// 用法: node test/shot.mjs out.png t [levelId] [canvas=720x1280]
import { chromium } from 'playwright-core';
import fs from 'fs';
const [, , out = '/tmp/shot.png', t = '1', level = 'L28', extra = ''] = process.argv;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.addInitScript(() => localStorage.clear());
await page.goto(process.env.URL || 'http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => window.__cube && window.__cube.game, null, { timeout: 30000 });
const times = t.split(',').map(Number);
const outs = out.split(',');
for (let i = 0; i < times.length; i++) {
  const info = await page.evaluate(([tt, lv, ex]) => { const C = window.__cube; if (ex) { Object.assign(C.S, JSON.parse(ex)); C.sc.applyLook && C.sc.applyLook(C.S); } C.S.canvasW = 720; C.S.canvasH = 1280; const st = document.getElementById('stage'); st.width = 720; st.height = 1280; C.sc.setSize(720, 1280); return C.simulate(tt, 1 / 60, lv); }, [times[i], level, extra]);
  const data = await page.evaluate(() => document.getElementById('stage').toDataURL('image/png'));
  fs.writeFileSync(outs[i], Buffer.from(data.split(',')[1], 'base64'));
  console.log(outs[i], JSON.stringify(info));
}
if (errs.length) console.log('ERRORS', errs.slice(0, 5).join('\n'));
await browser.close();
