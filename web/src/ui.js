import { S, dg, dateStr, amt, unit } from './ctx.js';
import * as J from './jalali.js';
import { toEnDigits, formatAmount, parseAmountExpr } from './money.js';

export function h(tag, a) {
  const el = document.createElement(tag);
  if (a) for (const k in a) {
    const v = a[k]; if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'type' || k === 'placeholder' || k === 'inputMode') { try { el[k] = v; } catch (e) { el.setAttribute(k, v); } }
    else el.setAttribute(k, v);
  }
  for (let i = 2; i < arguments.length; i++) add(el, arguments[i]);
  return el;
}
function add(el, k) {
  if (k == null || k === false) return;
  if (Array.isArray(k)) { k.forEach(x => add(el, x)); return; }
  el.appendChild(typeof k === 'object' ? k : document.createTextNode(String(k)));
}
export const clear = el => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

const IC = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r=".8"/><circle cx="4" cy="12" r=".8"/><circle cx="4" cy="18" r=".8"/>',
  pie: '<path d="M12 3v9h9"/><path d="M20.5 15A9 9 0 1 1 9 3.5"/>',
  chart: '<path d="M5 20V11M12 20V4M19 20v-7"/><path d="M3 20h18"/>',
  more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', back: '<path d="M19 12H5"/><path d="m13 6 6 6-6 6"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.3 7.6A17 17 0 0 0 2 12s3.5 6 10 6a9.6 9.6 0 0 0 4-.9"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  check: '<path d="m5 12 5 5L20 7"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  down: '<path d="M12 4v15M6 13l6 6 6-6"/>', up: '<path d="M12 20V5M6 11l6-6 6 6"/>',
  swap: '<path d="M7 7h13l-3-3M17 17H4l3 3"/>', wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M16 13h2M3 10h18M6 6l9-3 1 3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  chev: '<path d="m15 6-6 6 6 6"/>', chevr: '<path d="m9 6 6 6-6 6"/>'
};
export const icon = n => h('span', { class: 'ico', html: '<svg viewBox="0 0 24 24">' + (IC[n] || '') + '</svg>', style: { display: 'inline-flex' } });

// ---------- Toast ----------
let toastEl = null, toastT = null;
export function toast(msg, undo) {
  if (toastEl) { toastEl.remove(); clearTimeout(toastT); }
  toastEl = h('div', { class: 'toast' }, h('span', null, msg));
  if (undo) toastEl.appendChild(h('button', { onclick: () => { undo(); toastEl.remove(); } }, 'بازگردانی'));
  document.body.appendChild(toastEl);
  toastT = setTimeout(() => { if (toastEl) toastEl.remove(); }, undo ? 6000 : 2600);
}

// ---------- Sheet ----------
export const sheets = [];
export function openSheet(title, build, opt) {
  const o = opt || {};
  const ov = h('div', { class: 'ov' });
  const body = h('div', { class: 'sheet-b' });
  const sh = h('div', { class: 'sheet' + (o.full ? ' full' : '') },
    h('div', { class: 'sheet-h' }, h('h2', null, title), h('button', { class: 'icon-btn', 'aria-label': 'بستن', onclick: () => close() }, icon('close'))), body);
  ov.appendChild(sh);
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    const i = sheets.indexOf(entry); if (i >= 0) sheets.splice(i, 1);
    ov.remove(); if (o.onClose) o.onClose();
  };
  const entry = { close };
  ov.addEventListener('click', e => { if (e.target === ov && !o.sticky) close(); });
  sheets.push(entry);
  document.body.appendChild(ov);
  const content = build(close, body);
  if (content) body.appendChild(content);
  return close;
}
export function closeTopSheet() { const s = sheets[sheets.length - 1]; if (s) { s.close(); return true; } return false; }

export function confirmBox(msg, okLabel, danger) {
  return new Promise(res => {
    let done = false;
    openSheet('تأیید', close => h('div', { class: 'vstack' },
      h('p', { style: { margin: 0 } }, msg),
      h('div', { class: 'hstack' },
        h('button', { class: 'btn grow ' + (danger ? 'danger' : ''), onclick: () => { done = true; close(); res(true); } }, okLabel || 'تأیید'),
        h('button', { class: 'btn ghost grow', onclick: () => close() }, 'انصراف'))),
      { onClose: () => { if (!done) res(false); } });
  });
}

// ---------- فیلدها ----------
export const field = (label, input, hint) => h('div', { class: 'fld' }, label ? h('label', { class: 'lbl' }, label) : null, input, hint ? h('div', { class: 'small muted', style: { marginTop: '4px' } }, hint) : null);

export function chips(options, value, onChange, opt) {
  const wrap = h('div', { class: 'chips' });
  const render = v => { clear(wrap); options.forEach(o => wrap.appendChild(h('button', { class: 'chip' + (o.v === v ? ' on' : ''), type: 'button', onclick: () => { value = o.v; render(value); onChange(o.v); } }, o.l))); };
  render(value); wrap.setValue = v => { value = v; render(v); };
  return wrap;
}
export function seg(options, value, onChange, cls) {
  const wrap = h('div', { class: 'seg ' + (cls || '') });
  const render = v => { clear(wrap); options.forEach(o => wrap.appendChild(h('button', { type: 'button', class: o.v === v ? 'on' : '', onclick: () => { value = o.v; render(value); onChange(o.v); } }, o.l))); };
  render(value); return wrap;
}
export function toggle(on, onChange) {
  const el = h('button', { class: 'switch' + (on ? ' on' : ''), type: 'button', role: 'switch', onclick: () => { on = !on; el.className = 'switch' + (on ? ' on' : ''); onChange(on); } });
  return el;
}
export function select(options, value, onChange) {
  const el = h('select', { class: 'select', onchange: () => onChange(el.value) });
  options.forEach(o => el.appendChild(h('option', { value: o.v, selected: o.v === value }, o.l)));
  el.value = value == null ? '' : value; return el;
}
/** ورودی مبلغ با جداکنندهٔ هزارگان و پشتیبانی از ماشین‌حساب (+ − × ÷ و پرانتز)؛ get() → ریال صحیح یا null */
export function amountInput(initRial, cls) {
  const u = unit();
  const el = h('input', { class: cls || 'input', type: 'text', inputMode: 'decimal', placeholder: dg('0'), autocomplete: 'off' });
  const fmt = () => {
    const t = toEnDigits(el.value).replace(/[×xX*]/g, '×').replace(/[÷/]/g, '÷').replace(/[−–-]/g, '−').replace(/[^\d.+−×÷()]/g, '');
    const out = t.split(/([+−×÷()])/).map(tok => {
      if (!/^[\d.]+$/.test(tok)) return tok;
      const parts = tok.split('.'); let ip = parts[0].replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return ip + (parts.length > 1 && S.s.decimals > 0 ? '.' + parts[1].slice(0, S.s.decimals) : '');
    }).join('');
    const shown = S.s.digits !== 'en' ? dg(out).replace(/,/g, '٬').replace(/\./g, '٫') : out;
    if (el.value !== shown) el.value = shown;
    try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) { /* ignore */ }
  };
  el.addEventListener('input', fmt);
  if (initRial) el.value = formatAmount(initRial, u, { decimals: S.s.decimals, digits: S.s.digits });
  el.get = () => parseAmountExpr(el.value, unit(), S.s.decimals); el.raw = () => el.value.trim();
  const caretEnd = () => { try { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } catch (e) { /* ignore */ } };
  el.append = ch => { el.value += ch; el.dispatchEvent(new Event('input')); caretEnd(); };
  el.back = () => { el.value = el.value.slice(0, -1); el.dispatchEvent(new Event('input')); caretEnd(); };
  return el;
}

// ---------- تصویر (رسید/هدف) ----------
export function pickImage() {
  return new Promise((res, rej) => {
    const i = h('input', { type: 'file', accept: 'image/*', style: 'display:none' });
    i.onchange = () => { const f = i.files[0]; i.remove(); if (!f) return res(null); resizeImage(f).then(res, rej); };
    document.body.appendChild(i); i.click();
  });
}
export function resizeImage(file, max, q) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onerror = () => rej(new Error('خواندن فایل ممکن نشد.'));
    r.onload = () => {
      const im = new Image();
      im.onerror = () => rej(new Error('این فایل تصویر معتبر نیست.'));
      im.onload = () => {
        const k = Math.min(1, (max || 1000) / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', q || 0.72));
      };
      im.src = r.result;
    };
    r.readAsDataURL(file);
  });
}

// ---------- انتخاب تاریخ ----------
export function dateField(initial, onChange) {
  let v = initial || J.today();
  const btn = h('button', { class: 'input', type: 'button', style: { textAlign: 'right' } });
  const upd = () => { btn.textContent = dateStr(v); };
  btn.onclick = () => pickDate(v, d => { v = d; upd(); if (onChange) onChange(d); });
  upd(); btn.get = () => v; btn.set = d => { v = d; upd(); };
  return btn;
}
export function pickDate(cur, cb, opt) {
  const cal = S.cal; const base = J.parts(cur || J.today(), cal);
  let y = base.y, m = base.m; const sel = cur;
  openSheet('انتخاب تاریخ', close => {
    const box = h('div');
    const draw = () => {
      clear(box);
      const names = J.monthNames(cal), len = J.monthLen(y, m, cal), first = J.weekdayIdx(J.fromParts(y, m, 1, cal));
      const t = J.today();
      box.appendChild(h('div', { class: 'hstack', style: { justifyContent: 'space-between', marginBottom: '10px' } },
        h('button', { class: 'icon-btn', onclick: () => { m--; if (m < 1) { m = 12; y--; } draw(); } }, icon('chevr')),
        h('div', { class: 'bold' }, names[m - 1] + ' ' + dg(y)),
        h('button', { class: 'icon-btn', onclick: () => { m++; if (m > 12) { m = 1; y++; } draw(); } }, icon('chev'))));
      const g = h('div', { class: 'cal' });
      J.WD_SHORT.forEach(w => g.appendChild(h('div', { class: 'wd' }, w)));
      for (let i = 0; i < first; i++) g.appendChild(h('div'));
      for (let d = 1; d <= len; d++) {
        const iso = J.fromParts(y, m, d, cal);
        g.appendChild(h('button', { type: 'button', class: 'dy' + (iso === t ? ' today' : '') + (iso === sel ? ' sel' : ''), onclick: () => { close(); cb(iso); } }, dg(d)));
      }
      box.appendChild(g);
      box.appendChild(h('div', { class: 'hstack', style: { marginTop: '12px' } }, h('button', { class: 'btn ghost grow', onclick: () => { close(); cb(J.today()); } }, 'امروز')));
    };
    draw(); return box;
  });
}
export function emptyState(emoji, title, text, action) {
  return h('div', { class: 'empty' }, h('div', { class: 'e-i' }, emoji), h('div', { class: 'bold', style: { color: 'var(--tx)' } }, title), text ? h('div', { class: 'small' }, text) : null,
    action ? h('button', { class: 'btn sm', style: { marginTop: '12px' }, onclick: action.fn }, action.label) : null);
}

/** صفحهٔ تمام‌صفحه‌ای که با هر تغییر داده دوباره ساخته می‌شود */
export function liveSheet(title, build, opt) {
  let off = null;
  const o = Object.assign({ full: true }, opt || {});
  const userClose = o.onClose;
  o.onClose = () => { if (off) off(); if (userClose) userClose(); };
  return openSheet(title, (close, body) => {
    const draw = () => { clear(body); const n = build(close); if (n) body.appendChild(n); };
    draw();
    off = S.onChange(() => { if (document.body.contains(body)) { const st = body.scrollTop; draw(); body.scrollTop = st; } });
    return null;
  }, o);
}
