// 立方体表面坐标 → 3D，以及零件网格构建（全部程序生成，不用视频贴图）
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const PX = 251;              // 参考画面里面半宽像素 = 1 个单位
export const RC = 0.13;             // 圆角半径（单位）
export const TUBE = 7.6 / PX;       // 管半径

export const FACES = {
  F: { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  R: { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  T: { n: [0, 1, 0], u: [0, 0, -1], v: [-1, 0, 0] },
  L: { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  B: { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
  D: { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
};
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

// 沿一个轴展开：给定表面距离 d（单位），返回 [沿轴分量, 沿法线分量, 法线角]
function unfold1(d) {
  const s = Math.sign(d) || 1, a = Math.abs(d), flat = 1 - RC, arcL = Math.PI * RC / 2;
  if (a <= flat) return { t: d, n: 1, th: 0 };
  if (a <= flat + arcL) { const th = (a - flat) / RC; return { t: s * (flat + RC * Math.sin(th)), n: flat + RC * Math.cos(th), th: s * th }; }
  const e = a - flat - arcL; return { t: s * 1, n: flat - e, th: s * Math.PI / 2 };
}

// 面坐标(px) → {p: 立方体局部坐标, n: 法线}；h = 离表面高度(单位)
export function faceToWorld(f, u, v, h = 0) {
  const F = FACES[f], n = V(F.n), ua = V(F.u), va = V(F.v);
  const du = u / PX, dv = v / PX;
  const fu = unfold1(du), fv = unfold1(dv);
  // 主要只在一个方向越界；两方向都越界时近似叠加
  const nrm = n.clone().multiplyScalar(Math.cos(fu.th) * Math.cos(fv.th)).add(ua.clone().multiplyScalar(Math.sin(fu.th))).add(va.clone().multiplyScalar(Math.sin(fv.th))).normalize();
  const depth = Math.min(fu.n, fv.n);
  const p = n.clone().multiplyScalar(depth).add(ua.clone().multiplyScalar(fu.t)).add(va.clone().multiplyScalar(fv.t));
  // 修正：越界后的点贴在相邻面上
  if (Math.abs(fu.th) > 0 && Math.abs(fv.th) === 0) p.copy(n.clone().multiplyScalar(fu.n)).add(ua.clone().multiplyScalar(fu.t)).add(va.clone().multiplyScalar(fv.t));
  if (Math.abs(fv.th) > 0 && Math.abs(fu.th) === 0) p.copy(n.clone().multiplyScalar(fv.n)).add(ua.clone().multiplyScalar(fu.t)).add(va.clone().multiplyScalar(fv.t));
  p.add(nrm.clone().multiplyScalar(h));
  return { p, n: nrm };
}

// 平面方向（面坐标 du,dv）→ 3D 方向
export function faceDir(f, du, dv) {
  const F = FACES[f];
  return V(F.u).multiplyScalar(du).add(V(F.v).multiplyScalar(dv)).normalize();
}

const matCache = new Map();
export function sleeveMat(color) {
  const key = 'sleeve' + color;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color), roughness: 0.72, metalness: 0, clearcoat: 0, envMapIntensity: 0.35, sheen: 1, sheenColor: new THREE.Color('#f2f4ff'), sheenRoughness: 0.32 });
  matCache.set(key, m); return m;
}
export function plasticMat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color), roughness: opts.roughness ?? 0.32, metalness: 0,
    clearcoat: opts.clearcoat ?? 0.6, clearcoatRoughness: 0.25, envMapIntensity: opts.env ?? 0.55,
  });
  matCache.set(key, m);
  return m;
}
export function clearMatCache() { matCache.clear(); }

// 折线 → 圆角路径
function roundedPath(points, bend) {
  const cp = new THREE.CurvePath();
  if (points.length === 2) { cp.add(new THREE.LineCurve3(points[0], points[1])); return cp; }
  let prev = points[0].clone();
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1], b = points[i], c = points[i + 1];
    const d1 = b.clone().sub(a), d2 = c.clone().sub(b);
    const r = Math.min(bend, d1.length() / 2, d2.length() / 2);
    const p1 = b.clone().sub(d1.normalize().multiplyScalar(r)), p2 = b.clone().add(d2.normalize().multiplyScalar(r));
    if (prev.distanceTo(p1) > 1e-5) cp.add(new THREE.LineCurve3(prev.clone(), p1));
    cp.add(new THREE.QuadraticBezierCurve3(p1, b.clone(), p2));
    prev = p2;
  }
  cp.add(new THREE.LineCurve3(prev, points[points.length - 1].clone()));
  return cp;
}

// 面坐标折线按长度细分后映射到 3D（跨棱时自动贴着圆角弯过去）
function densify(f, pts, h, step = 6) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [u0, v0] = pts[i], [u1, v1] = pts[i + 1];
    const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.ceil(L / step));
    for (let k = 0; k < n; k++) { const t = k / n; out.push([u0 + (u1 - u0) * t, v0 + (v1 - v0) * t]); }
  }
  out.push(pts[pts.length - 1]);
  return out.map(([u, v]) => faceToWorld(f, u, v, h));
}
const crossesEdge = (pts) => pts.some(([u, v]) => Math.abs(u) > PX * (1 - RC) || Math.abs(v) > PX * (1 - RC));

// 管截面沿盒面法线拉高（参考等角视图里环像有侧壁的扁带/硬币边，正视面径向宽度不变）
let SECTION_K = 1;
const _c = new THREE.Vector3(), _q = new THREE.Vector3(), _N = new THREE.Vector3(), _P = new THREE.Vector3();
function surfNormal(p) { const a = 1 - RC; _c.set(THREE.MathUtils.clamp(p.x, -a, a), THREE.MathUtils.clamp(p.y, -a, a), THREE.MathUtils.clamp(p.z, -a, a)); return _q.copy(p).sub(_c).normalize(); }
function tallen(geo, r, off) {
  const k = SECTION_K; if (k === 1) return geo;
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    _P.fromBufferAttribute(pos, i); _N.fromBufferAttribute(nor, i);
    const nf = surfNormal(off ? _P.clone().add(off) : _P).clone(), d = _N.dot(nf);
    _P.addScaledVector(nf, (k - 1) * r * d); pos.setXYZ(i, _P.x, _P.y, _P.z);
    _N.addScaledVector(nf, -(1 - 1 / k) * d).normalize(); nor.setXYZ(i, _N.x, _N.y, _N.z);
  }
  pos.needsUpdate = true; nor.needsUpdate = true; geo.computeBoundingSphere(); return geo;
}
function capSphere(pos, r, mat) {
  const m = new THREE.Mesh(tallen(new THREE.SphereGeometry(r, 16, 12), r, pos), mat); m.position.copy(pos); return m;
}

// 构建单个零件 → { group, samples:[{p,n}], center }
export function buildPiece(piece, opt = {}) {
  const g = new THREE.Group(); g.name = piece.id;
  const samples = [], pfxSamples = [], pfxTail = []; const stayGroup = new THREE.Group(); stayGroup.name = piece.id + '_stay';
  // 管半径：参考正视面管粗 ≈0.031×面宽（L28 ~15.5px）、L29 ≈0.028（~14px）；离面高度按原 1.2 倍管径固定，不随变细而下沉
  SECTION_K = opt.sectionK ?? 1;
  const tube = (opt.tubeScale || 1) * TUBE, h = TUBE * (opt.liftTube ?? 1.2) * (opt.lift ?? 2.2);
  // 扣子连杆：端点落在本件扣块中心附近的 path 视为“颈”，参考里细长（~6px 粗）
  const clipCs = piece.parts.filter((q) => q.t === 'clip').map((q) => ({ f: q.f, c: q.c }));
  const isNeck = (part) => clipCs.some((q) => q.f === part.f && [part.pts[0], part.pts[part.pts.length - 1]].some((e) => Math.hypot(e[0] - q.c[0], e[1] - q.c[1]) < 4));
  const mat = plasticMat(piece.color);
  const beads = new THREE.Group(); beads.name = piece.id + '_beads'; g.add(beads);
  for (const part of piece.parts) {
    const s0 = samples.length; // v0.9.10 采样点标记来源零件（pt），只给碎块按零件调密度用，不动几何
    const pm = part.color ? plasticMat(part.color, part.t === 'sleeve' ? { roughness: 0.45, clearcoat: 0.2 } : {}) : mat;
    const target = part.stay ? stayGroup : part.t === 'knob' ? beads : g;
    if (part.t === 'ring' || part.t === 'arc') {
      const R = part.r, c = part.c, closed = part.t === 'ring';
      const a0 = closed ? 0 : part.a0, a1 = closed ? 360 : part.a1, N = Math.max(24, Math.round((a1 - a0) / 5));
      const pts = [];
      for (let i = 0; i <= (closed ? N - 1 : N); i++) {
        const a = (a0 + (a1 - a0) * i / N) * Math.PI / 180;
        const w = faceToWorld(part.f, c[0] + R * Math.cos(a), c[1] + (part.ry ?? R) * Math.sin(a), h); // ry：竖向半径（参考 5.2s 黄钩竖长）
        pts.push(w.p); samples.push(w);
      }
      // v0.9.12 只给碎块用：环上靠颈的一小段弧额外采样（pfx.ringArc={a0,a1,n}，度，面内角；标 pt:'ringJ'，放 pfxTail 最后画，不动环本身采样/随机序列）
      const ra = closed && piece.pfx && piece.pfx.ringArc;
      if (ra) for (let i = 0; i < ra.n; i++) { const a = (ra.a0 + (ra.a1 - ra.a0) * (i + 0.5) / ra.n) * Math.PI / 180; const w = faceToWorld(part.f, c[0] + R * Math.cos(a), c[1] + (part.ry ?? R) * Math.sin(a), h); pfxTail.push({ ...w, pt: 'ringJ', po: true }); }
      // v0.9.14 只给碎块用：沿开口弧的内/外“轨”额外采样（pfx.arcRails={dr:[..],step}，面坐标半径偏移；标 pt:'arcR'、po:true，放 pfxTail，不动网格/中心/剔除/点击）
      // v0.9.18 range 也可为多段 [[a,b],[c,d]]；单段 [a,b] 行为不变
      const ar = piece.pfx && piece.pfx.arcRails; // v0.9.15 闭环也可用（闭环不重复首尾点）
      if (ar) for (const dr of ar.dr) { const M = Math.max(4, Math.round((a1 - a0) / (ar.step ?? 5))); for (let i = 0; i <= (closed ? M - 1 : M); i++) { const a = (a0 + (a1 - a0) * (i + (ar.off ?? 0.5) * (dr > 0 ? 1 : 0)) / M) * Math.PI / 180; if (a > a1 * Math.PI / 180) continue; if (ar.range) { const deg = a * 180 / Math.PI, rs = Array.isArray(ar.range[0]) ? ar.range : [ar.range]; if (!rs.some((rg) => deg >= rg[0] && deg <= rg[1])) continue; } const w = faceToWorld(part.f, c[0] + (R + dr) * Math.cos(a), c[1] + ((part.ry ?? R) + dr) * Math.sin(a), h); pfxTail.push({ ...w, pt: 'arcR', po: true }); } }
      const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
      const rt = tube * (part.tubeMul ?? 1); // 单个环/钩可微调管径（参考 5.2s 黄钩略粗）
      const mesh = new THREE.Mesh(tallen(new THREE.TubeGeometry(curve, N * 2, rt, 14, closed), rt), pm);
      target.add(mesh);
      if (!closed) { target.add(capSphere(pts[0], rt, pm)); target.add(capSphere(pts[pts.length - 1], rt, pm)); }
    } else if (part.t === 'path') {
      const thin = part.neck === false ? tube * (part.tubeMul ?? 1) : (part.neck || isNeck(part)) ? tube * (opt.neckR ?? 0.87) : part.thin ? tube * 0.8 : tube * (part.tubeMul ?? 1);
      let curve, pts3;
      if (crossesEdge(part.pts) || !part.bend) {
        const d = densify(part.f, part.pts, h, 5);
        d.forEach((w) => samples.push(w));
        pts3 = d.map((w) => w.p);
        curve = part.bend ? roundedPath(pts3, (part.bend || 8) / PX) : new THREE.CatmullRomCurve3(pts3, false, 'centripetal', 0.1);
        if (pts3.length === 2) curve = new THREE.LineCurve3(pts3[0], pts3[1]);
      } else {
        pts3 = part.pts.map(([u, v]) => faceToWorld(part.f, u, v, h).p);
        curve = roundedPath(pts3, part.bend / PX);
        densify(part.f, part.pts, h, 5).forEach((w) => samples.push(w));
      }
      const segs = Math.max(8, Math.round(curve.getLength() * PX / 3));
      target.add(new THREE.Mesh(tallen(new THREE.TubeGeometry(curve, segs, thin, 12, false), thin), pm));
      target.add(capSphere(pts3[0], thin, pm)); target.add(capSphere(pts3[pts3.length - 1], thin, pm));
      // v0.9.17 只给碎块用：沿折管两侧“轨”额外采样（pfx.pathRails={dr:[..],step}，面坐标垂直偏移；标 pt:'pathR'、po:true，放 pfxTail，不动网格/中心/剔除/点击）
      const prr = piece.pfx && piece.pfx.pathRails;
      if (prr) { const step = prr.step ?? 5; let total = 0; for (let s = 0; s < part.pts.length - 1; s++) total += Math.hypot(part.pts[s + 1][0] - part.pts[s][0], part.pts[s + 1][1] - part.pts[s][1]); const t0 = prr.tmin ?? 0, t1 = prr.tmax ?? 1; let acc = 0; for (let s = 0; s < part.pts.length - 1; s++) { const [u0, v0] = part.pts[s], [u1, v1] = part.pts[s + 1]; const L = Math.hypot(u1 - u0, v1 - v0) || 1, nx = -(v1 - v0) / L, ny = (u1 - u0) / L, M = Math.max(2, Math.round(L / step)); for (const dr of prr.dr) { for (let i = 0; i <= M; i++) { if (s > 0 && i === 0) continue; const t = i / M; if ((acc + t * L) / (total || 1) < t0 || (acc + t * L) / (total || 1) > t1) continue; const w = faceToWorld(part.f, u0 + (u1 - u0) * t + nx * dr, v0 + (v1 - v0) * t + ny * dr, h); pfxTail.push({ ...w, pt: 'pathR', po: true }); } } acc += L; } }

    } else if (part.t === 'clip' || part.t === 'sleeve') {
      const w = faceToWorld(part.f, part.c[0], part.c[1], h);
      const isS = part.t === 'sleeve';
      const L = (part.len || (isS ? 30 : 20)) / PX, W = (part.w || (isS ? 27 : 25)) / PX;
      // 参考里夹块/套管是套在管子上的短圆柱（圆角、有高光），轴向沿 ang（面内角度）
      const F = FACES[part.f], a = (part.ang || 0) * Math.PI / 180;
      const xd = faceDir(part.f, Math.cos(a), Math.sin(a)), zd = w.n.clone(), yd = zd.clone().cross(xd).normalize();
      let m;
      if (isS) {
        // 参考灰套管 ~36×33px：深灰哑光倒角短圆筒；高光沿两侧纵向（掠射角 sheen），不是两端亮圈
        const R = W / 2, c = Math.min(R, L / 2) * 0.16;
        const base = new THREE.Color(part.color || piece.color);
        const sm = sleeveMat('#' + base.clone().multiplyScalar(0.86).getHexString());
        const body = [[0, -L / 2], [R - c, -L / 2], [R, -L / 2 + c], [R, L / 2 - c], [R - c, L / 2], [0, L / 2]].map(([x, y]) => new THREE.Vector2(x, y));
        m = new THREE.Mesh(new THREE.LatheGeometry(body, 32), sm);
        m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(yd.clone().negate(), xd, zd));
        m.userData.sleeveBody = true;
        // 倒角处细浅色边（参考套管轮廓一圈浅边）
        const edge = sleeveMat('#' + base.clone().lerp(new THREE.Color('#ffffff'), 0.35).getHexString());
        for (const sg of [-1, 1]) {
          const y1 = sg * (L / 2 - c), y2 = sg * (L / 2 - c * 0.35);
          const ring = new THREE.Mesh(new THREE.LatheGeometry([[R * 1.004, y1], [R - c * 0.55, y2]].map(([x, y]) => new THREE.Vector2(x, y)), 32), edge);
          ring.material.side = THREE.DoubleSide;
          ring.quaternion.copy(m.quaternion); ring.position.copy(w.p); ring.userData.sleeve = true; target.add(ring);
        }
      } else {
        // 参考扣子：近方形块（沿被扣环切向 ~22px × 沿颈 ~18px × 厚 ~1.3 管径），压在被扣环上与环重叠
        // 参考 0.5s 绿/蓝扣：块更“嵌”在环上——参考块近立方、侧面深：厚 2.8 管径居中 → 顶 h+1.4t（高于环顶 1.2t，不被环穿透）；blockD 可单独给（红杆套箍）
        const bl = (part.blockLen ?? 26) / PX, bw = (part.blockW ?? 21) / PX, bd = Math.max(part.blockD ? part.blockD / PX : tube * 2.8, tube * 2 * (SECTION_K + 0.12)); // 块顶始终高于环顶（环顶 = h + k·管径）
        let bg;
        if ((part.shape ?? 'sleeve') === 'box') bg = new RoundedBoxGeometry(bl, bw, bd, 3, Math.min(bl, bw, bd) * (part.round ?? 0.16));
        else {
          // v0.9 参考扣子＝包住被扣环管子的短圆套（轴沿被扣环切向，截面椭圆、两端小倒角），不是立在管上的方块
          const np = piece.parts.find((q) => q.t === 'path' && q.f === part.f && q.pts.length > 1 && [q.pts[0], q.pts[q.pts.length - 1]].some((e) => Math.hypot(e[0] - part.c[0], e[1] - part.c[1]) < 3));
          let neckAlongX = true;
          if (np) { const P = np.pts, atEnd = Math.hypot(P[P.length - 1][0] - part.c[0], P[P.length - 1][1] - part.c[1]) < 3, e = atEnd ? P[P.length - 1] : P[0], q0 = atEnd ? P[P.length - 2] : P[1];
            const dx = e[0] - q0[0], dy = e[1] - q0[1], dl = Math.hypot(dx, dy) || 1, aa = part.ang * Math.PI / 180; neckAlongX = Math.abs((dx * Math.cos(aa) + dy * Math.sin(aa)) / dl) > 0.7; }
          // v0.9b 参考扣子＝直的圆角长方块（宿主管穿过块中），长轴沿局部切向，不随环弯；小倒角、端面平
          const sx = part.blockLen != null ? bl : (neckAlongX ? 21 : 26) / PX, sy = part.blockW != null ? bw : (neckAlongX ? 26 : 21) / PX;
          bg = new RoundedBoxGeometry(sx, sy, bd, 4, Math.min(sx, sy, bd) * (part.round ?? 0.17));
        }
        // 参考扣块侧面明显更暗（顶面亮、四周侧面深一档）：按局部法线 z 做顶点色，只作用于扣块本身
        { const nn = bg.attributes.normal, col = new Float32Array(nn.count * 3), sd = part.sideShade ?? 0.72;
          for (let i = 0; i < nn.count; i++) { const k = Math.min(1, Math.max(0, (nn.getZ(i) - 0.25) / 0.55)), c = sd + ((part.topShade ?? 1) - sd) * k; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c; }
          bg.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
        const bm = pm.clone(); bm.vertexColors = true;
        m = new THREE.Mesh(bg, bm);
        m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xd, zd.clone().cross(xd).normalize(), zd));
      }
      m.userData.sleeve = isS; if (!isS) m.userData.clipOf = piece.id; // 调试：扣子投影定位
      for (const sgn of []) { const cap = new THREE.Mesh(new THREE.TorusGeometry(W / 2 - W * 0.06, W * 0.06, 8, 24), pm); cap.quaternion.copy(m.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)); cap.position.copy(w.p).add(xd.clone().multiplyScalar(sgn * L / 2)); target.add(cap); if (isS) cap.userData.sleeve = true; }
      m.position.copy(w.p);
      if (part.off && !isS) m.position.copy(faceToWorld(part.f, part.c[0] + part.off[0], part.c[1] + part.off[1], h).p); // v0.9 只挪块（沿宿主），颈端 part.c 不动
      if (!isS) m.position.addScaledVector(zd, -(part.sink ?? 0) * tube);
      if (isS) { m.userData.slide = (part.slide || 0) / PX; }
      target.add(m); samples.push(w);
      // v0.9.11 只给碎块用的额外采样点：铺在扣块顶面（不进 samples，不影响中心/剔除/几何），只有设了 pfx.clipGrid 的件有
      const cg = !isS && piece.pfx && piece.pfx.clipGrid;
      if (cg) { m.updateMatrix(); m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox;
        for (let i = 0; i < cg[0]; i++) for (let j = 0; j < cg[1]; j++) { const lp = new THREE.Vector3(bb.min.x + (bb.max.x - bb.min.x) * (i + 0.5) / cg[0], bb.min.y + (bb.max.y - bb.min.y) * (j + 0.5) / cg[1], bb.max.z).applyMatrix4(m.matrix); pfxSamples.push({ ...w, p: lp, n: w.n.clone(), pt: 'clip', po: true }); } }
      void F;
    } else if (part.t === 'knob') {
      const r = (part.r || 20.5) / PX;
      // 参考 0.5s 绿环 / 5.2s 红环：珠子偏向环外侧；黄销短，根部有浅黄垫片
      const host = piece.parts.find((q) => (q.t === 'ring' || q.t === 'arc') && q.f === part.f);
      let kc = part.c;
      if (host) { const dx = part.c[0] - host.c[0], dy = part.c[1] - host.c[1], dl = Math.hypot(dx, dy) || 1, o = part.out ?? 6; kc = [part.c[0] + dx / dl * o, part.c[1] + dy / dl * o]; }
      const w = faceToWorld(part.f, kc[0], kc[1], tube * 2.0 + r * 0.6);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), plasticMat(part.color || piece.color, { roughness: 0.42, clearcoat: 0.3 }));
      ball.position.copy(w.p); target.add(ball);
      const pd = part.pinDir || [0.5, -0.8];
      const dir = faceDir(part.f, pd[0], pd[1]).multiplyScalar(0.75).add(w.n.clone().multiplyScalar(0.6)).normalize();
      const pinMat = plasticMat(COLORS_PIN, { roughness: 0.3 });
      const washer = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.42, r * 0.42, r * 0.12, 20), plasticMat('#ffe7a0', { roughness: 0.35 }));
      washer.position.copy(w.p.clone().add(dir.clone().multiplyScalar(r * 0.96)));
      washer.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); target.add(washer);
      const L = r * 0.42, base = w.p.clone().add(dir.clone().multiplyScalar(r * 0.98));
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.15, r * 0.15, L, 10), pinMat);
      cyl.position.copy(base.clone().add(dir.clone().multiplyScalar(L / 2)));
      cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      target.add(cyl);
      target.add(capSphere(base.clone().add(dir.clone().multiplyScalar(L)), r * 0.27, pinMat));
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; samples.push(faceToWorld(part.f, part.c[0] + Math.cos(a) * 14, part.c[1] + Math.sin(a) * 14, h)); }
    } else if (part.t === 'peg') {
      const w = faceToWorld(part.f, part.c[0], part.c[1], 0);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(tube * 0.95, tube * 0.95, h * 2.2, 14), pm);
      cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), w.n);
      cyl.position.copy(w.p.clone().add(w.n.clone().multiplyScalar(h * 0.4)));
      target.add(cyl); samples.push(w);
      // 孔：深色方块贴片（留在立方体上，不随零件拔出）
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(tube * 3.2, tube * 3.2), new THREE.MeshBasicMaterial({ color: 0x6f6a72, transparent: true, opacity: 0.55, depthWrite: false }));
      hole.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), w.n);
      hole.position.copy(w.p.clone().add(w.n.clone().multiplyScalar(0.002)));
      hole.userData.hole = true; stayGroup.add(hole);
    }
    const ptag = part.t === 'path' && part.neck !== false && (part.neck || isNeck(part)) ? 'neck' : part.t; for (let i = s0; i < samples.length; i++) samples[i].pt = ptag;
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  stayGroup.traverse((o) => { if (o.isMesh && !o.userData.hole) { o.castShadow = true; o.receiveShadow = true; } });
  const center = new THREE.Vector3(); samples.forEach((s) => center.add(s.p)); center.multiplyScalar(1 / Math.max(1, samples.length));
  const mainFace = piece.parts[0].f;
  return { group: g, stay: stayGroup, beads: beads.children.length ? beads : null, samples, pfxSamples: pfxSamples.concat(pfxTail), center, face: mainFace };
}
const COLORS_PIN = '#ffc72e';

// 环/钩类零件：点按后绕自身圆心在面内旋转（参考 1.0s 红钩、1.4s/2.7s 绿环、5.9s 红环）
export function spinInfo(piece) {
  if (piece.spin === false) return null;
  const sp = piece.spin || {};
  const ra = piece.parts.find((p) => p.t === 'ring' || p.t === 'arc');
  if (!ra && !sp.c) return null;
  if (!sp.c && piece.pull && Array.isArray(piece.pull.dir)) return null;
  const f = sp.f || ra.f, c = sp.c || ra.c;
  const w = faceToWorld(f, c[0], c[1], 0);
  return { P: w.p, n: w.n.clone().normalize(), deg: sp.deg ?? 62, nudge: sp.nudge ?? 32, dir: sp.dir ?? 1 };
}
export function pullVector(piece) {
  const pull = piece.pull || {};
  const f = piece.parts[0].f;
  const dist = (pull.dist ?? 46) / PX;
  if (Array.isArray(pull.dir)) return faceDir(f, pull.dir[0], pull.dir[1]).multiplyScalar(dist);
  return V(FACES[f].n).multiplyScalar(dist);
}
