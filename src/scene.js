// three.js 场景：圆角立方体、灯光、阴影、相机、视角（面）旋转
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildPiece, RC, clearMatCache, FACES } from './geom.js';

export const DW = 720, DH = 1280;
const FACE_Q = {
  F: new THREE.Quaternion(),
  R: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2),
  L: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2),
  B: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI),
  T: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().set(0, 0, -1, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1)),
  D: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2),
};

export function viewQuat(view) {
  const [rx, ry, rz, face] = view;
  const d = Math.PI / 180;
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx * d, ry * d, rz * d, 'XYZ'));
  return tilt.multiply(FACE_Q[face || 'F'].clone());
}

export class CubeScene {
  constructor(S) {
    this.S = S;
    this.canvas = document.createElement('canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.env;
    this.camera = new THREE.PerspectiveCamera(31.5, DW / DH, 0.1, 100);
    this.root = new THREE.Group(); this.scene.add(this.root);       // 位置/缩放（入场）
    this.cube = new THREE.Group(); this.root.add(this.cube);        // 旋转
    this.hemi = new THREE.AmbientLight(0xffffff, 2.07); this.scene.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xffffff, 1.6);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    const sc = this.key.shadow.camera; sc.left = -2; sc.right = 2; sc.top = 2; sc.bottom = -2; sc.near = 0.5; sc.far = 20;
    this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.01; this.key.shadow.radius = 6;
    this.scene.add(this.key); this.scene.add(this.key.target);
    this.fill = new THREE.DirectionalLight(0xffffff, 0.35); this.scene.add(this.fill); this.scene.add(this.fill.target);
    this.pieces = new Map();
    this.applyLook(S);
  }
  applyLook(S) {
    this.S = S;
    const d = Math.PI / 180;
    const el = (S.lightElev ?? 30) * d, az = (S.lightAzim ?? -35) * d;
    this.key.position.set(Math.sin(az) * Math.cos(el) * 8, Math.sin(el) * 8, Math.cos(az) * Math.cos(el) * 8);
    this.key.intensity = (S.lightKey ?? 0.48) * Math.PI;
    this.hemi.intensity = (S.lightAmbient ?? 0.66) * Math.PI;
    this.fill.position.set(4, -1, 6); this.fill.intensity = (S.lightFill ?? 0) * Math.PI;
    this.key.shadow.radius = S.shadowSoft ?? 3;
    this.camera.fov = S.camFov ?? 31.5;
    this.camera.position.set(0, 0, S.camDist ?? 10);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
    if (this.cubeMesh) {
      this.cubeMesh.material.color.set(S.cubeColor || '#ffefdf');
      this.cubeMesh.material.roughness = S.cubeRoughness ?? 0.92; this.cubeMesh.material.envMapIntensity = S.cubeEnv ?? 0;
    }
    this.scene.environment = S.envReflect === false ? null : this.env;
  }
  setSize(w, h) {
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  buildLevel(level, S) {
    clearMatCache();
    while (this.cube.children.length) this.cube.remove(this.cube.children[0]);
    const geo = new RoundedBoxGeometry(2, 2, 2, 8, RC);
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(S.cubeColor || '#ffefdf'), roughness: S.cubeRoughness ?? 0.92, metalness: 0, envMapIntensity: S.cubeEnv ?? 0.0 });
    this.cubeMesh = new THREE.Mesh(geo, mat); this.cubeMesh.receiveShadow = true; this.cubeMesh.castShadow = false; this.cubeMesh.name = 'Cube';
    this.cube.add(this.cubeMesh);
    this.pieces.clear();
    for (const p of level.pieces) {
      const b = buildPiece(p, { tubeScale: (S.tubeScale || 1) * (level.tubeMul ?? 1), lift: S.pieceLift ?? 2.2, neckR: S.neckR, sectionK: (S.sectionK ?? 1) * (level.sectionK ?? 1) });
      this.cube.add(b.group); this.cube.add(b.stay);
      this.pieces.set(p.id, b);
    }
  }
  setCubeQuat(q) { this.cube.quaternion.copy(q); this.root.updateMatrixWorld(true); }
  // 立方体在画面里的位置（设计坐标 px）和整体缩放
  layout(S, introScale = 1, vo = null) {
    const cx = (S.cubeX ?? 346) + (vo ? vo.x : 0), cy = (S.cubeY ?? 630) + (vo ? vo.y : 0);
    // 每视角透视（可选）：只有设置了 fov/dist 的视角（或正在与之插值）才改镜头；其余保持全局 camFov/camDist 原样
    const gf = S.camFov ?? 31.5, gd = S.camDist ?? 10;
    let pk = 1;
    if (vo && vo.persp) {
      if (this.camera.fov !== vo.fov || this.camera.position.z !== vo.dist) { this.camera.fov = vo.fov; this.camera.position.set(0, 0, vo.dist); this.camera.lookAt(0, 0, 0); this.camera.updateProjectionMatrix(); }
      pk = (gd * Math.tan(gf * Math.PI / 360)) / (vo.dist * Math.tan(vo.fov * Math.PI / 360)); // z=0 处画面尺寸不变，s 仍是相对尺寸
    } else if (this.camera.fov !== gf || this.camera.position.z !== gd) { this.camera.fov = gf; this.camera.position.set(0, 0, gd); this.camera.lookAt(0, 0, 0); this.camera.updateProjectionMatrix(); }
    // 把屏幕坐标换成 z=0 平面上的世界坐标
    const dist = this.camera.position.z, hh = Math.tan(this.camera.fov * Math.PI / 360) * dist, hw = hh * this.camera.aspect;
    this.root.position.set((cx / DW * 2 - 1) * hw, -(cy / DH * 2 - 1) * hh, 0);
    const s = (S.cubeScale ?? 1) * introScale * (vo ? vo.s : 1) / pk;
    this.root.scale.setScalar(Math.max(0.0001, s));
    if (vo && vo.light) {
      // 每个视角自己的灯光（参考里 3/4 视角前面偏暗、右侧面更暗；正视面最亮）
      // light = [主光(投影)仰角, 方位, 环境光, 主光强度, 补光(无投影)仰角, 方位, 补光强度]
      const [el, az, A, Kk, el2, az2, K2] = vo.light, d = Math.PI / 180;
      const dir = (e, a) => new THREE.Vector3(Math.sin(a * d) * Math.cos(e * d), Math.sin(e * d), Math.cos(a * d) * Math.cos(e * d)).multiplyScalar(8);
      this.key.position.copy(dir(el, az)).add(this.root.position);
      this.fill.position.copy(dir(el2 ?? -8, az2 ?? 34)).add(this.root.position); this.fill.target.position.copy(this.root.position); this.fill.target.updateMatrixWorld();
      this.hemi.intensity = A * Math.PI; this.key.intensity = Kk * Math.PI; this.fill.intensity = (K2 || 0) * Math.PI;
    }
    this.key.target.position.copy(this.root.position);
    this.root.updateMatrixWorld(true);
  }
  project(v, out) {
    const p = v.clone().applyMatrix4(this.cube.matrixWorld).project(this.camera);
    out = out || {}; out.x = (p.x + 1) / 2 * DW; out.y = (1 - p.y) / 2 * DH; out.z = p.z; return out;
  }
  // 背向镜头的面上、离正面边缘较远的零件直接隐藏（参考 R 视角时 F 面紫环/红钩、T 面蓝环都看不到，只有贴着边的绿钩露头）
  culled(id, S) {
    const b = this.pieces.get(id); if (!b || !b.samples.length || S.edgeCull === false || this.cullDepth == null) return false;
    const q = this.cube.quaternion, cam = new THREE.Vector3(0, 0, 1);
    let best = null, bd = -2;
    for (const k of Object.keys(FACES)) { const n = new THREE.Vector3(...FACES[k].n); const d = n.clone().applyQuaternion(q).dot(cam); if (d > bd) { bd = d; best = n; } }
    const f0 = b.samples[0].face; const fn = f0 && FACES[f0] ? new THREE.Vector3(...FACES[f0].n) : b.samples[0].n.clone();
    if (fn.clone().applyQuaternion(q).dot(cam) > (S.cullFacing ?? 0.05)) return false;
    let md = 9; for (const sm of b.samples) md = Math.min(md, 1 - sm.p.dot(best));
    return md > this.cullDepth;
  }
  facing(sample) {
    const wp = sample.p.clone().applyMatrix4(this.cube.matrixWorld);
    const wn = sample.n.clone().transformDirection(this.cube.matrixWorld);
    return wn.dot(this.camera.position.clone().sub(wp)) > 0.02;
  }
  setOutline(id, k, color) {
    const b = this.pieces.get(id); if (!b) return;
    if (!b.outline) {
      if (k <= 0) return;
      const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, transparent: true, depthWrite: false });
      mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(normal) * 0.0085;'); };
      b.outline = [];
      const ms = []; b.group.traverse((m) => { if (m.isMesh) ms.push(m); }); ms.forEach((m) => { if (m.isMesh && m.geometry && (m.geometry.type === 'TubeGeometry' || m.geometry.type === 'SphereGeometry' || m.geometry.type === 'CylinderGeometry')) { const o = new THREE.Mesh(m.geometry, mat); o.position.copy(m.position); o.quaternion.copy(m.quaternion); o.scale.copy(m.scale); o.renderOrder = -1; o.userData.outline = true; m.parent.add(o); b.outline.push(o); } });
      b.outlineMat = mat;
    }
    b.outlineMat.color.set(color); b.outlineMat.opacity = Math.min(1, k) * 0.95;
    for (const o of b.outline) o.visible = k > 0.01;
  }
  render() {
    this.scene.updateMatrixWorld(true);
    this.renderer.render(this.scene, this.camera);
  }
}
