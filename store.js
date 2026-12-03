/* Хранилище и аналитика. Всё работает на телефоне, данные лежат в IndexedDB. */
const Store = (() => {
  const EXPENSE = {
    'Продукты': '🛒', 'Кафе и рестораны': '🍔', 'Транспорт': '🚕', 'Жильё и ЖКХ': '🏠',
    'Связь и интернет': '📱', 'Здоровье': '💊', 'Одежда': '👕', 'Красота': '💅',
    'Развлечения': '🎮', 'Подписки': '🔁', 'Подарки': '🎁', 'Образование': '📚',
    'Путешествия': '✈️', 'Кредиты': '🏦', 'Прочее': '📦',
  };
  const INCOME = {
    'Зарплата': '💼', 'Фриланс': '💻', 'Подработка': '🛠', 'Кэшбэк': '💳',
    'Проценты и дивиденды': '📈', 'Подарки': '🎁', 'Продажа вещей': '🏷', 'Прочее': '📦',
  };
  const NEEDS = new Set(['Продукты', 'Транспорт', 'Жильё и ЖКХ', 'Связь и интернет', 'Здоровье', 'Кредиты', 'Образование']);
  const FIXED = new Set(['Жильё и ЖКХ', 'Кредиты', 'Связь и интернет', 'Подписки', 'Образование']);
  const KEYWORDS = {
    'Продукты': ['продукт', 'магазин', 'пятерочк', 'пятёрочк', 'магнит', 'перекрест', 'вкусвилл', 'лента', 'ашан', 'еда', 'супермаркет', 'самокат', 'хлеб', 'молоко'],
    'Кафе и рестораны': ['кафе', 'кофе', 'ресторан', 'обед', 'ужин', 'завтрак', 'бар', 'пицц', 'суши', 'доставк', 'шаурм', 'фастфуд', 'макдон', 'kfc', 'бургер', 'вкусно и точка'],
    'Транспорт': ['такси', 'метро', 'автобус', 'бензин', 'топливо', 'заправк', 'парковк', 'транспорт', 'электричк', 'каршеринг', 'проезд'],
    'Жильё и ЖКХ': ['аренд', 'квартир', 'жкх', 'коммунал', 'свет', 'электричеств', 'газ', 'вода', 'ипотек'],
    'Связь и интернет': ['связь', 'телефон', 'интернет', 'мобильн'],
    'Здоровье': ['аптек', 'лекарств', 'врач', 'стоматолог', 'анализ', 'клиник', 'здоровье', 'витамин'],
    'Одежда': ['одежд', 'обув', 'кроссовк', 'куртк', 'джинс', 'футболк'],
    'Красота': ['барбер', 'стрижк', 'парикмахер', 'маникюр', 'косметик'],
    'Развлечения': ['кино', 'концерт', 'игр', 'театр', 'клуб', 'развлечен', 'боулинг'],
    'Подписки': ['подписк', 'netflix', 'spotify', 'плюс', 'youtube', 'icloud', 'premium'],
    'Подарки': ['подарок', 'подарк', 'цветы'],
    'Образование': ['курс', 'книг', 'обучен', 'репетитор', 'учеб'],
    'Путешествия': ['отель', 'билет', 'самолет', 'самолёт', 'поезд', 'отпуск', 'путешеств'],
    'Кредиты': ['кредит', 'займ', 'долг'],
    'Зарплата': ['зарплат', 'зп', 'аванс', 'оклад', 'преми'],
    'Фриланс': ['фриланс', 'заказ', 'проект'],
    'Подработка': ['подработк', 'халтур'],
    'Кэшбэк': ['кэшбэк', 'кешбек', 'кэшбек', 'cashback'],
    'Проценты и дивиденды': ['процент', 'дивиденд', 'вклад', 'купон'],
    'Продажа вещей': ['авито', 'продал', 'продаж'],
  };

  let S = {tx: [], goals: [], budgets: {}, nextId: 1, currency: '₽', lastBackup: null, balance: null};
  let idb = null;

  // ---------- сохранение ----------
  function openDb() {
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('IndexedDB недоступен'));
      const r = indexedDB.open('finance', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  const idbGet = key => new Promise((res, rej) => {
    const r = idb.transaction('kv').objectStore('kv').get(key);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const idbPut = (key, val) => new Promise((res, rej) => {
    const t = idb.transaction('kv', 'readwrite');
    t.objectStore('kv').put(val, key);
    t.oncomplete = () => res(); t.onerror = () => rej(t.error);
  });

  async function init() {
    try { idb = await openDb(); const saved = await idbGet('state'); if (saved) S = {...S, ...saved}; }
    catch (e) {   // запасной вариант — localStorage
      idb = null;
      try { const raw = localStorage.getItem('finance_state'); if (raw) S = {...S, ...JSON.parse(raw)}; } catch (e2) {}
    }
  }
  async function persist() {
    if (idb) await idbPut('state', S);
    else localStorage.setItem('finance_state', JSON.stringify(S));
  }

  // ---------- утилиты ----------
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const r2 = x => Math.round((x || 0) * 100) / 100;
  function money(n) {
    let v = r2(n); if (Math.abs(v) >= 1000) v = Math.round(v);
    return v.toLocaleString('ru-RU', {maximumFractionDigits: 2}) + ' ' + S.currency;
  }
  const emoji = (c, t) => (t === 'expense' ? EXPENSE : INCOME)[c] || '📦';
  const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
  const prevYm = ym => { let [y, m] = ym.split('-').map(Number); m--; if (!m) { m = 12; y--; } return `${y}-${pad(m)}`; };
  const inMonth = ym => S.tx.filter(t => t.tx_date.startsWith(ym));
  const sum = (arr, type) => arr.filter(t => t.type === type).reduce((a, t) => a + t.amount, 0);
  const byCat = (arr, type) => arr.filter(t => t.type === type).reduce((o, t) => (o[t.category] = (o[t.category] || 0) + t.amount, o), {});
  function amountOf(v) {
    const a = r2(parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')));
    return a > 0 && a < 1e10 ? a : null;
  }
  const err = m => { throw new Error(m); };

  function guessCategory(text, type) {
    const pool = type === 'expense' ? EXPENSE : INCOME, low = text.toLowerCase();
    for (const [cat, words] of Object.entries(KEYWORDS))
      if (pool[cat] && words.some(w => low.includes(w))) return cat;
    return 'Прочее';
  }
  function parseQuick(text) {
    const m = String(text).match(/^\s*([+-]?)\s*(\d[\d ]*(?:[.,]\d{1,2})?)\s*(?:р|руб\.?|₽)?\s*(.*)$/is);
    if (!m) return null;
    const amount = amountOf(m[2]); if (!amount) return null;
    let rest = m[3].trim(), shift = 0;
    for (const [w, d] of [['позавчера', 2], ['вчера', 1]])
      if (new RegExp(`(^|\\s)${w}(\\s|$)`, 'i').test(rest)) { shift = d; rest = rest.replace(new RegExp(`\\s*${w}\\s*`, 'i'), ' ').trim(); break; }
    let type = m[1] === '+' ? 'income' : m[1] === '-' ? 'expense'
      : (['Прочее', 'Подарки'].includes(guessCategory(rest, 'income')) ? 'expense' : 'income');
    let category = guessCategory(rest, type);
    if (type === 'income' && category === 'Прочее' && !rest) category = 'Зарплата';
    const d = new Date(); d.setDate(d.getDate() - shift);
    return {type, amount, category, note: rest, date: iso(d)};
  }

  // ---------- сколько денег сейчас ----------
  // Пользователь указывает сумму «на сейчас»; все записи, добавленные после этого, её меняют.
  function currentBalance() {
    if (!S.balance) return null;
    const delta = S.tx.filter(t => t.created_at > S.balance.at)
      .reduce((a, t) => a + (t.type === 'income' ? t.amount : -t.amount), 0);
    return r2(S.balance.amount + delta);
  }
  async function setBalance(v) {
    const raw = String(v ?? '').replace(/\s/g, '').replace(',', '.');
    if (raw === '') S.balance = null;
    else {
      const a = parseFloat(raw);
      if (!isFinite(a) || Math.abs(a) >= 1e12) err('Неверная сумма');
      S.balance = {amount: r2(a), at: new Date().toISOString()};
    }
    await persist();
  }

  // ---------- аналитика ----------
  function monthlyTotals(n = 6) {
    const out = []; let ym = today().slice(0, 7);
    for (let i = 0; i < n; i++) { const t = inMonth(ym); out.unshift({month: ym, income: r2(sum(t, 'income')), expense: r2(sum(t, 'expense'))}); ym = prevYm(ym); }
    return out;
  }

  function summary(ym) {
    const txs = inMonth(ym), prev = inMonth(prevYm(ym));
    const income = sum(txs, 'income'), expense = sum(txs, 'expense');
    const expCat = byCat(txs, 'expense'), incCat = byCat(txs, 'income'), prevExp = byCat(prev, 'expense');
    const expense_by_cat = Object.entries(expCat).map(([c, a]) => ({category: c, emoji: emoji(c, 'expense'), amount: r2(a),
      share: expense ? Math.round(a / expense * 1000) / 10 : 0, prev: r2(prevExp[c] || 0), budget: S.budgets[c] || null}))
      .sort((a, b) => b.amount - a.amount);
    for (const [c, b] of Object.entries(S.budgets)) if (!expCat[c])
      expense_by_cat.push({category: c, emoji: emoji(c, 'expense'), amount: 0, share: 0, prev: r2(prevExp[c] || 0), budget: b});
    const income_by_cat = Object.entries(incCat).map(([c, a]) => ({category: c, emoji: emoji(c, 'income'), amount: r2(a),
      share: income ? Math.round(a / income * 1000) / 10 : 0})).sort((a, b) => b.amount - a.amount);

    const last = monthEnd(ym), daily = [];
    for (let d = 1; d <= last; d++) daily.push({date: `${ym}-${pad(d)}`, expense: 0, income: 0});
    txs.forEach(t => { daily[+t.tx_date.slice(8) - 1][t.type] += t.amount; });

    const t = today(), isCurrent = t.startsWith(ym);
    const daysPassed = isCurrent ? +t.slice(8) : last;
    const fixed = Object.entries(expCat).filter(([c]) => FIXED.has(c)).reduce((a, [, v]) => a + v, 0);
    const avgDaily = (expense - fixed) / daysPassed;
    const needs = Object.entries(expCat).filter(([c]) => NEEDS.has(c)).reduce((a, [, v]) => a + v, 0);
    const balance = income - expense;
    const s = {
      month: ym, is_current: isCurrent, income: r2(income), expense: r2(expense), balance: r2(balance),
      savings_rate: income ? Math.round(balance / income * 1000) / 10 : null,
      prev: {income: r2(sum(prev, 'income')), expense: r2(sum(prev, 'expense'))},
      expense_by_cat, income_by_cat, daily,
      avg_daily_expense: r2(avgDaily), forecast_expense: r2(isCurrent ? fixed + avgDaily * last : expense),
      days_left: isCurrent ? last - daysPassed : 0, days_passed: daysPassed,
      split: {needs: r2(needs), wants: r2(expense - needs), savings: r2(Math.max(balance, 0))},
      trend: monthlyTotals(6), goals: S.goals, count: txs.length, current_balance: currentBalance(),
    };
    s.advice = advice(s);
    return s;
  }

  function advice(s) {
    const tips = [], inc = s.income, money_ = money;
    if (!s.count) return ['Пока нет операций за этот месяц. Записывайте каждую трату: даже кофе за 200 ₽ каждый день — это 6 000 ₽ в месяц.'];
    if (inc === 0) tips.push('В этом месяце не записано ни одного дохода. Добавьте зарплату и другие поступления, чтобы видеть, сколько остаётся.');
    else if (s.balance < 0) tips.push(`⚠️ Расходы больше доходов на ${money_(-s.balance)}. Начните сокращать с двух самых больших категорий ниже.`);
    else if (s.savings_rate < 10) tips.push(`Вы откладываете ${Math.round(s.savings_rate)}% дохода. Ориентир — 10–20%. Попробуйте в день зарплаты сразу переводить ${money_(inc * 0.1)} на накопительный счёт.`);
    else if (s.savings_rate < 20) tips.push(`Хорошо: остаётся ${Math.round(s.savings_rate)}% дохода. До 20% не хватает ${money_(inc * 0.2 - s.balance)} в месяц.`);
    else tips.push(`Отлично: вы сохраняете ${Math.round(s.savings_rate)}% дохода (${money_(s.balance)}). Положите эти деньги на вклад или накопительный счёт, чтобы на них шли проценты.`);

    if (inc > 0) {
      const wantsP = s.split.wants / inc * 100, needsP = s.split.needs / inc * 100;
      if (wantsP > 30) tips.push(`На необязательные траты уходит ${Math.round(wantsP)}% дохода (по правилу 50/30/20 — не больше 30%). Сократив их до 30%, сэкономите ${money_(s.split.wants - inc * 0.3)}.`);
      if (needsP > 50) tips.push(`Обязательные расходы — ${Math.round(needsP)}% дохода (норма до 50%). Проверьте тарифы связи, ЖКХ, кредиты.`);
    }
    for (const r of s.expense_by_cat.slice(0, 5))
      if (r.prev > 0 && r.amount > r.prev * 1.25 && r.amount - r.prev > 1000)
        tips.push(`${r.emoji} «${r.category}»: ${money_(r.amount)} — на ${Math.round((r.amount / r.prev - 1) * 100)}% больше, чем в прошлом месяце.`);
    for (const r of s.expense_by_cat) {
      if (r.budget && r.amount > r.budget) tips.push(`🚨 Лимит «${r.category}» превышен на ${money_(r.amount - r.budget)}.`);
      else if (r.budget && s.is_current && r.amount > r.budget * 0.8) tips.push(`Лимит «${r.category}» почти исчерпан: осталось ${money_(r.budget - r.amount)}.`);
    }
    const cats = Object.fromEntries(s.expense_by_cat.map(r => [r.category, r.amount]));
    const cafe = cats['Кафе и рестораны'] || 0, food = cats['Продукты'] || 0;
    if (cafe > 3000 && cafe > food * 0.5) tips.push(`Кафе и доставка — ${money_(cafe)}. Если готовить дома хотя бы половину этих раз, за год останется около ${money_(cafe / 2 * 12)}.`);
    if (cats['Подписки']) tips.push(`Подписки: ${money_(cats['Подписки'])} в месяц = ${money_(cats['Подписки'] * 12)} в год. Отмените те, которыми не пользовались последний месяц.`);
    if ((cats['Транспорт'] || 0) > 8000) tips.push(`Транспорт — ${money_(cats['Транспорт'])}. Проверьте, сколько из этого такси, и сравните с проездным.`);
    if (s.is_current && s.days_passed >= 5 && inc > 0 && s.forecast_expense > inc)
      tips.push(`При нынешнем темпе к концу месяца потратите ${money_(s.forecast_expense)} — больше дохода. Чтобы уложиться, тратьте не больше ${money_(Math.max(inc - s.expense, 0) / Math.max(s.days_left, 1))} в день.`);

    const active = s.trend.filter(m => m.income || m.expense);
    const avgSave = active.length ? active.reduce((a, m) => a + m.income - m.expense, 0) / active.length : 0;
    const avgExp = active.length ? active.reduce((a, m) => a + m.expense, 0) / active.length : 0;
    for (const g of s.goals) {
      const left = g.target - g.saved;
      if (left <= 0) tips.push(`🎉 Цель «${g.name}» достигнута!`);
      else if (avgSave > 0) tips.push(`🎯 «${g.name}»: осталось ${money_(left)}. При среднем остатке ${money_(avgSave)} в месяц — примерно ${(left / avgSave).toFixed(1).replace('.', ',')} мес.`);
      else tips.push(`🎯 «${g.name}»: осталось ${money_(left)}. Сейчас в среднем ничего не остаётся — начните откладывать фиксированную сумму в день зарплаты.`);
    }
    const bal = s.current_balance;
    if (bal != null && bal < 0) tips.push(`⚠️ Сейчас у вас минус ${money_(-bal)}. Сначала закройте долг, потом копите.`);
    else if (bal != null && avgExp > 0) {
      const months = bal / avgExp;
      tips.push(`💰 Сейчас у вас ${money_(bal)} — этого хватит примерно на ${months < 1 ? Math.round(months * 30) + ' дн.' : months.toFixed(1).replace('.', ',') + ' мес.'} при ваших обычных расходах.` +
        (months < 3 ? ` До минимальной подушки (3 месяца) не хватает ${money_(avgExp * 3 - bal)}.` : months >= 6 ? ' Подушка уже есть — излишек можно вложить, чтобы он приносил доход.' : ''));
    }
    if (avgExp > 0 && !s.goals.some(g => g.name.toLowerCase().includes('подушк')))
      tips.push(`Финансовая подушка — 3–6 месячных расходов: ${money_(avgExp * 3)}–${money_(avgExp * 6)}. Если её ещё нет, создайте такую цель на вкладке «Цели».`);
    return tips;
  }

  // ---------- «API» для интерфейса ----------
  async function handle(method, path, body) {
    const u = new URL(path, 'http://x'), p = u.pathname, q = u.searchParams;
    const month = q.get('month') || today().slice(0, 7);
    let m;
    if (method === 'GET' && p === '/api/meta')
      return {expense: EXPENSE, income: INCOME, currency: S.currency, today: today(), budgets: {...S.budgets}, balance: currentBalance()};
    if (method === 'GET' && p === '/api/summary') return summary(month);
    if (method === 'GET' && p === '/api/tx')
      return inMonth(month).sort((a, b) => b.tx_date.localeCompare(a.tx_date) || b.id - a.id);
    if (method === 'POST' && p === '/api/tx') {
      const {type} = body;
      if (!['income', 'expense'].includes(type)) err('Неверный тип');
      const amount = amountOf(body.amount); if (!amount) err('Введите сумму больше нуля');
      const category = body.category || 'Прочее';
      if (!(type === 'expense' ? EXPENSE : INCOME)[category]) err('Неизвестная категория');
      const tx_date = /^\d{4}-\d{2}-\d{2}$/.test(body.date || '') ? body.date : today();
      const t = {id: S.nextId++, type, amount, category, note: String(body.note || '').trim().slice(0, 200), tx_date, created_at: new Date().toISOString()};
      S.tx.push(t); await persist(); return {id: t.id};
    }
    if (method === 'DELETE' && (m = p.match(/^\/api\/tx\/(\d+)$/))) {
      const n = S.tx.length; S.tx = S.tx.filter(t => t.id !== +m[1]); await persist(); return {ok: S.tx.length < n};
    }
    if (method === 'GET' && p === '/api/goals') return S.goals;
    if (method === 'POST' && p === '/api/goals') {
      const name = String(body.name || '').trim().slice(0, 60), target = amountOf(body.target);
      if (!name || !target) err('Укажите название и сумму цели');
      const g = {id: S.nextId++, name, target, saved: 0, deadline: body.deadline || null};
      S.goals.push(g); await persist(); return {id: g.id};
    }
    if (method === 'POST' && (m = p.match(/^\/api\/goals\/(\d+)\/deposit$/))) {
      const g = S.goals.find(g => g.id === +m[1]); if (!g) err('Цель не найдена');
      const a = parseFloat(String(body.amount).replace(/\s/g, '').replace(',', '.')); if (!isFinite(a)) err('Неверная сумма');
      g.saved = r2(Math.max(0, g.saved + a)); await persist(); return {ok: true};
    }
    if (method === 'DELETE' && (m = p.match(/^\/api\/goals\/(\d+)$/))) {
      S.goals = S.goals.filter(g => g.id !== +m[1]); await persist(); return {ok: true};
    }
    if (method === 'POST' && p === '/api/budgets') {
      if (!EXPENSE[body.category]) err('Неизвестная категория');
      const a = amountOf(body.amount);
      if (a) S.budgets[body.category] = a; else delete S.budgets[body.category];
      await persist(); return {ok: true};
    }
    err('Неизвестная операция');
  }

  // ---------- копии и экспорт ----------
  function exportJson() { return JSON.stringify({app: 'finance', version: 1, exported_at: new Date().toISOString(), ...S}, null, 1); }
  async function importJson(text) {
    const d = JSON.parse(text);
    if (!Array.isArray(d.tx) || !Array.isArray(d.goals)) throw new Error('bad');
    const maxId = Math.max(0, ...d.tx.map(t => t.id), ...d.goals.map(g => g.id));
    S = {tx: d.tx, goals: d.goals, budgets: d.budgets || {}, nextId: Math.max(d.nextId || 1, maxId + 1),
         currency: d.currency || '₽', lastBackup: S.lastBackup, balance: d.balance || null};
    await persist(); return S.tx.length;
  }
  function exportCsv() {
    const q = v => `"${String(v).replace(/"/g, '""')}"`;
    const rows = [['Дата', 'Тип', 'Сумма', 'Категория', 'Комментарий']].concat(
      [...S.tx].sort((a, b) => a.tx_date.localeCompare(b.tx_date))
        .map(t => [t.tx_date, t.type === 'income' ? 'Доход' : 'Расход', String(t.amount).replace('.', ','), t.category, t.note]));
    return '﻿' + rows.map(r => r.map(q).join(';')).join('\r\n');
  }
  async function markBackup() { S.lastBackup = Date.now(); await persist(); }
  async function setCurrency(c) { S.currency = c; await persist(); }
  async function wipe() { S = {tx: [], goals: [], budgets: {}, nextId: 1, currency: S.currency, lastBackup: null, balance: null}; await persist(); }
  const stats = () => ({tx: S.tx.length, goals: S.goals.length, lastBackup: S.lastBackup});
  const currency = () => S.currency;

  return {init, handle, money, today, currentBalance, setBalance, parseQuick, exportJson, importJson, exportCsv, markBackup, setCurrency, wipe, stats, currency, summary};
})();
