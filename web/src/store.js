// هستهٔ داده و منطق مالی — بدون وابستگی به DOM (قابل تست در Node)
import * as J from './jalali.js';
import { MAX_RIAL } from './money.js';

export const SCHEMA = 1;
/** تراکنش «عملیاتی» (درآمد/هزینهٔ واقعی)؛ پرداخت بدهی/دریافت طلب و اصلاح موجودی جزو آن نیستند */
export const isOp = t => t.src !== 'debt' && t.src !== 'adj';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const ACCOUNT_TYPES = [
  ['bank', 'حساب بانکی'], ['card', 'کارت بانکی'], ['cash', 'پول نقد'], ['wallet', 'کیف پول'],
  ['saving', 'حساب پس‌انداز'], ['invest', 'سرمایه‌گذاری شخصی'], ['usd', 'حساب دلاری'], ['fx', 'حساب ارزی'], ['custom', 'سفارشی']
];
export const PALETTE = ['#0E9F6E', '#155EEF', '#7A5AF8', '#F79009', '#F04438', '#06AED4', '#EE46BC', '#667085', '#103B8C'];

const EXP = ['خوراک و مواد غذایی', 'مسکن', 'اجاره', 'قبض‌ها', 'حمل‌ونقل', 'سوخت', 'درمان', 'دارو', 'پوشاک', 'خرید', 'تفریح', 'آموزش', 'سفر', 'خانواده', 'کودک', 'ورزش', 'اشتراک‌ها', 'مالیات', 'بیمه', 'هدیه', 'سایر'];
const INC = ['درآمد شغلی', 'درآمد جانبی', 'پاداش', 'فروش دارایی', 'سایر'];
const EXP_ICON = ['🍽', '🏠', '🔑', '💡', '🚌', '⛽', '🩺', '💊', '👕', '🛍', '🎬', '🎓', '✈️', '👨‍👩‍👧', '🧸', '🏃', '🔁', '🧾', '🛡', '🎁', '•'];
const INC_ICON = ['💼', '🧩', '🏅', '🏷', '•'];

export function defaultCategories() {
  const out = [];
  EXP.forEach((n, i) => out.push({ id: 'ce' + i, name: n, kind: 'expense', icon: EXP_ICON[i], color: PALETTE[i % PALETTE.length], parent: null, archived: false }));
  INC.forEach((n, i) => out.push({ id: 'ci' + i, name: n, kind: 'income', icon: INC_ICON[i], color: PALETTE[(i + 2) % PALETTE.length], parent: null, archived: false }));
  return out;
}

export function emptyData() {
  return {
    v: SCHEMA,
    settings: {
      name: '', theme: 'system', unit: 'toman', unitLabel: '', unitFactor: 10, decimals: 0,
      calendar: 'jalali', digits: 'fa', hide: false, secure: false,
      lock: { on: false, salt: '', hash: '' }, onboarded: false, remindDays: 3, budgetWarn: 80,
      lastRun: '', accent: 'simozar', darkStyle: 'navy', heroStyle: 'gradient', fontScale: '1', autoLock: 0, lastBackup: '',
      home: { cards: true, health: true, insights: true, flow: true, cats: true, budget: true, reminders: true, recent: true }
    },
    accounts: [], categories: [], txs: [], debts: [], insts: [], budgets: [], goals: [], recs: [], templates: [], gen: {}, history: []
  };
}

export class Store {
  constructor(storage, key) {
    this.storage = storage || null;
    this.key = key || 'dk.data.v1';
    this.d = emptyData();
    this.listeners = [];
    this._t = null;
    this.load();
  }
  load() {
    let raw = null;
    try {
      raw = this.storage && this.storage.getItem(this.key);
      if (raw) { const o = JSON.parse(raw); this.d = this.migrate(o); return; }
    } catch (e) {
      // داده خراب یا ناسازگار: نسخهٔ خام را نگه می‌داریم تا با ذخیرهٔ بعدی از بین نرود
      try { if (raw && this.storage) this.storage.setItem(this.key + '.corrupt', raw); } catch (e2) { /* ignore */ }
    }
    this.d = emptyData();
  }
  /** ارتقای داده‌های نسخه‌های قدیمی: پیش‌فرض‌های جدید به تنظیمات/آرایه‌های قدیمی اضافه می‌شوند */
  migrate(o) {
    const base = emptyData(), os = (o && o.settings) || {};
    const d = Object.assign({}, base, o);
    d.settings = Object.assign({}, base.settings, os);
    d.settings.lock = Object.assign({}, base.settings.lock, os.lock || {});
    d.settings.home = Object.assign({}, base.settings.home, os.home || {});
    ['accounts', 'categories', 'txs', 'debts', 'insts', 'budgets', 'goals', 'recs', 'templates', 'history'].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
    if (!d.gen || typeof d.gen !== 'object') d.gen = {};
    return d;
  }
  save() {
    clearTimeout(this._t);
    try { this.storage && this.storage.setItem(this.key, JSON.stringify(this.d)); return true; } catch (e) { return false; }
  }
  commit() { this.save(); this.listeners.forEach(f => f()); }
  onChange(f) { this.listeners.push(f); return () => { this.listeners = this.listeners.filter(x => x !== f); }; }
  snapshot() { return JSON.stringify(this.d); }
  restore(snap) { this.d = this.migrate(JSON.parse(snap)); this.commit(); }
  get s() { return this.d.settings; }
  get cal() { return this.d.settings.calendar; }

  // ---------- ابزارهای عمومی ----------
  cat(id) { return this.d.categories.find(c => c.id === id) || null; }
  acc(id) { return this.d.accounts.find(a => a.id === id) || null; }
  catName(id) { const c = this.cat(id); return c ? c.name : 'بدون دسته'; }

  // ---------- حساب‌ها ----------
  addAccount(a) {
    const acc = Object.assign({ id: uid(), name: '', bank: '', type: 'bank', opening: 0, color: PALETTE[0], icon: '', note: '', last4: '', archived: false }, a);
    if (!acc.name.trim()) throw new Error('نام حساب را وارد کنید.');
    if (!Number.isInteger(acc.opening) || Math.abs(acc.opening) > MAX_RIAL) throw new Error('موجودی اولیه نامعتبر است.');
    this.d.accounts.push(acc); this.commit(); return acc;
  }
  updateAccount(id, patch) {
    const a = this.acc(id); if (!a) throw new Error('حساب پیدا نشد.');
    if (patch.name !== undefined && !String(patch.name).trim()) throw new Error('نام حساب را وارد کنید.');
    Object.assign(a, patch); this.commit(); return a;
  }
  accountUsage(id) {
    return this.d.txs.filter(t => t.acc === id || t.to === id).length +
      this.d.debts.reduce((n, x) => n + x.payments.filter(p => p.acc === id).length, 0) +
      this.d.insts.filter(i => i.acc === id).length;
  }
  /** حذف حساب: فقط وقتی تراکنشی ندارد؛ در غیر این صورت باید بایگانی شود */
  deleteAccount(id) {
    if (this.accountUsage(id) > 0) throw new Error('این حساب تراکنش دارد. آن را بایگانی کنید یا ابتدا تراکنش‌ها را منتقل/حذف کنید.');
    this.d.accounts = this.d.accounts.filter(a => a.id !== id);
    this.d.recs.forEach(r => { if (r.acc === id) r.active = false; });
    this.commit();
  }
  balance(id) {
    const a = this.acc(id); if (!a) return 0;
    let b = a.opening;
    for (const t of this.d.txs) {
      if (t.type === 'income' && t.acc === id) b += t.amount;
      else if (t.type === 'expense' && t.acc === id) b -= t.amount;
      else if (t.type === 'transfer') { if (t.to === id) b += t.amount; if (t.acc === id) b -= t.amount; }
    }
    return b;
  }
  totalBalance(includeArchived) {
    return this.d.accounts.filter(a => includeArchived || !a.archived).reduce((s, a) => s + this.balance(a.id), 0);
  }

  // ---------- تراکنش‌ها ----------
  _checkTx(t) {
    if (!['income', 'expense', 'transfer'].includes(t.type)) throw new Error('نوع تراکنش نامعتبر است.');
    if (!Number.isInteger(t.amount) || t.amount <= 0) throw new Error('مبلغ باید بزرگ‌تر از صفر باشد.');
    if (t.amount > MAX_RIAL) throw new Error('مبلغ بیش از حد بزرگ است.');
    if (!t.acc || !this.acc(t.acc)) throw new Error('یک حساب انتخاب کنید.');
    if (!J.validISO(t.date)) throw new Error('تاریخ نامعتبر است.');
    if (t.type === 'transfer') {
      if (!t.to || !this.acc(t.to)) throw new Error('حساب مقصد را انتخاب کنید.');
      if (t.to === t.acc) throw new Error('حساب مبدأ و مقصد نباید یکی باشد.');
    }
  }
  addTx(x) {
    const t = Object.assign({ id: uid(), type: 'expense', amount: 0, title: '', cat: null, acc: null, to: null, date: J.today(), time: J.nowTime(), note: '', tags: [], src: '', ref: null, parent: null, rec: null, att: false }, x);
    this._checkTx(t);
    this.d.txs.push(t);
    if (t.type === 'transfer' && x.fee > 0) {
      // کارمزد جداگانه به‌عنوان هزینه، مرتبط با انتقال
      this.d.txs.push({ id: uid(), type: 'expense', amount: x.fee, title: 'کارمزد انتقال', cat: null, acc: t.acc, to: null, date: t.date, time: t.time, note: '', tags: [], src: 'fee', ref: null, parent: t.id, rec: null });
    }
    delete t.fee;
    this.commit(); return t;
  }
  updateTx(id, patch) {
    const t = this.d.txs.find(x => x.id === id); if (!t) throw new Error('تراکنش پیدا نشد.');
    const next = Object.assign({}, t, patch);
    this._checkTx(next);
    Object.assign(t, patch);
    // کارمزد مرتبط هم با تاریخ/حساب هماهنگ می‌ماند
    this.d.txs.filter(x => x.parent === id).forEach(f => { f.date = t.date; f.time = t.time; f.acc = t.acc; });
    this.commit(); return t;
  }
  /** حذف تراکنش و پاک‌سازی رکوردهای وابسته (پرداخت بدهی/قسط/هدف، کارمزد) */
  deleteTx(id) {
    const t = this.d.txs.find(x => x.id === id); if (!t) return;
    const kill = new Set([id]);
    this.d.txs.filter(x => x.parent === id).forEach(x => kill.add(x.id));
    this.d.debts.forEach(dt => { dt.payments = dt.payments.filter(p => !kill.has(p.txId)); });
    this.d.insts.forEach(i => { i.paid = i.paid.filter(p => !kill.has(p.txId)); });
    this.d.goals.forEach(g => { g.contribs = g.contribs.filter(c => !kill.has(c.txId)); });
    this.d.txs = this.d.txs.filter(x => !kill.has(x.id));
    this.commit();
  }
  deleteTxs(ids) { ids.forEach(i => { const t = this.d.txs.find(x => x.id === i); if (t && !t.parent) this._delSilent(i); }); this.commit(); }
  _delSilent(id) { const s = this.save; this.save = () => true; const c = this.commit; this.commit = () => {}; try { this.deleteTx(id); } finally { this.save = s; this.commit = c; } }

  /** فیلتر تراکنش‌ها */
  query(f) {
    const q = f || {};
    const text = (q.text || '').trim().toLowerCase();
    return this.d.txs.filter(t => {
      if (q.from && t.date < q.from) return false;
      if (q.to && t.date > q.to) return false;
      if (q.type && t.type !== q.type) return false;
      if (q.acc && t.acc !== q.acc && t.to !== q.acc) return false;
      if (q.cat && t.cat !== q.cat) return false;
      if (q.min != null && t.amount < q.min) return false;
      if (q.max != null && t.amount > q.max) return false;
      if (q.noSys && !isOp(t)) return false;
      if (text) {
        const hay = (t.title + ' ' + t.note + ' ' + (t.tags || []).join(' ') + ' ' + this.catName(t.cat)).toLowerCase();
        if (hay.indexOf(text) < 0) return false;
      }
      return true;
    }).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time) || (b.id > a.id ? 1 : -1));
  }
  /** جمع درآمد/هزینه عملیاتی (وصول طلب و پرداخت بدهی، درآمد/هزینهٔ عملیاتی حساب نمی‌شوند) */
  totals(from, to, accId) {
    let inc = 0, exp = 0;
    for (const t of this.d.txs) {
      if (t.date < from || t.date > to) continue;
      if (accId && t.acc !== accId) continue;
      if (!isOp(t)) continue;
      if (t.type === 'income') inc += t.amount; else if (t.type === 'expense') exp += t.amount;
    }
    return { income: inc, expense: exp, net: inc - exp };
  }
  /** جریان نقدی واقعی: همهٔ ورودی/خروجی پول (به‌جز انتقال داخلی) */
  cashflow(from, to, accId) {
    let inn = 0, out = 0;
    for (const t of this.d.txs) {
      if (t.date < from || t.date > to) continue;
      if (accId && t.acc !== accId) continue;
      if (t.type === 'income') inn += t.amount; else if (t.type === 'expense') out += t.amount;
    }
    return { in: inn, out, net: inn - out };
  }
  byCategory(from, to, kind, accId) {
    const m = {};
    for (const t of this.d.txs) {
      if (t.type !== kind || !isOp(t) || t.date < from || t.date > to) continue;
      if (accId && t.acc !== accId) continue;
      const k = t.cat || '_none';
      m[k] = (m[k] || 0) + t.amount;
    }
    return Object.keys(m).map(k => ({ cat: k === '_none' ? null : k, amount: m[k] })).sort((a, b) => b.amount - a.amount);
  }

  // ---------- دسته‌بندی ----------
  addCategory(c) {
    const cat = Object.assign({ id: uid(), name: '', kind: 'expense', icon: '•', color: PALETTE[0], parent: null, archived: false }, c);
    if (!cat.name.trim()) throw new Error('نام دسته را وارد کنید.');
    this.d.categories.push(cat); this.commit(); return cat;
  }
  updateCategory(id, p) { const c = this.cat(id); if (!c) return; Object.assign(c, p); this.commit(); }
  catUsage(id) { return this.d.txs.filter(t => t.cat === id).length + this.d.budgets.filter(b => b.cat === id).length; }
  deleteCategory(id) {
    if (this.d.categories.some(c => c.parent === id)) throw new Error('ابتدا زیردسته‌ها را حذف کنید.');
    if (this.catUsage(id) > 0) throw new Error('این دسته در تراکنش یا بودجه استفاده شده است؛ آن را بایگانی کنید.');
    this.d.categories = this.d.categories.filter(c => c.id !== id); this.commit();
  }
  ensureDefaultCategories() {
    if (this.d.categories.length === 0) { this.d.categories = defaultCategories(); this.commit(); }
  }
  /** پیشنهاد دستهٔ هوشمند محلی براساس عنوان‌های قبلی */
  suggestCategory(title, kind) {
    const t = (title || '').trim().toLowerCase(); if (t.length < 2) return null;
    const score = {};
    for (const x of this.d.txs) {
      if (x.type !== kind || !x.cat || !x.title) continue;
      const xt = x.title.toLowerCase();
      if (xt === t) score[x.cat] = (score[x.cat] || 0) + 3;
      else if (xt.indexOf(t) >= 0 || t.indexOf(xt) >= 0) score[x.cat] = (score[x.cat] || 0) + 1;
    }
    let best = null, bs = 0; for (const k in score) if (score[k] > bs) { bs = score[k]; best = k; }
    return best;
  }

  // ---------- بدهی و طلب ----------
  addDebt(x) {
    const d = Object.assign({ id: uid(), kind: 'debt', party: '', total: 0, created: J.today(), due: '', note: '', phone: '', payments: [] }, x);
    if (!d.party.trim()) throw new Error('نام شخص یا مجموعه را وارد کنید.');
    if (!Number.isInteger(d.total) || d.total <= 0) throw new Error('مبلغ کل باید بزرگ‌تر از صفر باشد.');
    if (d.due && !J.validISO(d.due)) throw new Error('تاریخ سررسید نامعتبر است.');
    this.d.debts.push(d); this.commit(); return d;
  }
  debtPaid(d) { return d.payments.reduce((s, p) => s + p.amount, 0); }
  debtRemaining(d) { return Math.max(0, d.total - this.debtPaid(d)); }
  debtStatus(d, now) {
    if (this.debtRemaining(d) === 0) return 'settled';
    if (d.due && d.due < (now || J.today())) return 'overdue';
    return 'pending';
  }
  /** پرداخت/دریافت بخشی؛ فقط با ثبت جریان واقعی پول روی حساب */
  payDebt(id, { amount, acc, date }) {
    const d = this.d.debts.find(x => x.id === id); if (!d) throw new Error('مورد پیدا نشد.');
    if (!Number.isInteger(amount) || amount <= 0) throw new Error('مبلغ باید بزرگ‌تر از صفر باشد.');
    if (amount > this.debtRemaining(d)) throw new Error('مبلغ از مانده بیشتر است.');
    if (!acc || !this.acc(acc)) throw new Error('حساب را انتخاب کنید.');
    const type = d.kind === 'debt' ? 'expense' : 'income';
    const pid = uid();
    const tx = Object.assign({ id: uid(), type, amount, title: (d.kind === 'debt' ? 'پرداخت بدهی به ' : 'دریافت طلب از ') + d.party, cat: null, acc, to: null, date: date || J.today(), time: J.nowTime(), note: '', tags: [], src: 'debt', ref: { k: 'debt', id, pid }, parent: null, rec: null });
    this._checkTx(tx);
    this.d.txs.push(tx);
    d.payments.push({ id: pid, amount, date: tx.date, acc, txId: tx.id });
    this.commit(); return tx;
  }
  deleteDebt(id) {
    // تراکنش‌های مرتبط هم برمی‌گردند تا موجودی درست بماند
    const d = this.d.debts.find(x => x.id === id); if (!d) return;
    const ids = new Set(d.payments.map(p => p.txId));
    this.d.txs = this.d.txs.filter(t => !ids.has(t.id));
    this.d.debts = this.d.debts.filter(x => x.id !== id);
    this.commit();
  }

  // ---------- اقساط ----------
  addInstallment(x) {
    const i = Object.assign({ id: uid(), name: '', total: 0, count: 1, amount: 0, first: J.today(), period: 'monthly', acc: null, paid: [], note: '' }, x);
    if (!i.name.trim()) throw new Error('نام قسط را وارد کنید.');
    if (!Number.isInteger(i.count) || i.count < 1 || i.count > 600) throw new Error('تعداد اقساط نامعتبر است.');
    if (!Number.isInteger(i.amount) || i.amount <= 0) throw new Error('مبلغ هر قسط نامعتبر است.');
    if (!i.total) i.total = i.amount * i.count;
    if (!J.validISO(i.first)) throw new Error('تاریخ اولین قسط نامعتبر است.');
    this.d.insts.push(i); this.commit(); return i;
  }
  instDue(i, n) { return J.addPeriod(i.first, i.period === 'weekly' ? 'weekly' : i.period === 'yearly' ? 'yearly' : 'monthly', n - 1, this.cal); }
  instSchedule(i, now) {
    const t = now || J.today(), rd = this.d.settings.remindDays;
    const out = [];
    for (let n = 1; n <= i.count; n++) {
      const due = this.instDue(i, n);
      const p = i.paid.find(x => x.n === n);
      let st = 'unpaid';
      if (p) st = 'paid';
      else if (due < t) st = 'overdue';
      else if (due === t) st = 'today';
      else if (J.diffDays(due, t) <= rd) st = 'near';
      out.push({ n, due, status: st, paid: p || null });
    }
    return out;
  }
  payInstallment(id, n, { acc, date }) {
    const i = this.d.insts.find(x => x.id === id); if (!i) throw new Error('قسط پیدا نشد.');
    if (n < 1 || n > i.count) throw new Error('شمارهٔ قسط نامعتبر است.');
    if (i.paid.some(p => p.n === n)) throw new Error('این قسط قبلاً پرداخت شده است.');
    const a = acc || i.acc;
    const tx = { id: uid(), type: 'expense', amount: i.amount, title: 'قسط ' + i.name + ' (' + n + '/' + i.count + ')', cat: null, acc: a, to: null, date: date || J.today(), time: J.nowTime(), note: '', tags: [], src: 'inst', ref: { k: 'inst', id, n }, parent: null, rec: null };
    this._checkTx(tx);
    this.d.txs.push(tx);
    i.paid.push({ n, date: tx.date, txId: tx.id });
    this.commit(); return tx;
  }
  deleteInstallment(id) {
    const i = this.d.insts.find(x => x.id === id); if (!i) return;
    const ids = new Set(i.paid.map(p => p.txId));
    this.d.txs = this.d.txs.filter(t => !ids.has(t.id));
    this.d.insts = this.d.insts.filter(x => x.id !== id); this.commit();
  }

  // ---------- بودجه ----------
  /** بازهٔ فعلی یک بودجه */
  budgetRange(b, now) {
    const t = now || J.today();
    if (b.period === 'week') { const s = J.startOfWeek(t); return [s, J.addDays(s, 6)]; }
    if (b.period === 'year') return J.yearRange(t, this.cal);
    if (b.period === 'custom') return [b.from, b.to];
    return J.monthRange(t, this.cal);
  }
  addBudget(x) {
    const b = Object.assign({ id: uid(), cat: null, amount: 0, period: 'month', warn: this.d.settings.budgetWarn, from: '', to: '' }, x);
    if (!Number.isInteger(b.amount) || b.amount <= 0) throw new Error('سقف بودجه باید بزرگ‌تر از صفر باشد.');
    if (b.period === 'custom' && (!J.validISO(b.from) || !J.validISO(b.to) || b.to < b.from)) throw new Error('بازهٔ سفارشی نامعتبر است.');
    if (this.d.budgets.some(o => o.cat === b.cat && o.period === b.period && o.period !== 'custom')) throw new Error('برای این دسته و دوره قبلاً بودجه تعریف شده است.');
    this.d.budgets.push(b); this.commit(); return b;
  }
  budgetStatus(b, now) {
    const [from, to] = this.budgetRange(b, now);
    let spent = 0;
    for (const t of this.d.txs) {
      if (t.type !== 'expense' || !isOp(t) || t.date < from || t.date > to) continue;
      if (b.cat) { // دسته و زیردسته‌هایش
        const c = this.cat(t.cat);
        if (t.cat !== b.cat && !(c && c.parent === b.cat)) continue;
      }
      spent += t.amount;
    }
    const pct = b.amount ? spent / b.amount * 100 : 0;
    const level = pct >= 100 ? 'over' : pct >= (b.warn || 80) ? 'near' : 'ok';
    return { spent, left: b.amount - spent, pct, level, from, to };
  }
  copyLastMonthBudgets() {
    // بودجه‌ها دوره‌ای‌اند؛ برای ماه جدید فقط بودجه‌های «سفارشی» منقضی را به ماه جاری کپی می‌کنیم
    const t = J.today(); const [from, to] = J.monthRange(t, this.cal); let n = 0;
    this.d.budgets.filter(b => b.period === 'custom' && b.to < t).forEach(b => {
      this.d.budgets.push(Object.assign({}, b, { id: uid(), from, to })); n++;
    });
    this.commit(); return n;
  }

  // ---------- اهداف پس‌انداز ----------
  addGoal(x) {
    const g = Object.assign({ id: uid(), title: '', target: 0, deadline: '', note: '', contribs: [] }, x);
    if (!g.title.trim()) throw new Error('عنوان هدف را وارد کنید.');
    if (!Number.isInteger(g.target) || g.target <= 0) throw new Error('مبلغ هدف باید بزرگ‌تر از صفر باشد.');
    this.d.goals.push(g); this.commit(); return g;
  }
  goalSaved(g) { return g.contribs.reduce((s, c) => s + c.amount, 0); }
  /** واریز به هدف؛ اگر مبدأ و مقصد داده شود، «انتقال» ثبت می‌شود (نه درآمد) */
  contribute(id, { amount, date, from, to }) {
    const g = this.d.goals.find(x => x.id === id); if (!g) throw new Error('هدف پیدا نشد.');
    if (!Number.isInteger(amount) || amount <= 0) throw new Error('مبلغ باید بزرگ‌تر از صفر باشد.');
    let txId = null; const cid = uid();
    if (from && to) {
      const tx = this.addTxNoCommit({ type: 'transfer', amount, acc: from, to, date: date || J.today(), title: 'واریز به هدف: ' + g.title, src: 'goal', ref: { k: 'goal', id, cid } });
      txId = tx.id;
    } else if (from || to) throw new Error('برای ثبت انتقال، هر دو حساب مبدأ و مقصد را انتخاب کنید (یا هر دو را خالی بگذارید).');
    g.contribs.push({ id: cid, amount, date: date || J.today(), txId });
    this.commit(); return g;
  }
  addTxNoCommit(x) {
    const t = Object.assign({ id: uid(), type: 'expense', amount: 0, title: '', cat: null, acc: null, to: null, date: J.today(), time: J.nowTime(), note: '', tags: [], src: '', ref: null, parent: null, rec: null }, x);
    this._checkTx(t); this.d.txs.push(t); return t;
  }
  deleteGoal(id) {
    const g = this.d.goals.find(x => x.id === id); if (!g) return;
    const ids = new Set(g.contribs.map(c => c.txId).filter(Boolean));
    this.d.txs = this.d.txs.filter(t => !ids.has(t.id));
    this.d.goals = this.d.goals.filter(x => x.id !== id); this.commit();
  }

  // ---------- تراکنش تکرارشونده ----------
  addRecurring(x) {
    const r = Object.assign({ id: uid(), type: 'expense', title: '', amount: 0, cat: null, acc: null, period: 'monthly', start: J.today(), end: '', active: true, variable: false, last: '' }, x);
    if (!Number.isInteger(r.amount) || r.amount <= 0) throw new Error('مبلغ باید بزرگ‌تر از صفر باشد.');
    if (!r.acc || !this.acc(r.acc)) throw new Error('یک حساب انتخاب کنید.');
    if (!J.validISO(r.start)) throw new Error('تاریخ شروع نامعتبر است.');
    if (r.end && (!J.validISO(r.end) || r.end < r.start)) throw new Error('تاریخ پایان نامعتبر است.');
    this.d.recs.push(r); this.commit(); return r;
  }
  recNext(r) {
    if (!r.last) return r.start;
    return J.addPeriod(r.start, r.period, this.recIndex(r, r.last) + 1, this.cal);
  }
  recIndex(r, date) { let n = 0; let d = r.start; while (d < date && n < 5000) { n++; d = J.addPeriod(r.start, r.period, n, this.cal); } return n; }
  /** ایجاد تراکنش‌های سررسیده تا امروز؛ با کلید یکتا از ثبت دوباره جلوگیری می‌شود */
  runRecurring(now) {
    const t = now || J.today(); let created = 0;
    for (const r of this.d.recs) {
      if (!r.active) continue;
      let n = r.last ? this.recIndex(r, r.last) + 1 : 0, guard = 0;
      for (; guard < 800; guard++, n++) {
        const date = J.addPeriod(r.start, r.period, n, this.cal);
        if (date > t || (r.end && date > r.end)) break;
        const key = r.id + ':' + date;
        if (!this.d.gen[key]) {
          if (this.acc(r.acc)) {
            this.d.txs.push({ id: uid(), type: r.type, amount: r.amount, title: r.title, cat: r.cat, acc: r.acc, to: null, date, time: '08:00', note: '', tags: [], src: '', ref: null, parent: null, rec: r.id });
            created++;
          }
          this.d.gen[key] = 1;
        }
        r.last = date;
      }
    }
    if (created || true) this.commit();
    return created;
  }

  // ---------- یادآوری‌ها (کاملاً داخل برنامه) ----------
  reminders(now) {
    const t = now || J.today(), rd = this.d.settings.remindDays, out = [];
    for (const i of this.d.insts) for (const s of this.instSchedule(i, t)) {
      if (s.status === 'paid' || s.status === 'unpaid') continue;
      out.push({ kind: 'inst', ref: i.id, date: s.due, level: s.status === 'overdue' ? 'danger' : 'warn', title: 'قسط ' + i.name + ' (' + s.n + '/' + i.count + ')', amount: i.amount, status: s.status });
    }
    for (const d of this.d.debts) {
      const rem = this.debtRemaining(d); if (!rem || !d.due) continue;
      const diff = J.diffDays(d.due, t);
      if (diff <= rd) out.push({ kind: d.kind, ref: d.id, date: d.due, level: diff < 0 ? 'danger' : 'warn', title: (d.kind === 'debt' ? 'سررسید بدهی به ' : 'موعد دریافت طلب از ') + d.party, amount: rem, status: diff < 0 ? 'overdue' : diff === 0 ? 'today' : 'near' });
    }
    for (const b of this.d.budgets) {
      const st = this.budgetStatus(b, t);
      if (st.level !== 'ok') out.push({ kind: 'budget', ref: b.id, date: t, level: st.level === 'over' ? 'danger' : 'warn', title: (st.level === 'over' ? 'عبور از سقف بودجه ' : 'نزدیک سقف بودجه ') + (b.cat ? this.catName(b.cat) : 'کل'), amount: st.spent, status: st.level });
    }
    return out.sort((a, b) => a.date.localeCompare(b.date));
  }

  // ---------- اصلاح موجودی (تطبیق با موجودی واقعی بانک) ----------
  adjustBalance(accId, target, date) {
    const a = this.acc(accId); if (!a) throw new Error('حساب پیدا نشد.');
    if (!Number.isInteger(target) || Math.abs(target) > MAX_RIAL) throw new Error('مبلغ نامعتبر است.');
    const diff = target - this.balance(accId); if (diff === 0) return null;
    return this.addTx({ type: diff > 0 ? 'income' : 'expense', amount: Math.abs(diff), acc: accId, title: 'اصلاح موجودی', src: 'adj', date: date || J.today() });
  }

  // ---------- قالب تراکنش ----------
  addTemplate(x) {
    const t = Object.assign({ id: uid(), name: '', type: 'expense', amount: 0, cat: null, acc: null, title: '' }, x);
    if (!t.name.trim()) throw new Error('نام قالب را وارد کنید.');
    if (!Number.isInteger(t.amount) || t.amount <= 0) throw new Error('مبلغ قالب نامعتبر است.');
    this.d.templates.push(t); this.commit(); return t;
  }
  deleteTemplate(id) { this.d.templates = this.d.templates.filter(t => t.id !== id); this.commit(); }

  // ---------- سلامت داده ----------
  similarTx(t) {
    const title = (t.title || '').trim().toLowerCase();
    return this.d.txs.find(x => !x.src && x.type === t.type && x.amount === t.amount && x.acc === t.acc && x.date === t.date && (x.title || '').trim().toLowerCase() === title && x.id !== t.id) || null;
  }
  findDuplicates() {
    const m = {};
    this.d.txs.forEach(t => { if (t.src || t.parent) return; const k = [t.type, t.amount, t.acc, t.to, t.date, (t.title || '').trim().toLowerCase()].join('|'); (m[k] = m[k] || []).push(t); });
    return Object.keys(m).map(k => m[k]).filter(g => g.length > 1);
  }
  uncategorized() { return this.d.txs.filter(t => (t.type === 'income' || t.type === 'expense') && !t.cat && !t.src); }

  // ---------- تحلیل‌ها ----------
  monthStats(now) {
    const t = now || J.today(), cal = this.cal, [mf, mt] = J.monthRange(t, cal);
    const [pf, pt] = J.monthRange(J.addMonths(t, -1, cal), cal);
    const elapsed = J.diffDays(t, mf) + 1, len = J.diffDays(mt, mf) + 1;
    const cur = this.totals(mf, mt);
    const prevEnd = J.addDays(pf, elapsed - 1) > pt ? pt : J.addDays(pf, elapsed - 1);
    const prevSoFar = this.totals(pf, prevEnd).expense, prevAll = this.totals(pf, pt);
    const avgDaily = elapsed > 0 ? Math.round(cur.expense / elapsed) : 0;
    const a = this.byCategory(mf, mt, 'expense'), b = this.byCategory(pf, pt, 'expense'); let topCat = null;
    a.forEach(c => { const pv = (b.find(x => x.cat === c.cat) || { amount: 0 }).amount, delta = c.amount - pv; if (pv > 0 && delta > 0 && delta / pv >= 0.25 && (!topCat || delta > topCat.delta)) topCat = { cat: c.cat, delta, pct: delta / pv * 100 }; });
    return { income: cur.income, expense: cur.expense, net: cur.net, elapsed, len, daysLeft: len - elapsed, prevSoFar, prevExpense: prevAll.expense, avgDaily, projected: avgDaily * len, savingsRate: cur.income > 0 ? (cur.income - cur.expense) / cur.income : null, topCat };
  }
  /** امتیاز ۰ تا ۱۰۰ از سه بخش: نرخ پس‌انداز (۴۰)، رعایت بودجه (۳۰)، نبود معوقه (۳۰) */
  healthScore(now) {
    if (!this.d.txs.length) return null;
    const t = now || J.today(), st = this.monthStats(t);
    const sav = st.savingsRate === null ? 20 : Math.max(0, Math.min(1, st.savingsRate / 0.2)) * 40;
    const bs = this.d.budgets.map(b => this.budgetStatus(b, t)); const bud = bs.length ? bs.filter(x => x.level !== 'over').length / bs.length * 30 : 20;
    const overdue = this.d.debts.filter(d => d.kind === 'debt' && this.debtStatus(d, t) === 'overdue').length + this.d.insts.reduce((n, i) => n + this.instSchedule(i, t).filter(x => x.status === 'overdue').length, 0);
    const pay = 30 - Math.min(30, overdue * 10);
    const score = Math.round(sav + bud + pay);
    return { score, savings: Math.round(sav), budget: Math.round(bud), overdue: pay, overdueCount: overdue, label: score >= 80 ? 'عالی' : score >= 60 ? 'خوب' : score >= 40 ? 'متوسط' : 'نیازمند توجه' };
  }
  netWorth() {
    let assets = 0, accLiab = 0; this.d.accounts.filter(a => !a.archived).forEach(a => { const b = this.balance(a.id); if (b >= 0) assets += b; else accLiab += -b; });
    const debt = this.d.debts.filter(d => d.kind === 'debt').reduce((s, d) => s + this.debtRemaining(d), 0);
    const recv = this.d.debts.filter(d => d.kind === 'credit').reduce((s, d) => s + this.debtRemaining(d), 0);
    return { assets, accLiab, debt, receivable: recv, net: assets - accLiab + recv - debt };
  }
  /** پیش‌بینی موجودی کل برای N روز آینده براساس تکرارشونده‌ها، اقساط، سررسید بدهی/طلب و میانگین هزینهٔ متغیر ۳۰ روز اخیر */
  forecast(days, now) {
    const t = now || J.today(), cal = this.cal, end = J.addDays(t, days);
    let varSum = 0; const from30 = J.addDays(t, -29);
    this.d.txs.forEach(x => { if (x.type === 'expense' && !x.src && !x.rec && x.date >= from30 && x.date <= t) varSum += x.amount; });
    const avg = Math.round(varSum / 30), plan = {}, add = (d, v) => { if (d <= t) d = J.addDays(t, 1); if (d > end) return; plan[d] = (plan[d] || 0) + v; };
    this.d.recs.filter(r => r.active).forEach(r => { for (let n = 0; n < 800; n++) { const d = J.addPeriod(r.start, r.period, n, cal); if (d > end || (r.end && d > r.end)) break; if (d > t) add(d, r.type === 'income' ? r.amount : -r.amount); } });
    this.d.insts.forEach(i => this.instSchedule(i, t).forEach(s => { if (s.status !== 'paid') add(s.due, -i.amount); }));
    this.d.debts.forEach(d => { const rem = this.debtRemaining(d); if (rem > 0 && d.due) add(d.due, d.kind === 'debt' ? -rem : rem); });
    let bal = this.totalBalance(); const pts = [{ date: t, balance: bal }], minP = { date: t, balance: bal };
    for (let i = 1; i <= days; i++) { const d = J.addDays(t, i); bal += (plan[d] || 0) - avg; pts.push({ date: d, balance: bal }); if (bal < minP.balance) minP.balance = bal, minP.date = d; }
    return { points: pts, avgDaily: avg, end: bal, min: minP, planned: Object.keys(plan).length };
  }
  monthlyTable(n, now) {
    const t = now || J.today(), cal = this.cal, out = [];
    for (let i = n - 1; i >= 0; i--) { const d = J.addMonths(t, -i, cal), [f, e] = J.monthRange(d, cal), x = this.totals(f, e); out.push({ date: d, from: f, to: e, income: x.income, expense: x.expense, net: x.net }); }
    return out;
  }
  tagTotals(from, to) {
    const m = {};
    this.d.txs.forEach(t => { if (t.date < from || t.date > to || !t.tags || !isOp(t)) return; t.tags.forEach(g => { const o = m[g] = m[g] || { tag: g, count: 0, expense: 0, income: 0 }; o.count++; if (t.type === 'expense') o.expense += t.amount; else if (t.type === 'income') o.income += t.amount; }); });
    return Object.keys(m).map(k => m[k]).sort((a, b) => (b.expense + b.income) - (a.expense + a.income));
  }

  // ---------- پشتیبان ----------
  exportJSON(attachments) { const o = { app: 'SimoZar', schema: SCHEMA, exportedAt: new Date().toISOString(), data: this.d }; if (attachments) o.attachments = attachments; return JSON.stringify(o); }
  /** اعتبارسنجی ساختار پشتیبان پیش از جایگزینی */
  static validateBackup(obj) {
    if (!obj || ['SimoZar', 'DakhloKharj'].indexOf(obj.app) < 0 || !obj.data) throw new Error('این فایل، پشتیبان سیم‌وزر نیست.');
    if (typeof obj.schema !== 'number' || obj.schema > SCHEMA) throw new Error('این پشتیبان با نسخهٔ جدیدتری ساخته شده است.');
    const d = obj.data;
    if (!Array.isArray(d.accounts) || !Array.isArray(d.txs) || !Array.isArray(d.categories)) throw new Error('ساختار فایل پشتیبان ناقص است.');
    for (const t of d.txs) if (!t || !Number.isInteger(t.amount) || !t.id || !t.date) throw new Error('تراکنش نامعتبر در فایل پشتیبان.');
    return true;
  }
  importJSON(text) {
    const obj = JSON.parse(text); Store.validateBackup(obj);
    const lock = this.d.settings.lock;
    this.d = this.migrate(obj.data);
    this.d.settings.lock = lock; // قفل فعلی دستگاه حفظ شود
    this.commit();
  }
  wipe() { this.d = emptyData(); this.commit(); }
  toCSV() {
    const esc = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['id', 'date', 'time', 'type', 'amount_rial', 'title', 'category', 'account', 'to_account', 'tags', 'note']];
    for (const t of this.d.txs.slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)))
      rows.push([t.id, t.date, t.time, t.type, t.amount, t.title, this.catName(t.cat), (this.acc(t.acc) || {}).name || '', (this.acc(t.to) || {}).name || '', (t.tags || []).join(' '), t.note]);
    return '\ufeff' + rows.map(r => r.map(esc).join(',')).join('\r\n');
  }
}
