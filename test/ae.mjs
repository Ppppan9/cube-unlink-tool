// 用法: node test/ae.mjs 秒数 out.zip [level]
import { chromium } from 'playwright-core';
import fs from 'fs'; import path from 'path';
const [, , secs = '6', out = '/tmp/ae.zip', level = 'L28', mode = 'ae'] = process.argv;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.addInitScript(() => localStorage.clear());
await page.goto(process.env.URL || ('file://' + path.resolve('dist/index.html')));
await page.waitForFunction(() => window.__cube && window.__cube.game);
const t0 = Date.now();
const info = await page.evaluate(async ([secs, level, mode]) => {
  const C = window.__cube; C.simulate(0, 1 / 60, level); C.startAE(); C.stepN(+secs, 1 / 60); C.stopAE();
  const z = mode === '3d' ? await C.export3D() : await C.exportAE();
  const buf = new Uint8Array(await z.blob.arrayBuffer()); let s = ''; const CH = 0x8000; for (let i = 0; i < buf.length; i += CH) s += String.fromCharCode.apply(null, buf.subarray(i, i + CH));
  return { name: z.name, stats: z.stats, b64: btoa(s) };
}, [secs, level, mode]);
fs.writeFileSync(out, Buffer.from(info.b64, 'base64'));
console.log(info.name, JSON.stringify(info.stats), 'bytes', fs.statSync(out).size, 'ms', Date.now() - t0);
if (errs.length) console.log('ERRORS', errs.slice(0, 6).join('\n'));
await browser.close();
