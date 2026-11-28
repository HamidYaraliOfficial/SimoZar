import { S, dg, money, unit, dateStr } from './ctx.js';
import { h, icon, openSheet, liveSheet, toast, confirmBox, field, chips, seg, select, toggle, amountInput, clear } from './ui.js';
import * as J from './jalali.js';
import { Store } from './store.js';
import { openAccounts, openDebts, openInstallments, openGoals, openCategories, openRecurring, openReminders } from './pages3.js';
import { openCalendar } from './pages2.js';
import { openTools, openDataHealth, openExport, exportXlsx } from './pages5.js';
import { ACCENTS, HERO_STYLES, FONT_SCALES } from './themes.js';
import { allImgs, putImg } from './imgdb.js';

let VER = 'dev'; try { VER = __APP_VERSION__; } catch (e) { /* dev */ }
export const APP_VERSION = VER;

// ---------- فایل: ذخیره / بازیابی ----------
const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = t => { const s = atob(t), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
const utf8 = t => new TextEncoder().encode(t);
export function saveFile(name, mime, text) {
  const bytes = typeof text === 'string' ? utf8(text) : text;
  if (window.AndroidBridge && window.AndroidBridge.saveFile) { window.AndroidBridge.saveFile(name, mime, b64(bytes)); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: mime })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); }, 500); toast('فایل آماده شد');
}
async function deriveKey(pass, salt) {
  if (!window.crypto || !crypto.subtle) throw new Error('رمزگذاری در این نسخهٔ WebView پشتیبانی نمی‌شود.');
  const km = await crypto.subtle.importKey('raw', utf8(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encryptText(text, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pass, salt), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf8(text)));
  return JSON.stringify({ app: 'SimoZar', enc: 1, kdf: 'PBKDF2-SHA256-150000', salt: b64(salt), iv: b64(iv), data: b64(ct) });
}
export async function decryptText(obj, pass) {
  const key = await deriveKey(pass, unb64(obj.salt));
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(obj.iv) }, key, unb64(obj.data))); } catch (e) { throw new Error('رمز اشتباه است یا فایل آسیب دیده است.'); }
}
const stamp = () => J.today().replace(/-/g, '') + '-' + J.nowTime().replace(':', '');

export function openBackup() {
  liveSheet('پشتیبان‌گیری و بازیابی', () => {
    const pass = h('input', { class: 'input', type: 'password', placeholder: 'رمز پشتیبان (اختیاری — برای رمزگذاری)', autocomplete: 'off' }), err = h('div', { class: 'err' });
    const fileIn = h('input', { type: 'file', style: 'display:none', onchange: () => { const f = fileIn.files[0]; if (f) restore(f); fileIn.value = ''; } });
    let withImgs = true;
    async function backup() {
      err.textContent = '';
      try {
        let imgs = null; if (withImgs) { try { imgs = await allImgs(); if (!Object.keys(imgs).length) imgs = null; } catch (e) { imgs = null; } }
        let text = S.exportJSON(imgs), name = 'simozar-backup-' + stamp() + '.json';
        if (pass.value) { text = await encryptText(text, pass.value); name = 'simozar-backup-' + stamp() + '.enc.json'; }
        saveFile(name, 'application/json', text);
        S.d.history.unshift({ date: J.today(), time: J.nowTime(), enc: !!pass.value, name, img: !!imgs }); S.d.history = S.d.history.slice(0, 10); S.s.lastBackup = J.today(); S.commit();
      } catch (e) { err.textContent = e.message; }
    }
    function restore(file) {
      const r = new FileReader();
      r.onload = async () => {
        try {
          let text = String(r.result), obj = JSON.parse(text);
          if (obj && obj.enc) { const p = await askPass(); if (p == null) return; text = await decryptText(obj, p); obj = JSON.parse(text); }
          Store.validateBackup(obj);
          const n = obj.data.txs.length, a = obj.data.accounts.length;
          if (!await confirmBox('اطلاعات فعلی کاملاً با این پشتیبان (' + dg(a) + ' حساب و ' + dg(n) + ' تراکنش) جایگزین می‌شود. ادامه می‌دهید؟', 'جایگزین کن', true)) return;
          const snap = S.snapshot(); S.importJSON(text);
          if (obj.attachments) { for (const k of Object.keys(obj.attachments)) { try { await putImg(k, obj.attachments[k]); } catch (e) { /* ادامه */ } } }
          toast('اطلاعات بازیابی شد', () => S.restore(snap));
        } catch (e) { err.textContent = e.message || 'فایل نامعتبر است.'; }
      };
      r.onerror = () => { err.textContent = 'خواندن فایل ممکن نشد.'; }; r.readAsText(file);
    }
    return h('div', { class: 'vstack', style: '--g:14px' },
      h('div', { class: 'card' }, h('h3', null, 'تهیهٔ نسخهٔ پشتیبان'), h('div', { class: 'small muted', style: { marginBottom: '10px' } }, 'فایل فقط در مکانی که خودتان انتخاب می‌کنید ذخیره می‌شود؛ هیچ‌چیز به اینترنت یا فضای ابری فرستاده نمی‌شود.'), pass, h('button', { class: 'btn block', style: { marginTop: '10px' }, onclick: backup }, 'ساخت و ذخیرهٔ پشتیبان (JSON)')),
      h('div', { class: 'card' }, h('h3', null, 'بازیابی'), h('div', { class: 'small muted', style: { marginBottom: '10px' } }, 'پیش از جایگزینی، از شما تأیید گرفته می‌شود و امکان بازگردانی بلافاصله وجود دارد.'), h('button', { class: 'btn ghost block', onclick: () => fileIn.click() }, 'انتخاب فایل پشتیبان…'), fileIn),
      h('div', { class: 'card' }, h('div', { class: 'hstack' }, h('div', { class: 'grow' }, h('div', { class: 'bold' }, 'همراه با تصاویر رسیدها'), h('div', { class: 'small muted' }, 'حجم فایل پشتیبان بیشتر می‌شود')), toggle(true, v => (withImgs = v)))),
      h('div', { class: 'card' }, h('h3', null, 'Excel و PDF'), h('div', { class: 'small muted', style: { marginBottom: '10px' } }, 'فایل xlsx چندبرگه یا گزارش PDF قابل چاپ.'), h('div', { class: 'hstack' }, h('button', { class: 'btn ghost grow', onclick: exportXlsx }, '📊 Excel'), h('button', { class: 'btn ghost grow', onclick: () => openExport() }, '📄 PDF'))),
      h('div', { class: 'card' }, h('h3', null, 'خروجی ساده (CSV)'), h('div', { class: 'small muted', style: { marginBottom: '10px' } }, 'فایل CSV را می‌توانید در Excel یا Google Sheets باز کنید. مبالغ بر حسب ریال هستند.'), h('button', { class: 'btn ghost block', onclick: () => saveFile('simozar-transactions-' + stamp() + '.csv', 'text/csv', S.toCSV()) }, 'خروجی CSV')),
      err,
      S.d.history.length ? h('div', { class: 'card' }, h('h3', null, 'آخرین پشتیبان‌ها'), S.d.history.map(x => h('div', { class: 'kv' }, h('span', null, dateStr(x.date) + ' ' + dg(x.time)), h('span', { class: 'small' }, x.enc ? 'رمزگذاری‌شده' : 'بدون رمز')))) : null);
  });
}
function askPass() {
  return new Promise(res => { let done = false; openSheet('رمز پشتیبان', close => { const p = h('input', { class: 'input', type: 'password', placeholder: 'رمز' }); return h('div', { class: 'vstack' }, p, h('button', { class: 'btn block', onclick: () => { done = true; close(); res(p.value); } }, 'تأیید')); }, { onClose: () => { if (!done) res(null); } }); });
}

// ---------- قفل برنامه ----------
async function hashPin(pin, salt) {
  if (window.crypto && crypto.subtle) { const d = await crypto.subtle.digest('SHA-256', utf8(salt + ':' + pin)); return b64(new Uint8Array(d)); }
  let x = 2166136261; const s = salt + ':' + pin; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return 'f' + (x >>> 0).toString(16);
}
let lockEl = null, fails = 0, blockedUntil = 0;
export function isLocked() { return !!lockEl; }
export function showLock(onOk) {
  if (lockEl || !S.s.lock.on) { if (!S.s.lock.on && onOk) onOk(); return; }
  let pin = ''; const dots = h('div', { class: 'pin-dots' }), msg = h('div', { class: 'err' });
  const draw = () => { clear(dots); for (let i = 0; i < 4; i++) dots.appendChild(h('i', { class: i < pin.length ? 'f' : '' })); };
  const press = async d => { if (Date.now() < blockedUntil) { msg.textContent = 'به‌دلیل تلاش‌های ناموفق، چند ثانیه صبر کنید.'; return; } if (pin.length >= 4) return; pin += d; draw(); if (pin.length === 4) { const hs = await hashPin(pin, S.s.lock.salt); if (hs === S.s.lock.hash) { fails = 0; lockEl.remove(); lockEl = null; if (onOk) onOk(); } else { fails++; if (fails >= 5) { blockedUntil = Date.now() + 30000; fails = 0; msg.textContent = 'پنج رمز اشتباه؛ ۳۰ ثانیه صبر کنید.'; } else msg.textContent = 'رمز اشتباه است.'; pin = ''; setTimeout(draw, 150); } } };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];
  lockEl = h('div', { class: 'lock' }, h('img', { class: 'logo-s', src: 'img/logo.svg', alt: '' }), h('h2', { style: { margin: '8px 0 0' } }, 'سیم‌وزر'), h('div', { class: 'muted' }, 'رمز چهار رقمی را وارد کنید'), dots, msg,
    h('div', { class: 'keypad' }, keys.map(k => k === '' ? h('div') : h('button', { type: 'button', onclick: () => { if (k === '⌫') { pin = pin.slice(0, -1); draw(); } else { msg.textContent = ''; press(k); } } }, k === '⌫' ? k : dg(k)))));
  draw(); document.body.appendChild(lockEl);
}
function openPinSetup() {
  let step = 1, first = '', pin = '';
  openSheet('تنظیم قفل برنامه', close => {
    const dots = h('div', { class: 'pin-dots', style: { justifyContent: 'center' } }), msg = h('div', { class: 'err' }), title = h('div', { class: 'bold', style: { textAlign: 'center' } }, 'رمز چهار رقمی جدید');
    const draw = () => { clear(dots); for (let i = 0; i < 4; i++) dots.appendChild(h('i', { class: i < pin.length ? 'f' : '' })); };
    const press = async d => { if (pin.length >= 4) return; pin += d; draw(); if (pin.length === 4) { if (step === 1) { first = pin; pin = ''; step = 2; title.textContent = 'تکرار رمز'; setTimeout(draw, 120); } else if (pin === first) { const salt = Math.random().toString(36).slice(2); S.s.lock = { on: true, salt, hash: await hashPin(pin, salt) }; S.commit(); close(); toast('قفل برنامه فعال شد. رمز را فراموش نکنید؛ بازیابی ندارد.'); } else { msg.textContent = 'دو رمز یکسان نیستند. دوباره تلاش کنید.'; pin = ''; first = ''; step = 1; title.textContent = 'رمز چهار رقمی جدید'; setTimeout(draw, 150); } } };
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫']; draw();
    return h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center' } }, title, dots, msg, h('div', { class: 'keypad' }, keys.map(k => k === '' ? h('div') : h('button', { type: 'button', onclick: () => { if (k === '⌫') { pin = pin.slice(0, -1); draw(); } else { msg.textContent = ''; press(k); } } }, k === '⌫' ? k : dg(k)))));
  });
}

// ---------- تنظیمات ----------
const HOME_KEYS = [['cards', 'کارت‌های حساب'], ['health', 'سلامت مالی'], ['insights', 'بینش‌های هوشمند'], ['flow', 'نمودار جریان مالی'], ['cats', 'نمودار دسته‌بندی'], ['budget', 'وضعیت بودجه'], ['reminders', 'یادآوری‌ها'], ['recent', 'آخرین تراکنش‌ها']];
export function openThemes() {
  liveSheet('تم و ظاهر', () => {
    const set = (k, v) => { S.s[k] = v; S.commit(); };
    return h('div', { class: 'vstack', style: '--g:14px' },
      h('div', { class: 'hero' }, h('div', { class: 'lab' }, 'پیش‌نمایش'), h('div', { class: 'big num' }, money(12500000, { force: true })), h('div', { class: 'lab', style: { marginTop: '8px' } }, 'پول‌ات را بشناس، آینده‌ات را بساز')),
      h('div', { class: 'card' }, h('h3', null, 'رنگ برنامه'), h('div', { class: 'swatches' }, ACCENTS.map(a => h('button', { class: 'sw' + (S.s.accent === a.id ? ' on' : ''), onclick: () => set('accent', a.id) }, h('i', { style: { background: 'linear-gradient(145deg,' + a.c1 + ',' + a.c2 + ')' } }), a.name)))),
      h('div', { class: 'card vstack' }, field('حالت نمایش', seg([{ v: 'light', l: 'روشن' }, { v: 'dark', l: 'تاریک' }, { v: 'system', l: 'سیستم' }], S.s.theme, v => set('theme', v))), field('سبک حالت تاریک', seg([{ v: 'navy', l: 'سرمه‌ای' }, { v: 'amoled', l: 'مشکی خالص (AMOLED)' }], S.s.darkStyle, v => set('darkStyle', v))), field('سبک کارت اصلی', seg(HERO_STYLES, S.s.heroStyle, v => set('heroStyle', v))), field('اندازهٔ متن', seg(FONT_SCALES, String(S.s.fontScale), v => set('fontScale', v)))));
  });
}
export function openSettings(applyAll) {
  liveSheet('تنظیمات', () => {
    const sec = t => h('div', { class: 'group-h' }, t);
    const rowT = (title, sub, ctl) => h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 't' }, title), sub ? h('div', { class: 'small muted' }, sub) : null), ctl);
    const set = (k, v) => { S.s[k] = v; S.commit(); if (applyAll) applyAll(); };
    const name = h('input', { class: 'input', value: S.s.name, placeholder: 'نام شما (اختیاری)', onchange: () => set('name', name.value.trim()) });
    const cust = S.s.unit === 'custom' ? h('div', { class: 'grid2', style: { marginTop: '8px' } }, field('برچسب واحد', h('input', { class: 'input', value: S.s.unitLabel, onchange: e => { S.s.unitLabel = e.target.value.trim() || 'واحد'; S.commit(); } })), field('ریال در هر واحد', h('input', { class: 'input', type: 'number', min: 1, value: S.s.unitFactor, style: 'direction:ltr', onchange: e => { S.s.unitFactor = Math.max(1, Math.round(Number(e.target.value) || 1)); S.commit(); } }))) : null;
    return h('div', null,
      sec('پروفایل'), h('div', { class: 'card' }, name),
      sec('ظاهر'), h('div', { class: 'card vstack' }, field('حالت نمایش', seg([{ v: 'light', l: 'روشن' }, { v: 'dark', l: 'تاریک' }, { v: 'system', l: 'سیستم' }], S.s.theme, v => set('theme', v))), field('ارقام', seg([{ v: 'fa', l: '۱۲۳ فارسی' }, { v: 'en', l: '123 انگلیسی' }], S.s.digits, v => set('digits', v))), field('تقویم', seg([{ v: 'jalali', l: 'شمسی' }, { v: 'gregorian', l: 'میلادی' }], S.s.calendar, v => set('calendar', v)))),
      sec('تم و رنگ'), h('div', { class: 'card' }, h('button', { class: 'btn block', onclick: openThemes }, '🎨 انتخاب تم رنگی و سبک‌ها')),
      sec('صفحهٔ خانه'), h('div', { class: 'card', style: { padding: '4px 14px' } }, HOME_KEYS.map(k => rowT(k[1], null, toggle(S.s.home[k[0]] !== false, v => { S.s.home[k[0]] = v; S.commit(); })))),
      sec('واحد پول'), h('div', { class: 'card' }, field('واحد نمایش', seg([{ v: 'toman', l: 'تومان' }, { v: 'rial', l: 'ریال' }, { v: 'custom', l: 'سفارشی' }], S.s.unit, v => set('unit', v)), 'تغییر واحد فقط نحوهٔ نمایش را عوض می‌کند؛ مبالغ داخل دیتابیس همیشه به ریال و به‌صورت عدد صحیح ذخیره می‌شوند.'), cust, field('تعداد رقم اعشار', select([0, 1, 2, 3].map(n => ({ v: String(n), l: dg(n) })), String(S.s.decimals), v => set('decimals', Number(v))))),
      sec('حریم خصوصی و امنیت'), h('div', { class: 'card', style: { padding: '4px 14px' } },
        rowT('مخفی‌کردن مبالغ', 'به‌جای عدد، نقطه نمایش داده می‌شود', toggle(S.s.hide, v => set('hide', v))),
        S.s.lock.on ? rowT('قفل خودکار', 'زمان تا قفل‌شدن پس از خروج از برنامه', select([[0, 'فوری'], [30, '۳۰ ثانیه'], [60, '۱ دقیقه'], [300, '۵ دقیقه'], [900, '۱۵ دقیقه']].map(x => ({ v: String(x[0]), l: x[1] })), String(S.s.autoLock || 0), v => { S.s.autoLock = Number(v); S.commit(); }))  : null,
        rowT('قفل برنامه با رمز', S.s.lock.on ? 'فعال' : 'غیرفعال', toggle(S.s.lock.on, v => { if (v) openPinSetup(); else { S.s.lock = { on: false, salt: '', hash: '' }; S.commit(); toast('قفل برنامه غیرفعال شد'); } })),
        rowT('مخفی‌کردن از نمای برنامه‌های اخیر', 'جلوگیری از اسکرین‌شات و پیش‌نمایش', toggle(S.s.secure, v => set('secure', v)))),
      sec('داده‌ها'), h('div', { class: 'card vstack' }, h('button', { class: 'btn ghost block', onclick: openBackup }, 'پشتیبان‌گیری و بازیابی'),
        h('button', { class: 'btn danger block', onclick: async () => { if (!await confirmBox('همهٔ حساب‌ها، تراکنش‌ها و تنظیمات برای همیشه پاک می‌شوند. قبلاً پشتیبان گرفته‌اید؟', 'حذف کامل اطلاعات', true)) return; if (!await confirmBox('این کار برگشت‌پذیر نیست. مطمئنید؟', 'بله، پاک کن', true)) return; S.wipe(); location.reload(); } }, 'حذف کامل اطلاعات برنامه')));
  });
}

// ---------- بیشتر ----------
export function morePage(nav) {
  const items = [['🏦', 'حساب‌ها و کارت‌ها', openAccounts], ['🤝', 'بدهی و طلب', openDebts], ['🧾', 'اقساط', openInstallments], ['🎯', 'اهداف پس‌انداز', openGoals], ['📅', 'تقویم مالی', openCalendar], ['🏷', 'دسته‌بندی‌ها', openCategories], ['🔁', 'تراکنش‌های تکرارشونده', openRecurring], ['⏰', 'یادآوری‌ها', openReminders], ['🧮', 'ابزارهای مالی', openTools], ['📤', 'خروجی Excel / PDF', openExport], ['🩺', 'سلامت داده‌ها', openDataHealth], ['🎨', 'تم و ظاهر', openThemes], ['💾', 'پشتیبان‌گیری و بازیابی', openBackup], ['⚙️', 'تنظیمات', () => openSettings(nav.applyAll)], ['ℹ️', 'درباره برنامه', openAbout]];
  return h('div', { class: 'card menu', style: { padding: '4px 14px' } }, items.map(it => h('button', { class: 'mi tap', style: { width: '100%', textAlign: 'right' }, onclick: it[2] }, h('div', { class: 'ci' }, it[0]), h('div', { class: 'grow bold' }, it[1]), icon('chev'))));
}
function openAbout() {
  openSheet('درباره برنامه', () => h('div', { style: { textAlign: 'center' } }, h('img', { class: 'logo-s', src: 'img/logo.svg', alt: '', style: { margin: '0 auto 8px' } }), h('h2', { style: { margin: '4px 0' } }, 'سیم‌وزر'), h('div', { class: 'muted' }, 'SimoZar • نسخه ' + dg(APP_VERSION)), h('p', { class: 'muted' }, 'پول‌ات را بشناس، آینده‌ات را بساز'),
    h('div', { class: 'card', style: { textAlign: 'right' } }, h('div', { class: 'kv' }, h('span', null, 'سازنده'), h('span', { class: 'bold' }, 'حمید یارعلی (Hamid Yarali)')), h('div', { class: 'kv' }, h('span', null, 'ذخیره‌سازی'), h('span', { class: 'bold' }, 'فقط روی همین دستگاه')), h('div', { class: 'kv' }, h('span', null, 'اینترنت'), h('span', { class: 'bold' }, 'لازم نیست')), h('div', { class: 'kv' }, h('span', null, 'فونت'), h('span', { class: 'bold' }, 'وزیرمتن (مجوز OFL)'))),
    h('p', { class: 'small muted' }, 'هیچ اطلاعاتی جمع‌آوری یا ارسال نمی‌شود. برنامه هیچ مجوز (permission) ی از سیستم نمی‌خواهد.')));
}

// ---------- معرفی و شروع ----------
export function showOnboarding(done) {
  const slides = [['💸', 'مدیریت همهٔ درآمدها و هزینه‌ها', 'هر تراکنش را در چند ثانیه ثبت کنید و موجودی حساب‌هایتان همیشه دقیق بماند.'], ['🤝', 'کنترل بدهی‌ها و اقساط', 'سررسیدها را ببینید و پرداخت‌ها را مرحله‌به‌مرحله ثبت کنید.'], ['🎯', 'برنامه‌ریزی بودجه', 'برای هر دسته سقف تعیین کنید و پیش از عبور از آن هشدار بگیرید.'], ['📊', 'تحلیل کامل وضعیت مالی', 'نمودارها و گزارش‌ها از داده‌های واقعی خودتان ساخته می‌شوند — کاملاً آفلاین.']];
  const root = h('div', { class: 'lock', style: { justifyContent: 'space-between', padding: 'calc(env(safe-area-inset-top,0px) + 16px) 20px calc(env(safe-area-inset-bottom,0px) + 20px)' } }); document.body.appendChild(root);
  let i = 0; const st = { unit: 'toman', cal: 'jalali', defaults: true }; let accName = null, accOpen = null;
  const finish = (skip) => { if (!skip && accName && accName.value.trim()) { const o = accOpen.raw() ? accOpen.get() : 0; try { S.addAccount({ name: accName.value.trim(), type: 'bank', opening: o || 0 }); } catch (e) { /* ignore */ } }
    S.s.unit = st.unit; S.s.calendar = st.cal; S.s.onboarded = true; if (st.defaults || skip) S.ensureDefaultCategories(); S.commit(); root.remove(); done(); };
  function draw() {
    clear(root);
    root.appendChild(h('div', { class: 'hstack', style: { width: '100%', justifyContent: 'flex-end' } }, h('button', { class: 'link', onclick: () => finish(true) }, 'رد کردن')));
    if (i < slides.length) { const s = slides[i]; root.appendChild(h('div', { class: 'ob' }, i === 0 ? h('img', { class: 'logo-art', src: 'img/logo.svg', alt: '' }) : h('div', { class: 'art' }, s[0]), h('h2', null, s[1]), h('p', null, s[2])));
      root.appendChild(h('div', { style: { width: '100%' } }, h('div', { class: 'dotsrow' }, slides.concat([0]).map((x, k) => h('i', { class: k === i ? 'on' : '' }))), h('button', { class: 'btn block', onclick: () => { i++; draw(); } }, i === slides.length - 1 ? 'شروع تنظیم' : 'بعدی'))); }
    else {
      accName = h('input', { class: 'input', placeholder: 'مثلاً: حساب ملی یا پول نقد' }); accOpen = amountInput(null);
      root.appendChild(h('div', { style: { width: '100%', maxWidth: '420px', overflowY: 'auto' } }, h('h2', { style: { textAlign: 'center' } }, 'تنظیم سریع'), field('واحد پول', chips([{ v: 'toman', l: 'تومان' }, { v: 'rial', l: 'ریال' }], st.unit, v => (st.unit = v))), field('تقویم', chips([{ v: 'jalali', l: 'شمسی' }, { v: 'gregorian', l: 'میلادی' }], st.cal, v => (st.cal = v))), field('رنگ برنامه', chips(ACCENTS.map(a => ({ v: a.id, l: a.name })), S.s.accent, v => { S.s.accent = v; S.save(); S.listeners.forEach(f => f()); })),
        field('اولین حساب (اختیاری)', accName), field('موجودی اولیه (اختیاری)', accOpen), h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 't' }, 'دریافت دسته‌بندی‌های پیش‌فرض')), toggle(true, v => (st.defaults = v)))));
      root.appendChild(h('div', { style: { width: '100%' } }, h('button', { class: 'btn block', onclick: () => finish(false) }, 'ورود به برنامه')));
    }
  }
  draw();
}
