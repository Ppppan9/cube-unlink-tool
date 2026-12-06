// 用法: node test/probe.mjs t level "js 表达式(可用 C=window.__cube)"
import { chromium } from 'playwright-core';
const [, , t = '1', level = 'L28', expr = 'C.game.stateSig()'] = process.argv;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
page.on('pageerror', (e) => console.log('PAGEERR', String(e)));
await page.addInitScript(() => localStorage.clear());
await page.goto(process.env.URL || 'http://localhost:5173/');
await page.waitForFunction(() => window.__cube && window.__cube.game);
const r = await page.evaluate(([t, lv, ex]) => { const C = window.__cube; window.__ev = []; const h = C.game.hooks.event; C.game.hooks.event = (n, d, tm) => { window.__ev.push([n, +(tm || 0).toFixed(2), d && (d.id || d.text || d.view)]); h && h(n, d, tm); }; C.simulate(+t, 1 / 60, lv); return eval(ex); }, [t, level, expr]);
console.log(JSON.stringify(r));
await browser.close();
