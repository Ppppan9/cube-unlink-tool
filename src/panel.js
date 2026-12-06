// 侧面控制台：按 SCHEMA 生成；外层基础项，标 adv 的收进最后一个默认折叠的「高级设置」
import { enhanceSections, bindPress, panelEntrance, makeSwitch } from './panelfx.js';
import { schema } from './settings.js';

function el(tag, attrs = {}, kids = []) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v); }
  for (const c of kids) n.append(c);
  return n;
}
function control(it, S, hooks) {
  const v = S[it.k];
  if (it.type === 'range') {
    const wrap = el('div', { class: 'rangewrap' });
    const r = el('input', { type: 'range', min: it.min, max: it.max, step: it.step, 'data-key': it.k }); r.value = v;
    const n = el('input', { type: 'number', min: it.min, max: it.max, step: it.step, class: 'valnum' }); n.value = v;
    r.addEventListener('input', () => { n.value = r.value; hooks.set(it.k, +r.value); });
    n.addEventListener('change', () => { r.value = n.value; hooks.set(it.k, +n.value); });
    wrap.append(r, n); return wrap;
  }
  if (it.type === 'bool') { const c = el('input', { type: 'checkbox', 'data-key': it.k }); c.checked = !!v; c.addEventListener('change', () => hooks.set(it.k, c.checked)); return makeSwitch(c); }
  if (it.type === 'select') {
    const s = el('select', { 'data-key': it.k }); for (const [val, lab] of it.opts) s.append(el('option', { value: val, text: lab }));
    s.value = it.k === '_canvas' ? `${S.canvasW}x${S.canvasH}` : String(v);
    s.addEventListener('change', () => hooks.set(it.k, /^-?\d+(\.\d+)?$/.test(s.value) && typeof v === 'number' ? +s.value : s.value)); return s;
  }
  if (it.type === 'text') { const t = el('input', { type: 'text', 'data-key': it.k }); t.value = v ?? ''; t.addEventListener('change', () => hooks.set(it.k, t.value)); return t; }
  if (it.type === 'color') { const t = el('input', { type: 'color', 'data-key': it.k }); t.value = v; t.addEventListener('input', () => hooks.set(it.k, t.value)); return t; }
  if (it.type === 'file') {
    const f = el('input', { type: 'file', accept: 'image/*', 'data-key': it.k });
    f.addEventListener('change', () => { const file = f.files && f.files[0]; if (!file) return; const rd = new FileReader(); rd.onload = () => hooks.set(it.k, rd.result); rd.readAsDataURL(file); });
    return f;
  }
  if (it.type === 'button') { const b = el('button', { type: 'button', id: it.k, text: it.label }); b.addEventListener('click', () => hooks.button(it.k)); return b; }
  return el('span');
}
export function buildPanel(body, S, hooks) {
  body.innerHTML = '';
  const advBlocks = [];
  for (const g of schema()) {
    const d = el('details'); if (g.open) d.open = true; d.append(el('summary', { text: g.group }));
    const advRows = [];
    for (const it of g.items) {
      const row = el('div', { class: 'row', 'data-label': it.label + ' ' + it.k });
      if (it.type === 'button') row.append(el('span', { class: 'lbl', text: '' }), control(it, S, hooks));
      else row.append(el('span', { class: 'lbl', text: it.label }), control(it, S, hooks));
      if (it.adv) advRows.push(row); else d.append(row);
    }
    body.append(d);
    if (advRows.length) advBlocks.push([g.group, advRows]);
  }
  const adv = el('details', { id: 'advSettings' }); adv.append(el('summary', { text: '高级设置' }));
  for (const [name, rows] of advBlocks) { adv.append(el('div', { class: 'advSub', text: name })); rows.forEach((r) => adv.append(r)); }
  body.append(adv);
  enhanceSections(body); bindPress(document);
}
export function bindSearch(body) {
  const q = document.getElementById('search');
  q.addEventListener('input', () => {
    const s = q.value.trim().toLowerCase();
    body.querySelectorAll('.row').forEach((r) => { r.style.display = !s || (r.dataset.label || '').toLowerCase().includes(s) ? '' : 'none'; });
    if (s) body.querySelectorAll('details').forEach((d) => { d.open = true; });
  });
  document.getElementById('btnExpandAll').onclick = () => body.querySelectorAll('details').forEach((d) => { d.open = true; });
  document.getElementById('btnCollapseAll').onclick = () => body.querySelectorAll('details').forEach((d) => { d.open = false; });
}
export function setStatus(t) { const n = document.getElementById('status'); if (n) n.textContent = t; }
export function toast(t, ms = 2400) { const n = document.getElementById('toast'); if (!n) return; n.hidden = false; n.textContent = t; clearTimeout(n._t); n._t = setTimeout(() => { n.hidden = true; }, ms); }
export { panelEntrance, bindPress };
