import { S, dg, num, money, amt, unit, dateStr, dateShort, dayName, timeStr, rel, PERIODS, pctStr, cmp } from './ctx.js';
import { h, icon, openSheet, liveSheet, toast, confirmBox, field, chips, seg, select, toggle, amountInput, dateField, emptyState, clear } from './ui.js';
import * as J from './jalali.js';
import { lineChart, progress } from './charts.js';
import { txRow, openAddTx, openCategoryForm } from './pages1.js';
import { PALETTE, ACCOUNT_TYPES } from './store.js';
import { putImg, getImg, delImg } from './imgdb.js';
import { pickImage } from './ui.js';
import { donut } from './charts.js';

const TYPE_ICON = { bank: '🏦', card: '💳', cash: '💵', wallet: '👛', saving: '🐖', invest: '📈', usd: '💲', fx: '💱', custom: '⭐' };
const tint = c => c + '26';
const activeAccs = () => S.d.accounts.filter(a => !a.archived);
const accChips = (v, cb) => chips(activeAccs().map(a => ({ v: a.id, l: a.name })), v, cb);
const kv = (k, v) => h('div', { class: 'kv' }, h('span', null, k), h('span', { class: 'bold', style: { textAlign: 'left' } }, v));

// ===================== حساب‌ها =====================
export function openAccounts() {
  liveSheet('حساب‌ها و کارت‌ها', () => {
    const root = h('div', { class: 'vstack', style: '--g:12px' });
    root.appendChild(h('div', { class: 'hero' }, h('div', { class: 'lab' }, 'مجموع موجودی'), h('div', { class: 'big num' }, money(S.totalBalance()))));
    const nw = S.netWorth();
    root.appendChild(h('div', { class: 'card' }, h('h3', null, 'ثروت خالص'), h('div', { class: 'bold num ' + (nw.net < 0 ? 'bad' : ''), style: { fontSize: '20px', marginBottom: '6px' } }, money(nw.net)), kv('دارایی حساب‌ها', money(nw.assets - nw.accLiab)), kv('طلب‌ها', money(nw.receivable)), kv('بدهی‌ها', money(-nw.debt))));
    root.appendChild(h('div', { class: 'hstack' }, h('button', { class: 'btn grow', onclick: () => openAccountForm() }, '＋ حساب جدید'), h('button', { class: 'btn ghost grow', onclick: () => openAddTx({ type: 'transfer' }) }, '⇄ انتقال وجه')));
    if (!S.d.accounts.length) root.appendChild(h('div', { class: 'card' }, emptyState('🏦', 'حسابی ثبت نشده', 'حساب بانکی، کارت، پول نقد یا کیف پول اضافه کنید.')));
    S.d.accounts.forEach(a => root.appendChild(h('div', { class: 'card tap hstack', style: { opacity: a.archived ? .55 : 1 }, onclick: () => openAccountDetail(a.id) },
      h('div', { class: 'ci', style: { width: '46px', height: '46px', borderRadius: '15px', background: tint(a.color), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px', marginLeft: '12px' } }, TYPE_ICON[a.type] || '🏦'),
      h('div', { class: 'grow' }, h('div', { class: 'bold' }, a.name + (a.archived ? ' (بایگانی)' : '')), h('div', { class: 'small muted' }, (ACCOUNT_TYPES.find(t => t[0] === a.type) || [])[1] + (a.bank ? ' • ' + a.bank : '') + (a.last4 ? ' • ' + dg(a.last4) : ''))),
      h('div', { class: 'bold num' }, money(S.balance(a.id))))));
    return root;
  });
}
export function openAccountForm(acc, done) {
  const st = { type: acc ? acc.type : 'bank', color: acc ? acc.color : PALETTE[0] };
  openSheet(acc ? 'ویرایش حساب' : 'حساب جدید', close => {
    const name = h('input', { class: 'input', value: acc ? acc.name : '', placeholder: 'مثلاً: حساب ملی' }), bank = h('input', { class: 'input', value: acc ? acc.bank : '', placeholder: 'اختیاری' });
    const last4 = h('input', { class: 'input', inputMode: 'numeric', maxLength: 4, value: acc ? acc.last4 : '', placeholder: 'اختیاری', style: 'direction:ltr;text-align:center' });
    const opening = amountInput(acc ? Math.max(0, acc.opening) : null), note = h('input', { class: 'input', value: acc ? acc.note : '' });
    const colors = h('div', { class: 'colors' }); const dc = () => { clear(colors); PALETTE.forEach(x => colors.appendChild(h('button', { type: 'button', class: x === st.color ? 'on' : '', style: { background: x }, onclick: () => { st.color = x; dc(); } }))); }; dc();
    const err = h('div', { class: 'err' });
    return h('div', null, field('نام حساب', name), field('نوع حساب', chips(ACCOUNT_TYPES.map(t => ({ v: t[0], l: TYPE_ICON[t[0]] + ' ' + t[1] })), st.type, v => (st.type = v))), field('نام بانک', bank),
      field('موجودی اولیه (' + unit().label + ')', opening, acc ? 'تغییر موجودی اولیه، موجودی فعلی را هم جابه‌جا می‌کند.' : null), field('چهار رقم آخر کارت یا شمارهٔ نمایشی', last4), field('رنگ', colors), field('توضیحات', note), err,
      h('button', { class: 'btn block', onclick: () => { try {
        const op = opening.raw() ? opening.get() : 0; if (op === null) throw new Error('موجودی اولیه نامعتبر است.');
        const l4 = last4.value.replace(/\D/g, '').slice(0, 4); if (last4.value && l4.length !== 4) throw new Error('چهار رقم آخر باید دقیقاً ۴ رقم باشد.');
        const data = { name: name.value.trim(), bank: bank.value.trim(), type: st.type, opening: op, color: st.color, note: note.value.trim(), last4: l4 };
        let r; if (acc) r = S.updateAccount(acc.id, data); else r = S.addAccount(data);
        close(); toast('حساب ذخیره شد'); if (done) done(r); } catch (e) { err.textContent = e.message; } } }, 'ذخیره'));
  });
}
export function openAccountDetail(id) {
  liveSheet('جزئیات حساب', close => {
    const a = S.acc(id); if (!a) { close(); return null; }
    const txs = S.query({ acc: id }).slice(0, 40);
    return h('div', { class: 'vstack', style: '--g:12px' },
      h('div', { class: 'hero', style: { background: 'linear-gradient(145deg,' + a.color + ',#103B8C)' } }, h('div', { class: 'lab' }, a.name), h('div', { class: 'big num' }, money(S.balance(a.id))), h('div', { class: 'lab', style: { marginTop: '6px' } }, 'موجودی اولیه: ' + money(a.opening))),
      h('button', { class: 'btn ghost block', onclick: () => openAdjust(a) }, '⚖️ اصلاح موجودی (تطبیق با بانک)'),
      h('div', { class: 'hstack' }, h('button', { class: 'btn grow', onclick: () => openAccountForm(a) }, 'ویرایش'), h('button', { class: 'btn ghost grow', onclick: () => { S.updateAccount(a.id, { archived: !a.archived }); toast(a.archived ? 'حساب بایگانی شد' : 'حساب فعال شد'); } }, a.archived ? 'فعال‌سازی' : 'بایگانی'),
        h('button', { class: 'btn danger', onclick: async () => { if (S.accountUsage(a.id)) return toast('این حساب تراکنش دارد؛ آن را بایگانی کنید.'); if (!await confirmBox('حساب حذف شود؟', 'حذف', true)) return; try { S.deleteAccount(a.id); close(); toast('حساب حذف شد'); } catch (e) { toast(e.message); } } }, icon('trash'))),
      h('div', { class: 'card', style: { padding: '4px 14px' } }, h('h3', { style: { marginTop: '12px' } }, 'تاریخچهٔ تراکنش‌ها'), txs.length ? txs.map(t => txRow(t, { showDate: true })) : emptyState('🧾', 'تراکنشی ندارد', '')));
  });
}

function openAdjust(a) {
  openSheet('اصلاح موجودی', close => {
    const am = amountInput(Math.max(0, S.balance(a.id))), err = h('div', { class: 'err' });
    return h('div', null, h('div', { class: 'small muted', style: { marginBottom: '10px' } }, 'موجودی واقعی را که در بانک می‌بینید وارد کنید؛ اختلاف به‌صورت یک تراکنش «اصلاح موجودی» ثبت می‌شود و جزو درآمد/هزینهٔ عملیاتی حساب نمی‌شود.'),
      field('موجودی واقعی (' + unit().label + ')', am, 'موجودی محاسبه‌شدهٔ برنامه: ' + money(S.balance(a.id), { force: true })), err,
      h('button', { class: 'btn block', onclick: () => { try { const v = am.raw() ? am.get() : null; if (v === null) throw new Error('مبلغ را وارد کنید.'); const t = S.adjustBalance(a.id, v); close(); toast(t ? 'موجودی اصلاح شد' : 'موجودی از قبل درست بود'); } catch (e) { err.textContent = e.message; } } }, 'اصلاح'));
  });
}

// ===================== بدهی و طلب =====================
let debtTab = 'debt', debtFilter = '', debtText = '';
export function openDebts() {
  liveSheet('بدهی و طلب', () => {
    const root = h('div', { class: 'vstack', style: '--g:10px' });
    const tabs = h('div', { class: 'tabs' }, [['debt', 'بدهی‌های من'], ['credit', 'طلب‌های من']].map(x => h('button', { class: debtTab === x[0] ? 'on' : '', onclick: () => { debtTab = x[0]; S.commit(); } }, x[1])));
    root.appendChild(tabs);
    const all = S.d.debts.filter(d => d.kind === debtTab), rem = all.reduce((s, d) => s + S.debtRemaining(d), 0);
    root.appendChild(h('div', { class: 'card hstack' }, h('div', { class: 'grow' }, h('div', { class: 'small muted' }, debtTab === 'debt' ? 'مانده کل بدهی' : 'مانده کل طلب'), h('div', { class: 'bold num ' + (debtTab === 'debt' ? 'bad' : 'ok'), style: { fontSize: '18px' } }, money(rem))), h('button', { class: 'btn sm', onclick: () => openDebtForm(debtTab) }, '＋ جدید')));
    const search = h('input', { class: 'input', placeholder: 'جست‌وجوی نام یا توضیحات…', value: debtText, oninput: () => { debtText = search.value; draw(); } });
    root.appendChild(search);
    root.appendChild(chips([{ v: '', l: 'همه' }, { v: 'pending', l: 'در انتظار' }, { v: 'overdue', l: 'معوق' }, { v: 'settled', l: 'تسویه‌شده' }], debtFilter, v => { debtFilter = v; draw(); }));
    const box = h('div', { class: 'vstack', style: '--g:10px' }); root.appendChild(box);
    function draw() {
      clear(box);
      const list = all.filter(d => (!debtFilter || S.debtStatus(d) === debtFilter) && (!debtText || (d.party + ' ' + d.note).indexOf(debtText) >= 0)).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
      if (!list.length) { box.appendChild(h('div', { class: 'card' }, emptyState(debtTab === 'debt' ? '🤝' : '💰', 'موردی نیست', 'با دکمهٔ «جدید» ثبت کنید.'))); return; }
      list.forEach(d => { const stt = S.debtStatus(d), paid = S.debtPaid(d), pct = paid / d.total * 100;
        box.appendChild(h('div', { class: 'card tap', onclick: () => openDebtDetail(d.id) },
          h('div', { class: 'hstack' }, h('div', { class: 'grow' }, h('div', { class: 'bold' }, d.party), h('div', { class: 'small muted' }, d.due ? 'سررسید: ' + dateStr(d.due) + (stt === 'settled' ? '' : ' • ' + rel(d.due)) : 'بدون سررسید')), h('span', { class: 'badge ' + (stt === 'settled' ? 'ok' : stt === 'overdue' ? 'bad' : 'warn') }, stt === 'settled' ? 'تسویه‌شده' : stt === 'overdue' ? 'معوق' : 'در انتظار')),
          h('div', { style: { margin: '10px 0 6px' } }, progress(pct, stt === 'overdue' ? 'over' : 'good')), h('div', { class: 'hstack small', style: { justifyContent: 'space-between' } }, h('span', { class: 'muted num' }, (debtTab === 'debt' ? 'پرداخت‌شده: ' : 'دریافت‌شده: ') + money(paid)), h('span', { class: 'bold num' }, 'مانده: ' + money(S.debtRemaining(d)))))); });
    }
    draw(); return root;
  });
}
function openDebtForm(kind, d) {
  const isD = kind === 'debt';
  openSheet(d ? 'ویرایش' : (isD ? 'بدهی جدید' : 'طلب جدید'), close => {
    const party = h('input', { class: 'input', value: d ? d.party : '', placeholder: isD ? 'نام شخص یا مجموعه (طلبکار)' : 'نام بدهکار' }), total = amountInput(d ? d.total : null), prepaid = amountInput(null);
    const created = dateField(d ? d.created : J.today()); let due = d ? d.due : '', dueBtn = dateField(due || J.addDays(J.today(), 30), v => (due = v)); if (!d || !d.due) due = d ? '' : J.addDays(J.today(), 30);
    const phone = h('input', { class: 'input', inputMode: 'tel', value: d ? d.phone : '', style: 'direction:ltr;text-align:right' }), note = h('textarea', { class: 'input', value: d ? d.note : '' }), err = h('div', { class: 'err' });
    return h('div', null, field(isD ? 'نام شخص یا مجموعه' : 'نام بدهکار', party), d ? null : field('مبلغ کل (' + unit().label + ')', total),
      d ? null : field(isD ? 'قبلاً پرداخت‌شده (اختیاری)' : 'قبلاً دریافت‌شده (اختیاری)', prepaid, 'فقط در مانده لحاظ می‌شود و موجودی هیچ حسابی تغییر نمی‌کند.'),
      h('div', { class: 'grid2' }, field('تاریخ ایجاد', created), field('تاریخ سررسید', dueBtn)),
      h('button', { class: 'btn ghost sm', style: { marginBottom: '12px' }, onclick: () => { due = ''; toast('بدون سررسید'); } }, 'بدون سررسید'),
      field('شماره تماس (اختیاری)', phone), field('توضیحات', note), err,
      h('button', { class: 'btn block', onclick: () => { try {
        if (d) { if (!party.value.trim()) throw new Error('نام را وارد کنید.'); Object.assign(d, { party: party.value.trim(), created: created.get(), due, phone: phone.value.trim(), note: note.value.trim() }); S.commit(); }
        else { const t = total.get(); if (t === null) throw new Error('مبلغ کل را وارد کنید.'); const nd = S.addDebt({ kind, party: party.value, total: t, created: created.get(), due, phone: phone.value.trim(), note: note.value.trim() });
          if (prepaid.raw()) { const p = prepaid.get(); if (p === null || p < 0 || p > t) { S.d.debts = S.d.debts.filter(x => x.id !== nd.id); S.commit(); throw new Error('مبلغ قبلاً پرداخت‌شده نامعتبر است.'); } if (p > 0) { nd.payments.push({ id: 'pre' + nd.id, amount: p, date: created.get(), acc: null, txId: null }); S.commit(); } } }
        close(); toast('ذخیره شد'); } catch (e) { err.textContent = e.message; } } }, 'ذخیره'));
  });
}
function openDebtDetail(id) {
  liveSheet('جزئیات', close => {
    const d = S.d.debts.find(x => x.id === id); if (!d) { close(); return null; }
    const isD = d.kind === 'debt', stt = S.debtStatus(d), rem = S.debtRemaining(d);
    return h('div', { class: 'vstack', style: '--g:12px' },
      h('div', { class: 'card' }, h('div', { class: 'hstack' }, h('h3', { class: 'grow', style: { margin: 0 } }, d.party), h('span', { class: 'badge ' + (stt === 'settled' ? 'ok' : stt === 'overdue' ? 'bad' : 'warn') }, stt === 'settled' ? 'تسویه‌شده' : stt === 'overdue' ? 'معوق' : 'در انتظار')),
        kv('مبلغ کل', money(d.total)), kv(isD ? 'پرداخت‌شده' : 'دریافت‌شده', money(S.debtPaid(d))), kv('مانده', money(rem)), kv('تاریخ ایجاد', dateStr(d.created)), d.due ? kv('سررسید', dateStr(d.due)) : null, d.phone ? kv('تماس', dg(d.phone)) : null, d.note ? kv('توضیحات', d.note) : null),
      rem > 0 ? h('button', { class: 'btn block', onclick: () => openPayForm(d) }, isD ? 'ثبت پرداخت' : 'ثبت دریافت') : null,
      h('div', { class: 'card' }, h('h3', null, 'تاریخچه'), d.payments.length ? d.payments.slice().reverse().map(p => h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 't' }, dateStr(p.date)), h('div', { class: 'small muted' }, p.acc ? 'حساب: ' + ((S.acc(p.acc) || {}).name || '—') : 'ثبت قبلی (بدون اثر روی حساب)')), h('div', { class: 'amt num' }, money(p.amount)),
        h('button', { class: 'icon-btn', style: { marginRight: '8px', width: '34px', height: '34px' }, onclick: async () => { if (!await confirmBox('این ' + (isD ? 'پرداخت' : 'دریافت') + ' حذف شود؟ موجودی حساب برمی‌گردد.', 'حذف', true)) return; const snap = S.snapshot(); if (p.txId) S.deleteTx(p.txId); else { d.payments = d.payments.filter(x => x.id !== p.id); S.commit(); } toast('حذف شد', () => S.restore(snap)); } }, icon('trash')))) : h('div', { class: 'small muted' }, 'هنوز ثبتی نیست.')),
      h('div', { class: 'hstack' }, h('button', { class: 'btn ghost grow', onclick: () => openDebtForm(d.kind, d) }, 'ویرایش'), h('button', { class: 'btn danger', onclick: async () => { if (!await confirmBox('این مورد با همهٔ پرداخت‌هایش حذف شود؟ اثر مالی آن‌ها از حساب‌ها برمی‌گردد.', 'حذف', true)) return; close(); const snap = S.snapshot(); S.deleteDebt(d.id); toast('حذف شد', () => S.restore(snap)); } }, icon('trash'))));
  });
}
function openPayForm(d) {
  const isD = d.kind === 'debt', accs = activeAccs(); if (!accs.length) { toast('ابتدا یک حساب بسازید.'); return; }
  let acc = accs[0].id;
  openSheet(isD ? 'ثبت پرداخت' : 'ثبت دریافت', close => {
    const am = amountInput(S.debtRemaining(d)), date = dateField(J.today()), err = h('div', { class: 'err' });
    return h('div', null, field('مبلغ (' + unit().label + ')', am, 'مانده: ' + money(S.debtRemaining(d))), field(isD ? 'پرداخت از حساب' : 'واریز به حساب', accChips(acc, v => (acc = v))), field('تاریخ', date), err,
      h('button', { class: 'btn block', onclick: () => { try { const a = am.get(); if (a === null) throw new Error('مبلغ را وارد کنید.'); S.payDebt(d.id, { amount: a, acc, date: date.get() }); close(); toast('ثبت شد؛ موجودی حساب به‌روز شد'); } catch (e) { err.textContent = e.message; } } }, 'ثبت'));
  });
}

// ===================== اقساط =====================
export function openInstallments() {
  liveSheet('اقساط', () => {
    const root = h('div', { class: 'vstack', style: '--g:12px' }), t = J.today(), [mf, mt] = J.monthRange(t, S.cal);
    let monthDue = 0, monthN = 0; S.d.insts.forEach(i => S.instSchedule(i).forEach(s => { if (s.status !== 'paid' && s.due >= mf && s.due <= mt) { monthDue += i.amount; monthN++; } }));
    const overdue = S.d.insts.reduce((n, i) => n + S.instSchedule(i).filter(s => s.status === 'overdue').length, 0);
    root.appendChild(h('div', { class: 'hero' }, h('div', { class: 'lab' }, 'اقساط باقی‌ماندهٔ این ماه'), h('div', { class: 'big num' }, money(monthDue)), h('div', { class: 'lab', style: { marginTop: '6px' } }, dg(monthN) + ' قسط' + (overdue ? ' • ' + dg(overdue) + ' قسط معوق' : ''))));
    root.appendChild(h('button', { class: 'btn block', onclick: () => openInstForm() }, '＋ قسط جدید'));
    if (!S.d.insts.length) root.appendChild(h('div', { class: 'card' }, emptyState('🧾', 'قسطی ثبت نشده', 'وام، خرید اقساطی یا هر پرداخت دوره‌ای را اضافه کنید.')));
    S.d.insts.forEach(i => { const sc = S.instSchedule(i), paid = sc.filter(s => s.status === 'paid').length, nxt = sc.find(s => s.status !== 'paid');
      root.appendChild(h('div', { class: 'card tap', onclick: () => openInstDetail(i.id) }, h('div', { class: 'hstack' }, h('div', { class: 'grow' }, h('div', { class: 'bold' }, i.name), h('div', { class: 'small muted' }, nxt ? 'قسط بعدی: ' + dateStr(nxt.due) + ' • ' + rel(nxt.due) : 'تسویه شد')), nxt ? h('span', { class: 'badge ' + (nxt.status === 'overdue' ? 'bad' : nxt.status === 'today' || nxt.status === 'near' ? 'warn' : '') }, nxt.status === 'overdue' ? 'معوق' : nxt.status === 'today' ? 'سررسید امروز' : nxt.status === 'near' ? 'نزدیک سررسید' : 'پرداخت‌نشده') : h('span', { class: 'badge ok' }, 'پرداخت‌شده')),
        h('div', { style: { margin: '10px 0 6px' } }, progress(paid / i.count * 100, 'good')), h('div', { class: 'hstack small', style: { justifyContent: 'space-between' } }, h('span', { class: 'muted num' }, dg(paid) + ' از ' + dg(i.count) + ' قسط'), h('span', { class: 'bold num' }, 'مانده: ' + money((i.count - paid) * i.amount))))); });
    return root;
  });
}
function openInstForm() {
  const accs = activeAccs(); if (!accs.length) { toast('ابتدا یک حساب بسازید.'); return; }
  const st = { period: 'monthly', acc: accs[0].id };
  openSheet('قسط جدید', close => {
    const name = h('input', { class: 'input', placeholder: 'مثلاً: وام خودرو' }), amount = amountInput(null), count = h('input', { class: 'input', type: 'number', min: 1, max: 600, value: 12, style: 'direction:ltr;text-align:center' }), first = dateField(J.today()), total = amountInput(null), err = h('div', { class: 'err' });
    return h('div', null, field('نام قسط', name), field('مبلغ هر قسط (' + unit().label + ')', amount), field('تعداد اقساط', count), field('مبلغ کل (اختیاری؛ پیش‌فرض: مبلغ هر قسط × تعداد)', total), field('تاریخ اولین قسط', first),
      field('دورهٔ پرداخت', chips([{ v: 'monthly', l: 'ماهانه' }, { v: 'weekly', l: 'هفتگی' }, { v: 'yearly', l: 'سالانه' }], st.period, v => (st.period = v))), field('حساب پرداخت', accChips(st.acc, v => (st.acc = v))), err,
      h('button', { class: 'btn block', onclick: () => { try { const a = amount.get(); if (a === null) throw new Error('مبلغ هر قسط را وارد کنید.'); S.addInstallment({ name: name.value, amount: a, count: Math.round(Number(count.value)), first: first.get(), period: st.period, acc: st.acc, total: total.raw() ? total.get() || 0 : 0 }); close(); toast('قسط ذخیره شد'); } catch (e) { err.textContent = e.message; } } }, 'ذخیره'));
  });
}
function openInstDetail(id) {
  liveSheet('جزئیات قسط', close => {
    const i = S.d.insts.find(x => x.id === id); if (!i) { close(); return null; }
    const sc = S.instSchedule(i), label = { paid: ['پرداخت‌شده', 'ok'], overdue: ['معوق', 'bad'], today: ['سررسید امروز', 'warn'], near: ['نزدیک سررسید', 'warn'], unpaid: ['پرداخت‌نشده', ''] };
    return h('div', { class: 'vstack', style: '--g:12px' },
      h('div', { class: 'card' }, h('h3', null, i.name), kv('مبلغ هر قسط', money(i.amount)), kv('مبلغ کل', money(i.total)), kv('حساب پرداخت', (S.acc(i.acc) || {}).name || '—'), kv('پرداخت‌شده', dg(sc.filter(s => s.status === 'paid').length) + ' از ' + dg(i.count))),
      h('div', { class: 'card', style: { padding: '4px 14px' } }, sc.map(s => h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 't' }, 'قسط ' + dg(s.n)), h('div', { class: 'small muted' }, dateStr(s.due) + (s.paid ? ' • پرداخت: ' + dateStr(s.paid.date) : ''))), h('span', { class: 'badge ' + label[s.status][1] }, label[s.status][0]),
        s.status !== 'paid' ? h('button', { class: 'btn sm', style: { marginRight: '8px' }, onclick: () => { const a = S.acc(i.acc) && !S.acc(i.acc).archived ? i.acc : (activeAccs()[0] || {}).id; try { S.payInstallment(i.id, s.n, { acc: a, date: J.today() }); toast('قسط ' + dg(s.n) + ' پرداخت شد'); } catch (e) { toast(e.message); } } }, 'پرداخت') : h('button', { class: 'icon-btn', style: { marginRight: '8px', width: '34px', height: '34px' }, 'aria-label': 'لغو پرداخت', onclick: async () => { if (!await confirmBox('پرداخت این قسط لغو شود؟ مبلغ به حساب برمی‌گردد.', 'لغو پرداخت', true)) return; S.deleteTx(s.paid.txId); toast('پرداخت لغو شد'); } }, icon('close'))))),
      h('button', { class: 'btn danger block', onclick: async () => { if (!await confirmBox('این قسط با همهٔ پرداخت‌هایش حذف شود؟', 'حذف', true)) return; close(); const snap = S.snapshot(); S.deleteInstallment(i.id); toast('حذف شد', () => S.restore(snap)); } }, 'حذف قسط'));
  });
}

// ===================== اهداف پس‌انداز =====================
export function openGoals() {
  liveSheet('اهداف پس‌انداز', () => {
    const root = h('div', { class: 'vstack', style: '--g:12px' });
    root.appendChild(h('button', { class: 'btn block', onclick: () => openGoalForm() }, '＋ هدف جدید'));
    if (!S.d.goals.length) root.appendChild(h('div', { class: 'card' }, emptyState('🎯', 'هدفی تعریف نشده', 'مثلاً: صندوق اضطراری، سفر یا خرید لپ‌تاپ.')));
    S.d.goals.forEach(g => { const sv = S.goalSaved(g), pct = sv / g.target * 100;
      const gim = h('img', { class: 'thumb-s', style: { display: 'none' }, alt: '' }); if (g.img) getImg(g.id).then(d => { if (d) { gim.src = d; gim.style.display = ''; } });
      root.appendChild(h('div', { class: 'card tap', onclick: () => openGoalDetail(g.id) }, h('div', { class: 'hstack' }, gim, h('div', { class: 'grow' }, h('div', { class: 'bold' }, g.title), h('div', { class: 'small muted' }, g.deadline ? 'مهلت: ' + dateStr(g.deadline) : 'بدون مهلت')), h('div', { class: 'bold blue num' }, pctStr(Math.min(100, pct)))),
        h('div', { style: { margin: '10px 0 6px' } }, progress(pct, pct >= 100 ? 'good' : '')), h('div', { class: 'hstack small', style: { justifyContent: 'space-between' } }, h('span', { class: 'muted num' }, money(sv) + ' از ' + money(g.target)), h('span', { class: 'num' }, sv >= g.target ? 'هدف محقق شد 🎉' : 'مانده: ' + money(g.target - sv))))); });
    return root;
  });
}
function openGoalForm(g) {
  openSheet(g ? 'ویرایش هدف' : 'هدف جدید', close => {
    const title = h('input', { class: 'input', value: g ? g.title : '', placeholder: 'مثلاً: خرید لپ‌تاپ' }), target = amountInput(g ? g.target : null), note = h('textarea', { class: 'input', value: g ? g.note : '' }), err = h('div', { class: 'err' });
    const gi = { img: null, changed: false }; const prev = h('div', { style: { marginBottom: '12px' } });
    const drawPrev = () => { clear(prev); prev.appendChild(gi.img ? h('div', { class: 'hstack' }, h('img', { class: 'thumb-s', src: gi.img, alt: '' }), h('div', { class: 'grow bold' }, 'تصویر هدف'), h('button', { class: 'btn ghost sm', onclick: () => { gi.img = null; gi.changed = true; drawPrev(); } }, 'حذف')) : h('button', { class: 'btn ghost block', onclick: async () => { try { const d = await pickImage(); if (d) { gi.img = d; gi.changed = true; drawPrev(); } } catch (e) { err.textContent = e.message; } } }, '🖼 افزودن تصویر هدف')); };
    drawPrev(); if (g && g.img) getImg(g.id).then(d => { if (d && !gi.changed) { gi.img = d; drawPrev(); } });
    let dl = g ? g.deadline : ''; const dlBtn = dateField(dl || J.addMonths(J.today(), 6, S.cal), v => (dl = v));
    return h('div', null, field('عنوان', title), field('مبلغ هدف (' + unit().label + ')', target), field('مهلت (اختیاری)', h('div', { class: 'hstack' }, h('div', { class: 'grow' }, dlBtn), h('button', { class: 'btn ghost sm', onclick: () => { dl = ''; toast('بدون مهلت'); } }, 'بدون مهلت'))), field('توضیحات', note), prev, err,
      h('button', { class: 'btn block', onclick: async () => { try { const t = target.get(); if (t === null || t <= 0) throw new Error('مبلغ هدف را وارد کنید.'); if (!title.value.trim()) throw new Error('عنوان هدف را وارد کنید.'); let goal = g; if (g) { Object.assign(g, { title: title.value.trim(), target: t, deadline: dl, note: note.value.trim() }); S.commit(); } else goal = S.addGoal({ title: title.value, target: t, deadline: dl, note: note.value.trim() });
        try { if (gi.img && gi.changed) { await putImg(goal.id, gi.img); goal.img = true; S.commit(); } else if (!gi.img && gi.changed) { await delImg(goal.id); goal.img = false; S.commit(); } } catch (e) { toast('ذخیرهٔ تصویر ممکن نشد'); }
        close(); toast('هدف ذخیره شد'); } catch (e) { err.textContent = e.message; } } }, 'ذخیره'));
  });
}
function openGoalDetail(id) {
  liveSheet('جزئیات هدف', close => {
    const g = S.d.goals.find(x => x.id === id); if (!g) { close(); return null; }
    const sv = S.goalSaved(g); let run = 0; const pts = g.contribs.slice().sort((a, b) => a.date.localeCompare(b.date)).map(c => { run += c.amount; return { label: dateShort(c.date).slice(5), v: run, tip: dateStr(c.date) + ' — جمع: ' + money(run) }; });
    const bigImg = h('div'); if (g.img) getImg(g.id).then(d => { if (d) bigImg.appendChild(h('img', { class: 'thumb', src: d, alt: g.title })); });
    return h('div', { class: 'vstack', style: '--g:12px' }, bigImg,
      h('div', { class: 'hero' }, h('div', { class: 'lab' }, g.title), h('div', { class: 'big num' }, pctStr(Math.min(100, sv / g.target * 100))), h('div', { class: 'lab', style: { margin: '6px 0 10px' } }, money(sv) + ' از ' + money(g.target)), h('div', { class: 'pbar', style: { background: 'rgba(255,255,255,.25)', position: 'relative', zIndex: 1 } }, h('i', { style: { width: Math.min(100, sv / g.target * 100) + '%', background: '#fff' } }))),
      h('div', { class: 'card' }, kv('مانده تا هدف', money(Math.max(0, g.target - sv))), g.deadline ? kv('مهلت', dateStr(g.deadline) + ' • ' + rel(g.deadline)) : null, g.note ? kv('توضیحات', g.note) : null),
      h('button', { class: 'btn block', onclick: () => openContribForm(g) }, '＋ واریز به هدف'),
      pts.length > 1 ? h('div', { class: 'card' }, h('h3', null, 'نمودار رشد'), lineChart(pts, '#12B76A')) : null,
      h('div', { class: 'card' }, h('h3', null, 'تاریخچهٔ واریزها'), g.contribs.length ? g.contribs.slice().reverse().map(c => h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 't' }, dateStr(c.date)), h('div', { class: 'small muted' }, c.txId ? 'به‌صورت انتقال بین حساب‌ها ثبت شد' : 'ثبت دستی')), h('div', { class: 'amt num ok' }, '+' + money(c.amount)),
        h('button', { class: 'icon-btn', style: { marginRight: '8px', width: '34px', height: '34px' }, onclick: async () => { if (!await confirmBox('این واریز حذف شود؟', 'حذف', true)) return; const snap = S.snapshot(); if (c.txId) S.deleteTx(c.txId); else { g.contribs = g.contribs.filter(x => x.id !== c.id); S.commit(); } toast('حذف شد', () => S.restore(snap)); } }, icon('trash')))) : h('div', { class: 'small muted' }, 'هنوز واریزی ثبت نشده.')),
      h('div', { class: 'hstack' }, h('button', { class: 'btn ghost grow', onclick: () => openGoalForm(g) }, 'ویرایش'), h('button', { class: 'btn danger', onclick: async () => { if (!await confirmBox('هدف حذف شود؟ انتقال‌های مرتبط هم برگردانده می‌شوند.', 'حذف', true)) return; close(); const snap = S.snapshot(); S.deleteGoal(g.id); delImg(g.id); toast('هدف حذف شد', () => S.restore(snap)); } }, icon('trash'))));
  });
}
function openContribForm(g) {
  const accs = activeAccs(); const st = { from: '', to: '' };
  openSheet('واریز به هدف', close => {
    const am = amountInput(null), date = dateField(J.today()), err = h('div', { class: 'err' });
    const opts = [{ v: '', l: 'بدون ثبت در حساب' }].concat(accs.map(a => ({ v: a.id, l: a.name })));
    return h('div', null, field('مبلغ (' + unit().label + ')', am), field('تاریخ', date),
      accs.length >= 2 ? [field('از حساب (اختیاری)', chips(opts, '', v => (st.from = v))), field('به حساب پس‌انداز (اختیاری)', chips(opts, '', v => (st.to = v))), h('div', { class: 'small muted', style: { marginBottom: '10px' } }, 'اگر هر دو حساب را انتخاب کنید، یک «انتقال» ثبت می‌شود؛ درآمد جدید حساب نمی‌شود.')] : null, err,
      h('button', { class: 'btn block', onclick: () => { try { const a = am.get(); if (a === null) throw new Error('مبلغ را وارد کنید.'); S.contribute(g.id, { amount: a, date: date.get(), from: st.from, to: st.to }); close(); toast('واریز ثبت شد'); } catch (e) { err.textContent = e.message; } } }, 'ثبت'));
  });
}

// ===================== دسته‌بندی‌ها =====================
let catKind = 'expense';
export function openCategories() {
  liveSheet('مدیریت دسته‌بندی‌ها', () => {
    const root = h('div', { class: 'vstack', style: '--g:10px' });
    root.appendChild(h('div', { class: 'tabs' }, [['expense', 'هزینه'], ['income', 'درآمد']].map(x => h('button', { class: catKind === x[0] ? 'on' : '', onclick: () => { catKind = x[0]; S.commit(); } }, x[1]))));
    root.appendChild(h('button', { class: 'btn block', onclick: () => openCategoryForm(catKind) }, '＋ دستهٔ جدید'));
    const cs = S.d.categories.filter(c => c.kind === catKind), tops = cs.filter(c => !c.parent), card = h('div', { class: 'card', style: { padding: '4px 14px' } });
    tops.forEach(c => { [c].concat(cs.filter(x => x.parent === c.id)).forEach(x => card.appendChild(h('div', { class: 'row tap', style: { opacity: x.archived ? .5 : 1, paddingRight: x.parent ? '22px' : 0 }, onclick: () => openCatDetail(x.id) }, h('div', { class: 'ci', style: { background: tint(x.color) } }, x.icon), h('div', { class: 'grow' }, h('div', { class: 't' }, x.name + (x.archived ? ' (بایگانی)' : '')), h('div', { class: 'small muted' }, dg(S.catUsage(x.id)) + ' استفاده')), icon('chev')))); });
    root.appendChild(card); return root;
  });
}
function openCatDetail(id) {
  const c = S.cat(id); if (!c) return;
  openSheet(c.name, close => h('div', { class: 'vstack' }, h('button', { class: 'btn block', onclick: () => { close(); openCategoryForm(c.kind, null, c); } }, 'ویرایش'),
    h('button', { class: 'btn ghost block', onclick: () => { S.updateCategory(c.id, { archived: !c.archived }); close(); toast(c.archived ? 'دسته بایگانی شد' : 'دسته فعال شد'); } }, c.archived ? 'فعال‌سازی' : 'بایگانی'),
    h('button', { class: 'btn danger block', onclick: async () => { if (!await confirmBox('دسته حذف شود؟', 'حذف', true)) return; try { S.deleteCategory(c.id); close(); toast('دسته حذف شد'); } catch (e) { toast(e.message); } } }, 'حذف')));
}

// ===================== تکرارشونده‌ها =====================
export function openRecurring() {
  liveSheet('تراکنش‌های تکرارشونده', () => {
    const root = h('div', { class: 'vstack', style: '--g:10px' });
    root.appendChild(h('div', { class: 'small muted' }, 'برای ساخت مورد جدید، هنگام ثبت تراکنش گزینهٔ «تراکنش تکرارشونده» را روشن کنید.'));
    root.appendChild(h('button', { class: 'btn block', onclick: () => openAddTx({}) }, '＋ ثبت تراکنش (با گزینهٔ تکرار)'));
    if (!S.d.recs.length) root.appendChild(h('div', { class: 'card' }, emptyState('🔁', 'مورد تکرارشونده‌ای ندارید', 'اجاره، اشتراک و حقوق را یک‌بار تعریف کنید.')));
    S.d.recs.forEach(r => root.appendChild(h('div', { class: 'card' }, h('div', { class: 'hstack' }, h('div', { class: 'grow' }, h('div', { class: 'bold' }, r.title || S.catName(r.cat)), h('div', { class: 'small muted' }, PERIODS[r.period] + ' • ' + (r.type === 'income' ? 'درآمد' : 'هزینه') + ' • ' + ((S.acc(r.acc) || {}).name || '—'))), h('div', { class: 'bold num ' + (r.type === 'income' ? 'ok' : 'bad') }, money(r.amount))),
      h('div', { class: 'hstack', style: { marginTop: '10px' } }, h('div', { class: 'grow small muted' }, 'رویداد بعدی: ' + (r.active ? dateStr(S.recNext(r)) : '—')), toggle(r.active, v => { r.active = v; S.commit(); }), h('button', { class: 'icon-btn', style: { width: '36px', height: '36px', marginRight: '10px' }, onclick: async () => { if (!await confirmBox('این مورد تکرارشونده حذف شود؟ تراکنش‌های قبلی می‌مانند.', 'حذف', true)) return; S.d.recs = S.d.recs.filter(x => x.id !== r.id); S.commit(); toast('حذف شد'); } }, icon('trash'))))));
    return root;
  });
}

// ===================== یادآوری‌ها =====================
export function openReminders() {
  liveSheet('یادآوری‌ها', () => {
    const root = h('div', { class: 'vstack', style: '--g:12px' }), rems = S.reminders();
    root.appendChild(h('div', { class: 'card' }, field('چند روز قبل از سررسید یادآوری شود؟', select([1, 2, 3, 5, 7, 10, 14].map(n => ({ v: String(n), l: dg(n) + ' روز' })), String(S.s.remindDays), v => { S.s.remindDays = Number(v); S.commit(); })), field('هشدار نزدیک‌شدن به سقف بودجه (پیش‌فرض بودجهٔ جدید)', select([60, 70, 80, 90].map(n => ({ v: String(n), l: dg(n) + '٪' })), String(S.s.budgetWarn), v => { S.s.budgetWarn = Number(v); S.commit(); })), h('div', { class: 'small muted' }, 'یادآوری‌ها داخل برنامه (صفحهٔ خانه و همین صفحه) نمایش داده می‌شوند. اعلان سیستم‌عامل به مجوز نیاز دارد و در این نسخه فعال نیست.')));
    root.appendChild(h('div', { class: 'card', style: { padding: '4px 14px' } }, rems.length ? rems.map(r => h('div', { class: 'row' }, h('div', { class: 'ci', style: { background: r.level === 'danger' ? '#F0443826' : '#F7900926' } }, r.kind === 'budget' ? '📉' : r.kind === 'inst' ? '🧾' : '⏰'), h('div', { class: 'grow' }, h('div', { class: 't' }, r.title), h('div', { class: 'small muted' }, r.kind === 'budget' ? 'همین حالا' : dateStr(r.date) + ' • ' + rel(r.date))), h('div', { class: 'amt num ' + (r.level === 'danger' ? 'bad' : 'warnc') }, money(r.amount)))) : emptyState('✅', 'یادآوری فعالی نیست', 'همه‌چیز مرتب است.')));
    return root;
  });
}
