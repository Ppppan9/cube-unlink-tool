import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
await page.addInitScript(() => localStorage.clear());
await page.goto(process.env.URL || 'http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => window.__cube && window.__cube.game, null, { timeout: 30000 });
const times = process.argv[2].split(',').map(Number);
for (const t of times) {
  const r = await page.evaluate(([tt]) => { const C = window.__cube; C.S.handShow = false; C.S.canvasW = 720; C.S.canvasH = 1280; const st = document.getElementById('stage'); st.width = 720; st.height = 1280; C.sc.setSize(720, 1280); C.simulate(tt, 1 / 60, 'L28');
    const cam = C.sc.camera, out = []; C.sc.scene.updateMatrixWorld(true);
    const rc = C.sc.renderer.domElement;
    C.sc.scene.traverse((o) => { if (o.userData && o.userData.clipOf && o.visible) { let vis = true, q = o; while (q) { if (q.visible === false) vis = false; q = q.parent; } if (!vis) return; const v = o.getWorldPosition(new o.position.constructor()); const n = v.clone().project(cam); if (Math.abs(n.x) < 1 && Math.abs(n.y) < 1 && n.z < 1) out.push([o.userData.clipOf, Math.round((n.x + 1) / 2 * rc.width), Math.round((1 - n.y) / 2 * rc.height)]); } });
    return { rc: [rc.width, rc.height], out }; }, [t]);
  console.log(t, JSON.stringify(r));
}
await browser.close();
