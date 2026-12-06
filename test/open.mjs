// 打开冒烟：file:// 打开 dist/index.html，检查顶部按钮顺序、自动通关推进、录制 MP4 下载
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process';
const file = path.resolve(process.argv[2] || 'dist/index.html'); const recSec = +(process.argv[3] || 4);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, acceptDownloads: true }); const p = await ctx.newPage(); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push(m.text()); });
const t0 = Date.now(); await p.goto('file://' + file); await p.waitForFunction(() => window.__cube && window.__cube.game, null, { timeout: 30000 });
console.log('ready', Date.now() - t0 + 'ms');
const order = await p.evaluate(() => [...document.getElementById('btnAuto').parentElement.querySelectorAll('button')].map(x => x.textContent.trim()).filter(Boolean));
console.log('buttons', order.join(' | '));
const want = ['自动通关', '开始录制', '重新开始', '换一局', '截图', '导出设置', '导入设置', '恢复默认'];
let k = 0; for (const s of order) if (k < want.length && s.includes(want[k])) k++; if (k < want.length) errs.push('toolbar order broken at ' + want[k]);
await p.click('#btnRec'); await p.click('#btnAuto');
await p.waitForTimeout(recSec * 1000);
const st = await p.evaluate(() => { const g = window.__cube.game; return { t: +g.time.toFixed(2), level: g.level && g.level.id, gone: Object.values(g.st || {}).filter(s => s.gone || s.shattered).length }; });
console.log('auto state', JSON.stringify(st));
const dl = p.waitForEvent('download', { timeout: 30000 }); await p.click('#btnRec'); const d = await dl; const out = path.resolve('test-output', d.suggestedFilename()); fs.mkdirSync('test-output', { recursive: true }); await d.saveAs(out);
let probe = ''; try { probe = execSync(`ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate -show_entries format=duration -of compact "${out}"`).toString().trim(); } catch (e) { probe = 'ffprobe failed ' + e.message; }
console.log('record', path.basename(out), (fs.statSync(out).size / 1024).toFixed(0) + 'KB'); console.log(probe);
if (!(st.t > 0.2)) errs.push('auto did not advance'); // 软件 GL 下帧率低，只要求推进
await b.close(); if (errs.length) { console.log('ERRORS', errs.slice(0, 5)); process.exit(1); } console.log('OPEN OK');
