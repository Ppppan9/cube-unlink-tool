import { h5DeviceSelectOptions } from './h5/index.js';
import { LEVEL_LIST } from './levels.js';

export const APP = 'cube-unlink-tool';
export const APP_ZH = '3D解环立方体';
export const APP_VERSION = '0.1.0';
export const SETTINGS_VERSION = 2;
export const STORAGE_KEY = 'cube-unlink-tool-settings';

export function defaults() {
  return {
    // 关卡与玩法
    levelId: 'L28', levelLabel: '', autoNextLevel: true, hammerCount: 3, hammerBadge: 'play', hardBanner: true, seed: 28,
    praise: true, praiseMode: 'script', praiseEvery: 2, praiseWords: 'Great!,Great!,Excellent!', customLevel: null,
    canvasW: 1080, canvasH: 1920,
    // 立方体与镜头
    cubeX: 346, cubeY: 630, cubeScale: 1.03, camFov: 31.5, camDist: 10, cubeColor: '#ffefdf', cubeRoughness: 0.92, cubeEnv: 0, tubeScale: 1.03, sectionK: 1.6, pieceLift: 2.2, viewDur: 0.28, viewEase: 'outQuad', dragRotateSpeed: 0.4, hitTol: 26,
    // 灯光与阴影
    viewLight: true, lightKey: 0.48, lightAmbient: 0.66, lightFill: 0, lightElev: 30, lightAzim: -35, shadowSoft: 3, envReflect: true,
    dropShadow: true, dropShadowOpacity: 0.22, dropShadowX: 10, dropShadowY: 255,
    // 背景
    backgroundImage: '', bgX: 0, bgY: 0, bgScale: 100,
    // 动画与特效
    intro: true, introDuration: 0.16, introFrom: 0.45, introStagger: 0.14, pullDur: 0.3, nudgeDur: 0.24, selectOutline: true, outlineColor: '#9ff5e4', blockedShake: 8,
    particles: true, particleDensity: 1.6, particleSize: 10.5, particleSpeed: 35, particleLife: 0.76, particleGravity: 760, particleAway: 90, particleDrag: 0.45, particleOut: 65, particleGravSpread: 0.6, particleWhite: 0.12, particleSpin: 0.8,
    praiseSize: 31, praiseLife: 1.42, praiseLifeExcellent: 1.65, praiseOffsetX: 0, praiseOffsetY: -34, praiseColor_Good: '#50b747', praiseColor_Great: '#2f94cf', praiseColor_Excellent: '#925cd9',
    dimOpacity: 0.72, dimColor: '#3c4a44', bannerDelay: 0.17, bannerDur: 1.467, winHold: 1.0, outroDur: 0.38, outroWobble: 26, outroPeak: 1.22, introDelay: 0.05, hammerHitAt: 0.16,
    // 界面
    showHud: true, showBoosters: true, titleSize: 34, toastText: 'Pick a piece to shatter', bannerText: 'Hard Level',
    // 音效
    sfxMute: false, sfxVolume: 0.7,
    // 手指 / 自动通关
    tapHold: 0.16, swipeLead: 0.04, swipeLen: 120, swipeStartX: 240, swipeStartY: 150, autoMode: 'script', autoSpeed: 1, moveMin: 300, moveMax: 520, delayMin: 150, delayMax: 380, thinkChance: 0.1, thinkMax: 700, jitter: 4,
    autoSwipe: true, autoUseHammer: true,
    handShow: true, manualHand: false, handImage: 'default', handSize: 0.32, handAnchorX: 0.2204, handAnchorY: 0.0367, handRotation: 0, handFlip: false,
    pressDepth: 0.08, pressEnabled: true, tapRipple: true, hideCursor: true,
    // 录制
    recFps: 30, recFormat: 'auto', recBitrate: 10, autoRec: false, autoStop: true, tailSec: 1.2,
    // AE
    aeWithRec: true, aeFps: 30, aeCubeRes: 0.5, aeSize: 'canvas', aeSampling: 'reduce', aeNames: 'zh', aeAudio: 'both', aeSaveAep: true,
    // 3D
    export3dFps: 30, export3dHand: true,
    // H5
    h5Format: 'applovin,facebook,google,mintegral,moloco,tiktok,unity,generic', h5Orientation: 1, h5Device: 'adaptive', h5DeviceW: 390, h5DeviceH: 844,
    h5CtaText: '立即下载', h5StoreUrl: 'https://play.google.com/store/apps/details?id=com.example.cubeunlink', h5GameName: '3D解环立方体', h5Icon: '', h5MaxMb: 5, h5AutoPlay: false,
    // 结束页
    endCard: false, endCardHand: false, endDelay: 600, endTitle: 'Unlink Cube 3D', endCta: 'PLAY',
  };
}

const OLD_DEFAULTS = {dimOpacity: 0.62, dimColor: '#3e4a4f', particleDensity: 2, particleOut: [55, 35], particleSpeed: 60, particleGravSpread: 0.9, swipeLead: 0.15, pullDur: 0.24, lightKey: 1.6, lightAmbient: 1.0, lightFill: 0.35, lightElev: 52, lightAzim: -32, shadowSoft: 6, cubeColor: '#fff0e0', cubeRoughness: 0.85, cubeX: 355, cubeY: 632, cubeScale: 1, tubeScale: [1, 1.2], particleSize: [7, 9.5, 8], particleSpeed: [70, 45, 95], particleLife: [0.7, 0.74], particleGravity: [90, 720], praiseLife: [1.35, 1.7], bannerDur: [1.6, 1.2, 1.25], bannerDelay: 0.3, introDuration: 0.22, introFrom: 0.5, viewDur: [0.62, 0.32], winHold: [0.9, 1.15, 1.03], outroDur: 0.35, outroWobble: 12, tapRipple: false };
export function migrate(raw, ver) {
  const D = defaults();
  const s = raw && typeof raw === 'object' ? { ...raw } : {};
  for (const k of Object.keys(D)) {
    if (typeof s[k] === 'undefined') s[k] = D[k];
    else if (Object.prototype.hasOwnProperty.call(OLD_DEFAULTS, k) && [].concat(OLD_DEFAULTS[k]).includes(s[k])) s[k] = D[k];
  }
  if (s.h5Format === 'tiktok,google,mintegral,generic') s.h5Format = D.h5Format;
  void ver;
  return s;
}
export function loadSettings() {
  try { const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); return migrate(raw && raw.settings ? raw.settings : raw, raw && raw.version); } catch { return defaults(); }
}
export function saveSettings(S) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SETTINGS_VERSION, settings: S })); }
  catch (e) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SETTINGS_VERSION, settings: { ...S, backgroundImage: '', handImage: 'default' } })); } catch { /* ignore */ } }
}
export function exportJSON(S) { return { app: APP, version: APP_VERSION, settingsVersion: SETTINGS_VERSION, settings: S }; }

// ---------- 面板 SCHEMA ----------
const R = (k, label, min, max, step, extra = {}) => ({ k, label, type: 'range', min, max, step, ...extra });
const B = (k, label, extra = {}) => ({ k, label, type: 'bool', ...extra });
const SEL = (k, label, opts, extra = {}) => ({ k, label, type: 'select', opts, ...extra });
const TX = (k, label, extra = {}) => ({ k, label, type: 'text', ...extra });
const C = (k, label, extra = {}) => ({ k, label, type: 'color', ...extra });
const BTN = (k, label, extra = {}) => ({ k, label, type: 'button', ...extra });
const FILE = (k, label, extra = {}) => ({ k, label, type: 'file', ...extra });
const adv = { adv: true };

export function schema() {
  return [
    { group: '关卡与玩法', open: true, items: [
      SEL('levelId', '关卡', [...LEVEL_LIST, ['custom', '自定义关卡（导入 JSON）']]),
      TX('levelLabel', '关卡标题（留空=Level 28/29）'),
      B('autoNextLevel', '过关后进入下一关（28→29）'),
      R('hammerCount', '锤子次数', 0, 9, 1),
      SEL('hammerBadge', '锤子角标（未使用前）', [['play', '紫色 ▶（参考视频）'], ['count', '红色数字']]),
      B('hardBanner', 'Hard Level 横幅（L29）'),
      B('praise', '显示夸奖字'),
      SEL('praiseMode', '夸奖规则', [['script', '按参考视频顺序（脚本步）'], ['auto', '每 N 次消除轮换']]),
      R('praiseEvery', '每 N 次消除夸奖一次', 1, 5, 1, adv),
      TX('praiseWords', '夸奖词轮换（逗号分隔）', adv),
      BTN('_levelExport', '⬇ 导出关卡 JSON'), BTN('_levelImport', '⬆ 导入关卡 JSON'),
      R('seed', '随机种子', 1, 99999, 1, adv),
      SEL('_canvas', '画布尺寸', [['1080x1920', '1080×1920'], ['720x1280', '720×1280']], adv),
    ] },
    { group: '立方体与镜头', open: false, items: [
      R('cubeX', '立方体 X(px)', 200, 520, 1), R('cubeY', '立方体 Y(px)', 400, 900, 1), R('cubeScale', '立方体缩放', 0.5, 1.5, 0.01),
      C('cubeColor', '立方体颜色'), R('tubeScale', '管子粗细', 0.6, 1.6, 0.01), R('sectionK', '管截面高度(沿法线)', 1, 2.5, 0.05, adv), R('pieceLift', '零件离面高度(×管径)', 0.8, 3, 0.05, adv), R('viewDur', '转面时长(s)', 0.2, 1.5, 0.01), SEL('viewEase', '转面缓动', [['outQuad', '先快后慢(参考)'], ['outCubic', '更快收尾'], ['inOut', '两头慢'], ['linear', '匀速']], { adv: true }),
      R('camFov', '镜头视角(°)', 15, 60, 0.5, adv), R('camDist', '镜头距离', 6, 20, 0.1, adv), R('cubeRoughness', '立方体粗糙度', 0, 1, 0.01, adv),
      R('dragRotateSpeed', '拖动旋转灵敏度', 0.1, 1.5, 0.01, adv), R('hitTol', '点击判定半径(px)', 8, 60, 1, adv),
    ] },
    { group: '灯光与阴影', open: false, items: [
      B('viewLight', '按视角用关卡自带灯光（3/4 视角更暗）', adv), R('lightKey', '主光强度', 0, 2, 0.01), R('lightAmbient', '环境光强度', 0, 2, 0.01), B('dropShadow', '立方体投影'),
      R('lightFill', '补光强度', 0, 2, 0.01, adv), R('lightElev', '主光仰角(°)', 5, 90, 1, adv), R('lightAzim', '主光方位(°)', -180, 180, 1, adv),
      R('shadowSoft', '零件阴影柔和', 0, 20, 0.5, adv), R('cubeEnv', '立方体反光', 0, 1, 0.01, adv), B('envReflect', '塑料反光(环境贴图)', adv),
      R('dropShadowOpacity', '投影浓度', 0, 1, 0.01, adv), R('dropShadowX', '投影 X', -200, 200, 1, adv), R('dropShadowY', '投影 Y', 0, 500, 1, adv),
    ] },
    { group: '背景', open: false, items: [
      FILE('backgroundImage', '上传背景图片（不上传=按关卡：L28 蓝 / L29 桃色）'), BTN('_bgClear', '清除背景'),
      R('bgX', '背景 X', -1000, 1000, 1), R('bgY', '背景 Y', -1000, 1000, 1), R('bgScale', '背景缩放(%)', 20, 400, 1),
    ] },
    { group: '动画与特效', open: false, items: [
      B('intro', '开场弹出'), R('pullDur', '拔出时长(s)', 0.05, 1, 0.01), R('nudgeDur', '卡住转动时长(s)', 0.05, 1, 0.01, { adv: true }), B('selectOutline', '点中描边'), { k: 'outlineColor', label: '描边颜色', type: 'color', adv: true }, B('particles', '碎裂方块粒子'),
      R('particleDensity', '粒子密度', 1, 10, 1), R('particleSize', '粒子大小(px)', 2, 16, 0.5), R('praiseSize', '夸奖字号', 16, 60, 1),
      R('introDuration', '开场时长(s)', 0.05, 1.5, 0.01, adv), R('introFrom', '开场起始缩放', 0.1, 1, 0.01, adv), R('introStagger', '零件弹出错开(s)', 0, 0.6, 0.01, adv),
      R('blockedShake', '卡住抖动(px)', 0, 30, 1, adv), R('particleSpeed', '粒子速度', 0, 300, 1, adv), R('particleLife', '粒子寿命(s)', 0.2, 2, 0.01, adv),
      R('particleDrag', '粒子阻尼(每秒保留)', 0.05, 1, 0.01, adv), R('particleOut', '粒子外扩速度', 0, 300, 1, adv), R('particleGravity', '粒子重力', -400, 1500, 1, adv), R('particleWhite', '白色粒子比例', 0, 1, 0.01, adv), R('particleSpin', '粒子旋转幅度', 0, 3.2, 0.01, adv),
      R('praiseLife', '夸奖停留(s)', 0.3, 3, 0.01, adv), R('praiseLifeExcellent', 'Excellent 停留(s)', 0.3, 3, 0.01, adv), R('praiseOffsetX', '夸奖偏移 X', -200, 200, 1, adv), R('praiseOffsetY', '夸奖偏移 Y', -200, 200, 1, adv),
      C('praiseColor_Good', 'Good! 颜色', adv), C('praiseColor_Great', 'Great! 颜色', adv), C('praiseColor_Excellent', 'Excellent! 颜色', adv),
      R('dimOpacity', '锤子模式背景压暗', 0, 1, 0.01, adv), C('dimColor', '压暗颜色', adv), R('bannerDelay', 'Hard Level 横幅延迟(s)', 0, 2, 0.05, adv), R('bannerDur', 'Hard Level 横幅时长(s)', 0.3, 4, 0.05, adv),
      R('winHold', '过关停留(s)', 0, 3, 0.05, adv), R('hammerHitAt', '锤子落下时刻(s)', 0, 0.6, 0.01, adv),
    ] },
    { group: '界面', open: false, items: [
      B('showHud', '显示顶部按钮/标题'), B('showBoosters', '显示道具卡（火箭/锤子）'),
      R('titleSize', '标题字号', 16, 60, 1, adv), TX('toastText', '锤子提示文字', adv), TX('bannerText', '横幅文字', adv),
    ] },
    { group: '音效', open: false, items: [B('sfxMute', '静音'), R('sfxVolume', '总音量', 0, 1.5, 0.01)] },
    { group: '手指 / 自动通关', open: true, items: [
      SEL('autoMode', '自动通关路线', [['script', '按参考视频操作顺序（含锤子）'], ['solver', '通用求解（只拔能拔的）']]),
      R('autoSpeed', '整体速度倍率', 0.25, 6, 0.05),
      R('tapHold', '脚本点按停留(s)', 0.05, 0.6, 0.01, { adv: true }), R('swipeLead', '划动先于转面(s)', 0, 0.5, 0.01, { adv: true }), R('swipeLen', '划动距离(px)', 20, 400, 1, { adv: true }), R('moveMin', '移动耗时最小(ms)', 50, 2000, 10), R('moveMax', '移动耗时最大(ms)', 50, 3000, 10),
      R('delayMin', '点击间隔最小(ms)', 0, 2000, 10), R('delayMax', '点击间隔最大(ms)', 0, 4000, 10),
      R('thinkChance', '“思考停顿”概率', 0, 0.6, 0.01), R('thinkMax', '思考停顿最长(ms)', 0, 4000, 10),
      R('jitter', '落点随机抖动(px)', 0, 40, 1),
      B('autoSwipe', '转面时手指滑动'), B('autoUseHammer', '卡住时使用锤子（求解模式）'),
      B('handShow', '显示手指'), B('manualHand', '手动游玩时手指跟随'),
      FILE('handImage', '上传手指图片(透明PNG，不上传则用默认手)'), BTN('_handReset', '恢复默认手指'),
      R('handSize', '手指大小(画面宽比例)', 0.1, 0.9, 0.01), R('handRotation', '手指旋转(度)', -60, 60, 1), B('handFlip', '手指水平翻转'),
      R('pressDepth', '按压幅度（按下时手指缩小比例）', 0, 0.3, 0.01), B('pressEnabled', '点击按下效果'),
      B('tapRipple', '点击处白色波纹圈（参考视频有）'), B('hideCursor', '手指出现时隐藏鼠标'),
      R('handAnchorX', '指尖锚点 X(0~1)', 0, 1, 0.001, adv), R('handAnchorY', '指尖锚点 Y(0~1)', 0, 1, 0.001, adv),
    ] },
    { group: '录制', open: false, items: [
      R('recFps', '帧率', 15, 60, 1), SEL('recFormat', '格式', [['auto', '自动(优先 MP4)'], ['mp4', 'MP4'], ['webm', 'WebM']]), R('recBitrate', '码率(Mbps)', 1, 40, 1),
      B('autoRec', '自动通关开始时自动录制（默认关）'), B('autoStop', '自动通关通关后停止录制并下载（仅在正在录制时）'), R('tailSec', '通关后继续录制(秒)', 0, 10, 0.1),
    ] },
    { group: '导出 AE 工程', open: false, items: [
      BTN('_aeToggle', '● 开始记录'), BTN('_aeExport', '⬇ 导出 ZIP'),
      B('aeWithRec', '录制视频时同步记录，停止录制后自动导出'),
      SEL('aeFps', 'AE 合成帧率', [['24', '24'], ['25', '25'], ['30', '30'], ['60', '60']]),
      SEL('aeSize', 'AE 合成尺寸', [['canvas', '跟随画布'], ['720x1280', '720×1280'], ['1080x1920', '1080×1920']]), SEL('aeCubeRes', '立方体 PNG 序列分辨率', [['0.5', '一半（文件小）'], ['0.75', '3/4'], ['1', '原尺寸（文件大）']]),
      SEL('aeSampling', '关键帧方式', [['reduce', '精简'], ['bake', '逐帧烘焙']]), SEL('aeNames', '图层命名', [['zh', '中文'], ['en', 'English']]),
      SEL('aeAudio', '音频', [['both', '混合音轨 + 逐事件'], ['mixed', '仅混合音轨'], ['events', '仅逐事件'], ['none', '无']]), B('aeSaveAep', '脚本跑完后提示另存为 .aep'),
    ] },
    { group: '导出 3D 动画（UE5 / C4D / Blender）', open: false, items: [
      BTN('_export3d', '导出 3D 动画 (glTF/FBX/Blender)'),
      SEL('export3dFps', '3D 动画帧率', [['24', '24'], ['25', '25'], ['30', '30'], ['60', '60']]),
      B('export3dHand', '包含手指（贴图平面；结束页是否显示仍按“结束页显示手指”）'),
    ] },
    { group: '导出 H5 试玩广告', open: false, items: [
      BTN('_exportH5', '⬇ 导出 H5 试玩 ZIP'),
      TX('h5Format', '渠道（逗号分隔：applovin,facebook,google,mintegral,moloco,tiktok,unity,generic）'),
      SEL('h5Orientation', '试玩方向', [['1', '竖屏'], ['2', '横屏'], ['0', '双端']]),
      SEL('h5Device', '预览机型', h5DeviceSelectOptions()),
      R('h5DeviceW', '预览宽度(px)', 240, 1440, 1), R('h5DeviceH', '预览高度(px)', 400, 2560, 1),
      TX('h5CtaText', 'CTA 按钮文案'), TX('h5StoreUrl', '应用商店 / 落地页 URL'), TX('h5GameName', '游戏名（可选，显示在 CTA 旁）'),
      FILE('h5Icon', '应用图标（可选）'), B('h5AutoPlay', '试玩打开后自动通关演示（默认关）'),
      R('h5MaxMb', '单渠道 / 总包体积告警阈值(MB)', 1, 20, 0.5, adv),
    ] },
    { group: '结束页(End Card)', open: false, items: [
      B('endCard', '显示结束页（参考视频无结束页）'), B('endCardHand', '结束页显示手指（自动通关点按钮）'),
      R('endDelay', '通关后出现延迟(ms)', 0, 5000, 50), TX('endTitle', '标题'), TX('endCta', '按钮文字'),
    ] },
  ];
}
export function h5Opts() { return h5DeviceSelectOptions(); }
