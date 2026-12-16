// 생활회계 - 연습 판 엔진 (가상 상품 도소매 가게의 1년: 거래 식별 → 분개 → 시산표 → 결산 → 재무제표 → 마감 → 이월 → 역분개)
'use strict';
const Practice = (() => {
const C = (typeof Core !== 'undefined') ? Core : require('./core.js');
const STORE_NAMES = ['한빛상회', '미래상사', '해오름상회', '늘봄상사', '다온상회', '바른상사', '새길상회', '푸른상사'];
const PARTNERS = ['(주)대한유통', '서울상사', '동해상회', '(주)우리물산', '남도상사', '한결유통', '(주)새로상사', '가람상회'];
const GOODS = ['운동화', '가방', '수건', '컵', '볼펜', '노트', '우산', '모자'];
const NAME = c => C.ACC[c].name;

// ---------------------------------------------------------------- 도우미
const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];
const money = (rnd, min, max, step = 10000) => {
  const lo = Math.ceil(min / step), hi = Math.floor(max / step);
  return (lo + Math.floor(rnd() * (hi - lo + 1))) * step;
};
const won = n => n.toLocaleString() + '원';
const md = d => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
function simApply(sim, lines) { for (const [c, d, cr] of lines) sim[c] = (sim[c] || 0) + C.balanceOf(C.ACC[c], d, cr); }
function simFrom(L) { const s = C.sums(L); const sim = {}; for (const k in s) sim[k] = C.balanceOf(C.ACC[k], s[k][0], s[k][1]); return sim; }
const B = (sim, c) => sim[c] || 0;
const MIN_CASH = 100000, MIN_BANK = 500000;

// ---------------------------------------------------------------- 거래 유형 틀 (정답이 확인된 분개 틀에 숫자·거래처만 바꿈)
// make(sim, rnd, date) → {text, lines, tip}  /  can(sim) → 지금 잔액으로 가능한지
const T = [
  {id: 'buy_cash', type: '상품 현금 매입', w: 3, can: s => B(s, 101) - MIN_CASH >= 100000,
    make: (s, r) => { const a = money(r, 100000, Math.min(1000000, B(s, 101) - MIN_CASH)); const p = pick(r, PARTNERS), g = pick(r, GOODS);
      return {text: `${p}에서 ${g} ${won(a)}을 사고 대금은 현금으로 지급하였다.`, lines: [[146, a, 0], [101, 0, a]], tip: '팔려고 산 물건은 상품(자산)입니다. 현금(자산)이 줄었으니 대변입니다.'}; }},
  {id: 'buy_credit', type: '상품 외상 매입', w: 5, can: () => true,
    make: (s, r) => { const a = money(r, 300000, 3000000); const p = pick(r, PARTNERS), g = pick(r, GOODS);
      return {text: `${p}에서 ${g} ${won(a)}을 외상으로 매입하였다.`, lines: [[146, a, 0], [251, 0, a]], tip: '상품을 외상으로 사면 갚을 의무가 외상매입금(부채)입니다.'}; }},
  {id: 'buy_mixed', type: '상품 매입 (일부 현금, 나머지 외상)', w: 3, can: s => B(s, 101) - MIN_CASH >= 100000,
    make: (s, r) => { const a = money(r, 500000, 3000000), c = money(r, 100000, Math.min(a - 100000, B(s, 101) - MIN_CASH)); const p = pick(r, PARTNERS), g = pick(r, GOODS);
      return {text: `${p}에서 ${g} ${won(a)}을 사고 ${won(c)}은 현금으로 지급, 나머지는 외상으로 하였다.`, lines: [[146, a, 0], [101, 0, c], [251, 0, a - c]], tip: '대변이 둘로 나뉘는 복합 분개입니다. 현금 지급분과 외상분의 합이 상품 금액과 같아야 합니다.'}; }},
  {id: 'buy_note', type: '상품 매입 (약속어음 발행)', w: 2, can: () => true,
    make: (s, r) => { const a = money(r, 500000, 2000000); const p = pick(r, PARTNERS), g = pick(r, GOODS);
      return {text: `${p}에서 ${g} ${won(a)}을 매입하고 대금은 약속어음을 발행하여 지급하였다.`, lines: [[146, a, 0], [252, 0, a]], tip: '상품 대금으로 어음을 발행하면 지급어음(부채)입니다.'}; }},
  {id: 'sell_credit', type: '상품 외상 매출', w: 5, can: () => true,
    make: (s, r) => { const a = money(r, 500000, 4000000); const p = pick(r, PARTNERS), g = pick(r, GOODS);
      return {text: `${p}에 ${g}을 ${won(a)}에 외상으로 판매하였다.`, lines: [[108, a, 0], [401, 0, a]], tip: '상품을 외상으로 팔면 받을 권리가 외상매출금(자산), 판매 금액은 상품매출(수익)입니다.'}; }},
  {id: 'sell_bank', type: '상품 매출 (보통예금 입금)', w: 3, can: () => true,
    make: (s, r) => { const a = money(r, 300000, 2000000); const g = pick(r, GOODS);
      return {text: `${g}을 ${won(a)}에 판매하고 대금은 보통예금으로 입금받았다.`, lines: [[103, a, 0], [401, 0, a]], tip: '보통예금(자산) 증가는 차변, 상품매출(수익) 발생은 대변입니다.'}; }},
  {id: 'sell_note', type: '상품 매출 (약속어음 수취)', w: 2, can: () => true,
    make: (s, r) => { const a = money(r, 500000, 2000000); const p = pick(r, PARTNERS), g = pick(r, GOODS);
      return {text: `${p}에 ${g}을 ${won(a)}에 판매하고 대금은 ${p} 발행 약속어음으로 받았다.`, lines: [[110, a, 0], [401, 0, a]], tip: '상품 대금으로 받은 어음은 받을어음(자산)입니다.'}; }},
  {id: 'sell_mixed', type: '상품 매출 (일부 입금, 나머지 외상)', w: 2, can: () => true,
    make: (s, r) => { const a = money(r, 600000, 3000000), c = money(r, 100000, a - 100000); const p = pick(r, PARTNERS), g = pick(r, GOODS);
      return {text: `${p}에 ${g}을 ${won(a)}에 판매하고 ${won(c)}은 보통예금으로 받고, 나머지는 외상으로 하였다.`, lines: [[103, c, 0], [108, a - c, 0], [401, 0, a]], tip: '차변이 보통예금과 외상매출금으로 나뉩니다.'}; }},
  {id: 'collect_ar', type: '외상매출금 회수', w: 4, can: s => B(s, 108) >= 100000,
    make: (s, r) => { const a = money(r, 100000, B(s, 108)); const p = pick(r, PARTNERS);
      return {text: `${p}에 대한 외상매출금 중 ${won(a)}이 보통예금으로 입금되었다.`, lines: [[103, a, 0], [108, 0, a]], tip: '받을 권리(외상매출금)가 줄었으니 대변, 예금이 늘었으니 차변입니다. 매출이 새로 생긴 것이 아닙니다.'}; }},
  {id: 'pay_ap', type: '외상매입금 지급', w: 4, can: s => B(s, 251) >= 100000 && B(s, 103) - MIN_BANK >= 100000,
    make: (s, r) => { const a = money(r, 100000, Math.min(B(s, 251), B(s, 103) - MIN_BANK)); const p = pick(r, PARTNERS);
      return {text: `${p}의 외상매입금 ${won(a)}을 보통예금에서 이체하여 지급하였다.`, lines: [[251, a, 0], [103, 0, a]], tip: '갚을 의무(외상매입금, 부채)가 줄었으니 차변입니다.'}; }},
  {id: 'note_collect', type: '받을어음 만기 회수', w: 2, can: s => B(s, 110) >= 100000,
    make: (s, r) => { const a = money(r, 100000, B(s, 110)); return {text: `보관 중인 받을어음 ${won(a)}이 만기가 되어 보통예금으로 입금되었다.`, lines: [[103, a, 0], [110, 0, a]], tip: '받을어음(자산)이 줄고 예금이 늘었습니다.'}; }},
  {id: 'note_pay', type: '지급어음 만기 결제', w: 2, can: s => B(s, 252) >= 100000 && B(s, 103) - MIN_BANK >= 100000,
    make: (s, r) => { const a = money(r, 100000, Math.min(B(s, 252), B(s, 103) - MIN_BANK)); return {text: `발행했던 지급어음 ${won(a)}이 만기가 되어 보통예금에서 결제되었다.`, lines: [[252, a, 0], [103, 0, a]], tip: '지급어음(부채)이 줄었으니 차변입니다.'}; }},
  {id: 'salary', type: '급여 지급 (원천징수)', w: 3, can: s => B(s, 103) - MIN_BANK >= 3000000,
    make: (s, r) => { const g = money(r, 2000000, 3000000, 100000), w = Math.round(g * 0.1 / 1000) * 1000;
      return {text: `직원 급여 ${won(g)} 중 소득세 등 ${won(w)}을 떼고 나머지를 보통예금에서 이체하였다.`, lines: [[801, g, 0], [254, 0, w], [103, 0, g - w]], tip: '떼어 둔 세금은 나중에 대신 낼 돈이라 예수금(부채)입니다. 급여(비용)는 전체 금액으로 잡습니다.'}; }},
  {id: 'pay_wh', type: '예수금 납부', w: 2, can: s => B(s, 254) >= 10000 && B(s, 103) - MIN_BANK >= B(s, 254),
    make: (s) => { const a = B(s, 254); return {text: `급여에서 떼어 둔 소득세 등 ${won(a)}을 보통예금에서 납부하였다.`, lines: [[254, a, 0], [103, 0, a]], tip: '예수금(부채)이 없어지니 차변입니다. 비용이 아닙니다.'}; }},
  {id: 'rent', type: '임차료 지급', w: 2, can: s => B(s, 103) - MIN_BANK >= 1000000,
    make: (s, r) => { const a = money(r, 500000, 1000000, 50000); return {text: `이번 달 매장 임차료 ${won(a)}을 보통예금에서 이체하였다.`, lines: [[819, a, 0], [103, 0, a]], tip: '임차료는 비용입니다.'}; }},
  {id: 'utility', type: '수도광열비 지급', w: 2, can: s => B(s, 101) - MIN_CASH >= 200000,
    make: (s, r) => { const a = money(r, 50000, 200000); return {text: `매장 전기요금 ${won(a)}을 현금으로 납부하였다.`, lines: [[815, a, 0], [101, 0, a]], tip: '전기·가스·수도 요금은 수도광열비(비용)입니다.'}; }},
  {id: 'phone', type: '통신비 지급', w: 1, can: s => B(s, 103) - MIN_BANK >= 200000,
    make: (s, r) => { const a = money(r, 30000, 150000); return {text: `매장 전화·인터넷 요금 ${won(a)}이 보통예금에서 자동이체되었다.`, lines: [[814, a, 0], [103, 0, a]], tip: '전화·인터넷 요금은 통신비(비용)입니다.'}; }},
  {id: 'ad_card', type: '광고비 신용카드 결제', w: 2, can: () => true,
    make: (s, r) => { const a = money(r, 100000, 500000); return {text: `전단지 광고비 ${won(a)}을 신용카드로 결제하였다.`, lines: [[833, a, 0], [253, 0, a]], tip: '상품이 아닌 것을 외상(카드)으로 결제하면 외상매입금이 아니라 미지급금(부채)입니다.'}; }},
  {id: 'pay_card', type: '카드대금 결제', w: 2, can: s => B(s, 253) >= 10000 && B(s, 103) - MIN_BANK >= B(s, 253),
    make: (s) => { const a = B(s, 253); return {text: `지난달 신용카드 사용 대금 ${won(a)}이 보통예금에서 빠져나갔다.`, lines: [[253, a, 0], [103, 0, a]], tip: '미지급금(부채)을 갚았으니 차변입니다. 비용은 카드를 쓸 때 이미 잡았습니다.'}; }},
  {id: 'welfare', type: '복리후생비 지급', w: 1, can: s => B(s, 101) - MIN_CASH >= 200000,
    make: (s, r) => { const a = money(r, 50000, 200000); return {text: `직원 회식비 ${won(a)}을 현금으로 지급하였다.`, lines: [[805, a, 0], [101, 0, a]], tip: '직원을 위한 식대·회식비는 복리후생비(비용)입니다.'}; }},
  {id: 'equip_credit', type: '비품 외상 구입', w: 2, can: () => true,
    make: (s, r) => { const a = money(r, 300000, 1500000); return {text: `매장 진열대 ${won(a)}을 구입하고 대금은 다음 달에 주기로 하였다.`, lines: [[212, a, 0], [253, 0, a]], tip: '팔 물건이 아닌 비품을 외상으로 사면 외상매입금이 아니라 미지급금입니다. 시험에 자주 나오는 구분입니다.'}; }},
  {id: 'interest_pay', type: '이자 지급', w: 1, can: s => B(s, 103) - MIN_BANK >= 200000,
    make: (s, r) => { const a = money(r, 20000, 80000); return {text: `단기차입금에 대한 이자 ${won(a)}을 보통예금에서 지급하였다.`, lines: [[951, a, 0], [103, 0, a]], tip: '이자비용(비용)입니다. 원금을 갚은 것이 아니니 차입금은 그대로입니다.'}; }},
  {id: 'loan_in', type: '단기 차입', w: 1, can: () => true,
    make: (s, r) => { const a = money(r, 1000000, 5000000, 1000000); return {text: `은행에서 ${won(a)}을 6개월 만기로 빌려 보통예금에 입금하였다.`, lines: [[103, a, 0], [260, 0, a]], tip: '1년 안에 갚을 빌린 돈은 단기차입금(부채)입니다.'}; }},
  {id: 'lend', type: '단기 대여', w: 1, can: s => B(s, 103) - MIN_BANK >= 1000000,
    make: (s, r) => { const a = money(r, 300000, Math.min(1000000, B(s, 103) - MIN_BANK)); const p = pick(r, PARTNERS);
      return {text: `${p}에 ${won(a)}을 3개월간 빌려주고 보통예금에서 이체하였다.`, lines: [[114, a, 0], [103, 0, a]], tip: '빌려준 돈은 돌려받을 권리라 단기대여금(자산)입니다.'}; }},
  {id: 'advance', type: '가지급금 지급', w: 1, can: s => B(s, 101) - MIN_CASH >= 300000,
    make: (s, r) => { const a = money(r, 100000, 300000); return {text: `직원 출장을 보내며 출장비 ${won(a)}을 현금으로 미리 주었다 (정확한 사용액은 출장 후 정산).`, lines: [[134, a, 0], [101, 0, a]], tip: '쓸 곳이 확정되지 않은 채 먼저 준 돈은 가지급금(임시 자산)입니다. 결산 때 정리합니다.'}; }},
  {id: 'dues', type: '세금과공과 납부', w: 1, can: s => B(s, 101) - MIN_CASH >= 100000,
    make: (s, r) => { const a = money(r, 10000, 100000); return {text: `상공회의소 회비 ${won(a)}을 현금으로 납부하였다.`, lines: [[817, a, 0], [101, 0, a]], tip: '상공회의소 회비, 재산세, 자동차세 등은 세금과공과(비용)입니다.'}; }},
  {id: 'supplies', type: '소모품 구입 (비용 처리)', w: 1, can: s => B(s, 101) - MIN_CASH >= 100000,
    make: (s, r) => { const a = money(r, 20000, 100000); return {text: `사무용 소모품 ${won(a)}을 현금으로 사고 비용으로 처리하였다.`, lines: [[830, a, 0], [101, 0, a]], tip: '비용으로 처리하라고 했으니 소모품비(비용)입니다.'}; }},
];
const TMAP = Object.fromEntries(T.map(t => [t.id, t]));
const INSURANCE = {id: 'insurance', type: '보험료 1년분 지급', make: (s, r, d) => {
  const a = money(r, 600000, 1800000, 120000);
  return {text: `매장 화재보험료 1년분 ${won(a)}을 보통예금에서 지급하고 비용으로 처리하였다 (보험 기간 ${md(d)}부터 1년).`, lines: [[821, a, 0], [103, 0, a]], tip: '1년분을 한꺼번에 내고 비용으로 처리했습니다. 결산 때 아직 지나지 않은 기간분은 선급비용으로 옮깁니다.'}; }};
const NOT_TX = [
  (r) => `${pick(r, PARTNERS)}에 ${pick(r, GOODS)} ${won(money(r, 500000, 3000000))}어치를 주문하였다 (상품은 아직 오지 않았고 대금도 주지 않았다).`,
  (r) => `직원 1명을 월급 ${won(money(r, 2000000, 3000000, 100000))}에 다음 달부터 채용하기로 계약하였다.`,
  (r) => `${pick(r, PARTNERS)}와 창고 임대 계약을 맺었다 (보증금과 임차료는 아직 주고받지 않았다).`,
  (r) => `${pick(r, PARTNERS)}로부터 ${pick(r, GOODS)} 납품 견적서 ${won(money(r, 500000, 3000000))}을 받았다.`,
  (r) => `다음 분기에 매장을 넓히기로 계획하고 예산 ${won(money(r, 5000000, 20000000, 1000000))}을 정하였다.`,
];
const NOT_TX_TIP = '주문·계약·견적·계획만으로는 자산·부채·자본·수익·비용이 변하지 않으므로 회계상 거래가 아닙니다. 분개하지 않습니다. (반대로 화재·도난처럼 계약이 없어도 재산이 줄면 회계상 거래입니다.)';

// ---------------------------------------------------------------- 가게·판
function rngFrom(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function newStore(year, rnd = Math.random) {
  const L = C.newLedger();
  const open = [[101, 1000000, 0], [103, 10000000, 0], [146, 2000000, 0], [212, 3000000, 0], [260, 0, 5000000], [331, 0, 11000000]];
  C.addEntry(L, `${year}-01-01`, `${pick(rnd, STORE_NAMES)} 개업 (기초 잔액)`, open, {kind: '개시'});
  return {name: L.entries[0].memo.split(' ')[0], startYear: year, year, roundNo: 0, ledger: L, round: null, history: [], stats: {}, review: {}};
}

function randomDates(rnd, year, n, from = '02-01', to = '12-20') {
  const a = Date.UTC(year, Number(from.slice(0, 2)) - 1, Number(from.slice(3))), b = Date.UTC(year, Number(to.slice(0, 2)) - 1, Number(to.slice(3)));
  const out = []; for (let i = 0; i < n; i++) out.push(new Date(a + Math.floor(rnd() * ((b - a) / 864e5 + 1)) * 864e5).toISOString().slice(0, 10));
  return out.sort();
}

function newRound(P, size, rnd = Math.random) {
  size = Math.max(5, Math.min(200, Math.round(Number(size) || 10)));
  const Y = P.year; P.roundNo++;
  const sim = simFrom(P.ledger);
  const nNot = Math.max(1, Math.round(size * 0.15));
  const kinds = Array(size).fill('tx'); for (let i = 0; i < nNot; i++) kinds[Math.floor(rnd() * size)] = 'notx';
  const dates = randomDates(rnd, Y, size);
  // 보험료 1년분은 한 판에 한 번 (결산의 선급비용 문제를 위해): 3~9월 1일
  const insIdx = kinds.findIndex((k, i) => k === 'tx' && dates[i] >= `${Y}-03-01` && dates[i] <= `${Y}-09-30`);
  if (insIdx >= 0) dates[insIdx] = dates[insIdx].slice(0, 8) + '01';
  const due = Object.entries(P.review).filter(([, v]) => v.due <= P.roundNo).map(([k]) => k).filter(k => TMAP[k]);
  const items = [];
  let insMonth = null, insAmt = 0;
  for (let i = 0; i < size; i++) {
    const d = dates[i];
    if (kinds[i] === 'notx') { items.push({kind: 'notx', date: d, text: pick(rnd, NOT_TX)(rnd), type: '회계상 거래 식별', tip: NOT_TX_TIP}); continue; }
    let t;
    if (i === insIdx && B(sim, 103) - MIN_BANK >= 1800000) t = INSURANCE;
    else {
      const dueOk = due.filter(k => TMAP[k].can(sim) && !items.some(x => x.id === k));
      if (dueOk.length) t = TMAP[dueOk[0]];
      else { const ok = T.filter(x => x.can(sim)); let w = ok.reduce((s, x) => s + x.w, 0) * rnd(); t = ok.find(x => (w -= x.w) < 0) || ok[0]; }
    }
    const m = t.make(sim, rnd, d);
    if (t === INSURANCE) { insMonth = Number(d.slice(5, 7)); insAmt = m.lines[0][1]; }
    simApply(sim, m.lines);
    items.push({kind: 'tx', id: t.id, type: t.type, date: d, text: m.text, lines: m.lines, tip: m.tip});
  }
  // 결산 자료 (거래를 모두 반영한 잔액 기준)
  const adj = [];
  const end = `${Y}-12-31`, next = `${Y + 1}-01-01`;
  const add = (key, type, text, lines, rev, tip) => { simApply(sim, lines); adj.push({key, type, text, lines, rev, tip}); };
  if (B(sim, 134) > 0) { const a = B(sim, 134);
    add('adj_advance', '가지급금 정리', `출장비로 미리 준 가지급금 ${won(a)}은 모두 여비교통비로 쓴 것으로 확인되었다.`, [[810, a, 0], [134, 0, a]], false, '쓰임이 확정된 가지급금은 맞는 비용 계정(여비교통비)으로 옮깁니다. 돈이 새로 오가지 않으니 역분개 대상이 아닙니다.'); }
  { const a = money(rnd, 30000, 90000);
    add('adj_accr_int', '미지급 이자', `단기차입금에 대한 12월분 이자 ${won(a)}을 아직 지급하지 않았다.`, [[951, a, 0], [262, 0, a]], true, '올해 생긴 비용이지만 돈은 내년에 냅니다. 이자비용을 올해 잡고 미지급비용(부채)으로 적습니다. 내년에 실제로 낼 때 평소대로 적을 수 있도록 역분개 대상입니다.'); }
  { const a = money(rnd, 10000, 50000);
    add('adj_accr_rev', '미수 이자', `보통예금에 대한 이자 중 ${won(a)}이 올해분으로 발생하였으나 아직 받지 못했다.`, [[116, a, 0], [901, 0, a]], true, '올해 생긴 수익이지만 돈은 내년에 받습니다. 이자수익을 올해 잡고 미수수익(자산)으로 적습니다. 역분개 대상입니다.'); }
  if (insMonth) { const a = insAmt * (insMonth - 1) / 12;
    add('adj_prepaid', '선급 보험료', `${insMonth}월 1일에 비용으로 처리한 1년분 보험료 ${won(insAmt)} 중 내년분(미경과분)을 월할 계산하여 정리한다.`, [[133, a, 0], [821, 0, a]], true,
      `보험 기간 12개월 중 올해 지난 기간은 ${13 - insMonth}개월, 남은 기간은 ${insMonth - 1}개월입니다. ${won(insAmt)} × ${insMonth - 1}/12 = ${won(a)}을 보험료(비용)에서 빼서 선급비용(자산)으로 옮깁니다. 처음에 비용으로 처리했으므로 역분개 대상입니다.`); }
  { const a = Math.round(B(sim, 212) / 5 / 1000) * 1000;
    if (a > 0) add('adj_dep', '감가상각', `비품의 당기 감가상각비는 ${won(a)}이다.`, [[818, a, 0], [213, 0, a]], false, '감가상각비(비용)를 잡고, 비품에서 직접 빼지 않고 감가상각누계액(차감 계정)을 대변에 적습니다. 돈이 오가지 않으니 역분개 대상이 아닙니다.'); }
  { const need = Math.floor(B(sim, 108) * 0.01) - B(sim, 109);
    if (need > 0) add('adj_bad', '대손충당금 설정', `외상매출금 잔액 ${won(B(sim, 108))}의 1%를 대손충당금으로 설정한다 (보충법, 현재 대손충당금 잔액 ${won(B(sim, 109))}).`, [[835, need, 0], [109, 0, need]], false,
      `필요한 충당금 ${won(Math.floor(B(sim, 108) * 0.01))}에서 이미 있는 ${won(B(sim, 109))}을 뺀 ${won(need)}만 더 설정합니다(보충법). 대손상각비(비용) / 대손충당금(차감 계정)입니다. 역분개 대상이 아닙니다.`); }
  { const S = B(sim, 146), E = Math.max(10000, Math.round(S * (0.2 + rnd() * 0.2) / 10000) * 10000), cogs = S - E;
    add('adj_cogs', '매출원가 (기말 재고)', `기말 상품 재고액은 ${won(E)}이다. (현재 상품 계정 잔액 ${won(S)})`, [[451, cogs, 0], [146, 0, cogs]], false,
      `팔린 상품의 원가 = 기초 재고 + 올해 매입 - 기말 재고 = 상품 계정 잔액 ${won(S)} - 기말 재고 ${won(E)} = ${won(cogs)}. 상품(자산)에서 상품매출원가(비용)로 옮깁니다. 역분개 대상이 아닙니다.`); }
  const follow = adj.find(a => a.key === 'adj_accr_int');
  const extra = money(rnd, 10000, 30000), fTotal = follow.lines[0][1] + extra;
  const steps = [];
  items.forEach((_, i) => steps.push({k: 'tx', i}));
  steps.push({k: 'tb'});
  adj.forEach((_, i) => steps.push({k: 'adj', i}));
  steps.push({k: 'fs'}, {k: 'close'}, {k: 'carry'});
  adj.forEach((a, i) => { if (a.rev) steps.push({k: 'rev', i}); });
  steps.push({k: 'follow'}, {k: 'done'});
  P.round = {no: P.roundNo, year: Y, size, items, adj, steps, pos: 0, phase: 'ask', score: 0, total: 0, startedAt: Date.now(), wrongTypes: [],
    follow: {date: `${Y + 1}-01-20`, text: `${Y + 1}년 1월 20일, 작년 12월분 미지급 이자 ${won(follow.lines[0][1])}과 올해 1월분 이자 ${won(extra)}, 합계 ${won(fTotal)}을 보통예금에서 지급하였다.`,
      lines: [[951, fTotal, 0], [103, 0, fTotal]], tip: `1월 1일 역분개로 미지급비용이 이미 없어지고 이자비용이 (${won(follow.lines[0][1])}) 줄어 있으므로, 지금은 평소처럼 이자비용 ${won(fTotal)} / 보통예금으로 적으면 됩니다. 그 결과 올해 이자비용은 1월분 ${won(extra)}만 남습니다. 역분개를 하지 않았다면 (차) 미지급비용 ${won(follow.lines[0][1])}, 이자비용 ${won(extra)} / (대) 보통예금으로 나눠 적어야 합니다.`},
    next};
  return P.round;
}

// ---------------------------------------------------------------- 채점
function normalize(lines) {
  const m = {};
  for (const [c, d, cr] of lines) { const code = Number(c); if (!code) continue; m[code] = (m[code] || 0) + Math.round(Number(d) || 0) - Math.round(Number(cr) || 0); }
  for (const k in m) if (m[k] === 0) delete m[k];
  return m;
}
function sameLines(a, b) {
  const x = normalize(a), y = normalize(b);
  const kx = Object.keys(x), ky = Object.keys(y);
  return kx.length === ky.length && kx.every(k => x[k] === y[k]);
}
const S = n => Number(String(n ?? '').replace(/[,\s원]/g, ''));

function record(P, type, ok) {
  const s = P.stats[type] || (P.stats[type] = {n: 0, ok: 0}); s.n++; if (ok) s.ok++;
  const R = P.round; R.total++; if (ok) R.score++; else if (!R.wrongTypes.includes(type)) R.wrongTypes.push(type);
}
function review(P, id, ok) {   // 틀린 유형은 다음 판 → 2판 뒤 → 4판 뒤에 다시
  if (!TMAP[id]) return;
  const v = P.review[id];
  if (!ok) P.review[id] = {level: 0, due: P.roundNo + 1};
  else if (v && v.due <= P.roundNo) { v.level++; if (v.level >= 3) delete P.review[id]; else v.due = P.roundNo + [1, 2, 4][v.level]; }
}
function post(P, date, memo, lines, o = {}) { return C.addEntry(P.ledger, date, memo, lines, {system: true, ...o}); }

// 지금 단계의 문제 내용 (화면에 보여 줄 것)
function current(P) {
  const R = P.round; if (!R) return null;
  const st = R.steps[R.pos]; const Y = R.year;
  const q = {step: st, pos: R.pos, count: R.steps.length, year: Y};
  if (st.k === 'tx') { const it = R.items[st.i]; Object.assign(q, {title: `거래 ${st.i + 1} / ${R.items.length}`, date: it.date, text: `${md(it.date)}, ${it.text}`}); }
  else if (st.k === 'tb') {
    const tb = C.trialBalance(P.ledger, String(Y), 'pre');
    const cand = [108, 251, 146, 103].filter(c => tb.rows.some(r => r.code === c));
    q.title = '수정전 시산표'; q.asks = cand.slice(0, 2).map(c => ({label: `결산 전 ${NAME(c)} 잔액`, code: c}));
  }
  else if (st.k === 'adj') { const a = R.adj[st.i]; Object.assign(q, {title: `결산 자료 ${st.i + 1} / ${R.adj.length} · ${a.type}`, text: a.text}); }
  else if (st.k === 'fs') { q.title = '재무제표'; q.asks = [{label: `${Y}년 당기순이익 (손실이면 앞에 -)`, key: 'ni'}, {label: `${Y}년 말 자산 총계`, key: 'ta'}]; }
  else if (st.k === 'close') { q.title = '마감분개'; q.asks = [{label: '① 수익 계정을 손익 계정으로 옮길 때, 손익 계정 대변에 적을 금액 (수익 합계)', key: 'rev'}, {label: '② 비용 계정을 손익 계정으로 옮길 때, 손익 계정 차변에 적을 금액 (비용 합계)', key: 'exp'}]; q.text = '③ 손익 계정에 남은 금액(순손익)을 이월이익잉여금으로 옮기는 분개를 입력하세요.'; }
  else if (st.k === 'carry') { const tb = C.trialBalance(P.ledger, String(Y), 'closed'); q.title = '이월 (다음 해 개시)';
    q.asks = [103, 108, 375].filter(c => tb.rows.some(r => r.code === c)).slice(0, 2).map(c => ({label: `${Y + 1}년 1월 1일 기초 ${NAME(c)} 잔액`, code: c})); }
  else if (st.k === 'rev') { const a = R.adj[st.i]; Object.assign(q, {title: `역분개 · ${a.type}`, text: `${Y + 1}년 1월 1일, 작년 결산 때 적은 "${a.text}"의 결산수정분개를 역분개하세요.`, shown: a.lines}); }
  else if (st.k === 'follow') Object.assign(q, {title: '역분개 뒤 실제 거래', text: R.follow.text});
  else if (st.k === 'done') q.title = '판 결과';
  return q;
}

function answerOf(P, st) {    // 숫자 문제의 정답
  const Y = P.round.year;
  if (st.k === 'tb') { const tb = C.trialBalance(P.ledger, String(Y), 'pre'); return c => { const s = C.sums(P.ledger, {end: tb.end, exclude: [['결산수정', '=', tb.end], ['마감', '>=', tb.start]]})[c] || [0, 0]; return C.balanceOf(C.ACC[c], s[0], s[1]); }; }
  if (st.k === 'carry') return c => { const s = C.sums(P.ledger, {end: `${Y}-12-31`})[c] || [0, 0]; return C.balanceOf(C.ACC[c], s[0], s[1]); };
  return null;
}

// 거래 식별 답하기 → {ok, isTx, tip}
function answerIdentify(P, saysTx) {
  const R = P.round, st = R.steps[R.pos]; if (st.k !== 'tx' || R.phase !== 'ask') throw new C.AcctError('지금은 거래 식별 단계가 아닙니다');
  const it = R.items[st.i], ok = (it.kind === 'tx') === !!saysTx;
  record(P, '회계상 거래 식별', ok);
  if (it.kind === 'notx') { R.phase = 'fed'; return {ok, isTx: false, tip: it.tip}; }
  R.phase = 'journal';
  return {ok, isTx: true, tip: ok ? '회계상 거래가 맞습니다. 분개하세요.' : '이것은 회계상 거래입니다. 자산·부채·수익·비용에 실제 변화가 생겼습니다. 분개하세요.'};
}

// 분개·숫자 답하기 → {ok, correct, tip, details}
function answer(P, a) {
  const R = P.round, st = R.steps[R.pos], Y = R.year;
  if (R.phase === 'fed') throw new C.AcctError('이미 채점했습니다. 다음으로 넘어가세요');
  let res;
  if (st.k === 'tx') {
    if (R.phase !== 'journal') throw new C.AcctError('먼저 회계상 거래인지 답하세요');
    const it = R.items[st.i], ok = sameLines(a.lines || [], it.lines);
    record(P, it.type, ok); review(P, it.id, ok);
    post(P, it.date, it.text, it.lines);
    res = {ok, correct: it.lines, tip: it.tip};
  } else if (st.k === 'adj') {
    const ad = R.adj[st.i], okJ = sameLines(a.lines || [], ad.lines), okR = !!a.rev === ad.rev;
    record(P, '결산 · ' + ad.type, okJ); record(P, '역분개 대상 판단', okR);
    post(P, `${Y}-12-31`, ad.text, ad.lines, {kind: '결산수정', reversal_date: ad.rev ? R.next : null});
    res = {ok: okJ && okR, correct: ad.lines, tip: ad.tip, details: [`분개 ${okJ ? '정답' : '오답'}`, `역분개 대상 판단 ${okR ? '정답' : '오답'} (정답: ${ad.rev ? '역분개 대상' : '대상 아님'})`]};
  } else if (st.k === 'tb' || st.k === 'carry') {
    const f = answerOf(P, st), asks = current(P).asks, det = [];
    let all = true;
    asks.forEach((q, i) => { const right = f(q.code), ok = S((a.nums || [])[i]) === right; all = all && ok; det.push(`${q.label}: 정답 ${won(right)} ${ok ? '(맞음)' : '(틀림)'}`); });
    record(P, st.k === 'tb' ? '시산표 잔액' : '이월 잔액', all);
    res = {ok: all, details: det, tip: st.k === 'tb' ? '시산표 잔액 = 기초 잔액 + 올해 늘어난 쪽 합계 - 줄어든 쪽 합계. 원장을 계정별로 모은 결과입니다.' : '마감 후에는 자산·부채·자본 계정의 잔액만 다음 해로 넘어갑니다. 수익·비용은 0에서 다시 시작합니다.'};
  } else if (st.k === 'fs') {
    const ni = C.incomeStatement(P.ledger, String(Y)).ni[0], ta = C.balanceSheet(P.ledger, String(Y)).ta;
    const ok1 = S((a.nums || [])[0]) === ni, ok2 = S((a.nums || [])[1]) === ta;
    record(P, '재무제표 금액', ok1 && ok2);
    res = {ok: ok1 && ok2, details: [`당기순이익: 정답 ${won(ni)} ${ok1 ? '(맞음)' : '(틀림)'}`, `자산 총계: 정답 ${won(ta)} ${ok2 ? '(맞음)' : '(틀림)'}`],
      tip: '당기순이익 = 수익 합계 - 비용 합계 (결산수정 반영 후). 자산 총계는 차감 계정(감가상각누계액, 대손충당금)을 뺀 금액입니다.'};
  } else if (st.k === 'close') {
    const is = C.incomeStatement(P.ledger, String(Y)), tr = is.trev[0], te = is.texp[0], ni = tr - te;
    const want = ni >= 0 ? [[400, ni, 0], [375, 0, ni]] : [[375, -ni, 0], [400, 0, -ni]];
    const ok1 = S((a.nums || [])[0]) === tr, ok2 = S((a.nums || [])[1]) === te, ok3 = sameLines(a.lines || [], want);
    record(P, '마감분개', ok1 && ok2 && ok3);
    C.yearClose(P.ledger, Y);
    res = {ok: ok1 && ok2 && ok3, correct: want, details: [`① 수익 합계 ${won(tr)} ${ok1 ? '(맞음)' : '(틀림)'}`, `② 비용 합계 ${won(te)} ${ok2 ? '(맞음)' : '(틀림)'}`, `③ 분개 ${ok3 ? '(맞음)' : '(틀림)'}`],
      tip: `손익 계정에는 대변에 수익 ${won(tr)}, 차변에 비용 ${won(te)}이 모여 ${ni >= 0 ? '순이익' : '순손실'} ${won(Math.abs(ni))}이 남습니다. ${ni >= 0 ? '순이익은 (차) 손익 / (대) 이월이익잉여금' : '순손실은 (차) 이월이익잉여금 / (대) 손익'}으로 옮겨 손익 계정을 0으로 만듭니다.`};
  } else if (st.k === 'rev') {
    const ad = R.adj[st.i], want = ad.lines.map(([c, d, cr]) => [c, cr, d]), ok = sameLines(a.lines || [], want);
    record(P, '역분개', ok);
    C.createDueReversals(P.ledger, R.next);
    res = {ok, correct: want, tip: '역분개는 작년 결산수정분개의 차변과 대변을 그대로 바꾼 것입니다. 날짜는 다음 해 첫날입니다.'};
  } else if (st.k === 'follow') {
    const ok = sameLines(a.lines || [], R.follow.lines);
    record(P, '역분개 뒤 실제 거래', ok);
    post(P, R.follow.date, R.follow.text, R.follow.lines);
    res = {ok, correct: R.follow.lines, tip: R.follow.tip};
  } else throw new C.AcctError('채점할 단계가 아닙니다');
  R.phase = 'fed';
  return res;
}

function next(P) {
  const R = P.round; if (!R) return null;
  if (R.phase !== 'fed' && R.steps[R.pos].k !== 'done') throw new C.AcctError('먼저 답하세요');
  if (R.steps[R.pos].k === 'done') return finish(P);
  R.pos++; R.phase = 'ask';
  return current(P);
}
function finish(P) {
  const R = P.round;
  P.history.push({no: R.no, year: R.year, size: R.size, score: R.score, total: R.total, secs: Math.round((Date.now() - R.startedAt) / 1000), wrong: R.wrongTypes});
  P.year = R.year + 1; P.round = null;
  return null;
}
function weakTypes(P, n = 5) {
  return Object.entries(P.stats).filter(([, s]) => s.n >= 1).map(([t, s]) => ({type: t, n: s.n, ok: s.ok, rate: s.ok / s.n})).sort((a, b) => a.rate - b.rate || b.n - a.n).slice(0, n);
}
const PRACTICE_CODES = () => C.CODES.filter(c => { const a = C.ACC[c]; return c === 400 || (a.pr || [101, 103, 114, 116, 122, 133, 134, 141, 208, 209, 212, 213, 253, 257, 260, 262, 263, 293, 331, 375, 814, 815, 817, 818, 819, 821, 830, 831, 901, 930, 951, 960].includes(c)); });

return {T, newStore, newRound, current, answerIdentify, answer, next, sameLines, normalize, weakTypes, PRACTICE_CODES, rngFrom};
})();
if (typeof module !== 'undefined') module.exports = Practice;
