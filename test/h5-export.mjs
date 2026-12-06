// H5 导出测试：8 渠道 zip + 每渠道冒烟（无手指、自动播放关闭、CTA 钩子、玩家点击生效、无报错）
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { ALL_FORMATS, buildPlayableZip, makePlayableHtml } from '../src/h5/index.js';
import { runChannelSmoke, formatChannelReport } from '../src/h5/responsive-smoke.mjs';
import { DEFAULT_HAND } from '../src/default_hand.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(root, 'dist/index.html');
if (!fs.existsSync(htmlPath)) { console.error('缺少 dist/index.html，先 npm run build'); process.exit(1); }
const baseHtml = fs.readFileSync(htmlPath, 'utf8');
const outDir = path.join(root, 'test-output'); fs.mkdirSync(outDir, { recursive: true });
const opts = { settings: { canvasW: 720, canvasH: 1280, h5CtaText: '立即下载', handShow: false, handImage: '' }, ctaText: '立即下载', storeUrl: 'https://example.com/app', gameName: 'cube-unlink', orientation: 1, autoPlay: false, h5MaxMb: 5, stripDataUrls: [DEFAULT_HAND] };
const r = await buildPlayableZip({ toolId: 'cube-unlink-tool', formats: ALL_FORMATS, baseHtml, opts });
const buf = Buffer.from(await r.blob.arrayBuffer()); const out = path.join(outDir, 'cube_unlink_h5_sample.zip'); fs.writeFileSync(out, buf);
if (buf[0] !== 0x50 || buf[1] !== 0x4b) throw new Error('not a zip');
const s = buf.toString('binary'); for (const n of ['README_H5.md', ...ALL_FORMATS.map(f => f + '/index.html')]) if (!s.includes(n)) throw new Error('zip missing ' + n);
console.log('ZIP OK', (buf.length / 1048576).toFixed(2) + 'MB', r.formats.join('+'), r.warn || '');
for (const [k, v] of Object.entries(r.sizes)) console.log(' ', k, (v / 1048576).toFixed(2) + 'MB');
const files = {}; for (const f of ALL_FORMATS) files[f + '/index.html'] = makePlayableHtml(baseHtml, { format: f, toolId: 'cube-unlink-tool', ...opts });
const handKey = DEFAULT_HAND && DEFAULT_HAND.length > 200 ? DEFAULT_HAND.slice(40, 240) : '';
const vps = process.env.H5_FULL === '1' ? undefined : [{ name: 'iPhone 12/13', width: 390, height: 844, touch: true }];
const sm = await runChannelSmoke({ files, forbidStrings: [handKey], expectAutoPlay: false, shotDir: path.join(outDir, 'h5_channels'), shotPrefix: 'cube', ...(vps ? { viewports: vps } : {}) });
console.log(formatChannelReport(sm)); if (!sm.ok) { console.error('FAIL channel smoke'); process.exit(1); }
console.log('H5 OK');
