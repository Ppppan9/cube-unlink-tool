// 程序合成音效（无外部素材）。接口与其它核玩工具一致：SFX_NAMES / SFX_DUR / Sfx / renderSfxOffline / encodeWav
export const SFX_NAMES = {
  tap: [0, '点击'], pull: [1, '拔出'], shatter: [2, '碎裂'], blocked: [3, '卡住'],
  hammerOn: [4, '锤子激活'], hammer: [5, '锤子敲击'], rotate: [6, '转动立方体'], win: [7, '过关'], banner: [8, 'Hard Level 横幅'],
};
export const SFX_DUR = { tap: 0.08, pull: 0.18, shatter: 0.5, blocked: 0.22, hammerOn: 0.3, hammer: 0.45, rotate: 0.45, win: 0.9, banner: 0.6 };

function noiseBuf(ctx, dur) { const n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let s = 12345; for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = s / 0x3fffffff - 1; } return b; }
function tone(ctx, out, t, f0, f1, dur, type, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(ctx, out, t, dur, freq, q, vol) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx, dur + 0.05); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.05);
}
export function playSfx(ctx, out, name, t) {
  switch (name) {
    case 'tap': tone(ctx, out, t, 900, 600, 0.06, 'sine', 0.25); break;
    case 'pull': tone(ctx, out, t, 380, 900, 0.14, 'triangle', 0.3); noise(ctx, out, t, 0.08, 3000, 1, 0.08); break;
    case 'shatter': for (let i = 0; i < 7; i++) noise(ctx, out, t + i * 0.035, 0.12, 2500 + i * 500, 3, 0.35 - i * 0.03); tone(ctx, out, t, 1400, 2600, 0.2, 'sine', 0.12); break;
    case 'blocked': tone(ctx, out, t, 180, 120, 0.18, 'square', 0.12); break;
    case 'hammerOn': tone(ctx, out, t, 500, 1200, 0.22, 'sine', 0.25); break;
    case 'hammer': noise(ctx, out, t, 0.25, 900, 0.8, 0.6); tone(ctx, out, t, 220, 60, 0.3, 'sine', 0.5); break;
    case 'rotate': noise(ctx, out, t, 0.4, 700, 0.6, 0.12); break;
    case 'win': [660, 880, 1320].forEach((f, i) => tone(ctx, out, t + i * 0.12, f, f, 0.4, 'triangle', 0.25)); break;
    case 'banner': tone(ctx, out, t, 140, 90, 0.5, 'sawtooth', 0.12); noise(ctx, out, t, 0.3, 400, 0.7, 0.2); break;
    default: break;
  }
}
export class Sfx {
  constructor() { this.ctx = null; this.volume = 0.7; this.mute = false; }
  ensure() { if (!this.ctx) { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.gain = this.ctx.createGain(); this.gain.connect(this.ctx.destination); this.dest = this.ctx.createMediaStreamDestination(); this.gain.connect(this.dest); } if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; }
  play(name, S) { if (S.sfxMute) return; try { const c = this.ensure(); this.gain.gain.value = S.sfxVolume ?? 0.7; playSfx(c, this.gain, name, c.currentTime + 0.005); } catch (e) { /* ignore */ } }
}
export async function renderSfxOffline(events, duration, S) {
  const sr = 44100, ctx = new OfflineAudioContext(2, Math.ceil(sr * (duration + 1)), sr);
  const g = ctx.createGain(); g.gain.value = S && S.sfxVolume != null ? S.sfxVolume : 0.7; g.connect(ctx.destination);
  for (const e of events) playSfx(ctx, g, e.name, Math.max(0, e.t));
  return await ctx.startRendering();
}
export function encodeWav(buf) {
  const ch = buf.numberOfChannels, len = buf.length, out = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + len * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
  out.setUint32(24, buf.sampleRate, true); out.setUint32(28, buf.sampleRate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, len * ch * 2, true);
  const chans = []; for (let c = 0; c < ch; c++) chans.push(buf.getChannelData(c));
  let o = 44; for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, chans[c][i])); out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
  return new Uint8Array(out.buffer);
}
export async function renderOne(name, S) { return renderSfxOffline([{ name, t: 0 }], SFX_DUR[name] || 0.5, S); }
