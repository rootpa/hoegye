// 생활회계 - 휴대폰 화면 (서버 없이 휴대폰 안에 저장)
'use strict';
const C = Core;
let L = null;                 // 장부 전체
let period = C.today().slice(0, 7);
let draft = null;             // 생활 입력 확인 중인 거래
const $ = s => document.querySelector(s);
const main = () => $('#main');
const book = () => (L.practice && L.practice.ledger) || Core.newLedger();   // 회사 장부(연습 회사)
let booksPeriodSet = false;

// ---------------------------------------------------------------- 저장 (IndexedDB)
const DBN = 'saenghwal-hoegye';
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DBN, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('receipts'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function idbDo(store, mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction(store, mode); const s = tx.objectStore(store);
    let out; const r = fn(s); if (r) r.onsuccess = () => { out = r.result; };
    tx.oncomplete = () => { db.close(); res(out); }; tx.onerror = () => { db.close(); rej(tx.error); };
  });
}
const kvGet = k => idbDo('kv', 'readonly', s => s.get(k));
const kvSet = (k, v) => idbDo('kv', 'readwrite', s => s.put(v, k));
const rcGet = k => idbDo('receipts', 'readonly', s => s.get(k));
const rcSet = (k, v) => idbDo('receipts', 'readwrite', s => s.put(v, k));
const rcAll = () => idbDo('receipts', 'readonly', s => s.getAllKeys());
const rcClear = () => idbDo('receipts', 'readwrite', s => s.clear());

let persistAsked = false;
async function save() {
  await kvSet('ledger', L);
  if (!persistAsked && navigator.storage && navigator.storage.persist) {
    persistAsked = true;
    try { await navigator.storage.persist(); } catch (e) {}
  }
}

// ---------------------------------------------------------------- 공통
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const won = v => (v === null || v === undefined || v === '') ? '' : (v < 0 ? `(${(-v).toLocaleString()})` : Number(v).toLocaleString());
const num = s => Math.round(Number(String(s || '').replace(/[,\s원]/g, '')) || 0);
const accName = c => C.ACC[c] ? C.ACC[c].name : c;
function toast(msg, ms = 3500) { const t = $('#toast'); t.innerHTML = esc(msg); t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => t.style.display = 'none', ms); }
function accOptions(sel, blank, codes) {
  let h = blank ? '<option value="">계정 선택</option>' : '';
  for (const c of (codes || C.CODES)) { const a = C.ACC[c]; if (!codes && (a.type === '집합' || a.pr)) continue;
    h += `<option value="${c}" ${Number(sel) === c ? 'selected' : ''}>${c} ${esc(a.name)} (${a.type})</option>`; }
  return h;
}
function perBar(allowYear = true) {
  return `<div class="per"><button class="l" onclick="movePer(-1)">◀</button>
  <input id="per" value="${esc(period)}" onchange="setPer(this.value)" inputmode="numeric">
  <button class="l" onclick="movePer(1)">▶</button>
  ${allowYear ? `<button class="l" style="width:auto;padding:10px" onclick="toggleYear()">${period.length === 4 ? '월' : '연'}</button>` : ''}</div>`;
}
window.setPer = v => { try { C.periodRange(v.trim()); period = v.trim(); } catch (e) { toast(e.message); } route(); };
window.movePer = d => {
  if (period.length === 4) period = String(Number(period) + d);
  else { const [y, m] = period.split('-').map(Number); const t = y * 12 + (m - 1) + d; period = `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; }
  route();
};
window.toggleYear = () => { period = period.length === 4 ? `${period}-${C.today().slice(5, 7)}` : period.slice(0, 4); route(); };
function setView(title, html, tab, back = false) {
  $('#title').textContent = title; main().innerHTML = html; window.scrollTo(0, 0);
  $('#back').style.display = back ? 'block' : 'none';
  document.querySelectorAll('nav.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
}
async function act(fn, okMsg, next) {
  try { const r = await fn(); await save(); if (okMsg) toast(typeof okMsg === 'function' ? okMsg(r) : okMsg);
    if (next) location.hash = typeof next === 'function' ? next(r) : next; else route(); return r; }
  catch (e) { if (e instanceof C.AcctError) toast('저장하지 못했습니다: ' + e.message, 5000); else { console.error(e); toast('오류: ' + e.message, 6000); } }
}
function entryLinesHtml(e) {
  return '<div class="dc">' + e.lines.map(l => l.debit
    ? `<span>(차) ${esc(accName(l.code))}</span><span class="amt" style="text-align:right">${won(l.debit)}</span>`
    : `<span>&nbsp;&nbsp;(대) ${esc(accName(l.code))}</span><span class="amt" style="text-align:right">${won(l.credit)}</span>`).join('') + '</div>';
}
function entryItem(e) {
  const amt = e.lines.reduce((s, l) => s + l.debit, 0);
  return `<a class="item" href="#/entry/${e.id}"><div class="top"><span>${esc(e.date.slice(5))} ${esc(e.memo || '(적요 없음)')}${e.kind !== '일반' ? `<span class="tag">${e.kind}</span>` : ''}</span><span class="amt">${won(amt)}</span></div>
  <div class="muted">${e.lines.filter(l => l.debit).map(l => esc(accName(l.code))).join(', ')} / ${e.lines.filter(l => l.credit).map(l => esc(accName(l.code))).join(', ')}</div></a>`;
}
const learn = s => `<div class="learn">${s}</div>`;
async function resizeImage(file) {
  if (!file.type.startsWith('image/')) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    return await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.75));
  } catch (e) { return file; }
}
async function saveReceipt(input) {
  const f = input && input.files && input.files[0];
  if (!f) return null;
  const id = 'r' + Date.now() + Math.random().toString(36).slice(2, 7);
  await rcSet(id, await resizeImage(f));
  return id;
}

// ---------------------------------------------------------------- 기록 탭
function vHome() {
  const s = C.sums(L);
  const b = c => C.balanceOf(C.ACC[c], ...(s[c] || [0, 0]));
  const recent = [...L.entries].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).slice(0, 8);
  const hasOpen = L.entries.some(e => e.kind === '개시');
  setView('생활회계', `
  ${hasOpen ? '' : `<div class="warn">처음이시면 먼저 <a href="#/opening">기초 잔액</a>(지금 가진 현금·통장·자동차·대출)을 입력하세요. 장부의 출발점이 됩니다.</div>`}
  <div class="card"><div class="muted">${C.today()}</div>
   <div class="bal"><span>현금</span><b>${won(b(101))}</b></div>
   <div class="bal"><span>보통예금</span><b>${won(b(103))}</b></div>
   <div class="bal"><span>카드 미결제</span><b>${won(b(253))}</b></div></div>
  <a class="big" href="#/life">오늘 있었던 일 적기</a>
  ${L.favorites.length ? `<div class="grid2" style="margin-top:10px">${L.favorites.map(f => `<a class="fav" href="#/fav/${f.id}">${esc(f.name)}</a>`).join('')}</div>` : ''}
  <div class="card list" style="margin-top:12px"><h3>최근 기록</h3>${recent.map(entryItem).join('') || '<div class="muted">아직 기록이 없습니다.</div>'}</div>`, 'rec');
}

function vLife() {
  setView('거래 기록', `
  <div class="card"><h3>오늘 있었던 일을 적으세요</h3>
  <form id="f"><input name="text" placeholder="예: 점심 9,000원 카드" autocomplete="off" required>
  <label class="f">날짜</label><input type="date" name="date" value="${C.today()}">
  <div class="btns"><button class="b" style="flex:1">분개 보기</button></div></form>
  <p class="muted">금액과 결제 수단(현금·카드·체크카드·이체)을 함께 적으면 더 정확합니다.<br>예: 월급 350만원 / 카드값 120만원 / 주유 5만 3천원 체크카드</p></div>
  ${L.favorites.length ? `<div class="card"><h3>즐겨찾기</h3>${L.favorites.map(f => `<div class="row" style="margin-bottom:6px"><a class="fav" href="#/fav/${f.id}">${esc(f.name)}</a><button class="l" style="flex:0 0 auto" onclick="delFav(${f.id})">지우기</button></div>`).join('')}</div>` : ''}`, 'rec', true);
  const f = $('#f'); f.text.focus();
  f.onsubmit = ev => { ev.preventDefault(); const p = C.parseLife(f.text.value);
    draft = {text: f.text.value.trim(), date: f.date.value || C.today(), ...p}; location.hash = '#/confirm'; };
}
window.delFav = id => { if (confirm('이 즐겨찾기를 지울까요?')) act(() => { L.favorites = L.favorites.filter(f => f.id !== id); }, '지웠습니다'); };

function vFav(id) {
  const f = L.favorites.find(x => x.id === Number(id));
  if (!f) { location.hash = '#/'; return; }
  draft = {text: f.memo || f.name, date: C.today(), amount: f.amount, dr: f.dr, cr: f.cr, warn: null, guess: null};
  vConfirm();
}
function vConfirm() {
  if (!draft) { location.hash = '#/life'; return; }
  const d = draft;
  setView('분개 확인', `<div class="card"><h3>"${esc(d.text)}"</h3>
  ${d.warn ? `<div class="warn"><b>회계상 거래인지 확인하세요.</b> ${esc(d.warn)}</div>` : ''}
  ${d.guess ? `<p class="muted">${esc(d.guess)}</p>` : ''}
  <form id="f">
  <label class="f">차변</label><select name="dr">${accOptions(d.dr)}</select>
  <label class="f">대변</label><select name="cr">${accOptions(d.cr)}</select>
  <label class="f">금액</label><input name="amount" inputmode="numeric" value="${d.amount ? d.amount.toLocaleString() : ''}" required>
  <div id="exp"></div>
  <label class="f">날짜</label><input type="date" name="date" value="${esc(d.date)}">
  <label class="f">적요</label><input name="memo" value="${esc(d.text)}">
  <label class="f">영수증 사진 (선택)</label><input type="file" name="receipt" accept="image/*">
  <label class="f">즐겨찾기로 저장할 이름 (선택)</label><input name="fav" placeholder="비워 두면 저장 안 함">
  <div class="btns"><button class="b" style="flex:1">기록하기</button><a class="l" href="#/life">취소</a></div></form></div>`, 'rec', true);
  const f = $('#f');
  const upd = () => { $('#exp').innerHTML = learn(C.explain(f.dr.value, f.cr.value, num(f.amount.value)).map(esc).join('<br>')); };
  f.onchange = upd; f.amount.oninput = upd; upd();
  f.onsubmit = ev => { ev.preventDefault();
    act(async () => {
      const amt = num(f.amount.value), dr = Number(f.dr.value), cr = Number(f.cr.value);
      if (amt <= 0) throw new C.AcctError('금액은 0보다 커야 합니다');
      if (dr === cr) throw new C.AcctError('차변과 대변에 같은 계정을 쓸 수 없습니다');
      C.validDate(f.date.value);
      if (C.isLocked(L, f.date.value)) throw new C.AcctError(`${f.date.value.slice(0, 7)}은(는) 결산이 끝나 잠긴 기간입니다`);
      const rid = await saveReceipt(f.receipt);
      const id = C.addEntry(L, f.date.value, f.memo.value, [[dr, amt, 0], [cr, 0, amt]], {receipt: rid});
      if (f.fav.value.trim()) L.favorites.push({id: L.nextFav++, name: f.fav.value.trim(), dr, cr, amount: amt, memo: f.memo.value});
      draft = null; return id;
    }, '기록했습니다', id => `#/entry/${id}`);
  };
}

// ---------------------------------------------------------------- 전표
function vEntryForm(id) {
  const e = id ? C.getEntry(L, id) : null;
  if (id && !e) { location.hash = '#/books'; return; }
  const ls = e ? e.lines : [];
  const n = Math.max(ls.length + 1, 3);
  let rows = '';
  for (let i = 0; i < n; i++) { const l = ls[i];
    rows += `<div class="card" style="padding:10px;margin-bottom:8px"><select name="code">${accOptions(l ? l.code : null, true)}</select>
    <div class="row" style="margin-top:6px"><input name="debit" inputmode="numeric" placeholder="차변" value="${l && l.debit ? l.debit.toLocaleString() : ''}">
    <input name="credit" inputmode="numeric" placeholder="대변" value="${l && l.credit ? l.credit.toLocaleString() : ''}"></div></div>`; }
  setView(e ? '전표 고치기' : '전표 입력', `<form id="f"><div class="card">
  <label class="f">날짜</label><input type="date" name="date" value="${e ? e.date : C.today()}" required>
  <label class="f">적요</label><input name="memo" value="${esc(e ? e.memo : '')}"></div>
  <div id="rows">${rows}</div>
  <div class="btns"><button type="button" class="l" id="add">줄 추가</button><span id="sum" class="muted" style="align-self:center"></span></div>
  <div class="card" style="margin-top:12px"><label class="f">역분개 날짜 (선택)</label><input type="date" name="rd" value="${e && e.reversal_date ? e.reversal_date : ''}">
  <div class="muted">비워 두면 역분개하지 않습니다. 넣으면 그날 차변·대변을 바꾼 전표가 자동으로 생깁니다.</div>
  ${e ? '' : '<label class="f">영수증 사진 (선택)</label><input type="file" name="receipt" accept="image/*">'}</div>
  <button class="big" style="margin-top:8px">저장</button></form>`, 'books', true);
  const f = $('#f');
  const sum = () => { let d = 0, c = 0; f.querySelectorAll('[name=debit]').forEach(x => d += num(x.value)); f.querySelectorAll('[name=credit]').forEach(x => c += num(x.value));
    $('#sum').innerHTML = `차변 ${d.toLocaleString()} / 대변 ${c.toLocaleString()} ` + (d === c && d > 0 ? '<span class="ok">일치</span>' : '<span class="bad">불일치</span>'); };
  f.oninput = sum; sum();
  $('#add').onclick = () => { const r = $('#rows').firstElementChild.cloneNode(true); r.querySelectorAll('input').forEach(x => x.value = ''); r.querySelector('select').value = ''; $('#rows').appendChild(r); };
  f.onsubmit = ev => { ev.preventDefault();
    const codes = [...f.querySelectorAll('[name=code]')].map(x => x.value), ds = [...f.querySelectorAll('[name=debit]')].map(x => num(x.value)), cs = [...f.querySelectorAll('[name=credit]')].map(x => num(x.value));
    const lines = codes.map((c, i) => [c, ds[i], cs[i]]).filter(l => l[0] && (l[1] || l[2]));
    act(async () => {
      if (e) { C.updateEntry(L, e.id, f.date.value, f.memo.value, lines, f.rd.value || null); return e.id; }
      const rid = await saveReceipt(f.receipt);
      return C.addEntry(L, f.date.value, f.memo.value, lines, {reversal_date: f.rd.value || null, receipt: rid});
    }, e ? (C.childOf(L, e.id) ? '고쳤습니다 (연결된 역분개 전표도 함께 바뀌었습니다)' : '고쳤습니다') : '저장했습니다', id => `#/entry/${id}`);
  };
}
function vEntry(id) {
  const L = book();
  const e = C.getEntry(L, id);
  if (!e) { location.hash = '#/books'; return; }
  const ch = C.childOf(L, e.id), parent = e.reversal_of ? C.getEntry(L, e.reversal_of) : null;
  const locked = C.isLocked(L, e.date);
  let exp = '';
  const d = e.lines.filter(l => l.debit), c = e.lines.filter(l => l.credit);
  if (e.lines.length === 2 && d.length && c.length) exp = learn(C.explain(d[0].code, c[0].code, d[0].debit).map(esc).join('<br>'));
  setView(`전표 ${e.id}`, `<div class="card"><div class="muted">${e.date} · ${e.kind}</div>
  <h3 style="margin-top:6px">${esc(e.memo || '(적요 없음)')}</h3>
  <table><tr><th>계정과목</th><th class="n">차변</th><th class="n">대변</th></tr>
  ${e.lines.map(l => `<tr><td>${l.code} ${esc(accName(l.code))}</td><td class="n">${l.debit ? won(l.debit) : ''}</td><td class="n">${l.credit ? won(l.credit) : ''}</td></tr>`).join('')}
  <tr class="tot"><td>합계</td><td class="n">${won(e.lines.reduce((s, l) => s + l.debit, 0))}</td><td class="n">${won(e.lines.reduce((s, l) => s + l.credit, 0))}</td></tr></table>
  ${exp}
  ${e.reversal_date ? `<p>역분개 날짜: ${e.reversal_date} ${ch ? `→ <a href="#/entry/${ch.id}">역분개 전표 ${ch.id}</a>` : '(그날 자동 생성 예정)'}</p>` : ''}
  ${parent ? learn(`이 전표는 <a href="#/entry/${parent.id}">전표 ${parent.id}</a>(${parent.date})의 역분개입니다. 원래 전표의 차변과 대변을 바꾼 것이며 직접 고칠 수 없습니다. 원래 전표를 고치면 함께 바뀝니다.`) : ''}
  <div id="rc"></div>
  ${e.partner ? `<p class="muted">거래처: ${esc(e.partner)}</p>` : ''}</div>`, 'books', true);
  if (e.receipt) rcGet(e.receipt).then(b => { if (b) { const u = URL.createObjectURL(b); $('#rc').innerHTML = `<p><a href="${u}" target="_blank">영수증 보기</a></p><img src="${u}" style="max-width:100%;border-radius:8px">`; } });
}
window.delEntry = id => { if (confirm('이 전표를 지울까요?')) act(() => C.deleteEntry(L, id), '지웠습니다', '#/journal'); };

// ---------------------------------------------------------------- 장부 탭
function vBooks() {
  const P = L.practice;
  if (!P) { setView('회사 장부', `<div class="card">아직 연습 회사가 없습니다. <a href="#/learn">연습</a> 탭에서 가게를 열고 "1년 운영"을 하면 장부가 쌓입니다.</div>`, 'books'); return; }
  if (!booksPeriodSet) { period = String(P.round && P.round.mode === 'year' ? P.round.year : (P.year > P.startYear ? P.year - 1 : P.year)); booksPeriodSet = true; }
  setView('회사 장부', `<div class="muted" style="margin-bottom:8px">${esc(P.name)}의 장부입니다. "1년 운영"에서 푼 거래가 쌓입니다 ("분개 연습"은 남지 않음). 기간은 각 화면 위에서 바꿉니다 (예: ${period} 또는 ${period}-05).</div>
  <div class="card menu">
  <a href="#/journal">분개장 <span class="muted">모든 거래를 날짜순으로</span></a>
  <a href="#/ledger">총계정원장 <span class="muted">계정별 잔액</span></a>
  <a href="#/cashbook/101">현금출납장</a>
  <a href="#/cashbook/103">예금 기입장</a>
  <a href="#/tb/pre">시산표 <span class="muted">수정전·수정후·마감후</span></a>
  <a href="#/worksheet">정산표</a>
  <a href="#/statements">재무제표 <span class="muted">재무상태표·손익계산서·자본변동표·현금흐름표</span></a>
  <a href="#/reversals">역분개 목록</a>
  <a href="#/accounts">계정과목표</a></div>`, 'books');
}
function vJournal() {
  const L = book();
  const [s, e] = C.periodRange(period);
  const es = L.entries.filter(x => x.date >= s && x.date <= e).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  const td = es.reduce((x, y) => x + y.lines.reduce((p, l) => p + l.debit, 0), 0);
  setView('분개장', perBar() + `<div class="card list">
  ${es.map(x => `<a class="item" href="#/entry/${x.id}"><div class="top"><span>${x.date.slice(5)} ${esc(x.memo || '(적요 없음)')}${x.kind !== '일반' ? `<span class="tag">${x.kind}</span>` : ''}</span><span class="muted">#${x.id}</span></div>${entryLinesHtml(x)}</a>`).join('') || '<div class="muted">이 기간의 거래가 없습니다.</div>'}
  <div class="bal" style="margin-top:8px"><span>차변 합계 = 대변 합계</span><b>${won(td)}</b></div></div>`, 'books', true);
}
function ledgerRows(code, per) {
  const L = book();
  const [s, e] = C.periodRange(per); const a = C.ACC[code];
  const b = C.sums(L, {end: C.addDays(s, -1)})[code] || [0, 0];
  const opening = C.balanceOf(a, ...b); let bal = opening; const rows = [];
  const es = L.entries.filter(x => x.date >= s && x.date <= e).sort((p, q) => p.date.localeCompare(q.date) || p.id - q.id);
  for (const x of es) for (const l of x.lines) { if (l.code !== code) continue;
    bal += C.balanceOf(a, l.debit, l.credit);
    const other = x.lines.filter(o => o.code !== code && ((l.debit && o.credit) || (l.credit && o.debit))).map(o => accName(o.code)).join(', ');
    rows.push({e: x, debit: l.debit, credit: l.credit, bal, other}); }
  return {a, opening, rows};
}
function vLedger(code) {
  const L = book();
  code = Number(code) || 101;
  const {a, opening, rows} = ledgerRows(code, period);
  setView('총계정원장', `<select onchange="location.hash='#/ledger/'+this.value" style="margin-bottom:8px">${accOptions(code, false, Practice.PRACTICE_CODES())}</select>` + perBar() + `<div class="card list">
  <div class="bal"><span>전기이월</span><b>${won(opening)}</b></div>
  ${rows.map(r => `<a class="item" href="#/entry/${r.e.id}"><div class="top"><span>${r.e.date.slice(5)} ${esc(r.e.memo)}${r.e.kind !== '일반' ? `<span class="tag">${r.e.kind}</span>` : ''}</span><span class="amt">${r.debit ? '차 ' + won(r.debit) : '대 ' + won(r.credit)}</span></div>
  <div class="top muted"><span>상대: ${esc(r.other)}</span><span>잔액 ${won(r.bal)}</span></div></a>`).join('')}
  <div class="bal" style="margin-top:8px"><span>기말 잔액</span><b>${won(rows.length ? rows[rows.length - 1].bal : opening)}</b></div></div>
  <div class="muted">잔액은 이 계정이 늘어나는 쪽(${C.debitNormal(a) ? '차변' : '대변'}) 기준입니다. ${esc(a.memo)}</div>`, 'books', true);
}
function vCashbook(code) {
  const L = book();
  code = Number(code) === 103 ? 103 : 101;
  const {opening, rows} = ledgerRows(code, period);
  const tin = rows.reduce((s, r) => s + r.debit, 0), tout = rows.reduce((s, r) => s + r.credit, 0);
  setView(code === 101 ? '현금출납장' : '예금 기입장', perBar() + `<div class="card list">
  <div class="bal"><span>전기이월</span><b>${won(opening)}</b></div>
  ${rows.map(r => `<a class="item" href="#/entry/${r.e.id}"><div class="top"><span>${r.e.date.slice(5)} ${esc(r.e.memo)}</span><span class="amt" style="color:${r.debit ? '#17703a' : '#b00020'}">${r.debit ? '+' + won(r.debit) : '-' + won(r.credit)}</span></div>
  <div class="top muted"><span>${esc(r.other)}</span><span>잔액 ${won(r.bal)}</span></div></a>`).join('')}
  <div class="bal" style="margin-top:8px"><span>수입 합계</span><b>${won(tin)}</b></div><div class="bal"><span>지출 합계</span><b>${won(tout)}</b></div>
  <div class="bal"><span>기말 잔액</span><b>${won(opening + tin - tout)}</b></div></div>`, 'books', true);
}
function vReconcile() {
  setView('잔액 대사', `<div class="card"><h3>장부 잔액과 실제 잔액 맞추기</h3>
  <form id="f"><label class="f">계정</label><select name="code"><option value="101">현금 (지갑)</option><option value="103">보통예금 (통장 앱)</option><option value="253">미지급금 (카드 앱의 미결제액)</option></select>
  <label class="f">기준일</label><input type="date" name="date" value="${C.today()}">
  <label class="f">실제 잔액</label><input name="actual" inputmode="numeric" required>
  <div class="btns"><button class="b" style="flex:1">맞춰 보기</button></div></form><div id="res"></div></div>`, 'books', true);
  const f = $('#f');
  f.onsubmit = ev => { ev.preventDefault();
    const code = Number(f.code.value), date = f.date.value, actual = num(f.actual.value);
    const book = C.balanceOf(C.ACC[code], ...(C.sums(L, {end: date})[code] || [0, 0])), diff = actual - book;
    let h = `<table style="margin-top:10px"><tr><td>장부 잔액</td><td class="n">${won(book)}</td></tr><tr><td>실제 잔액</td><td class="n">${won(actual)}</td></tr><tr class="tot"><td>차이</td><td class="n ${diff ? 'bad' : 'ok'}">${won(diff)}</td></tr></table>`;
    if (!diff) h += learn('장부와 실제가 일치합니다.');
    else if (code === 101) h += learn('현금 차이는 원인을 찾을 때까지 <b>현금과부족</b>(임시 계정)에 담아 둡니다. 부족하면 (차) 현금과부족 / (대) 현금, 남으면 반대로 적습니다.') + `<button class="b" id="mk">현금과부족 전표 만들기</button>`;
    else h += learn('통장·카드 차이는 대부분 빠뜨린 기록입니다. 통장·카드 앱의 내역과 장부를 한 건씩 비교해 빠진 거래를 기록하세요.');
    $('#res').innerHTML = h;
    const mk = $('#mk'); if (mk) mk.onclick = () => act(() => C.addEntry(L, date, `현금 실사 차이 ${diff > 0 ? '+' : ''}${diff.toLocaleString()}원 (원인 조사 중)`,
      diff > 0 ? [[101, diff, 0], [141, 0, diff]] : [[141, -diff, 0], [101, 0, -diff]]), '현금과부족 전표를 만들었습니다. 원인을 찾으면 맞는 계정으로 옮기고, 못 찾으면 결산 때 정리합니다.', id => `#/entry/${id}`);
  };
}
function vOpening() {
  const ex = L.entries.find(e => e.kind === '개시');
  if (ex) { setView('기초 잔액', `<div class="card">이미 입력되어 있습니다. <a href="#/entry/${ex.id}">개시 전표 보기</a> (고치려면 전표에서 고치기)</div>`, 'books', true); return; }
  const codes = C.CODES.filter(k => ['자산', '부채'].includes(C.ACC[k].type) && ![141, 134, 257].includes(k) && !C.ACC[k].pr);
  setView('기초 잔액', `<div class="card">${learn('장부를 시작하는 날 가진 자산과 갚을 부채를 적습니다. 자산 - 부채 = 순자산이 <b>자본금</b>이 됩니다 (자산 = 부채 + 자본).')}
  <form id="f"><label class="f">시작일</label><input type="date" name="date" value="${C.today().slice(0, 4)}-01-01">
  ${codes.map(k => { const a = C.ACC[k]; return `<label class="f">${k} ${esc(a.name)} <span class="muted">${a.type}${a.contra ? ' 차감' : ''} · ${esc(a.memo)}</span></label><input name="v${k}" inputmode="numeric">`; }).join('')}
  <div class="btns"><button class="b" style="flex:1">기초 잔액 저장</button></div></form></div>`, 'books', true);
  const f = $('#f');
  f.onsubmit = ev => { ev.preventDefault();
    act(() => { const lines = [];
      for (const k of codes) { const v = num(f['v' + k].value); if (v) lines.push(C.debitNormal(C.ACC[k]) ? [k, v, 0] : [k, 0, v]); }
      const net = lines.reduce((s, l) => s + l[1] - l[2], 0);
      if (!net) throw new C.AcctError('순자산이 0입니다. 금액을 확인하세요');
      lines.push(net > 0 ? [331, 0, net] : [331, -net, 0]);
      return C.addEntry(L, f.date.value, '기초 잔액 (장부 시작)', lines, {kind: '개시'});
    }, '기초 잔액을 입력했습니다. 자산 - 부채 = 순자산을 자본금으로 잡았습니다.', id => `#/entry/${id}`);
  };
}
function vReversals() {
  const L = book();
  const rows = L.entries.filter(e => e.reversal_date).sort((a, b) => b.reversal_date.localeCompare(a.reversal_date));
  setView('역분개 목록', learn('역분개 날짜를 넣은 전표는 그날 차변과 대변을 바꾼 전표가 자동으로 생깁니다. 역분개 전표는 원래 전표와 연결되어 직접 고칠 수 없고, 원래 전표를 고치면 함께 바뀝니다. 덕분에 다음 기간에 실제로 돈을 낼 때 평소대로 기록하면 됩니다.') +
  `<div class="card list">${rows.map(e => { const ch = C.childOf(L, e.id); return `<a class="item" href="#/entry/${e.id}"><div class="top"><span>${esc(e.memo)}</span><span class="muted">${e.reversal_date}</span></div><div class="muted">원래 ${e.date} · ${ch ? `역분개 생성됨 (전표 ${ch.id})` : '예정'}</div></a>`; }).join('') || '<div class="muted">역분개 날짜를 넣은 전표가 없습니다.</div>'}</div>`, 'books', true);
}
function vAccounts() {
  setView('계정과목표', `<div class="muted" style="margin-bottom:8px">연습 회사에서 쓰는 계정과목입니다. 번호는 전산회계 시험의 계정 체계를 참고한 이 프로그램의 번호입니다.</div><div class="card list">
  ${Practice.PRACTICE_CODES().map(k => { const a = C.ACC[k]; return `<a class="item" href="#/ledger/${k}"><div class="top"><span>${k} ${esc(a.name)}</span><span class="muted">${a.type}${a.contra ? ' 차감' : ''} · 늘면 ${C.debitNormal(a) ? '차변' : '대변'}</span></div><div class="muted">${esc(a.memo)}</div></a>`; }).join('')}</div>`, 'books', true);
}

// ---------------------------------------------------------------- 백업
async function vBackup() {
  let pst = '확인 불가';
  try { if (navigator.storage && navigator.storage.persisted) pst = (await navigator.storage.persisted()) ? '영구 저장 (브라우저가 함부로 지우지 않음)' : '일반 저장 (홈 화면에 설치하면 더 안전합니다)'; } catch (e) {}
  const last = L.last_backup ? `${L.last_backup} (${Math.round((new Date(C.today()) - new Date(L.last_backup)) / 864e5)}일 전)` : '아직 없음';
  setView('백업', `<div class="card"><h3>백업</h3>
  <div class="bal"><span>마지막 백업</span><b>${last}</b></div><div class="bal"><span>연습 판 수</span><b>${L.practice ? L.practice.history.length : 0}판</b></div>
  <div class="bal"><span>저장 상태</span><span class="muted" style="text-align:right">${pst}</span></div>
  ${learn('연습 회사의 장부와 판 결과·약한 유형 기록은 이 휴대폰 안에만 저장됩니다. 휴대폰을 잃어버리거나 앱 자료를 지우면 함께 사라지니, 가끔 백업 파일을 만들어 클라우드 드라이브나 PC에 보관하세요.')}
  <button class="big" id="bk">백업 파일 만들기</button></div>
  <div class="card"><h3>복원</h3><div class="muted">백업 파일을 불러오면 지금 휴대폰의 장부가 백업 내용으로 <b>모두 바뀝니다</b>. 다른 휴대폰으로 옮기거나 PC에서 볼 때도 씁니다.</div>
  <input type="file" id="rf" accept=".json,application/json" style="margin-top:10px"></div>`, 'backup');
  $('#bk').onclick = doBackup;
  $('#rf').onchange = ev => doRestore(ev.target.files[0]);
}
const blobToDataURL = b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
async function doBackup() {
  try {
    const receipts = {};
    for (const k of await rcAll()) { const b = await rcGet(k); if (b) receipts[k] = await blobToDataURL(b); }
    L.last_backup = C.today(); await save();
    const data = JSON.stringify({app: '생활회계', format: 1, exported_at: new Date().toISOString(), ledger: L, receipts});
    const name = `생활회계_백업_${C.today()}.json`;
    const file = new File([data], name, {type: 'application/json'});
    if (navigator.canShare && navigator.canShare({files: [file]})) {
      try { await navigator.share({files: [file], title: name}); toast('백업 파일을 보냈습니다'); route(); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    toast('백업 파일을 저장했습니다'); route();
  } catch (e) { toast('백업하지 못했습니다: ' + e.message, 6000); }
}
async function doRestore(file) {
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    const g = d && d.ledger;
    if (d.app !== '생활회계' || !g || !Array.isArray(g.entries) || typeof g.nextId !== 'number' || typeof g.closings !== 'object')
      throw new Error('생활회계 백업 파일이 아닙니다');
    for (const e of g.entries) {   // 내용 점검: 모든 전표가 대차 일치하고 계정이 있어야 함
      if (!e.lines || e.lines.reduce((s, l) => s + l.debit - l.credit, 0) !== 0 || e.lines.some(l => !C.ACC[l.code])) throw new Error(`전표 ${e.id}가 손상되어 있습니다`);
    }
    if (!confirm(`백업(${(d.exported_at || '').slice(0, 10)}, 연습 ${g.practice ? g.practice.history.length : 0}판)으로 지금 기록을 모두 바꿀까요?`)) return;
    await rcClear();
    for (const [k, u] of Object.entries(d.receipts || {})) await rcSet(k, await (await fetch(u)).blob());
    L = g; L.favorites = L.favorites || []; L.nextFav = L.nextFav || 1;
    await save(); toast('복원했습니다'); booksPeriodSet = false; location.hash = '#/learn';
  } catch (e) { toast('복원하지 못했습니다: ' + e.message, 6000); }
}

// ---------------------------------------------------------------- 결산 탭
function vClosing() {
  const [, end] = C.periodRange(period);
  const isMonth = period.length === 7;
  const adjs = L.entries.filter(e => e.kind === '결산수정' && e.date === end);
  const locked = isMonth ? !!L.closings[period] : false, yclosed = !!L.closings[period.slice(0, 4)];
  const s = C.sums(L, {end});
  const temp = [134, 141, 257].filter(k => s[k] && s[k][0] !== s[k][1]);
  setView('결산', perBar() + learn('결산 순서: ① 수정전 시산표 → ② 결산수정분개 → ③ 수정후 시산표 → ④ 정산표 → ⑤ 재무제표 → ⑥ 잠금(월 마감). 12월에는 ⑥ 다음에 ⑦ 연 결산(마감분개 → 마감후 시산표 → 다음 해 개시)을 합니다.') +
  `<div class="card">${(locked || yclosed) ? '<p class="bad">이 기간은 잠겨 있습니다.</p>' : ''}<div class="menu">
  <a href="#/tb/pre">① 수정전 시산표</a></div>
  <div style="padding:12px 4px;border-bottom:1px solid #eef0f3"><b>② 결산수정분개</b> <span class="muted">결산일 ${end}</span>
  <div class="btns">${Object.entries(C.ADJ_TYPES).map(([k, v]) => `<a class="l" href="#/adjust/${k}">${v}</a>`).join('')}</div>
  ${temp.length ? `<div class="warn">정리하지 않은 임시 계정: ${temp.map(k => `${accName(k)} ${won(Math.abs(s[k][0] - s[k][1]))}원`).join(', ')}. 결산 전에 맞는 계정으로 옮기세요.</div>` : ''}
  ${adjs.length ? `<div class="list" style="margin-top:8px">${adjs.map(e => `<a class="item" href="#/entry/${e.id}"><div class="top"><span>${esc(e.memo)}</span><span class="muted">${e.reversal_date ? '역분개 ' + e.reversal_date.slice(5) : ''}</span></div></a>`).join('')}</div>` : ''}</div>
  <div class="menu"><a href="#/tb/post">③ 수정후 시산표</a><a href="#/worksheet">④ 정산표</a><a href="#/statements">⑤ 재무제표 4종</a></div>
  <div style="padding:12px 4px">${isMonth ? (locked ? `<button class="l" onclick="lockPer(false)">⑥ 잠금 풀기 (고칠 것이 있을 때)</button>` : `<button class="b" onclick="lockPer(true)">⑥ ${period} 결산 마치고 잠그기</button>`) : '<a class="l" href="#/yearclose">⑦ 연 결산 화면</a>'}</div>
  ${period.slice(5) === '12' ? `<div class="menu"><a href="#/yearclose">⑦ 연 결산 (마감분개 → 마감후 시산표 → 다음 해 개시)</a></div>` : ''}</div>`, 'close');
}
window.lockPer = lock => act(() => C.lockMonth(L, period, lock), lock ? `${period} 결산을 마치고 잠갔습니다. 장부 → 백업·복원에서 백업 파일을 만들어 두세요.` : '잠금을 풀었습니다');

function vAdjust(t) {
  if (!C.ADJ_TYPES[t]) t = 'accr_exp';
  const [, end] = C.periodRange(period);
  const expOpts = [811, 812, 813, 814, 815, 817, 819, 820, 821, 822, 823, 824, 826, 831, 951].map(k => `<option value="${k}">${accName(k)}</option>`).join('');
  const revOpts = [901, 903, 930].map(k => `<option value="${k}">${accName(k)}</option>`).join('');
  const amt = '<label class="f">금액</label><input name="amount" inputmode="numeric" required>';
  const radio = (a, b) => `<label class="f">처음 기록할 때 어떻게 적었나요?</label>
    <label style="display:block;padding:6px 0"><input type="radio" name="method" value="${a[0]}" checked onchange="rv(true)"> ${a[1]}</label>
    <label style="display:block;padding:6px 0"><input type="radio" name="method" value="${b[0]}" onchange="rv(false)"> ${b[1]}</label>`;
  let body = '';
  if (t === 'dep') body = learn('정액법: (취득원가 - 잔존가치) ÷ 내용연수. 월 결산이면 1/12만 잡습니다.') +
    `<label class="f">자산</label><select name="asset"><option value="208">차량운반구</option><option value="212">비품</option></select>
     <label class="f">취득원가</label><input name="cost" inputmode="numeric" required><label class="f">잔존가치</label><input name="residual" inputmode="numeric" value="0">
     <label class="f">내용연수(년)</label><input name="life" inputmode="numeric" value="5" required>`;
  else if (t === 'accr_exp') body = `<label class="f">비용 계정</label><select name="account">${expOpts}</select>` + amt;
  else if (t === 'prepaid') body = `<label class="f">비용 계정</label><select name="account">${expOpts}</select>` + amt + radio(['expense', '비용으로 (예: 보험료) → 금액에 남은 기간분'], ['asset', '선급비용으로 → 금액에 지난 기간분']);
  else if (t === 'accr_rev') body = `<label class="f">수익 계정</label><select name="account">${revOpts}</select>` + amt;
  else if (t === 'unearned') body = `<label class="f">수익 계정</label><select name="account">${revOpts}</select>` + amt + radio(['revenue', '수익으로 → 금액에 남은 기간분'], ['liability', '선수수익으로 → 금액에 지난 기간분']);
  else if (t === 'supplies') body = radio(['expense', '소모품비(비용)로 → 금액에 남은 양'], ['asset', '소모품(자산)으로 → 금액에 쓴 양']) + amt;
  else if (t === 'cash_os') body = `<label class="f">옮길 계정</label><select name="account"><option value="">원인 모름 (부족은 잡손실, 남음은 잡이익)</option>${expOpts}<option value="930">잡이익</option></select><p class="muted">현금과부족 잔액 전체를 정리합니다.</p>`;
  else if (t === 'suspense') body = `<label class="f">정리할 임시 계정</label><select name="source"><option value="134">가지급금</option><option value="257">가수금</option></select>
    <label class="f">옮길 계정</label><select name="account">${accOptions(811)}</select>` + amt;
  const revDef = ['accr_exp', 'accr_rev', 'prepaid', 'unearned', 'supplies'].includes(t);
  setView('결산수정 · ' + C.ADJ_TYPES[t], `<div class="muted" style="margin-bottom:8px">${period} 결산 · 결산일 ${end}</div>
  <div class="btns" style="margin:0 0 10px">${Object.entries(C.ADJ_TYPES).map(([k, v]) => `<a class="l" style="${k === t ? 'background:#1f3a5f;color:#fff' : ''}" href="#/adjust/${k}">${v}</a>`).join('')}</div>
  <form id="f" class="card">${body}
  <label style="display:block;margin-top:12px"><input type="checkbox" name="ur" id="ur" ${revDef ? 'checked' : 'disabled'}> 역분개</label>
  <input type="date" name="rd" value="${C.nextDay(end)}">
  <div class="muted">${revDef ? '돈이 다음 기간에 오가는 수정분개라 기본으로 켜져 있습니다.' : '이 수정분개는 역분개 대상이 아닙니다.'}</div>
  <button class="big" style="margin-top:12px">저장</button></form>`, 'books', true);
  window.rv = on => { $('#ur').checked = on; };
  const f = $('#f');
  f.onsubmit = ev => { ev.preventDefault();
    const fd = Object.fromEntries(new FormData(f).entries());
    let why = '';
    act(() => { const [memo, lines, , w] = C.buildAdjustment(L, t, fd, period); why = w;
      return C.addEntry(L, end, memo, lines, {kind: '결산수정', reversal_date: (f.ur.checked && !f.ur.disabled) ? f.rd.value : null, adj_type: t}); },
      () => '저장했습니다. ' + why, '#/closing');
  };
}
function vTB(stage) {
  const L = book();
  if (!['pre', 'post', 'closed'].includes(stage)) stage = 'post';
  const tb = C.trialBalance(L, period, stage);
  setView({pre: '수정전', post: '수정후', closed: '마감후'}[stage] + ' 시산표', perBar() + `<div class="btns" style="margin:0 0 10px">
  ${[['pre', '수정전'], ['post', '수정후'], ['closed', '마감후']].map(([k, v]) => `<a class="l" style="${k === stage ? 'background:#1f3a5f;color:#fff' : ''}" href="#/tb/${k}">${v}</a>`).join('')}</div>
  <div class="card"><div class="muted">${tb.end} 현재 · <span class="${tb.ok ? 'ok' : 'bad'}">${tb.ok ? '대차 일치' : '대차 불일치 - 분개 오류가 있습니다'}</span></div>
  <div class="wide"><table><tr><th class="n">차변 잔액</th><th class="n">차변 합계</th><th>계정과목</th><th class="n">대변 합계</th><th class="n">대변 잔액</th></tr>
  ${tb.rows.map(r => `<tr><td class="n">${r.dbal ? won(r.dbal) : ''}</td><td class="n">${r.dsum ? won(r.dsum) : ''}</td><td>${esc(r.name)}</td><td class="n">${r.csum ? won(r.csum) : ''}</td><td class="n">${r.cbal ? won(r.cbal) : ''}</td></tr>`).join('')}
  <tr class="tot"><td class="n">${won(tb.dbal)}</td><td class="n">${won(tb.dsum)}</td><td>합계</td><td class="n">${won(tb.csum)}</td><td class="n">${won(tb.cbal)}</td></tr></table></div></div>
  ${learn('시산표는 원장에 옮겨 적은 금액이 맞는지 검사하는 표입니다. 차변 합계 = 대변 합계, 차변 잔액 합계 = 대변 잔액 합계여야 합니다. 수익·비용은 그해 1월 1일(또는 장부 시작일)부터의 누계입니다. 표는 옆으로 밀어서 보세요.')}`, 'books', true);
}
function vWorksheet() {
  const L = book();
  const w = C.worksheet(L, period), T = w.totals, ni = w.ni, pos = Math.max(ni, 0), neg = Math.max(-ni, 0);
  setView('정산표', perBar() + `<div class="card"><span class="${w.ok ? 'ok' : 'bad'}">${w.ok ? '모든 열 대차 일치' : '불일치'}</span> <span class="muted">옆으로 밀어서 보세요</span>
  <div class="wide"><table><tr><th rowspan="2">계정과목</th><th colspan="2">수정전 시산표</th><th colspan="2">결산수정</th><th colspan="2">수정후 시산표</th><th colspan="2">손익계산서</th><th colspan="2">재무상태표</th></tr>
  <tr>${'<th class="n">차변</th><th class="n">대변</th>'.repeat(5)}</tr>
  ${w.rows.map(r => `<tr><td>${esc(r.name)}</td>${r.v.map(v => `<td class="n">${v ? won(v) : ''}</td>`).join('')}</tr>`).join('')}
  <tr><td>당기순이익${ni < 0 ? '(손실)' : ''}</td>${'<td></td>'.repeat(6)}<td class="n">${pos ? won(pos) : ''}</td><td class="n">${neg ? won(neg) : ''}</td><td class="n">${neg ? won(neg) : ''}</td><td class="n">${pos ? won(pos) : ''}</td></tr>
  <tr class="tot"><td>합계</td>${T.slice(0, 6).map(v => `<td class="n">${won(v)}</td>`).join('')}<td class="n">${won(T[6] + pos)}</td><td class="n">${won(T[7] + neg)}</td><td class="n">${won(T[8] + neg)}</td><td class="n">${won(T[9] + pos)}</td></tr></table></div></div>
  ${learn('정산표는 수정전 시산표에 결산수정분개를 더해 수정후 시산표를 만들고, 이를 손익계산서와 재무상태표로 나누는 작업표입니다. 손익계산서 열과 재무상태표 열의 차이가 똑같이 당기순이익으로 나오면 맞게 된 것입니다.')}`, 'books', true);
}
function vStatements() {
  const L = book();
  const bs = C.balanceSheet(L, period), is = C.incomeStatement(L, period), eq = C.equityStatement(L, period), cf = C.cashFlow(L, period);
  const line = (n, v, b) => `<tr${b ? ' class="tot"' : ''}><td>${n}</td><td class="n">${won(v)}</td></tr>`;
  const isRow = (r, b) => `<tr${b ? ' class="tot"' : ''}><td>${r[0]}</td><td class="n">${won(r[1])}</td>${is.monthly ? `<td class="n">${won(r[2])}</td>` : ''}</tr>`;
  setView('재무제표', perBar() + `
  <div class="card"><h3>재무상태표 <span class="muted">${bs.end} 현재</span></h3><span class="${bs.ok ? 'ok' : 'bad'}">${bs.ok ? '자산 = 부채 + 자본 일치' : '불일치'}</span>
  <table><tr><th colspan="2">자산</th></tr>${bs.assets.map(r => line(esc(r.name), r.v)).join('')}${line('자산 총계', bs.ta, 1)}
  <tr><th colspan="2">부채</th></tr>${bs.liabs.map(r => line(esc(r.name), r.v)).join('')}${line('부채 총계', bs.tl, 1)}
  <tr><th colspan="2">자본</th></tr>${bs.equity.map(r => line(esc(r.name), r.v)).join('')}${bs.unclosed ? line('당기순이익 (연 결산 전)', bs.unclosed) : ''}${line('자본 총계', bs.te, 1)}
  ${line('부채와 자본 총계', bs.tl + bs.te, 1)}</table><div class="muted">괄호 금액은 차감 항목(감가상각누계액)입니다.</div></div>
  <div class="card"><h3>손익계산서 <span class="muted">${is.start} ~ ${is.end}</span></h3><div class="muted">국제회계기준에서는 '포괄손익계산서'라고 부릅니다.</div>
  <table><tr><th>과목</th>${is.monthly ? '<th class="n">당월</th><th class="n">누계</th>' : '<th class="n">금액</th>'}</tr>
  <tr><th colspan="3">수익</th></tr>${is.rev.map(r => isRow([esc(r.name), r.cur, r.ytd])).join('')}${isRow(['수익 합계', ...is.trev], 1)}
  <tr><th colspan="3">비용</th></tr>${is.exp.map(r => isRow([esc(r.name), r.cur, r.ytd])).join('')}${isRow(['비용 합계', ...is.texp], 1)}
  ${isRow(['당기순이익', ...is.ni], 1)}</table></div>
  <div class="card"><h3>자본변동표 <span class="muted">${eq.start} ~ ${eq.end}</span></h3><span class="${eq.ok ? 'ok' : 'bad'}">${eq.ok ? '재무상태표 자본과 일치' : '불일치'}</span>
  <table><tr><th>구분</th><th class="n">자본금</th><th class="n">이익잉여금</th><th class="n">합계</th></tr>
  ${eq.rows.map((r, i) => `<tr${i === 0 || i === eq.rows.length - 1 ? ' class="tot"' : ''}><td>${r.name}</td><td class="n">${r.cap ? won(r.cap) : ''}</td><td class="n">${r.re ? won(r.re) : ''}</td><td class="n">${won(r.cap + r.re)}</td></tr>`).join('')}</table>
  <div class="muted">이익잉여금 기초에는 이전 기간에 생겼으나 아직 연 결산 전인 순이익이 포함됩니다.</div></div>
  <div class="card"><h3>현금흐름표 (간접법) <span class="muted">${cf.start} ~ ${cf.end}</span></h3><span class="${cf.ok ? 'ok' : 'bad'}">${cf.ok ? '기말 현금과 일치' : '불일치'}</span> <span class="muted">현금 = 현금 + 보통예금</span>
  <table>${[['영업', '영업활동'], ['투자', '투자활동'], ['재무', '재무활동']].map(([k, n]) => `<tr><th colspan="2">${n} 현금흐름</th></tr>${cf.sec[k].map(r => line(esc(r.name), r.v)).join('')}${line(n + ' 합계', cf.tot[k], 1)}`).join('')}
  ${line('현금 순증감', cf.net, 1)}${line('기초 현금', cf.beg)}${line('기말 현금', cf.beg + cf.net, 1)}</table>
  ${learn('간접법은 당기순이익에서 출발해, 돈이 나가지 않은 비용(감가상각비)을 더하고 자산·부채 변동을 반영해 실제 현금 증감을 찾아갑니다. 자산이 늘면 현금이 줄고(-), 부채가 늘면 현금이 남습니다(+).')}</div>`, 'books', true);
}
function vYearClose() {
  const year = period.slice(0, 4), end = `${year}-12-31`;
  const closes = L.entries.filter(e => e.kind === '마감' && e.date === end);
  const unlocked = [...Array(12)].map((_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).filter(m => !L.closings[m]);
  let h = `<div class="per"><button class="l" onclick="movePer(-12)">◀</button><input value="${year}년" readonly><button class="l" onclick="movePer(12)">▶</button></div>` +
    learn('마감분개 3단계: ① 수익 계정 잔액을 손익(집합손익) 계정으로 → ② 비용 계정 잔액을 손익 계정으로 → ③ 손익 계정에 남은 순이익을 이월이익잉여금으로. 그러면 수익·비용 계정은 0이 되어 다음 해를 새로 시작하고, 자산·부채·자본만 다음 해로 넘어갑니다.');
  if (!closes.length) {
    if (unlocked.length) h += `<div class="warn">아직 잠그지 않은 달: ${unlocked.join(', ')}. 12월 결산수정분개를 마친 뒤 연 결산을 하세요. (장부를 중간에 시작했다면 그 전 달은 무시해도 됩니다)</div>`;
    h += `<button class="big" onclick="doYearClose('${year}')">${year}년 마감분개 만들기</button>`;
  } else {
    const tb = C.trialBalance(L, year, 'closed');
    h += closes.map(e => `<div class="card"><h3>${esc(e.memo)}</h3>${entryLinesHtml(e)}</div>`).join('');
    h += `<div class="card"><h3>마감후 시산표 (이월시산표)</h3><span class="${tb.ok ? 'ok' : 'bad'}">${tb.ok ? '대차 일치' : '대차 불일치'}</span>
    <table><tr><th>계정</th><th class="n">차변 잔액</th><th class="n">대변 잔액</th></tr>
    ${tb.rows.filter(r => r.dbal || r.cbal).map(r => `<tr><td>${esc(r.name)}</td><td class="n">${r.dbal ? won(r.dbal) : ''}</td><td class="n">${r.cbal ? won(r.cbal) : ''}</td></tr>`).join('')}
    <tr class="tot"><td>합계</td><td class="n">${won(tb.dbal)}</td><td class="n">${won(tb.cbal)}</td></tr></table></div>` +
    learn(`다음 해 개시: 위 잔액이 ${Number(year) + 1}년 1월 1일의 전기이월 금액입니다. 원장에서 ${Number(year) + 1}년을 보면 "전기이월"로 이어집니다. 역분개 날짜가 1월 1일인 전표는 그날 자동으로 역분개됩니다.`) +
    `<button class="l" onclick="cancelYearClose('${year}')">연 결산 취소</button>`;
  }
  setView('연 결산', h, 'books', true);
}
window.doYearClose = y => { if (confirm(`${y}년 마감분개를 만들까요?`)) act(() => C.yearClose(L, y), r => `마감분개 ${r.entries.length}건을 만들었습니다. ${r.ni >= 0 ? '당기순이익 ' + r.ni.toLocaleString() + '원이' : '당기순손실 ' + (-r.ni).toLocaleString() + '원이'} 이월이익잉여금으로 옮겨졌습니다. 백업 파일을 만들어 두세요.`); };
window.cancelYearClose = y => { if (confirm('마감분개를 지우고 연 결산 전으로 되돌릴까요?')) act(() => C.yearCloseCancel(L, y), '연 결산을 취소했습니다'); };

// ---------------------------------------------------------------- 학습 탭 (연습 판)
const PR = Practice;
let lastRes = null;            // 방금 채점 결과 (화면 표시용)
const pAcc = () => PR.PRACTICE_CODES();
function pAccOptions(sel) { return '<option value="">계정</option>' + pAcc().map(c => `<option value="${c}" ${Number(sel) === c ? 'selected' : ''}>${esc(C.ACC[c].name)}</option>`).join(''); }
function jEditor(n = 3) {
  const row = () => `<div class="row jr" style="margin-bottom:6px"><select class="jc" style="flex:2">${pAccOptions()}</select>
    <select class="js" style="flex:0 0 72px"><option value="d">차변</option><option value="c">대변</option></select>
    <input class="ja" inputmode="numeric" placeholder="금액" style="flex:1.4"></div>`;
  return `<div id="je">${Array.from({length: n}, row).join('')}</div>
  <div class="btns" style="margin-top:4px"><button type="button" class="l" onclick="jAdd()">줄 추가</button><span id="jsum" class="muted" style="align-self:center"></span></div>`;
}
window.jAdd = () => { const r = document.querySelector('#je .jr').cloneNode(true); r.querySelector('.ja').value = ''; r.querySelector('.jc').value = ''; r.querySelector('.js').value = 'd'; $('#je').appendChild(r); };
function jRead() {
  return [...document.querySelectorAll('#je .jr')].map(r => { const c = Number(r.querySelector('.jc').value), a = num(r.querySelector('.ja').value), d = r.querySelector('.js').value === 'd';
    return [c, d ? a : 0, d ? 0 : a]; }).filter(l => l[0] && (l[1] || l[2]));
}
function jSumWatch() {
  const upd = () => { const ls = jRead(); const d = ls.reduce((s, l) => s + l[1], 0), c = ls.reduce((s, l) => s + l[2], 0);
    const el = $('#jsum'); if (el) el.innerHTML = `차변 ${d.toLocaleString()} / 대변 ${c.toLocaleString()} ` + (d === c && d > 0 ? '<span class="ok">일치</span>' : ''); };
  main().oninput = upd; main().onchange = upd;
}
const linesTable = ls => '<div class="dc">' + ls.map(([c, d, cr]) => d
  ? `<span>(차) ${esc(accName(c))}</span><span class="amt" style="text-align:right">${won(d)}</span>`
  : `<span>&nbsp;&nbsp;(대) ${esc(accName(c))}</span><span class="amt" style="text-align:right">${won(cr)}</span>`).join('') + '</div>';
function tbMini(P, per, stage) {
  const tb = C.trialBalance(P.ledger, per, stage);
  return `<div class="wide"><table><tr><th>계정</th><th class="n">차변 잔액</th><th class="n">대변 잔액</th></tr>${tb.rows.filter(r => r.dbal || r.cbal).map(r => `<tr><td>${esc(r.name)}</td><td class="n">${r.dbal ? won(r.dbal) : ''}</td><td class="n">${r.cbal ? won(r.cbal) : ''}</td></tr>`).join('')}
  <tr class="tot"><td>합계</td><td class="n">${won(tb.dbal)}</td><td class="n">${won(tb.cbal)}</td></tr></table></div>`;
}
function yearJournal(P, Y) {
  const es = P.ledger.entries.filter(e => e.date >= `${Y}-01-01` && e.date <= `${Y}-12-31` && e.kind !== '마감').sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  return es.map(e => `<div style="padding:6px 0;border-bottom:1px solid #eef0f3"><div class="muted">${e.date.slice(5)} ${esc(e.memo.length > 40 ? e.memo.slice(0, 40) + '…' : e.memo)}</div>${linesTable(e.lines.map(l => [l.code, l.debit, l.credit]))}</div>`).join('');
}
const details = (sum, body) => `<details class="card" style="padding:10px 14px"><summary style="font-weight:600">${sum}</summary><div style="margin-top:8px">${body}</div></details>`;

function companyCard(P, open) {
  const f = PR.profile(P);
  const bs = f.bs, side = (rows) => rows.map(r => `<div class="bal"><span>${esc(r.name)}</span><b>${won(r.v)}</b></div>`).join('');
  return `<details class="card" style="padding:10px 14px" ${open ? 'open' : ''}><summary style="font-weight:600">회사 정보 · ${esc(f.name)} (${esc(f.label)})</summary>
  <div style="margin-top:8px;line-height:1.7"><b>상호</b> ${esc(f.name)}<br><b>업종</b> ${esc(f.label)}<br><b>회계기간</b> ${f.year}년 1월 1일 ~ 12월 31일<br>
  <b>주요 상품</b> ${f.goods.map(esc).join(', ')}<br><b>매입처</b> ${f.sup.map(esc).join(', ')}<br><b>매출처</b> ${f.cus.map(esc).join(', ')}</div>
  <div class="muted" style="margin-top:8px">${esc(f.bsTitle)}</div>
  <div style="margin-top:4px"><b>자산</b>${side(bs.자산)}<b>부채</b>${side(bs.부채)}<b>자본</b>${side(bs.자본)}</div>
  <div class="muted">괄호 금액은 차감 항목입니다. 이월이익잉여금은 지난해까지 쌓인 순이익입니다.</div></div></details>`;
}
let pickInd = null;
function vLearn() {
  const P = L.practice;
  if (!P || !P.industry) {
    setView('연습', `<div class="card"><h3>가상 회사로 회계 연습</h3>
    <p style="line-height:1.6">업종을 고르면 그 업종의 가상 회사가 생깁니다. 회사의 거래를 보고 직접 분개하고, "1년 운영"에서는 결산·마감·이월·역분개까지 합니다. 전산회계 2급 범위입니다.</p>
    ${P && !P.industry ? '<div class="warn">예전 버전의 연습 기록이 있습니다. 업종을 고르면 새 회사로 시작합니다.</div>' : ''}
    <div class="muted" style="margin-bottom:8px">업종 고르기</div>
    ${Object.entries(PR.INDUSTRIES).map(([k, v]) => `<button class="fav" style="margin-bottom:8px;text-align:left;padding:12px" onclick="openStore('${k}')"><b>${v.label}</b><br><span class="muted" style="font-weight:400">상품: ${v.goods.slice(0, 4).join(', ')} · 매출처: ${v.retail ? '개인 손님' : v.cus.slice(0, 2).join(', ') + ' 등'}</span></button>`).join('')}
    </div>`, 'learn');
    return;
  }
  const pf = P.pref || {mode: 'drill', level: 1, size: 10};
  const hist = [...P.history].reverse().slice(0, 5), weak = PR.weakTypes(P, 5).filter(w => w.rate < 1), sug = PR.suggestLevel(P);
  const seg = (name, val, opts) => `<div class="row" style="gap:6px">${opts.map(([v, t]) => `<button class="fav" style="padding:12px 4px;${String(val) === String(v) ? 'background:#1f3a5f;color:#fff' : ''}" onclick="setPref('${name}','${v}')">${t}</button>`).join('')}</div>`;
  setView('연습', `<div class="card"><h3>${esc(P.name)} <span class="muted">${esc(PR.INDUSTRIES[P.industry].label)} · ${P.year}년 · 지금까지 ${P.history.length}판</span></h3>
  ${P.round ? `<p>진행 중인 판이 있습니다 (${P.round.mode === 'year' ? '1년 운영' : '분개 연습'} · 난이도 ${PR.LEVELS[P.round.level]} · ${P.round.size}문제, ${P.round.pos + 1}/${P.round.steps.length}단계).</p><a class="big" href="#/play">이어서 하기</a>` : `
  ${sug ? `<div class="learn">난이도 ${PR.LEVELS[sug - 1]}에서 두 판 연속 80% 이상 맞혔습니다. <b>${PR.LEVELS[sug]}</b>으로 올려 볼까요? <button class="l" onclick="setPref('level','${sug}')">${PR.LEVELS[sug]}으로 올리기</button></div>` : ''}
  <label class="f">방식</label>${seg('mode', pf.mode, [['drill', '분개 연습'], ['year', '1년 운영']])}
  <div class="muted" style="margin-top:4px">${pf.mode === 'drill' ? '거래 문제만 빠르게 풉니다. 회사 장부에는 남지 않습니다.' : `${P.year}년 1년치 거래 → 장부 조회 → 시산표 → 결산 → 재무제표 → 마감 → 이월 → 역분개까지 합니다. 끝나면 ${P.year + 1}년으로 넘어갑니다.`}</div>
  <label class="f">난이도 (전산회계 2급)</label>${seg('level', pf.level, [[1, '하'], [2, '중'], [3, '상']])}
  <div class="muted" style="margin-top:4px">${['', '한 줄짜리 기본 분개: 현금·외상 매입과 매출, 비용 지급, 외상 회수·지급', '복합 분개, 어음, 급여와 예수금, 미지급금 구분, 가지급금', '운반비, 매출 환입·에누리, 비품 처분손익, 대손 발생, 어음 할인, 계약금(선급금)'][pf.level]}</div>
  <label class="f">문제 수</label>${seg('size', [10, 20, 30, 40, 50].includes(pf.size) ? pf.size : 'x', [[10, '10'], [20, '20'], [30, '30'], [40, '40'], [50, '50']])}
  <div class="row" style="margin-top:6px"><input id="csize" inputmode="numeric" placeholder="직접 입력 (5~200)" value="${[10, 20, 30, 40, 50].includes(pf.size) ? '' : pf.size}"></div>
  <button class="big" style="margin-top:12px" onclick="startRound()">판 시작</button>`}
  </div>
  ${companyCard(P, false)}
  ${hist.length ? `<div class="card list"><h3>최근 판</h3>${hist.map(h => `<div class="item"><div class="top"><span>${h.no}판 · ${h.mode === 'year' ? h.year + '년 운영' : '분개 연습'} · ${PR.LEVELS[h.level || 1]} · ${h.size}문제</span><span class="amt">${h.score}/${h.total} (${Math.round(h.score / h.total * 100)}%)</span></div><div class="muted">${Math.floor(h.secs / 60)}분 ${h.secs % 60}초${h.wrong.length ? ' · 틀린 유형 ' + h.wrong.length + '개' : ''}</div></div>`).join('')}</div>` : ''}
  ${weak.length ? `<div class="card list"><h3>약한 유형</h3>${weak.map(w => `<div class="item"><div class="top"><span>${esc(w.type)}</span><span class="amt">${w.ok}/${w.n}</span></div></div>`).join('')}<div class="muted" style="margin-top:6px">틀린 거래 유형은 다음 판, 2판 뒤, 4판 뒤에 다시 나옵니다.</div></div>` : ''}
  <div class="btns"><button class="l" onclick="resetStore()">새 회사로 시작 (업종 다시 고르기)</button></div>`, 'learn');
}
window.openStore = k => act(() => { L.practice = PR.newStore(k, Number(C.today().slice(0, 4))); lastRes = null; booksPeriodSet = false; }, '회사를 열었습니다. 아래 회사 정보를 먼저 살펴보세요.');
window.resetStore = () => { if (confirm('지금 회사의 장부와 연습 기록을 모두 지우고 업종부터 다시 고를까요?')) act(() => { L.practice = null; lastRes = null; booksPeriodSet = false; }, null); };
window.setPref = (k, v) => { const P = L.practice; P.pref = P.pref || {mode: 'drill', level: 1, size: 10}; P.pref[k] = k === 'mode' ? v : Number(v); save(); vLearn(); };
window.startRound = () => {
  const P = L.practice, pf = P.pref || {}, c = $('#csize') && $('#csize').value.trim();
  const size = c ? Number(c.replace(/,/g, '')) : pf.size;
  if (!(size >= 5 && size <= 200)) { toast('문제 수는 5~200 사이로 넣으세요'); return; }
  act(() => { PR.newRound(P, {mode: pf.mode, level: pf.level, size}); lastRes = null; booksPeriodSet = false; }, null, '#/play');
};

function feedbackHtml(r) {
  if (!r) return `<div class="learn">채점이 끝난 단계입니다.</div>`;
  return `<div class="${r.ok ? 'learn' : 'warn'}"><b>${r.ok ? '정답입니다' : '틀렸습니다'}</b>
  ${r.details ? '<br>' + r.details.map(esc).join('<br>') : ''}
  ${r.correct ? `<div style="margin-top:6px"><b>정답 분개</b>${linesTable(r.correct)}</div>` : ''}
  ${r.tip ? `<div style="margin-top:6px">${esc(r.tip)}</div>` : ''}</div>`;
}
function vPlay() {
  const P = L.practice;
  if (!P || !P.round) { location.hash = '#/learn'; return; }
  const R = P.round, q = PR.current(P), st = q.step;
  const bar = `<div style="height:6px;background:#e1e5eb;border-radius:3px;margin-bottom:10px"><div style="height:6px;width:${Math.round(q.pos / (q.count - 1) * 100)}%;background:#1f3a5f;border-radius:3px"></div></div>
  <div class="muted" style="margin-bottom:8px">${esc(P.name)} · ${R.mode === 'year' ? R.year + '년 운영' : '분개 연습'} · 난이도 ${PR.LEVELS[R.level]} · 점수 ${R.score}/${R.total}</div>`;
  const fed = R.phase === 'fed';
  const nextBtn = `<button class="big" style="margin-top:10px" onclick="pNext()">다음</button>`;
  let h = '';
  if (st.k === 'done') {
    const secs = Math.round((Date.now() - R.startedAt) / 1000);
    h = `<div class="card"><h3>${R.mode === 'year' ? R.year + '년 운영 끝' : '분개 연습 끝'}</h3><div class="bal"><span>점수</span><b>${R.score} / ${R.total} (${Math.round(R.score / R.total * 100)}%)</b></div>
    <div class="bal"><span>걸린 시간</span><b>${Math.floor(secs / 60)}분 ${secs % 60}초</b></div>
    ${R.wrongTypes.length ? `<p><b>틀린 유형</b><br>${R.wrongTypes.map(esc).join('<br>')}</p><p class="muted">틀린 거래 유형은 다음 판들에 다시 나옵니다.</p>` : '<p class="ok">모두 맞혔습니다.</p>'}
    ${R.mode === 'year' ? learn(`${R.year}년 장부를 마감하고 잔액을 ${R.year + 1}년으로 넘겼습니다. 1월 1일 역분개와 1월 이자 지급까지 반영되어 있습니다. 회사 장부 탭에서 1년치 장부와 재무제표를 볼 수 있습니다. 다음 1년 운영은 ${R.year + 1}년입니다.`) : learn('분개 연습은 회사 장부에 남지 않습니다. 점수와 틀린 유형만 기록됩니다.')}
    <button class="big" onclick="pFinish()">결과 저장하고 다음 판 고르기</button></div>`;
  } else if (st.k === 'tx') {
    h = companyCard(P, false) + `<div class="card"><h3>${q.title}</h3><p style="font-size:17px;line-height:1.6">${esc(q.text)}</p>`;
    if (R.phase === 'ask') h += `<div class="muted">회계상 거래인가요?</div><div class="grid2" style="margin-top:8px"><button class="fav" onclick="pId(true)">예</button><button class="fav" onclick="pId(false)">아니요</button></div>`;
    else if (R.phase === 'journal') h += (lastRes ? feedbackHtml(lastRes) : '') + `<div class="muted" style="margin:8px 0">분개를 입력하세요</div>${jEditor(3)}<button class="big" style="margin-top:10px" onclick="pAns()">채점</button>`;
    else h += feedbackHtml(lastRes) + nextBtn;
    h += '</div>';
  } else if (st.k === 'adj' || st.k === 'rev' || st.k === 'follow') {
    h = `<div class="card"><h3>${esc(q.title)}</h3><p style="font-size:17px;line-height:1.6">${esc(q.text)}</p>`;
    if (st.k === 'rev') h += `<div class="muted">작년 결산수정분개</div>${linesTable(q.shown)}`;
    if (!fed) h += `<div class="muted" style="margin:8px 0">분개를 입력하세요</div>${jEditor(st.k === 'follow' ? 2 : 2)}
      ${st.k === 'adj' ? `<label style="display:block;margin-top:10px"><input type="checkbox" id="prev"> 다음 해 1월 1일에 역분개할 대상이다</label>` : ''}
      <button class="big" style="margin-top:10px" onclick="pAns()">채점</button>`;
    else h += feedbackHtml(lastRes) + nextBtn;
    h += '</div>';
    if (st.k === 'adj' && !fed) h += details('참고: 지금까지 반영된 시산표', tbMini(P, String(R.year), 'post'));
  } else {
    h = `<div class="card"><h3>${esc(q.title)}</h3>${q.text && st.k !== 'close' ? `<p style="line-height:1.6">${esc(q.text)}</p>` : ''}`;
    if (!fed) {
      h += q.asks.map((a, i) => `<label class="f">${esc(a.label)}</label><input class="pn" inputmode="${st.k === 'fs' ? 'text' : 'numeric'}" data-i="${i}">`).join('');
      if (st.k === 'close') h += `<label class="f" style="margin-top:14px">${esc(q.text)}</label>${jEditor(2)}`;
      h += `<button class="big" style="margin-top:12px" onclick="pAns()">채점</button>`;
    } else h += feedbackHtml(lastRes) + nextBtn;
    h += '</div>';
    if (!fed) {
      if (st.k === 'query') h += `<a class="l" href="#/books" style="display:block;text-align:center;margin-bottom:12px">회사 장부 열기 (다 보고 아래 연습 탭으로 돌아오면 이어서 풉니다)</a>`;
      if (st.k === 'tb') h += details(`참고: ${R.year}년 분개장`, yearJournal(P, R.year));
      if (st.k === 'fs' || st.k === 'close') h += details('참고: 수정후 시산표', tbMini(P, String(R.year), 'post'));
      if (st.k === 'carry') h += details('참고: 수정후 시산표 (마감 전)', (() => { const tb = C.trialBalance(P.ledger, String(R.year), 'post'); return `<div class="wide"><table>${tb.rows.filter(r => r.dbal || r.cbal).map(r => `<tr><td>${esc(r.name)}</td><td class="n">${r.dbal ? won(r.dbal) : ''}</td><td class="n">${r.cbal ? won(r.cbal) : ''}</td></tr>`).join('')}</table></div>`; })());
    } else {
      if (st.k === 'tb') h += details('수정전 시산표 보기', tbMini(P, String(R.year), 'pre'));
      if (st.k === 'carry') h += details('마감후 시산표 (이월시산표) 보기', tbMini(P, String(R.year), 'closed'));
    }
  }
  setView('연습', bar + h, 'learn', false);
  if (document.querySelector('#je')) jSumWatch();
}
window.pId = yes => { try { lastRes = PR.answerIdentify(L.practice, yes); save(); vPlay(); } catch (e) { toast(e.message); } };
window.pAns = () => {
  const P = L.practice, st = P.round.steps[P.round.pos];
  const a = {};
  if (document.querySelector('#je')) a.lines = jRead();
  if (document.querySelector('#prev')) a.rev = $('#prev').checked;
  const ns = [...document.querySelectorAll('.pn')]; if (ns.length) a.nums = ns.map(x => x.value.replace(/[,\s원]/g, ''));
  if (a.lines && !a.lines.length && st.k !== 'close') { toast('분개를 입력하세요'); return; }
  if (ns.some(x => !x.value.trim())) { toast('빈칸을 채우세요'); return; }
  try { lastRes = PR.answer(P, a); save(); vPlay(); } catch (e) { toast(e.message); }
};
window.pNext = () => { try { lastRes = null; PR.next(L.practice); save(); vPlay(); } catch (e) { toast(e.message); } };
window.pFinish = () => act(() => { PR.next(L.practice); lastRes = null; }, '판 결과를 저장했습니다', '#/learn');

// ---------------------------------------------------------------- 길 찾기
function route() {
  const h = location.hash.replace(/^#/, '') || '/';
  const p = h.split('/').filter(Boolean);
  try { const n = C.createDueReversals(L); if (n) { save(); toast(`역분개 날짜가 된 전표 ${n}건의 역분개 전표를 자동으로 만들었습니다.`); } } catch (e) {}
  const r = p[0] || '';
  ({'': vLearn, learn: vLearn, play: vPlay, books: vBooks, journal: vJournal, ledger: () => vLedger(p[1]), cashbook: () => vCashbook(p[1]),
    entry: () => vEntry(p[1]), tb: () => vTB(p[1]), worksheet: vWorksheet, statements: vStatements, reversals: vReversals, accounts: vAccounts,
    backup: vBackup}[r] || vLearn)();   // 생활 장부 화면(vHome, vLife, vClosing 등)은 숨김: 코드는 남겨 두어 나중에 다시 켤 수 있음
}
(async () => {
  try { L = (await kvGet('ledger')) || C.newLedger(); }
  catch (e) { main().innerHTML = `<div class="warn">이 브라우저에서는 저장소를 쓸 수 없습니다 (${esc(e.message)}). 사생활 보호(시크릿) 모드라면 일반 모드로 여세요.</div>`; return; }
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
