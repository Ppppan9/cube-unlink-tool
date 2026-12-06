# 对比参考/工具的大变化时间窗（转面、碎裂、切关）：python3 tools/bursts.py tooldiff.json [thr]
import sys, json, numpy as np
thr = float(sys.argv[2]) if len(sys.argv) > 2 else 6
import os, subprocess
RG = '/tmp/refgray.npy'
if not os.path.exists(RG):  # 参考视频 180x320 灰度逐帧（box 重启后 /tmp 会清空，自动重建）
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', '/workspace/t337-unlink-frames/reference.mp4', '-vf', 'scale=180:320,fps=30', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True).stdout
    np.save(RG, np.frombuffer(raw, np.uint8).reshape(-1, 320, 180).astype(np.float32))
a = np.load(RG)
d = np.abs(np.diff(a[:, 80:270, 10:170], axis=0)).mean(axis=(1, 2)); ref = [((i + 1) / 30, v) for i, v in enumerate(d)]
tool = [tuple(x) for x in json.load(open(sys.argv[1]))['d']]
def wins(s):
    out = []; cur = None
    for t, v in s:
        if v > thr:
            if cur and t - cur[1] <= 0.07: cur[1] = t; cur[2] = max(cur[2], v)
            else:
                cur = [t, t, v]; out.append(cur)
    return [(round(a, 3), round(b, 3), round(m, 1)) for a, b, m in out]
R, T = wins(ref), wins(tool)
print('REF ', R); print('TOOL', T)
