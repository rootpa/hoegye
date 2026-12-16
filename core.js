// 생활회계 - 회계 계산부 (PC판 core.py와 같은 계산을 휴대폰에서 수행)
'use strict';
const Core = (() => {
const ACCOUNTS = [
  [101,'현금','자산',0,'현금','지갑 속 현금'],
  [103,'보통예금','자산',0,'현금','입출금 통장 (체크카드 결제 포함)'],
  [114,'단기대여금','자산',0,'투자','1년 안에 돌려받기로 하고 빌려준 돈'],
  [116,'미수수익','자산',0,'영업','이미 생겼지만 아직 받지 못한 수익 (예: 쌓인 예금이자)'],
  [120,'미수금','자산',0,'영업','물건을 팔고 아직 받지 못한 돈'],
  [122,'소모품','자산',0,'영업','사 두었지만 아직 쓰지 않은 생활용품'],
  [133,'선급비용','자산',0,'영업','미리 낸 비용 중 아직 기간이 지나지 않은 부분 (예: 1년치 보험료)'],
  [134,'가지급금','자산',0,'영업','쓸 곳이 확정되지 않은 채 먼저 내준 돈 (임시 계정)'],
  [141,'현금과부족','자산',0,'영업','장부와 실제 현금의 차이를 원인을 찾을 때까지 담아 두는 임시 계정'],
  [208,'차량운반구','자산',0,'투자','자동차'],
  [209,'감가상각누계액(차량)','자산',1,'영업','차량 가치가 줄어든 금액의 누계 (차량에서 빼서 표시)'],
  [212,'비품','자산',0,'투자','가전·가구처럼 오래 쓰는 물건'],
  [213,'감가상각누계액(비품)','자산',1,'영업','비품 가치가 줄어든 금액의 누계 (비품에서 빼서 표시)'],
  [253,'미지급금','부채',0,'영업','신용카드로 쓰고 아직 갚지 않은 돈 등'],
  [257,'가수금','부채',0,'영업','내용을 모른 채 먼저 받은 돈 (임시 계정)'],
  [260,'단기차입금','부채',0,'재무','1년 안에 갚을 빌린 돈'],
  [262,'미지급비용','부채',0,'영업','이미 생겼지만 아직 내지 않은 비용 (예: 12월분 전기요금)'],
  [263,'선수수익','부채',0,'영업','미리 받은 수익 중 아직 기간이 지나지 않은 부분'],
  [293,'장기차입금','부채',0,'재무','1년 넘어 갚을 빌린 돈 (주택담보대출 등)'],
  [331,'자본금','자본',0,'재무','처음 장부를 시작할 때의 순자산 (자산 - 부채)'],
  [375,'이월이익잉여금','자본',0,'','지난해까지 쌓인 순이익'],
  [400,'손익','집합',0,'','연 결산 때 수익과 비용을 한곳에 모으는 집합손익 계정'],
  [410,'급여수입','수익',0,'','월급 (가정용 계정)'],
  [901,'이자수익','수익',0,'','예금·적금 이자'],
  [903,'배당금수익','수익',0,'','주식 배당금'],
  [930,'잡이익','수익',0,'','금액이 작거나 드문 기타 수익'],
  [811,'식비','비용',0,'','식사, 장보기, 커피 (가정용 계정)'],
  [812,'교통비','비용',0,'','버스, 지하철, 택시'],
  [813,'차량유지비','비용',0,'','주유, 정비, 주차'],
  [814,'통신비','비용',0,'','휴대폰, 인터넷 요금'],
  [815,'수도광열비','비용',0,'','전기, 가스, 수도 요금'],
  [816,'의류비','비용',0,'','옷, 신발 (가정용 계정)'],
  [817,'세금과공과','비용',0,'','자동차세, 재산세, 각종 공과금'],
  [818,'감가상각비','비용',0,'','오래 쓰는 물건의 가치가 줄어든 만큼의 비용 (돈은 나가지 않음)'],
  [819,'임차료','비용',0,'','월세'],
  [820,'수선비','비용',0,'','집·물건 수리'],
  [821,'보험료','비용',0,'','각종 보험료'],
  [822,'의료비','비용',0,'','병원, 약 (가정용 계정)'],
  [823,'교육비','비용',0,'','학원, 강의 (가정용 계정)'],
  [824,'문화여가비','비용',0,'','영화, 공연, 여행 (가정용 계정)'],
  [825,'경조사비','비용',0,'','축의금, 부의금 (가정용 계정)'],
  [826,'도서인쇄비','비용',0,'','책, 인쇄'],
  [830,'소모품비','비용',0,'','휴지, 세제 등 생활용품'],
  [831,'수수료비용','비용',0,'','송금·카드 수수료'],
  [951,'이자비용','비용',0,'','대출 이자'],
  [960,'잡손실','비용',0,'','금액이 작거나 드문 기타 손실 (원인 모를 현금 부족 등)'],
  // ---- 연습(가상 가게) 전용 계정: 생활 장부 화면에는 나오지 않음
  [108,'외상매출금','자산',0,'영업','상품을 외상으로 팔고 받을 돈',1],
  [109,'대손충당금','자산',1,'영업','외상매출금 중 못 받을 것으로 예상한 금액 (외상매출금에서 빼서 표시)',1],
  [110,'받을어음','자산',0,'영업','상품을 팔고 받은 약속어음',1],
  [146,'상품','자산',0,'영업','팔려고 사 둔 물건',1],
  [251,'외상매입금','부채',0,'영업','상품을 외상으로 사고 갚을 돈',1],
  [252,'지급어음','부채',0,'영업','상품을 사고 발행한 약속어음',1],
  [254,'예수금','부채',0,'영업','급여에서 떼어 두었다가 나중에 내는 세금·보험료',1],
  [401,'상품매출','수익',0,'','상품을 판 금액',1],
  [451,'상품매출원가','비용',0,'','판 상품의 원가 (결산 때 기말 재고로 계산)',1],
  [801,'급여','비용',0,'','직원 월급',1],
  [805,'복리후생비','비용',0,'','직원 식대·경조사 등',1],
  [810,'여비교통비','비용',0,'','출장비, 교통비',1],
  [833,'광고선전비','비용',0,'','광고비',1],
  [835,'대손상각비','비용',0,'','못 받을 것으로 예상한 외상매출금의 비용 처리',1],
  [131,'선급금','자산',0,'영업','상품을 받기 전에 미리 준 계약금',1],
  [914,'유형자산처분이익','수익',0,'','비품 등을 장부금액보다 비싸게 판 차익',1],
  [970,'유형자산처분손실','비용',0,'','비품 등을 장부금액보다 싸게 판 차손',1],
  [956,'매출채권처분손실','비용',0,'','받을어음을 만기 전에 할인받을 때 낸 할인료',1],
];
const ACC = {};
for (const [code,name,type,contra,cf,memo,pr] of ACCOUNTS) ACC[code] = {code,name,type,contra,cf,memo,pr: pr ? 1 : 0};
const CODES = ACCOUNTS.map(a => a[0]).sort((a,b)=>a-b);
const CASH_CODES = [101, 103];
const KINDS = ['개시','일반','결산수정','역분개','마감'];
const PL = t => t === '수익' || t === '비용' || t === '집합';

class AcctError extends Error {}

function newLedger() {
  return {version: 1, nextId: 1, entries: [], favorites: [], nextFav: 1, closings: {}};
}
const debitNormal = a => { const b = a.type === '자산' || a.type === '비용'; return a.contra ? !b : b; };
const balanceOf = (a, d, c) => debitNormal(a) ? d - c : c - d;

// ---------------------------------------------------------------- 기간
function periodRange(p) {
  if (/^\d{4}$/.test(p)) return [p + '-01-01', p + '-12-31'];
  if (/^\d{4}-\d{2}$/.test(p)) {
    const [y, m] = p.split('-').map(Number);
    if (m < 1 || m > 12) throw new AcctError('월이 올바르지 않습니다');
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return [p + '-01', `${p}-${String(last).padStart(2,'0')}`];
  }
  throw new AcctError('기간 형식이 올바르지 않습니다 (예: 2026-03 또는 2026)');
}
function validDate(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) throw new AcctError('날짜 형식이 올바르지 않습니다');
  const t = new Date(d + 'T00:00:00Z');
  if (isNaN(t) || t.toISOString().slice(0,10) !== d) throw new AcctError('없는 날짜입니다');
}
function addDays(d, n) { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0,10); }
const nextDay = d => addDays(d, 1);
function today() { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`; }

function isLocked(L, date) { return !!(L.closings[date.slice(0,7)] || L.closings[date.slice(0,4)]); }

// ---------------------------------------------------------------- 전표
function checkLines(lines) {
  lines = lines.map(([c,d,cr]) => [Number(c), Math.round(Number(d||0)), Math.round(Number(cr||0))]).filter(l => l[1] || l[2]);
  if (lines.length < 2) throw new AcctError('전표에는 차변과 대변이 모두 있어야 합니다');
  for (const [c,d,cr] of lines) {
    if (!ACC[c]) throw new AcctError(`없는 계정과목입니다: ${c}`);
    if (!Number.isFinite(d) || !Number.isFinite(cr) || d < 0 || cr < 0 || (d && cr))
      throw new AcctError('한 줄에는 차변 또는 대변 중 한쪽에만 양수 금액을 넣으세요');
  }
  const td = lines.reduce((s,l)=>s+l[1],0), tc = lines.reduce((s,l)=>s+l[2],0);
  if (td !== tc) throw new AcctError(`차변 합계(${td.toLocaleString()})와 대변 합계(${tc.toLocaleString()})가 다릅니다. 복식부기에서는 반드시 같아야 합니다`);
  return lines;
}
const toLineObjs = ls => ls.map(([code,debit,credit]) => ({code,debit,credit}));
const swap = ls => ls.map(l => ({code:l.code, debit:l.credit, credit:l.debit}));

function addEntry(L, date, memo, lines, o = {}) {
  const kind = o.kind || '일반';
  if (!KINDS.includes(kind)) throw new AcctError('전표 종류 오류');
  validDate(date);
  if (!o.system && isLocked(L, date)) throw new AcctError(`${date.slice(0,7)}은(는) 결산이 끝나 잠긴 기간입니다. 결산 화면에서 잠금을 풀어야 입력할 수 있습니다`);
  if (o.reversal_date) {
    validDate(o.reversal_date);
    if (o.reversal_date <= date) throw new AcctError('역분개 날짜는 전표 날짜보다 뒤여야 합니다');
  }
  const ls = checkLines(lines);
  const e = {id: L.nextId++, date, memo: memo || '', kind, reversal_date: o.reversal_date || null,
             reversal_of: o.reversal_of || null, receipt: o.receipt || null, adj_type: o.adj_type || null,
             created_at: new Date().toISOString(), lines: toLineObjs(ls)};
  L.entries.push(e);
  return e.id;
}
const getEntry = (L, id) => L.entries.find(e => e.id === Number(id)) || null;
const childOf = (L, id) => L.entries.find(e => e.reversal_of === Number(id)) || null;

function updateEntry(L, id, date, memo, lines, reversal_date) {
  const e = getEntry(L, id);
  if (!e) throw new AcctError('전표가 없습니다');
  if (e.kind === '역분개' || e.kind === '마감') throw new AcctError('역분개·마감 전표는 직접 고칠 수 없습니다. 원래 전표를 고치거나 연 결산을 취소하세요');
  validDate(date);
  if (isLocked(L, e.date) || isLocked(L, date)) throw new AcctError('잠긴 기간의 전표는 고칠 수 없습니다');
  const ch = childOf(L, id);
  if (ch && isLocked(L, ch.date)) throw new AcctError('연결된 역분개 전표가 잠긴 기간에 있어 고칠 수 없습니다');
  if (reversal_date) { validDate(reversal_date); if (reversal_date <= date) throw new AcctError('역분개 날짜는 전표 날짜보다 뒤여야 합니다'); }
  const ls = toLineObjs(checkLines(lines));
  e.date = date; e.memo = memo || ''; e.reversal_date = reversal_date || null; e.lines = ls;
  if (ch) {   // 원래 전표를 고치면 역분개도 함께 바뀜
    if (reversal_date) { ch.date = reversal_date; ch.memo = '[역분개] ' + e.memo; ch.lines = swap(ls); }
    else L.entries = L.entries.filter(x => x !== ch);
  }
}
function deleteEntry(L, id) {
  const e = getEntry(L, id);
  if (!e) return;
  if (e.kind === '역분개' || e.kind === '마감') throw new AcctError('역분개·마감 전표는 직접 지울 수 없습니다');
  if (isLocked(L, e.date)) throw new AcctError('잠긴 기간의 전표는 지울 수 없습니다');
  const ch = childOf(L, id);
  if (ch && isLocked(L, ch.date)) throw new AcctError('연결된 역분개 전표가 잠긴 기간에 있어 지울 수 없습니다');
  L.entries = L.entries.filter(x => x !== e && x !== ch);
}
function createDueReversals(L, td) {
  td = td || today();
  let n = 0;
  for (const e of [...L.entries]) {
    if (!e.reversal_date || e.reversal_date > td || childOf(L, e.id)) continue;
    if (isLocked(L, e.reversal_date)) continue;
    addEntry(L, e.reversal_date, '[역분개] ' + (e.memo || ''), swap(e.lines).map(l => [l.code, l.debit, l.credit]),
             {kind: '역분개', reversal_of: e.id, system: true});
    n++;
  }
  return n;
}

// ---------------------------------------------------------------- 집계
// 계정별 [차변합계, 대변합계]. exclude: [[kind, op, date]] (op: '=' 또는 '>=')
function sums(L, o = {}) {
  const r = {};
  for (const e of L.entries) {
    if (o.start && e.date < o.start) continue;
    if (o.end && e.date > o.end) continue;
    if (o.kinds && !o.kinds.includes(e.kind)) continue;
    if (o.exclude && o.exclude.some(([k, op, d]) => e.kind === k && (op === '=' ? e.date === d : e.date >= d))) continue;
    for (const l of e.lines) {
      const s = r[l.code] || (r[l.code] = [0, 0]);
      s[0] += l.debit; s[1] += l.credit;
    }
  }
  return r;
}
const keysSorted = o => Object.keys(o).map(Number).sort((a,b)=>a-b);

function trialBalance(L, period, stage) {
  const [start, end] = periodRange(period);
  let exclude = [];
  if (stage === 'pre') exclude = [['결산수정','=',end], ['마감','>=',start]];
  else if (stage === 'post') exclude = [['마감','>=',start]];
  const s = sums(L, {end, exclude});
  const rows = []; const t = [0,0,0,0];
  for (const code of keysSorted(s)) {
    const [d, c] = s[code]; const a = ACC[code];
    if (d === 0 && c === 0) continue;
    if (stage === 'closed' && PL(a.type) && d === c) continue;
    const bd = d >= c ? d - c : 0, bc = d >= c ? 0 : c - d;
    rows.push({code, name: a.name, type: a.type, dsum: d, csum: c, dbal: bd, cbal: bc});
    t[0]+=bd; t[1]+=d; t[2]+=c; t[3]+=bc;
  }
  return {rows, dbal:t[0], dsum:t[1], csum:t[2], cbal:t[3], start, end, ok: t[0]===t[3] && t[1]===t[2]};
}

function worksheet(L, period) {
  const [start, end] = periodRange(period);
  const pre = sums(L, {end, exclude: [['결산수정','=',end], ['마감','>=',start]]});
  const adj = sums(L, {start: end, end, kinds: ['결산수정']});
  const codes = [...new Set([...keysSorted(pre), ...keysSorted(adj)])].sort((a,b)=>a-b);
  const rows = []; let T = Array(10).fill(0);
  for (const code of codes) {
    const a = ACC[code];
    const [pd, pc] = pre[code] || [0,0]; const [ad, ac] = adj[code] || [0,0];
    const pb = pd - pc, qb = pb + ad - ac;
    if (pb === 0 && ad === 0 && ac === 0 && qb === 0) continue;
    const r = [Math.max(pb,0), Math.max(-pb,0), ad, ac, Math.max(qb,0), Math.max(-qb,0), 0,0,0,0];
    if (PL(a.type)) { r[6]=r[4]; r[7]=r[5]; } else { r[8]=r[4]; r[9]=r[5]; }
    rows.push({code, name: a.name, v: r});
    T = T.map((x,i) => x + r[i]);
  }
  const ni = T[7] - T[6];
  return {rows, totals: T, ni, start, end, ok: T[0]===T[1] && T[2]===T[3] && T[4]===T[5] && T[8]-T[9]===ni};
}

function incomeStatement(L, period) {
  const [start, end] = periodRange(period);
  const ystart = end.slice(0,4) + '-01-01';
  const cur = sums(L, {start, end, exclude: [['마감','>=',start]]});
  const ytd = sums(L, {start: ystart, end, exclude: [['마감','>=',ystart]]});
  const res = {수익: [], 비용: []}, tot = {수익: [0,0], 비용: [0,0]};
  for (const code of [...new Set([...keysSorted(cur), ...keysSorted(ytd)])].sort((a,b)=>a-b)) {
    const a = ACC[code];
    if (!res[a.type]) continue;
    const v1 = balanceOf(a, ...(cur[code] || [0,0])), v2 = balanceOf(a, ...(ytd[code] || [0,0]));
    if (v1 === 0 && v2 === 0) continue;
    res[a.type].push({code, name: a.name, cur: v1, ytd: v2});
    tot[a.type][0] += v1; tot[a.type][1] += v2;
  }
  return {rev: res.수익, exp: res.비용, trev: tot.수익, texp: tot.비용,
          ni: [tot.수익[0]-tot.비용[0], tot.수익[1]-tot.비용[1]], monthly: period.length === 7, start, end};
}

function balanceSheet(L, period) {
  const [, end] = periodRange(period);
  const s = sums(L, {end});
  const sec = {자산: [], 부채: [], 자본: []}; let unclosed = 0;
  for (const code of keysSorted(s)) {
    const a = ACC[code]; const [d, c] = s[code];
    if (PL(a.type)) { unclosed += c - d; continue; }
    const v = a.type === '자산' ? d - c : c - d;
    if (v === 0) continue;
    sec[a.type].push({code, name: a.name, v, contra: a.contra});
  }
  const sum = arr => arr.reduce((x, r) => x + r.v, 0);
  const ta = sum(sec.자산), tl = sum(sec.부채), te = sum(sec.자본) + unclosed;
  return {assets: sec.자산, liabs: sec.부채, equity: sec.자본, unclosed, ta, tl, te, ok: ta === tl + te, end};
}

function beginSums(L, start, end) {
  const b = sums(L, {end: addDays(start, -1)});
  const o = sums(L, {start, end, kinds: ['개시']});
  for (const k of keysSorted(o)) { const x = b[k] || [0,0]; b[k] = [x[0] + o[k][0], x[1] + o[k][1]]; }
  return b;
}

function equityStatement(L, period) {
  const [start, end] = periodRange(period);
  const beg = beginSums(L, start, end);
  const mv = sums(L, {start, end, exclude: [['개시','>=',start], ['마감','>=',start]]});
  const bal = (src, code) => balanceOf(ACC[code], ...(src[code] || [0,0]));
  let begUnclosed = 0, ni = 0;
  for (const k of keysSorted(beg)) if (PL(ACC[k].type)) begUnclosed += beg[k][1] - beg[k][0];
  for (const k of keysSorted(mv)) if (ACC[k].type === '수익' || ACC[k].type === '비용') ni += mv[k][1] - mv[k][0];
  const cap0 = bal(beg, 331), re0 = bal(beg, 375) + begUnclosed;
  const capmv = bal(mv, 331), remv = bal(mv, 375);
  const rows = [{name:'기초 잔액', cap: cap0, re: re0}, {name:'자본금 증감', cap: capmv, re: 0}, {name:'당기순이익', cap: 0, re: ni}];
  if (remv) rows.push({name:'이익잉여금 기타 증감', cap: 0, re: remv});
  rows.push({name:'기말 잔액', cap: cap0 + capmv, re: re0 + ni + remv});
  const bs = balanceSheet(L, period);
  return {rows, ok: cap0 + capmv + re0 + ni + remv === bs.te, start, end};
}

function cashFlow(L, period) {
  const [start, end] = periodRange(period);
  const beg = beginSums(L, start, end);
  const mv = sums(L, {start, end, exclude: [['개시','>=',start], ['마감','>=',start]]});
  const endS = sums(L, {end});
  const cashOf = s => CASH_CODES.reduce((x, k) => x + (s[k] ? s[k][0] - s[k][1] : 0), 0);
  const begCash = cashOf(beg), endCash = cashOf(endS);
  let ni = 0;
  for (const k of keysSorted(mv)) if (PL(ACC[k].type)) ni += mv[k][1] - mv[k][0];
  const sec = {영업: [{name: '당기순이익', v: ni}], 투자: [], 재무: []};
  for (const k of keysSorted(mv)) {
    const a = ACC[k];
    if (CASH_CODES.includes(k) || PL(a.type)) continue;
    const v = mv[k][1] - mv[k][0];
    if (v === 0) continue;
    let label;
    if (a.contra) label = v > 0 ? `${a.name} 증가 (감가상각비: 현금이 나가지 않은 비용 가산)` : `${a.name} 감소`;
    else if (a.type === '자산') label = `${a.name} ${v < 0 ? '증가' : '감소'}`;
    else label = `${a.name} ${v > 0 ? '증가' : '감소'}`;
    (sec[a.cf] || sec.재무).push({name: label, v});
  }
  const tot = {}; for (const k in sec) tot[k] = sec[k].reduce((x, r) => x + r.v, 0);
  const net = tot.영업 + tot.투자 + tot.재무;
  return {sec, tot, net, beg: begCash, end_cash: endCash, ok: begCash + net === endCash, start, end};
}

// ---------------------------------------------------------------- 결산
function yearClose(L, year) {
  year = String(year); const end = `${year}-12-31`;
  if (L.entries.some(e => e.kind === '마감' && e.date === end)) throw new AcctError(`${year}년은 이미 마감분개가 되어 있습니다`);
  const s = sums(L, {end});
  const rev = [], exp = [];
  for (const k of keysSorted(s)) {
    const a = ACC[k], [d, c] = s[k];
    if (a.type === '수익' && c - d) rev.push([k, c - d]);
    if (a.type === '비용' && d - c) exp.push([k, d - c]);
  }
  const tr = rev.reduce((x, r) => x + r[1], 0), te = exp.reduce((x, r) => x + r[1], 0);
  const made = [], o = {kind: '마감', system: true};
  if (rev.length) made.push(addEntry(L, end, `${year}년 마감 ① 수익 계정을 손익 계정으로 대체`,
    [...rev.map(([k, v]) => v > 0 ? [k, v, 0] : [k, 0, -v]), tr > 0 ? [400, 0, tr] : [400, -tr, 0]], o));
  if (exp.length) made.push(addEntry(L, end, `${year}년 마감 ② 비용 계정을 손익 계정으로 대체`,
    [te > 0 ? [400, te, 0] : [400, 0, -te], ...exp.map(([k, v]) => v > 0 ? [k, 0, v] : [k, -v, 0])], o));
  const ni = tr - te;
  if (ni) made.push(addEntry(L, end, `${year}년 마감 ③ 손익 계정에 남은 순손익을 이월이익잉여금으로 대체`,
    ni > 0 ? [[400, ni, 0], [375, 0, ni]] : [[375, -ni, 0], [400, 0, -ni]], o));
  L.closings[year] = true;
  return {entries: made, rev: tr, exp: te, ni};
}
function yearCloseCancel(L, year) {
  year = String(year);
  L.entries = L.entries.filter(e => !(e.kind === '마감' && e.date === `${year}-12-31`));
  delete L.closings[year];
}
function lockMonth(L, ym, lock) {
  periodRange(ym);
  if (lock) L.closings[ym] = true;
  else {
    if (L.closings[ym.slice(0,4)]) throw new AcctError(`${ym.slice(0,4)}년 연 결산이 끝나 있습니다. 연 결산을 먼저 취소하세요`);
    delete L.closings[ym];
  }
}

// ---------------------------------------------------------------- 결산수정분개 안내
const ADJ_TYPES = {dep:'감가상각', accr_exp:'미지급비용', accr_rev:'미수수익', prepaid:'선급비용',
  unearned:'선수수익', supplies:'소모품', cash_os:'현금과부족 정리', suspense:'가지급금·가수금 정리'};

function buildAdjustment(L, t, f, period) {
  const [, end] = periodRange(period);
  let amt = Math.round(Number(String(f.amount || 0).replace(/,/g, '')));
  const n = c => ACC[Number(c)].name;
  if (t === 'dep') {
    const asset = Number(f.asset), cost = Number(String(f.cost).replace(/,/g,'')), resid = Number(String(f.residual || 0).replace(/,/g,'')), life = Number(f.life);
    if (!(cost > 0) || !(life > 0) || resid < 0 || resid > cost) throw new AcctError('취득원가·잔존가치·내용연수를 확인하세요');
    const months = period.length === 7 ? 1 : 12;
    amt = Math.floor((cost - resid) * months / (life * 12));
    const contra = {208: 209, 212: 213}[asset];
    return [`${n(asset)} 감가상각 (정액법: (${cost.toLocaleString()}-${resid.toLocaleString()})÷${life}년×${months}/12)`,
      [[818, amt, 0], [contra, 0, amt]], false,
      '감가상각은 오래 쓰는 물건의 값이 줄어든 만큼을 비용으로 나누어 잡는 것입니다. 돈이 나가지 않으므로 현금 대신 감가상각누계액(자산 차감 계정)을 대변에 적습니다. 돈이 오가지 않으니 역분개 대상이 아닙니다.'];
  }
  if (!(amt > 0) && t !== 'cash_os') throw new AcctError('금액을 넣으세요');
  if (t === 'accr_exp') { const e = Number(f.account); return [`${n(e)} 미지급분 계상`, [[e, amt, 0], [262, 0, amt]], true,
    '이번 기간에 이미 쓴 비용이지만 돈은 다음 기간에 냅니다. 발생주의에 따라 비용을 이번 기간에 잡고, 갚을 의무를 미지급비용(부채)으로 적습니다. 다음 기간에 실제로 낼 때 평소대로 적을 수 있도록 역분개 대상입니다.']; }
  if (t === 'accr_rev') { const r = Number(f.account); return [`${n(r)} 미수분 계상`, [[116, amt, 0], [r, 0, amt]], true,
    '이번 기간에 이미 생긴 수익이지만 돈은 다음 기간에 받습니다. 수익을 이번 기간에 잡고 받을 권리를 미수수익(자산)으로 적습니다. 역분개 대상입니다.']; }
  if (t === 'prepaid') { const e = Number(f.account);
    if (f.method === 'expense') return [`${n(e)} 미경과분 선급비용으로 대체`, [[133, amt, 0], [e, 0, amt]], true,
      '처음 낼 때 비용으로 적었으므로(비용처리법), 아직 기간이 지나지 않은 부분을 선급비용(자산)으로 옮깁니다. 다음 기간 첫날 거꾸로 되돌리는 역분개 대상입니다.'];
    return [`${n(e)} 경과분 비용으로 대체`, [[e, amt, 0], [133, 0, amt]], false,
      '처음 낼 때 선급비용(자산)으로 적었으므로(자산처리법), 기간이 지난 만큼만 비용으로 옮깁니다. 이 경우 역분개를 하면 틀립니다.']; }
  if (t === 'unearned') { const r = Number(f.account);
    if (f.method === 'revenue') return [`${n(r)} 미경과분 선수수익으로 대체`, [[r, amt, 0], [263, 0, amt]], true,
      '처음 받을 때 수익으로 적었으므로(수익처리법), 아직 기간이 지나지 않은 부분을 선수수익(부채)으로 옮깁니다. 역분개 대상입니다.'];
    return [`${n(r)} 경과분 수익으로 대체`, [[263, amt, 0], [r, 0, amt]], false,
      '처음 받을 때 선수수익(부채)으로 적었으므로(부채처리법), 기간이 지난 만큼만 수익으로 옮깁니다. 역분개를 하면 틀립니다.']; }
  if (t === 'supplies') {
    if (f.method === 'expense') return ['소모품 미사용분 자산으로 대체', [[122, amt, 0], [830, 0, amt]], true,
      '살 때 소모품비(비용)로 적었으므로, 남은 양만큼 소모품(자산)으로 옮깁니다. 역분개 대상입니다.'];
    return ['소모품 사용분 비용으로 대체', [[830, amt, 0], [122, 0, amt]], false,
      '살 때 소모품(자산)으로 적었으므로, 쓴 양만큼 소모품비(비용)로 옮깁니다. 역분개를 하면 틀립니다.']; }
  if (t === 'cash_os') {
    const s = sums(L, {end})[141] || [0, 0]; const bal = s[0] - s[1];
    if (bal === 0) throw new AcctError('현금과부족 잔액이 없습니다');
    const target = Number(f.account) || (bal > 0 ? 960 : 930); amt = Math.abs(bal);
    return [`현금과부족 정리 → ${n(target)}`, bal > 0 ? [[target, amt, 0], [141, 0, amt]] : [[141, amt, 0], [target, 0, amt]], false,
      '기간 중 원인을 찾지 못한 현금 차이를 결산 때 정리합니다. 원인을 찾았으면 해당 계정으로, 끝내 모르면 부족액은 잡손실, 남는 금액은 잡이익으로 옮깁니다.']; }
  if (t === 'suspense') { const src = Number(f.source), target = Number(f.account);
    if (src === 134) return [`가지급금 정리 → ${n(target)}`, [[target, amt, 0], [134, 0, amt]], false,
      '먼저 내준 돈(가지급금)의 쓰임이 확정되었으므로 맞는 계정으로 옮깁니다. 임시 계정은 결산 때 남기지 않습니다.'];
    return [`가수금 정리 → ${n(target)}`, [[257, amt, 0], [target, 0, amt]], false,
      '먼저 받은 돈(가수금)의 내용이 확인되었으므로 맞는 계정으로 옮깁니다. 임시 계정은 결산 때 남기지 않습니다.']; }
  throw new AcctError('결산수정 종류 오류');
}

// ---------------------------------------------------------------- 생활 입력 해석
const NOT_TX = ['계약','약속','주문','예약','채용','견적','결심','계획','구경','상담'];
const EXP_KW = [
  [['점심','저녁','아침','식사','밥','커피','카페','간식','장보기','마트','배달','외식','빵'], 811],
  [['버스','지하철','택시','ktx','기차','교통'], 812],
  [['주유','기름','정비','주차','세차','통행료','하이패스'], 813],
  [['통신','휴대폰요금','핸드폰요금','인터넷'], 814],
  [['전기','가스','수도','관리비'], 815],
  [['옷','신발','의류'], 816],
  [['자동차세','재산세','공과금','세금'], 817],
  [['월세','임차'], 819],
  [['수리','수선'], 820],
  [['보험'], 821],
  [['병원','약국','약값','진료','치과'], 822],
  [['학원','강의','수강','교육'], 823],
  [['영화','공연','여행','숙박','취미'], 824],
  [['축의','부의','조의','경조'], 825],
  [['책','도서','인쇄'], 826],
  [['휴지','세제','생활용품','소모품'], 830],
  [['수수료'], 831],
  [['대출이자','이자냄','이자납부'], 951],
];
const PAY_KW = [[['신용카드','카드'], 253], [['체크카드','계좌','이체','통장','송금'], 103], [['현금'], 101]];

function parseAmount(text) {
  let best = 0;
  const pat = /(\d[\d,]*)\s*만(?:\s*(\d[\d,]*)\s*천)?(?:\s*(\d[\d,]*))?|(\d[\d,]*)\s*천|(\d[\d,]*)\s*원|(\d{3,}[\d,]*)/g;
  const num = s => s ? Number(s.replace(/,/g, '')) : 0;
  let m;
  while ((m = pat.exec(text))) {
    let v;
    if (m[1]) v = num(m[1]) * 10000 + num(m[2]) * 1000 + num(m[3]);
    else if (m[4]) v = num(m[4]) * 1000;
    else v = num(m[5] || m[6]);
    best = Math.max(best, v);
  }
  return best;
}
function parseLife(text) {
  const t = text.replace(/\s/g, '').toLowerCase();
  const amount = parseAmount(text);
  let warn = null;
  for (const w of NOT_TX) {
    if (t.includes(w) && !['계약금','예약금','주문해서','결제'].some(x => t.includes(x))) {
      warn = `"${w}"만으로는 회계상 거래가 아닙니다. 회계상 거래는 자산·부채·자본·수익·비용에 실제 변화가 생겨야 합니다. 돈을 내거나 받기로 확정된 금액(계약금 지급 등)이 없다면 기록하지 않습니다.`;
      break;
    }
  }
  let pay = 101;
  for (const [kws, code] of PAY_KW) {
    if (kws.some(k => t.includes(k))) {
      if (code === 253 && t.includes('체크카드')) continue;
      pay = code; break;
    }
  }
  const R = (dr, cr, guess = null) => ({amount, dr, cr, warn, guess});
  if (['카드값','카드대금','카드결제대금'].some(k => t.includes(k))) return R(253, 103, '카드대금 납부');
  if (t.includes('대출') && ['상환','갚'].some(k => t.includes(k))) return R(293, 103, '대출 원금 상환');
  if (t.includes('대출') && ['받','실행'].some(k => t.includes(k))) return R(103, 293, '대출 받음');
  if (['월급','급여','상여'].some(k => t.includes(k))) return R(103, 410, '급여 입금');
  if (t.includes('배당')) return R(103, 903, '배당금 입금');
  if (t.includes('이자') && ['받','입금','들어'].some(k => t.includes(k))) return R(103, 901, '이자 입금');
  if (['인출','현금찾','atm'].some(k => t.includes(k))) return R(101, 103, '통장에서 현금 인출');
  for (const [kws, code] of EXP_KW) if (kws.some(k => t.includes(k))) return R(code, pay);
  return R(811, pay, '계정과목을 확실히 알 수 없어 기본값을 넣었습니다. 맞는 계정으로 고쳐 주세요.');
}
function explain(dr, cr, amount) {
  const side = (code, isDebit) => {
    const a = ACC[Number(code)]; const up = isDebit === debitNormal(a);
    let what = a.type === '집합' ? '집합손익' : a.type;
    if (a.contra) what = '자산 차감';
    const state = (a.type === '수익' || a.type === '비용') ? (up ? '발생' : '취소·감소') : (up ? '증가' : '감소');
    return `${isDebit ? '차변' : '대변'} ${a.name}: ${what} ${state}`;
  };
  amount = Number(amount) || 0;
  return [side(dr, true), side(cr, false),
    `규칙: 자산·비용이 늘면 차변, 부채·자본·수익이 늘면 대변. 차변 ${amount.toLocaleString()}원 = 대변 ${amount.toLocaleString()}원`];
}

return {ACCOUNTS, ACC, CODES, CASH_CODES, ADJ_TYPES, AcctError, newLedger, debitNormal, balanceOf, periodRange,
  nextDay, addDays, today, isLocked, addEntry, getEntry, childOf, updateEntry, deleteEntry, createDueReversals, sums,
  trialBalance, worksheet, incomeStatement, balanceSheet, equityStatement, cashFlow, yearClose, yearCloseCancel,
  lockMonth, buildAdjustment, parseAmount, parseLife, explain, validDate};
})();
if (typeof module !== 'undefined') module.exports = Core;
