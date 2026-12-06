// 运动细节对齐：node test/strip.mjs name t0 t1 step x,y,w,h [extraJSON] [level]
// 工具帧和参考帧按同一时间点渲染，拼成上下两行（上=工具，下=参考），输出 docs/compare/motion/name.png
import { chromium } from 'playwright-core'; import fs from 'fs'; import { execSync } from 'child_process';
const [, , name, a, b, st, crop = '0,0,720,1280', extra = '{}', level = 'L28'] = process.argv;
const t0 = +a, t1 = +b, step = +st; const dir = `/tmp/strip/${name}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const times = []; for (let t = t0; t <= t1 + 1e-6; t += step) times.push(+t.toFixed(4));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
await page.addInitScript(() => localStorage.clear());
await page.goto(process.env.URL || 'http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => window.__cube && window.__cube.game, null, { timeout: 30000 });
await page.evaluate(([ex]) => { const C = window.__cube; Object.assign(C.S, JSON.parse(ex)); C.S.canvasW = 720; C.S.canvasH = 1280; const s = document.getElementById('stage'); s.width = 720; s.height = 1280; C.sc.setSize(720, 1280); }, [extra]);
let prev = null;
for (let i = 0; i < times.length; i++) {
  await page.evaluate(([t, p, lv]) => { const C = window.__cube; const fix = () => { C.S.canvasW = 720; C.S.canvasH = 1280; const s = document.getElementById('stage'); if (s.width !== 720 || s.height !== 1280) { s.width = 720; s.height = 1280; } C.sc.setSize(720, 1280); }; fix(); if (p === null) C.simulate(t, 1 / 60, lv); else C.stepN(t - p); }, [times[i], prev, level]); prev = times[i];
  const d = await page.evaluate(() => document.getElementById('stage').toDataURL('image/png'));
  fs.writeFileSync(`${dir}/tool_${i}.png`, Buffer.from(d.split(',')[1], 'base64'));
  execSync(`ffmpeg -v error -y -ss ${times[i]} -i /workspace/t337-unlink-frames/reference.mp4 -frames:v 1 ${dir}/ref_${i}.png`);
}
await browser.close();
execSync(`python3 tools/strip.py ${dir} ${times.length} ${crop} docs/compare/motion/${name}.png "${times.join(',')}"`, { stdio: 'inherit' });
