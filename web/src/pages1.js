import { S, dg, num, money, amt, unit, dateStr, dateShort, dayName, timeStr, rel, PERIODS, pctStr, cmp } from './ctx.js';
import { h, icon, openSheet, toast, confirmBox, field, chips, seg, toggle, select, amountInput, dateField, emptyState, clear, pickImage } from './ui.js';
import * as J from './jalali.js';
import { barChart, lineChart, donut, progress } from './charts.js';
import { RANGES, rangeOf, prevRange, flowBuckets, balanceTrend, catColor, txVisual, txTitle, buildInsights, sparkline, ringSvg } from './lib.js';
import { openAccountForm, openAccountDetail } from './pages3.js';
import { openBackup } from './pages4.js';
import { putImg, getImg, delImg } from './imgdb.js';
import { isExpr } from './money.js';

const tint = c => c + '26';
const SYS_LOCKED = { debt: 'پرداخت/دریافت بدهی و طلب', inst: 'قسط', goal: 'واریز هدف' };

export function txRow(t, o) {
  const op = o || {}, v = txVisual(t), a = S.acc(t.acc);
  const sub = (t.type === 'transfer' ? ((a || {}).name || '') + ' ← ' + ((S.acc(t.to) || {}).name || '') : ((a || {}).name || '—')) + ' • ' + (op.showDate ? dateShort(t.date) + ' ' : '') + timeStr(t.time) + (t.att ? ' 📎' : '');
  const sign = t.type === 'income' ? '+' : t.type === 'expense' ? '−' : '';
  const cls = t.type === 'income' ? 'ok' : t.type === 'expense' ? 'bad' : 'blue';
  return h('div', { class: 'row tap', onclick: op.onclick || (() => openTxDetail(t.id)) },
    op.selecting ? h('div', { class: 'cb' + (op.selected ? ' on' : ''), html: op.selected ? '<svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg>' : '' }) : null,
    h('div', { class: 'ci', style: { background: tint(v.color) } }, v.icon),
    h('div', { class: 'grow' }, h('div', { class: 't' }, txTitle(t)), h('div', { class: 'small muted', style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, sub)),
    h('div', { class: 'amt num ' + cls }, sign + (S.s.hide ? '••••' : num(t.amount))));
}

// ===================== خانه =====================
let homeRange = 'month';
export function homePage(nav) {
  const root = h('div', { class: 'vstack', style: '--g:14px' }), H = S.s.home;
  const t = J.today(), cal = S.cal;
  const [mf, mt] = J.monthRange(t, cal), pm = J.monthRange(J.addMonths(t, -1, cal), cal);
  const cur = S.totals(mf, mt), prev = S.totals(pm[0], pm[1]);
  const total = S.totalBalance();
  const debtSum = S.d.debts.filter(d => d.kind === 'debt').reduce((s, d) => s + S.debtRemaining(d), 0);
  const credSum = S.d.debts.filter(d => d.kind === 'credit').reduce((s, d) => s + S.debtRemaining(d), 0);
  let chg = '—';
  if (prev.expense > 0) { const p = (cur.expense - prev.expense) / prev.expense * 100; chg = (p > 0 ? '▲ ' : p < 0 ? '▼ ' : '') + pctStr(Math.abs(p)) + ' هزینه نسبت به ماه قبل'; }
  else if (cur.expense > 0) chg = 'ماه قبل هزینه‌ای ثبت نشده';
  const eye = h('button', { class: 'eye', 'aria-label': 'مخفی‌سازی مبالغ', onclick: () => { S.s.hide = !S.s.hide; S.commit(); } }, icon(S.s.hide ? 'eyeoff' : 'eye'));
  const sp = S.s.hide ? null : sparkline(balanceTrend('month').map(p => p.v), 200, 34, 'rgba(255,255,255,.75)');
  root.appendChild(h('div', { class: 'hero' }, eye,
    h('div', { class: 'lab' }, 'موجودی کل'), h('div', { class: 'big num' }, money(total)), sp ? h('div', { style: { margin: '8px 0 -4px' } }, sp) : null,
    h('div', { class: 'sub' },
      h('div', null, h('div', { class: 'lab' }, 'درآمد این ماه'), h('div', { class: 'bold num' }, money(cur.income))),
      h('div', null, h('div', { class: 'lab' }, 'هزینه این ماه'), h('div', { class: 'bold num' }, money(cur.expense)))),
    h('div', { class: 'lab', style: { marginTop: '10px' } }, chg)));
  root.appendChild(h('div', { class: 'hstack', style: '--g:8px' },
    h('button', { class: 'btn ghost sm grow', onclick: () => openAddTx({ type: 'income' }) }, '＋ درآمد'),
    h('button', { class: 'btn ghost sm grow', onclick: () => openAddTx({ type: 'expense' }) }, '＋ هزینه'),
    h('button', { class: 'btn ghost sm grow', onclick: () => openAddTx({ type: 'transfer' }) }, '⇄ انتقال')));
  // یادآوری پشتیبان
  if (S.d.txs.length >= 15 && (!S.s.lastBackup || J.diffDays(t, S.s.lastBackup) > 30) && (!S.s.snooze || J.diffDays(t, S.s.snooze) >= 7))
    root.appendChild(h('div', { class: 'banner' }, h('div', { class: 'bt' }, h('div', { class: 'bold' }, 'پشتیبان بگیرید'), h('div', { class: 'small muted' }, S.s.lastBackup ? 'آخرین پشتیبان بیش از ۳۰ روز پیش بوده است.' : 'هنوز از اطلاعاتتان پشتیبان نگرفته‌اید.')), h('button', { class: 'btn sm', style: { marginLeft: '8px' }, onclick: () => openBackup() }, 'پشتیبان‌گیری'), h('button', { class: 'icon-btn', style: { width: '34px', height: '34px' }, 'aria-label': 'بعداً', onclick: () => { S.s.snooze = t; S.commit(); } }, icon('close'))));
  // کارت‌های حساب
  if (H.cards && S.d.accounts.length) {
    const wrap = h('div', { class: 'acards' });
    S.d.accounts.filter(a => !a.archived).forEach(a => wrap.appendChild(h('div', { class: 'acard tap', style: { background: 'linear-gradient(145deg,' + a.color + ',' + a.color + 'B3)' }, onclick: () => openAccountDetail(a.id) },
      h('div', { class: 'n' }, (TYPE_ICON[a.type] || '🏦') + ' ' + a.name), h('div', { class: 'b num' }, money(S.balance(a.id))), h('div', { class: 's' }, (a.bank ? a.bank + ' ' : '') + (a.last4 ? '•••• ' + dg(a.last4) : '')))));
    wrap.appendChild(h('div', { class: 'acard add tap', onclick: () => openAccountForm() }, '＋ حساب جدید'));
    root.appendChild(wrap);
  }
  if (S.d.accounts.length === 0) root.appendChild(h('div', { class: 'card' }, emptyState('🏦', 'هنوز حسابی ندارید', 'یک حساب یا پول نقد اضافه کنید تا ثبت تراکنش شروع شود.', { label: 'ساخت اولین حساب', fn: () => openAccountForm() })));
  // سلامت مالی + بینش‌ها
  const hs = S.healthScore(), ins = buildInsights();
  if ((H.health && hs) || (H.insights && ins.length)) {
    const card = h('div', { class: 'card' });
    if (H.health && hs) {
      const col = hs.score >= 80 ? '#12B76A' : hs.score >= 60 ? '#155EEF' : hs.score >= 40 ? '#F79009' : '#F04438';
      card.appendChild(h('div', { class: 'hstack', style: '--g:14px;margin-bottom:6px' }, h('div', { class: 'ring', html: ringSvg(hs.score, col) + '<div class="rv"><span style="color:' + col + '">' + dg(hs.score) + '</span><small>از ۱۰۰</small></div>' }),
        h('div', { class: 'grow' }, h('div', { class: 'bold' }, 'سلامت مالی: ' + hs.label), h('div', { class: 'small muted' }, 'پس‌انداز ' + dg(hs.savings) + '/۴۰ • بودجه ' + dg(hs.budget) + '/۳۰ • سررسیدها ' + dg(hs.overdue) + '/۳۰'))));
    }
    if (H.insights) ins.forEach(x => card.appendChild(h('div', { class: 'ins ' + (x.l || '') }, h('div', { class: 'ii' }, x.i), h('div', { class: 'grow', style: { paddingTop: '4px' } }, x.x))));
    root.appendChild(card);
  }
  const stat = (ic, col, lab, v) => h('div', { class: 'card stat' }, h('div', { class: 'dot', style: { background: tint(col), color: col } }, icon(ic)), h('div', { class: 'grow' }, h('div', { class: 'small muted' }, lab), h('div', { class: 'bold num', style: { fontSize: '14px' } }, S.s.hide ? '••••' : num(v))));
  root.appendChild(h('div', { class: 'grid2' }, stat('down', '#12B76A', 'مجموع درآمد', cur.income), stat('up', '#F04438', 'مجموع هزینه', cur.expense), stat('wallet', '#F79009', 'مجموع بدهی', debtSum), stat('check', '#155EEF', 'مجموع طلب', credSum)));
  if (H.flow) {
    const flowBox = h('div');
    const drawFlow = () => { clear(flowBox); flowBox.appendChild(barChart(flowBuckets(homeRange), ['#12B76A', '#F04438'])); flowBox.appendChild(h('div', { class: 'legend' }, h('span', null, h('i', { style: { background: '#12B76A' } }), 'درآمد'), h('span', null, h('i', { style: { background: '#F04438' } }), 'هزینه'))); };
    drawFlow();
    const trend = h('div'); const trendBox = () => { clear(trend); const pts = balanceTrend(homeRange); if (pts.length > 1) { trend.appendChild(h('h3', { style: { marginTop: '14px' } }, 'روند موجودی')); trend.appendChild(lineChart(pts, getComputedStyle(document.documentElement).getPropertyValue('--blue').trim() || '#0E9F6E')); } }; trendBox();
    const ch = chips(RANGES, homeRange, v => { homeRange = v; drawFlow(); trendBox(); });
    root.appendChild(h('div', { class: 'card' }, h('h3', null, 'جریان مالی'), ch, flowBox, trend));
  }
  if (H.cats) {
    const cats = S.byCategory(mf, mt, 'expense');
    const items = cats.map(c => ({ label: S.catName(c.cat), v: c.amount, color: catColor(c.cat), tip: S.catName(c.cat) + ': ' + money(c.amount) + ' (' + pctStr(c.amount / (cur.expense || 1) * 100) + ')' }));
    root.appendChild(h('div', { class: 'card' }, h('h3', null, 'هزینه‌ها بر اساس دسته‌بندی'), items.length ? donut(items, 'مجموع ماه', S.s.hide ? '••••' : cmp(cur.expense)) : emptyState('📊', 'هنوز هزینه‌ای در این ماه ثبت نشده', '')));
  }
  const bs = S.d.budgets.filter(b => b.period === 'month' || b.period === 'week').slice(0, 3);
  if (H.budget && bs.length) root.appendChild(h('div', { class: 'card' }, h('h3', null, 'وضعیت بودجه'), bs.map(b => { const st = S.budgetStatus(b); return h('div', { style: { marginBottom: '12px' } }, h('div', { class: 'hstack', style: { justifyContent: 'space-between', marginBottom: '5px' } }, h('span', { class: 'bold' }, b.cat ? S.catName(b.cat) : 'کل هزینه‌ها'), h('span', { class: 'small muted num' }, pctStr(st.pct))), progress(st.pct, st.level)); })));
  const rems = S.reminders().slice(0, 4);
  if (H.reminders && rems.length) root.appendChild(h('div', { class: 'card' }, h('div', { class: 'hstack' }, h('h3', { class: 'grow' }, 'یادآوری‌ها'), h('button', { class: 'link small', onclick: () => nav.go('reminders') }, 'همه')), rems.map(r => h('div', { class: 'row' }, h('div', { class: 'ci', style: { background: r.level === 'danger' ? '#F0443826' : '#F7900926' } }, r.kind === 'budget' ? '📉' : r.kind === 'inst' ? '🧾' : '⏰'), h('div', { class: 'grow' }, h('div', { class: 't' }, r.title), h('div', { class: 'small muted' }, r.kind === 'budget' ? '' : dateStr(r.date) + ' • ' + rel(r.date))), h('div', { class: 'amt num ' + (r.level === 'danger' ? 'bad' : 'warnc') }, S.s.hide ? '••••' : num(r.amount))))));
  const last = S.query({}).slice(0, 6);
  if (H.recent) root.appendChild(h('div', { class: 'card' }, h('div', { class: 'hstack' }, h('h3', { class: 'grow' }, 'آخرین تراکنش‌ها'), last.length ? h('button', { class: 'link small', onclick: () => nav.tab('tx') }, 'مشاهده همه') : null),
    last.length ? last.map(x => txRow(x, { showDate: true })) : emptyState('🧾', 'تراکنشی ثبت نشده', 'با دکمهٔ ＋ اولین درآمد یا هزینه را ثبت کنید.')));
  return root;
}
const TYPE_ICON = { bank: '🏦', card: '💳', cash: '💵', wallet: '👛', saving: '🐖', invest: '📈', usd: '💲', fx: '💱', custom: '⭐' };

// ===================== تراکنش‌ها =====================
const F = { text: '', type: '', acc: '', cat: '', from: '', to: '', min: null, max: null, sort: 'date_desc' };
let selecting = false; const selected = new Set(); let shown = 120;

export function txPage(nav) {
  const root = h('div', { class: 'vstack', style: '--g:10px' });
  const listBox = h('div'); const sumBox = h('div');
  const search = h('input', { class: 'input', placeholder: 'جست‌وجو در عنوان، یادداشت و برچسب…', value: F.text, oninput: () => { F.text = search.value; shown = 120; draw(); } });
  const typeChips = chips([{ v: '', l: 'همه' }, { v: 'income', l: 'درآمد' }, { v: 'expense', l: 'هزینه' }, { v: 'transfer', l: 'انتقال' }], F.type, v => { F.type = v; shown = 120; draw(); });
  const nAct = () => (F.acc ? 1 : 0) + (F.cat ? 1 : 0) + (F.from || F.to ? 1 : 0) + (F.min != null || F.max != null ? 1 : 0) + (F.sort !== 'date_desc' ? 1 : 0);
  const filterBtn = h('button', { class: 'icon-btn', 'aria-label': 'فیلتر', onclick: () => openFilter(draw, () => { fb(); }) }, icon('filter'));
  const fb = () => { filterBtn.style.background = nAct() ? 'var(--lblue)' : ''; filterBtn.style.color = nAct() ? 'var(--blue)' : ''; }; fb();
  root.appendChild(h('div', { class: 'hstack' }, h('div', { class: 'grow' }, search), filterBtn));
  root.appendChild(typeChips); root.appendChild(sumBox); root.appendChild(listBox);

  function draw() {
    const q = { text: F.text, type: F.type, acc: F.acc, cat: F.cat, from: F.from, to: F.to, min: F.min, max: F.max };
    let list = S.query(q);
    if (F.sort === 'date_asc') list.reverse(); else if (F.sort === 'amount_desc') list.sort((a, b) => b.amount - a.amount); else if (F.sort === 'amount_asc') list.sort((a, b) => a.amount - b.amount);
    let inn = 0, out = 0; list.forEach(x => { if (x.type === 'income') inn += x.amount; else if (x.type === 'expense') out += x.amount; });
    clear(sumBox);
    sumBox.appendChild(h('div', { class: 'card hstack', style: { padding: '10px 14px' } },
      h('div', { class: 'grow' }, h('div', { class: 'small muted' }, 'ورودی'), h('div', { class: 'bold ok num' }, money(inn))),
      h('div', { class: 'grow' }, h('div', { class: 'small muted' }, 'خروجی'), h('div', { class: 'bold bad num' }, money(out))),
      list.length ? h('button', { class: 'link small', onclick: () => { selecting = !selecting; selected.clear(); draw(); } }, selecting ? 'پایان انتخاب' : 'انتخاب') : null));
    clear(listBox);
    if (selecting) listBox.appendChild(h('div', { class: 'sel-bar' }, h('span', { class: 'grow' }, dg(selected.size) + ' مورد انتخاب شده'),
      h('button', { onclick: () => { if (selected.size === list.length) selected.clear(); else list.forEach(x => selected.add(x.id)); draw(); } }, 'همه'),
      h('button', { style: { marginRight: '16px' }, onclick: () => bulkCat() }, 'دسته'),
      h('button', { style: { marginRight: '16px' }, onclick: () => bulkDelete() }, 'حذف')));
    if (!list.length) { listBox.appendChild(emptyState('🔍', S.d.txs.length ? 'نتیجه‌ای پیدا نشد' : 'هنوز تراکنشی ندارید', S.d.txs.length ? 'فیلترها یا عبارت جست‌وجو را تغییر دهید.' : 'با دکمهٔ ＋ پایین صفحه اولین تراکنش را ثبت کنید.')); return; }
    const grouped = F.sort.indexOf('date') === 0; let lastDate = '';
    const card = h('div', { class: 'card', style: { padding: '4px 14px' } });
    list.slice(0, shown).forEach(x => {
      if (grouped && x.date !== lastDate) { lastDate = x.date; const dayTot = S.totals(x.date, x.date); card.appendChild(h('div', { class: 'group-h hstack' }, h('span', { class: 'grow' }, dayName(x.date) + ' ' + dateStr(x.date)), h('span', { class: 'num' }, dayTot.expense ? '−' + (S.s.hide ? '••' : cmp(dayTot.expense)) : ''))); }
      card.appendChild(txRow(x, { showDate: !grouped, selecting, selected: selected.has(x.id), onclick: selecting ? () => { if (selected.has(x.id)) selected.delete(x.id); else selected.add(x.id); draw(); } : null }));
    });
    listBox.appendChild(card);
    if (list.length > shown) listBox.appendChild(h('button', { class: 'btn ghost block', style: { marginTop: '10px' }, onclick: () => { shown += 120; draw(); } }, 'نمایش بیشتر (' + dg(list.length - shown) + ' مورد)'));
  }
  async function bulkDelete() {
    if (!selected.size) return toast('موردی انتخاب نشده است.');
    if (!await confirmBox(dg(selected.size) + ' تراکنش حذف شود؟', 'حذف', true)) return;
    const snap = S.snapshot(); S.deleteTxs([...selected]); selected.clear(); selecting = false;
    toast('تراکنش‌ها حذف شدند', () => S.restore(snap));
  }
  function bulkCat() {
    if (!selected.size) return toast('موردی انتخاب نشده است.');
    openSheet('تغییر دسته‌بندی', close => h('div', { class: 'vstack' }, S.d.categories.filter(c => !c.archived).map(c => h('button', { class: 'chip', style: { marginLeft: '8px', marginBottom: '8px' }, onclick: () => {
      let n = 0; selected.forEach(id => { const t = S.d.txs.find(x => x.id === id); if (t && t.type === c.kind && !t.src) { t.cat = c.id; n++; } });
      S.commit(); close(); selecting = false; selected.clear(); toast(dg(n) + ' تراکنش به «' + c.name + '» منتقل شد.'); } }, c.icon + ' ' + c.name))));
  }
  draw();
  return root;
}
function openFilter(redraw, done) {
  openSheet('فیلتر و مرتب‌سازی', close => {
    const accs = [{ v: '', l: 'همه حساب‌ها' }].concat(S.d.accounts.map(a => ({ v: a.id, l: a.name })));
    const cats = [{ v: '', l: 'همه دسته‌ها' }].concat(S.d.categories.map(c => ({ v: c.id, l: c.icon + ' ' + c.name })));
    const from = dateField(F.from || J.today()), to = dateField(F.to || J.today()); let useFrom = !!F.from, useTo = !!F.to;
    const minI = amountInput(F.min), maxI = amountInput(F.max);
    const acc = select(accs, F.acc, v => (F.acc = v)), cat = select(cats, F.cat, v => (F.cat = v));
    const sort = select([{ v: 'date_desc', l: 'جدیدترین' }, { v: 'date_asc', l: 'قدیمی‌ترین' }, { v: 'amount_desc', l: 'بیشترین مبلغ' }, { v: 'amount_asc', l: 'کمترین مبلغ' }], F.sort, v => (F.sort = v));
    const quick = (l, a, b) => h('button', { class: 'chip', type: 'button', onclick: () => { F.from = a; F.to = b; useFrom = useTo = !!a; if (a) { from.set(a); to.set(b); } } }, l);
    const t = J.today();
    return h('div', null,
      field('حساب', acc), field('دسته‌بندی', cat), field('مرتب‌سازی', sort),
      field('بازهٔ سریع', h('div', { class: 'chips' }, quick('همه', '', ''), quick('امروز', t, t), quick('هفته جاری', ...rangeOf('week')), quick('ماه جاری', ...rangeOf('month')), quick('سال جاری', ...rangeOf('year')))),
      h('div', { class: 'grid2' }, field('از تاریخ', from), field('تا تاریخ', to)),
      h('div', { class: 'grid2' }, field('حداقل مبلغ', minI), field('حداکثر مبلغ', maxI)),
      h('div', { class: 'hstack' },
        h('button', { class: 'btn grow', onclick: () => { if (F.from || (useFrom && from.get())) { F.from = F.from || from.get(); } F.to = F.to || (F.from ? to.get() : ''); if (F.from && F.to && F.to < F.from) { const x = F.from; F.from = F.to; F.to = x; } F.min = minI.raw() ? minI.get() : null; F.max = maxI.raw() ? maxI.get() : null; close(); redraw(); done(); } }, 'اعمال'),
        h('button', { class: 'btn ghost grow', onclick: () => { Object.assign(F, { acc: '', cat: '', from: '', to: '', min: null, max: null, sort: 'date_desc' }); close(); redraw(); done(); } }, 'پاک‌کردن')));
  });
}

// ===================== جزئیات تراکنش =====================
export function openTxDetail(id) {
  const t = S.d.txs.find(x => x.id === id); if (!t) return;
  const a = S.acc(t.acc), locked = !!t.src && t.src !== '' && t.src !== 'fee' && t.src !== 'adj';
  const kv = (k, v) => h('div', { class: 'kv' }, h('span', null, k), h('span', { class: 'bold', style: { textAlign: 'left' } }, v));
  const imgBox = h('div', { style: { marginTop: '10px' } });
  if (t.att) getImg(t.id).then(d => { if (d) imgBox.appendChild(h('img', { class: 'thumb', src: d, alt: 'رسید', onclick: () => openSheet('تصویر رسید', () => h('img', { class: 'thumb', style: { maxHeight: 'none' }, src: d }), {}) })); });
  openSheet('جزئیات تراکنش', close => h('div', null,
    h('div', { style: { textAlign: 'center', padding: '6px 0 14px' } }, h('div', { style: { fontSize: '34px' } }, txVisual(t).icon), h('div', { class: 'bold' }, txTitle(t)),
      h('div', { class: 'num bold ' + (t.type === 'income' ? 'ok' : t.type === 'expense' ? 'bad' : 'blue'), style: { fontSize: '24px' } }, (t.type === 'income' ? '+' : t.type === 'expense' ? '−' : '') + money(t.amount, { force: true }))),
    kv('نوع', t.type === 'income' ? 'درآمد' : t.type === 'expense' ? 'هزینه' : 'انتقال'),
    t.type === 'transfer' ? kv('از حساب', (a || {}).name || '—') : kv('حساب', (a || {}).name || '—'),
    t.type === 'transfer' ? kv('به حساب', (S.acc(t.to) || {}).name || '—') : kv('دسته‌بندی', S.catName(t.cat)),
    kv('تاریخ', dayName(t.date) + ' ' + dateStr(t.date)), kv('ساعت', timeStr(t.time)),
    t.tags && t.tags.length ? kv('برچسب‌ها', t.tags.map(x => '#' + x).join(' ')) : null,
    t.note ? kv('توضیحات', t.note) : null,
    t.rec ? kv('منبع', 'تراکنش تکرارشونده') : null,
    imgBox,
    locked ? h('div', { class: 'small muted', style: { margin: '10px 0' } }, 'این تراکنش از بخش «' + SYS_LOCKED[t.src] + '» ساخته شده؛ برای تغییر مبلغ باید از همان بخش اقدام کنید. حذف آن، پرداخت مرتبط را هم برمی‌گرداند.') : null,
    h('div', { class: 'hstack', style: { marginTop: '14px' } },
      !locked ? h('button', { class: 'btn grow', onclick: () => { close(); openAddTx({ edit: t }); } }, 'ویرایش') : null,
      !locked ? h('button', { class: 'btn ghost grow', onclick: () => { close(); openAddTx({ copy: t }); } }, 'کپی برای امروز') : null,
      h('button', { class: 'btn danger', onclick: async () => { if (!await confirmBox('این تراکنش حذف شود؟ موجودی حساب اصلاح می‌شود.', 'حذف', true)) return; close(); const snap = S.snapshot(); S.deleteTx(t.id); delImg(t.id); toast('تراکنش حذف شد', () => S.restore(snap)); } }, icon('trash'))),
    !locked && t.type !== 'transfer' && !t.src ? h('button', { class: 'btn ghost block', style: { marginTop: '10px' }, onclick: () => { try { S.addTemplate({ name: t.title || S.catName(t.cat), type: t.type, amount: t.amount, cat: t.cat, acc: t.acc, title: t.title }); toast('به‌عنوان قالب ذخیره شد'); } catch (e) { toast(e.message); } } }, '⭐ ذخیره به‌عنوان قالب') : null));
}

// ===================== ثبت/ویرایش تراکنش =====================
export function openAddTx(o) {
  const op = o || {}, edit = op.edit, src = edit || op.copy;
  const active = S.d.accounts.filter(a => !a.archived);
  if (!active.length) { toast('ابتدا یک حساب بسازید.'); openAccountForm(); return; }
  const st = { type: src ? src.type : (op.type || 'expense'), cat: src ? src.cat : null, acc: src ? src.acc : active[0].id, to: src ? src.to : (active[1] || {}).id || null, userCat: !!(src && src.cat), img: null, imgChanged: false, saveTpl: false };
  const wrap = h('div'); let rendered = false, ovr = null, amountEl, titleEl, dateEl, timeEl, noteEl, tagsEl, feeEl, errEl, calcRes, recOn = false, recPeriod = 'monthly', recEnd = null, titleT = null, closeFn = null;
  const showErr = m => { errEl.textContent = m || ''; };
  function render() {
    clear(wrap);
    const prevDate = dateEl && dateEl.get();
    const keep = { amount: amountEl && amountEl.raw(), title: titleEl && titleEl.value, note: noteEl && noteEl.value, tags: tagsEl && tagsEl.value, time: timeEl && timeEl.value };
    const cls = st.type === 'income' ? 'inc' : st.type === 'expense' ? 'exp' : 'trf';
    if (!edit && S.d.templates.length) wrap.appendChild(h('div', { class: 'tpl' }, S.d.templates.map(t => h('button', { class: 'chip', type: 'button', onclick: () => { st.type = t.type; st.cat = t.cat; st.userCat = !!t.cat; if (t.acc && S.acc(t.acc) && !S.acc(t.acc).archived) st.acc = t.acc; ovr = { amount: t.amount, title: t.title }; render(); } }, '⭐ ' + t.name))));
    amountEl = amountInput(ovr ? ovr.amount : (!rendered && src ? src.amount : null), 'amount-in'); if (rendered && !ovr) amountEl.value = keep.amount;
    calcRes = h('div', { class: 'calc-res' });
    amountEl.addEventListener('input', () => { if (isExpr(amountEl.value)) { const v = amountEl.get(); calcRes.textContent = v ? '= ' + money(v, { force: true }) : 'عبارت نامعتبر'; } else calcRes.textContent = ''; });
    wrap.appendChild(seg([{ v: 'expense', l: 'هزینه' }, { v: 'income', l: 'درآمد' }].concat(edit ? [] : [{ v: 'transfer', l: 'انتقال' }]), st.type, v => { if (edit && edit.type === 'transfer') return; st.type = v; if (!S.cat(st.cat) || (S.cat(st.cat) || {}).kind !== v) { st.cat = null; st.userCat = false; } render(); }, cls));
    wrap.appendChild(h('div', { style: { height: '12px' } }));
    wrap.appendChild(h('div', { class: 'amt-card ' + cls }, amountEl, h('div', { class: 'unit-lab' }, unit().label)));
    wrap.appendChild(calcRes);
    wrap.appendChild(h('div', { class: 'calc-row' }, ['+', '−', '×', '÷'].map(c => h('button', { type: 'button', 'aria-label': c, onmousedown: e => e.preventDefault(), onclick: () => amountEl.append(c) }, c)), h('button', { type: 'button', 'aria-label': 'پاک‌کردن یک نویسه', onmousedown: e => e.preventDefault(), onclick: () => amountEl.back() }, '⌫')));
    errEl = h('div', { class: 'err' }); wrap.appendChild(errEl);
    titleEl = h('input', { class: 'input', placeholder: 'عنوان (اختیاری)', value: ovr ? ovr.title : (keep.title != null ? keep.title : (src ? src.title : '')), oninput: () => { clearTimeout(titleT); titleT = setTimeout(() => { if (st.type !== 'transfer' && !st.userCat) { const c = S.suggestCategory(titleEl.value, st.type); if (c && c !== st.cat) { st.cat = c; catBox && drawCats(); } } }, 250); } });
    ovr = null;
    wrap.appendChild(field('عنوان', titleEl));
    let catBox = null, drawCats = () => {};
    if (st.type !== 'transfer') {
      catBox = h('div'); drawCats = () => { clear(catBox); const cs = S.d.categories.filter(c => c.kind === st.type && (!c.archived || c.id === st.cat)); catBox.appendChild(h('div', { class: 'chips' }, cs.map(c => h('button', { class: 'chip' + (c.id === st.cat ? ' on' : ''), type: 'button', onclick: () => { st.cat = c.id; st.userCat = true; drawCats(); } }, c.icon + ' ' + (c.parent ? '↳ ' : '') + c.name)), h('button', { class: 'chip', type: 'button', onclick: () => openCategoryForm(st.type, c => { st.cat = c.id; st.userCat = true; drawCats(); }) }, '＋ دستهٔ جدید'))); }; drawCats();
      wrap.appendChild(field('دسته‌بندی', catBox));
    }
    const accOpts = active.map(a => ({ v: a.id, l: a.name }));
    wrap.appendChild(field(st.type === 'transfer' ? 'از حساب' : st.type === 'income' ? 'حساب دریافت' : 'حساب پرداخت', chips(accOpts, st.acc, v => { st.acc = v; })));
    if (st.type === 'transfer') {
      wrap.appendChild(field('به حساب', chips(accOpts, st.to, v => { st.to = v; })));
      if (!edit) { feeEl = amountInput(null); wrap.appendChild(field('کارمزد انتقال (اختیاری)', feeEl)); } else feeEl = null;
    }
    dateEl = dateField(rendered ? prevDate : (src && !op.copy ? src.date : J.today()));
    wrap.appendChild(h('div', { class: 'grid2' }, field('تاریخ', dateEl), field('ساعت', timeEl = h('input', { class: 'input', type: 'time', value: keep.time || (src && !op.copy ? src.time : J.nowTime()), style: 'direction:ltr;text-align:center' }))));
    wrap.appendChild(h('div', { class: 'chips', style: { marginTop: '-6px', marginBottom: '8px' } }, h('button', { class: 'chip', type: 'button', onclick: () => dateEl.set(J.today()) }, 'امروز'), h('button', { class: 'chip', type: 'button', onclick: () => dateEl.set(J.addDays(J.today(), -1)) }, 'دیروز')));
    wrap.appendChild(field('توضیحات', noteEl = h('textarea', { class: 'input', value: keep.note != null ? keep.note : (src ? src.note : ''), placeholder: 'یادداشت (اختیاری)' })));
    wrap.appendChild(field('برچسب‌ها', tagsEl = h('input', { class: 'input', placeholder: 'با فاصله جدا کنید، مثلاً: سفر کار', value: keep.tags != null ? keep.tags : (src && src.tags ? src.tags.join(' ') : '') })));
    // پیوست رسید
    wrap.appendChild(st.img
      ? h('div', { class: 'hstack', style: { marginBottom: '12px' } }, h('img', { class: 'thumb-s', src: st.img, alt: 'رسید' }), h('div', { class: 'grow bold' }, 'تصویر رسید پیوست شد'), h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { st.img = null; st.imgChanged = true; render(); } }, 'حذف'))
      : h('button', { class: 'btn ghost block', type: 'button', style: { marginBottom: '12px' }, onclick: async () => { try { const d = await pickImage(); if (d) { st.img = d; st.imgChanged = true; render(); } } catch (e) { showErr(e.message); } } }, '📎 پیوست تصویر رسید'));
    if (!edit && st.type !== 'transfer') {
      const recBox = h('div'); const dr = () => { clear(recBox); if (recOn) { recBox.appendChild(h('div', { class: 'vstack', style: { marginTop: '10px' } }, field('دوره', select(Object.keys(PERIODS).map(k => ({ v: k, l: PERIODS[k] })), recPeriod, v => (recPeriod = v))), field('تاریخ پایان (اختیاری)', (() => { const d = dateField(recEnd || J.addMonths(J.today(), 12, S.cal), v => (recEnd = v)); return h('div', { class: 'hstack' }, h('div', { class: 'grow' }, d), h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { recEnd = null; toast('بدون تاریخ پایان'); } }, 'بدون پایان')); })()))); } }; dr();
      wrap.appendChild(h('div', { class: 'card', style: { boxShadow: 'none', marginBottom: '8px' } }, h('div', { class: 'hstack' }, h('div', { class: 'grow' }, h('div', { class: 'bold' }, 'تراکنش تکرارشونده'), h('div', { class: 'small muted' }, 'در هر دوره خودکار ثبت می‌شود')), toggle(recOn, v => { recOn = v; dr(); })), recBox));
      wrap.appendChild(h('div', { class: 'card', style: { boxShadow: 'none', marginBottom: '8px' } }, h('div', { class: 'hstack' }, h('div', { class: 'grow' }, h('div', { class: 'bold' }, 'ذخیره به‌عنوان قالب'), h('div', { class: 'small muted' }, 'ثبت سریع دفعات بعد با یک لمس')), toggle(st.saveTpl, v => { st.saveTpl = v; }))));
    }
    wrap.appendChild(h('div', { class: 'savebar' }, h('button', { class: 'btn block', type: 'button', onclick: save }, edit ? 'ذخیرهٔ تغییرات' : 'ذخیره')));
    rendered = true;
  }
  async function save() {
    showErr('');
    const raw = amountEl.raw(); if (!raw) return showErr('مبلغ را وارد کنید.');
    const a = amountEl.get(); if (a === null) return showErr('مبلغ نامعتبر است؛ عدد یا عبارت ریاضی معتبر وارد کنید.');
    const tags = tagsEl.value.split(/[\s,،]+/).map(x => x.replace(/^#/, '')).filter(Boolean);
    const base = { type: st.type, amount: a, title: titleEl.value.trim(), acc: st.acc, date: dateEl.get(), time: timeEl.value || '00:00', note: noteEl.value.trim(), tags, cat: st.type === 'transfer' ? null : st.cat };
    try {
      if (st.type === 'transfer') { base.to = st.to; if (!edit) { const f = feeEl && feeEl.raw() ? feeEl.get() : 0; if (f === null) throw new Error('کارمزد نامعتبر است.'); base.fee = f; } }
      if (!edit && st.type !== 'transfer' && S.similarTx(base) && !(await confirmBox('تراکنشی با همین مبلغ، عنوان، حساب و تاریخ قبلاً ثبت شده است. باز هم ثبت شود؟', 'ثبت کن'))) return;
      let tx;
      if (edit) { S.updateTx(edit.id, base); tx = edit; }
      else {
        tx = S.addTx(base);
        if (recOn) { const r = S.addRecurring({ type: st.type, title: base.title, amount: a, cat: base.cat, acc: base.acc, period: recPeriod, start: base.date, end: recEnd || '', last: base.date }); S.d.gen[r.id + ':' + base.date] = 1; tx.rec = r.id; S.commit(); }
        if (st.saveTpl && st.type !== 'transfer') { try { S.addTemplate({ name: base.title || S.catName(base.cat), type: st.type, amount: a, cat: base.cat, acc: base.acc, title: base.title }); } catch (e) { /* نام خالی: صرف‌نظر */ } }
      }
      let warn = '';
      try {
        if (st.img && (st.imgChanged || !edit)) { await putImg(tx.id, st.img); tx.att = true; S.commit(); }
        else if (!st.img && edit && edit.att) { await delImg(edit.id); tx.att = false; S.commit(); }
      } catch (e) { warn = ' (ذخیرهٔ تصویر ممکن نشد)'; }
      closeFn(); toast((edit ? 'تغییرات ذخیره شد' : 'تراکنش ذخیره شد') + warn);
    } catch (e) { showErr(e.message); }
  }
  closeFn = openSheet(edit ? 'ویرایش تراکنش' : 'تراکنش جدید', () => { render(); return wrap; }, { full: true });
  if (edit && edit.att) getImg(edit.id).then(d => { if (d && !st.imgChanged) { st.img = d; render(); } });
  setTimeout(() => { try { amountEl.focus(); } catch (e) { /* ignore */ } }, 300);
}

export function openCategoryForm(kind, done, existing) {
  const ICONS = ['🍽', '🏠', '🚌', '💡', '🩺', '🛍', '🎬', '🎓', '✈️', '👨‍👩‍👧', '🏃', '🔁', '🎁', '💼', '🧩', '🏅', '☕', '📱', '🐾', '🔧', '💳', '🧾'];
  const c = existing || { name: '', kind, icon: '•', color: '#155EEF', parent: null };
  const st = { icon: c.icon, color: c.color, parent: c.parent };
  openSheet(existing ? 'ویرایش دسته‌بندی' : 'دستهٔ جدید', close => {
    const name = h('input', { class: 'input', value: c.name, placeholder: 'نام دسته' }); const err = h('div', { class: 'err' });
    const colors = h('div', { class: 'colors' }); const dc = () => { clear(colors); ['#155EEF', '#103B8C', '#12B76A', '#F79009', '#F04438', '#7A5AF8', '#06AED4', '#EE46BC', '#667085'].forEach(x => colors.appendChild(h('button', { type: 'button', class: x === st.color ? 'on' : '', style: { background: x }, onclick: () => { st.color = x; dc(); } }))); }; dc();
    const ic = h('div', { class: 'chips', style: { flexWrap: 'wrap' } }); const di = () => { clear(ic); ICONS.forEach(x => ic.appendChild(h('button', { type: 'button', class: 'chip' + (x === st.icon ? ' on' : ''), style: { marginBottom: '8px' }, onclick: () => { st.icon = x; di(); } }, x))); }; di();
    const parents = [{ v: '', l: 'بدون والد' }].concat(S.d.categories.filter(x => x.kind === c.kind && !x.parent && (!existing || x.id !== existing.id)).map(x => ({ v: x.id, l: x.name })));
    return h('div', null, field('نام', name), field('آیکون', ic), field('رنگ', colors), existing && S.d.categories.some(x => x.parent === existing.id) ? null : field('زیردستهٔ', select(parents, st.parent || '', v => (st.parent = v || null))), err,
      h('button', { class: 'btn block', onclick: () => { try { let r; if (existing) { if (!name.value.trim()) throw new Error('نام دسته را وارد کنید.'); S.updateCategory(existing.id, { name: name.value.trim(), icon: st.icon, color: st.color, parent: st.parent }); r = existing; } else r = S.addCategory({ name: name.value, kind: c.kind, icon: st.icon, color: st.color, parent: st.parent }); close(); if (done) done(r); } catch (e) { err.textContent = e.message; } } }, 'ذخیره'));
  });
}
