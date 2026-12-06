export function pickMime(pref) {
  const list = pref === 'mp4'
    ? ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
    : pref === 'webm'
      ? ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
      : ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  for (const t of list) if (window.MediaRecorder && MediaRecorder.isTypeSupported(t)) return t;
  return '';
}

export function stamp() {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

export function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export class CanvasRecorder {
  constructor(canvas) {
    this.canvas = canvas;
    this.rec = null;
    this.chunks = [];
    this.mime = '';
    this.startedAt = 0;
  }
  get recording() { return !!this.rec && this.rec.state === 'recording'; }
  start(S, audioTrack) {
    if (this.recording) return;
    this.chunks = [];
    this.mime = pickMime(S.recFormat);
    const stream = this.canvas.captureStream(S.recFps || 30);
    if (audioTrack) { try { stream.addTrack(audioTrack); } catch (e) { /* ignore */ } }
    const rec = new MediaRecorder(stream, {
      mimeType: this.mime || undefined,
      videoBitsPerSecond: Math.round((S.recBitrate || 8) * 1e6),
    });
    rec.ondataavailable = (e) => { if (e.data && e.data.size) this.chunks.push(e.data); };
    rec.start(200);
    this.rec = rec;
    this.startedAt = performance.now();
  }
  async stop() {
    if (!this.rec) return null;
    const rec = this.rec;
    const blob = await new Promise((resolve) => {
      rec.onstop = () => resolve(new Blob(this.chunks, { type: this.mime || 'video/webm' }));
      if (rec.state === 'recording') rec.stop(); else resolve(new Blob(this.chunks, { type: this.mime || 'video/webm' }));
    });
    this.rec = null;
    const ext = (this.mime || '').includes('mp4') ? 'mp4' : 'webm';
    return { blob, name: `cube-unlink_record_${stamp()}.${ext}` };
  }
}
