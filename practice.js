// 생활회계 - 연습 엔진 (업종별 가상 회사, 난이도 하·중·상, 분개 연습 / 1년 운영)
'use strict';
const Practice = (() => {
const C = (typeof Core !== 'undefined') ? Core : require('./core.js');
const NAME = c => C.ACC[c].name;

// ---------------------------------------------------------------- 업종
const INDUSTRIES = {
  stationery: {label: '문구 도매', names: ['한빛문구', '새봄문구', '다솜문구'], goods: ['볼펜', '노트', '파일', '색연필', '스케치북'],
    sup: ['(주)모나문구', '동아제지', '(주)바른펜', '한솔화방'], cus: ['해맑은문구', '꿈나무학원', '별빛문구', '(주)푸른교육'], retail: false},
  living: {label: '생활용품 도매', names: ['늘봄생활', '해오름상사', '다온생활'], goods: ['수건', '머그컵', '주방세제', '화장지', '수세미'],
    sup: ['(주)한결생활', '깨끗한공장', '(주)우리물산', '남도타올'], cus: ['동네마트', '행복편의점', '(주)알뜰마트', '세모마트'], retail: false},
  shoes: {label: '신발 소매', names: ['한걸음신발', '바른발', '새길슈즈'], goods: ['운동화', '구두', '슬리퍼', '등산화'],
    sup: ['(주)대한슈즈', '한걸음도매', '(주)발편한', '서울신발도매'], cus: [], retail: true},
  coffee: {label: '커피 원두 도매', names: ['향기로운원두', '빈스상사', '모닝커피유통'], goods: ['원두', '종이컵', '시럽', '우유 거품기'],
    sup: ['(주)커피로드', '남미원두수입', '(주)빈스코리아', '한잔무역'], cus: ['골목카페', '달빛커피', '(주)카페온', '숲속다방'], retail: false},
  sports: {label: '스포츠용품 도매', names: ['튼튼스포츠', '푸른운동', '한마음스포츠'], goods: ['축구공', '배드민턴 라켓', '운동복', '줄넘기'],
    sup: ['(주)스포원', '한빛스포츠', '(주)점프코리아', '대한체육사'], cus: ['튼튼체육관', '새날중학교', '온누리태권도', '(주)헬스존'], retail: false},
};
const LEVELS = {1: '하', 2: '중', 3: '상'};

// ---------------------------------------------------------------- 도우미
const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];
const money = (rnd, min, max, step = 10000) => {
  const lo = Math.ceil(min / step), hi = Math.floor(max / step);
  if (hi < lo) return lo * step;
  return (lo + Math.floor(rnd() * (hi - lo + 1))) * step;
};
const won = n => n.toLocaleString() + '원';
const md = d => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
function simApply(sim, lines) { for (const [c, d, cr] of lines) sim[c] = (sim[c] || 0) + C.balanceOf(C.ACC[c], d, cr); }
function simFrom(L) { const s = C.sums(L); const sim = {}; for (const k in s) sim[k] = C.balanceOf(C.ACC[k], s[k][0], s[k][1]); return sim; }
const B = (sim, c) => sim[c] || 0;
const MIN_CASH = 100000, MIN_BANK = 500000;

// ---------------------------------------------------------------- 거래 유형 틀
// lv: 나오기 시작하는 난이도, nr: 도매(외상 거래처가 있는 업종)에서만, role: 거래처 종류(sup 매입처 / cus 매출처)
// make(s, r, x) x = {sup, cus, g} → {text, lines, tip}
const T = [
  // ---- 하
  {id: 'buy_cash', type: '상품 현금 매입', lv: 1, w: 3, role: 'sup', can: s => B(s, 101) - MIN_CASH >= 100000,
    make: (s, r, x) => { const a = money(r, 100000, Math.min(1000000, B(s, 101) - MIN_CASH));
      return {text: `${x.sup}에서 ${x.g} ${won(a)}을 사고 대금은 현금으로 지급하였다.`, lines: [[146, a, 0], [101, 0, a]], tip: '팔려고 산 물건은 상품(자산)입니다. 현금(자산)이 줄었으니 대변입니다.'}; }},
  {id: 'buy_credit', type: '상품 외상 매입', lv: 1, w: 5, role: 'sup', can: () => true,
    make: (s, r, x) => { const a = money(r, 300000, 3000000);
      return {text: `${x.sup}에서 ${x.g} ${won(a)}을 외상으로 매입하였다.`, lines: [[146, a, 0], [251, 0, a]], tip: '상품을 외상으로 사면 갚을 의무가 외상매입금(부채)입니다.'}; }},
  {id: 'sell_credit', type: '상품 외상 매출', lv: 1, w: 5, nr: 1, role: 'cus', can: () => true,
    make: (s, r, x) => { const a = money(r, 500000, 4000000);
      return {text: `${x.cus}에 ${x.g}을 ${won(a)}에 외상으로 판매하였다.`, lines: [[108, a, 0], [401, 0, a]], tip: '상품을 외상으로 팔면 받을 권리가 외상매출금(자산), 판매 금액은 상품매출(수익)입니다.'}; }},
  {id: 'sell_bank', type: '상품 매출 (보통예금 입금)', lv: 1, w: 3, can: () => true,
    make: (s, r, x) => { const a = money(r, 300000, 2000000);
      return {text: x.retail ? `손님들에게 ${x.g}을 카드로 팔고, 카드 매출 대금 ${won(a)}이 보통예금으로 입금되었다.` : `${x.cus}에 ${x.g}을 ${won(a)}에 판매하고 대금은 보통예금으로 입금받았다.`,
        lines: [[103, a, 0], [401, 0, a]], tip: '보통예금(자산) 증가는 차변, 상품매출(수익) 발생은 대변입니다.'}; }, role: 'cus'},
  {id: 'sell_cash', type: '상품 현금 매출', lv: 1, w: 2, role: 'cus', can: () => true,
    make: (s, r, x) => { const a = money(r, 100000, 800000);
      return {text: x.retail ? `매장에서 ${x.g}을 팔고 현금 ${won(a)}을 받았다.` : `${x.cus}에 ${x.g}을 ${won(a)}에 팔고 현금으로 받았다.`, lines: [[101, a, 0], [401, 0, a]], tip: '현금(자산) 증가는 차변, 상품매출(수익)은 대변입니다.'}; }},
  {id: 'collect_ar', type: '외상매출금 회수', lv: 1, w: 4, nr: 1, role: 'cus', can: s => B(s, 108) >= 100000,
    make: (s, r, x) => { const a = money(r, 100000, B(s, 108));
      return {text: `${x.cus}에 대한 외상매출금 중 ${won(a)}이 보통예금으로 입금되었다.`, lines: [[103, a, 0], [108, 0, a]], tip: '받을 권리(외상매출금)가 줄었으니 대변, 예금이 늘었으니 차변입니다. 매출이 새로 생긴 것이 아닙니다.'}; }},
  {id: 'pay_ap', type: '외상매입금 지급', lv: 1, w: 4, role: 'sup', can: s => B(s, 251) >= 100000 && B(s, 103) - MIN_BANK >= 100000,
    make: (s, r, x) => { const a = money(r, 100000, Math.min(B(s, 251), B(s, 103) - MIN_BANK));
      return {text: `${x.sup}의 외상매입금 ${won(a)}을 보통예금에서 이체하여 지급하였다.`, lines: [[251, a, 0], [103, 0, a]], tip: '갚을 의무(외상매입금, 부채)가 줄었으니 차변입니다.'}; }},
  {id: 'rent', type: '임차료 지급', lv: 1, w: 2, can: s => B(s, 103) - MIN_BANK >= 1000000,
    make: (s, r) => { const a = money(r, 500000, 1000000, 50000); return {text: `이번 달 매장 임차료 ${won(a)}을 보통예금에서 이체하였다.`, lines: [[819, a, 0], [103, 0, a]], tip: '임차료는 비용입니다.'}; }},
  {id: 'utility', type: '수도광열비 지급', lv: 1, w: 2, can: s => B(s, 101) - MIN_CASH >= 200000,
    make: (s, r) => { const a = money(r, 50000, 200000); return {text: `매장 전기요금 ${won(a)}을 현금으로 납부하였다.`, lines: [[815, a, 0], [101, 0, a]], tip: '전기·가스·수도 요금은 수도광열비(비용)입니다.'}; }},
  {id: 'phone', type: '통신비 지급', lv: 1, w: 1, can: s => B(s, 103) - MIN_BANK >= 200000,
    make: (s, r) => { const a = money(r, 30000, 150000); return {text: `매장 전화·인터넷 요금 ${won(a)}이 보통예금에서 자동이체되었다.`, lines: [[814, a, 0], [103, 0, a]], tip: '전화·인터넷 요금은 통신비(비용)입니다.'}; }},
  {id: 'welfare', type: '복리후생비 지급', lv: 1, w: 1, can: s => B(s, 101) - MIN_CASH >= 200000,
    make: (s, r) => { const a = money(r, 50000, 200000); return {text: `직원 회식비 ${won(a)}을 현금으로 지급하였다.`, lines: [[805, a, 0], [101, 0, a]], tip: '직원을 위한 식대·회식비는 복리후생비(비용)입니다.'}; }},
  {id: 'dues', type: '세금과공과 납부', lv: 1, w: 1, can: s => B(s, 101) - MIN_CASH >= 100000,
    make: (s, r) => { const a = money(r, 10000, 100000); return {text: `상공회의소 회비 ${won(a)}을 현금으로 납부하였다.`, lines: [[817, a, 0], [101, 0, a]], tip: '상공회의소 회비, 재산세, 자동차세 등은 세금과공과(비용)입니다.'}; }},
  {id: 'supplies', type: '소모품 구입 (비용 처리)', lv: 1, w: 1, can: s => B(s, 101) - MIN_CASH >= 100000,
    make: (s, r) => { const a = money(r, 20000, 100000); return {text: `사무용 소모품 ${won(a)}을 현금으로 사고 비용으로 처리하였다.`, lines: [[830, a, 0], [101, 0, a]], tip: '비용으로 처리하라고 했으니 소모품비(비용)입니다.'}; }},
  {id: 'interest_pay', type: '이자 지급', lv: 1, w: 1, can: s => B(s, 103) - MIN_BANK >= 200000,
    make: (s, r) => { const a = money(r, 20000, 80000); return {text: `단기차입금에 대한 이자 ${won(a)}을 보통예금에서 지급하였다.`, lines: [[951, a, 0], [103, 0, a]], tip: '이자비용(비용)입니다. 원금을 갚은 것이 아니니 차입금은 그대로입니다.'}; }},
  {id: 'loan_in', type: '단기 차입', lv: 1, w: 1, can: () => true,
    make: (s, r) => { const a = money(r, 1000000, 5000000, 1000000); return {text: `은행에서 ${won(a)}을 6개월 만기로 빌려 보통예금에 입금하였다.`, lines: [[103, a, 0], [260, 0, a]], tip: '1년 안에 갚을 빌린 돈은 단기차입금(부채)입니다.'}; }},
  // ---- 중
  {id: 'buy_mixed', type: '상품 매입 (일부 현금, 나머지 외상)', lv: 2, w: 3, role: 'sup', can: s => B(s, 101) - MIN_CASH >= 100000,
    make: (s, r, x) => { const a = money(r, 500000, 3000000), c = money(r, 100000, Math.min(a - 100000, B(s, 101) - MIN_CASH));
      return {text: `${x.sup}에서 ${x.g} ${won(a)}을 사고 ${won(c)}은 현금으로 지급, 나머지는 외상으로 하였다.`, lines: [[146, a, 0], [101, 0, c], [251, 0, a - c]], tip: '대변이 둘로 나뉘는 복합 분개입니다. 현금 지급분과 외상분의 합이 상품 금액과 같아야 합니다.'}; }},
  {id: 'buy_note', type: '상품 매입 (약속어음 발행)', lv: 2, w: 2, role: 'sup', can: () => true,
    make: (s, r, x) => { const a = money(r, 500000, 2000000);
      return {text: `${x.sup}에서 ${x.g} ${won(a)}을 매입하고 대금은 약속어음을 발행하여 지급하였다.`, lines: [[146, a, 0], [252, 0, a]], tip: '상품 대금으로 어음을 발행하면 지급어음(부채)입니다.'}; }},
  {id: 'sell_note', type: '상품 매출 (약속어음 수취)', lv: 2, w: 2, nr: 1, role: 'cus', can: () => true,
    make: (s, r, x) => { const a = money(r, 500000, 2000000);
      return {text: `${x.cus}에 ${x.g}을 ${won(a)}에 판매하고 대금은 ${x.cus} 발행 약속어음으로 받았다.`, lines: [[110, a, 0], [401, 0, a]], tip: '상품 대금으로 받은 어음은 받을어음(자산)입니다.'}; }},
  {id: 'sell_mixed', type: '상품 매출 (일부 입금, 나머지 외상)', lv: 2, w: 2, nr: 1, role: 'cus', can: () => true,
    make: (s, r, x) => { const a = money(r, 600000, 3000000), c = money(r, 100000, a - 100000);
      return {text: `${x.cus}에 ${x.g}을 ${won(a)}에 판매하고 ${won(c)}은 보통예금으로 받고, 나머지는 외상으로 하였다.`, lines: [[103, c, 0], [108, a - c, 0], [401, 0, a]], tip: '차변이 보통예금과 외상매출금으로 나뉩니다.'}; }},
  {id: 'note_collect', type: '받을어음 만기 회수', lv: 2, w: 2, nr: 1, can: s => B(s, 110) >= 100000,
    make: (s, r) => { const a = money(r, 100000, B(s, 110)); return {text: `보관 중인 받을어음 ${won(a)}이 만기가 되어 보통예금으로 입금되었다.`, lines: [[103, a, 0], [110, 0, a]], tip: '받을어음(자산)이 줄고 예금이 늘었습니다.'}; }},
  {id: 'note_pay', type: '지급어음 만기 결제', lv: 2, w: 2, can: s => B(s, 252) >= 100000 && B(s, 103) - MIN_BANK >= 100000,
    make: (s, r) => { const a = money(r, 100000, Math.min(B(s, 252), B(s, 103) - MIN_BANK)); return {text: `발행했던 지급어음 ${won(a)}이 만기가 되어 보통예금에서 결제되었다.`, lines: [[252, a, 0], [103, 0, a]], tip: '지급어음(부채)이 줄었으니 차변입니다.'}; }},
  {id: 'salary', type: '급여 지급 (원천징수)', lv: 2, w: 3, can: s => B(s, 103) - MIN_BANK >= 3000000,
    make: (s, r) => { const g = money(r, 2000000, 3000000, 100000), w = Math.round(g * 0.1 / 1000) * 1000;
      return {text: `직원 급여 ${won(g)} 중 소득세 등 ${won(w)}을 떼고 나머지를 보통예금에서 이체하였다.`, lines: [[801, g, 0], [254, 0, w], [103, 0, g - w]], tip: '떼어 둔 세금은 나중에 대신 낼 돈이라 예수금(부채)입니다. 급여(비용)는 전체 금액으로 잡습니다.'}; }},
  {id: 'pay_wh', type: '예수금 납부', lv: 2, w: 2, can: s => B(s, 254) >= 10000 && B(s, 103) - MIN_BANK >= B(s, 254),
    make: (s) => { const a = B(s, 254); return {text: `급여에서 떼어 둔 소득세 등 ${won(a)}을 보통예금에서 납부하였다.`, lines: [[254, a, 0], [103, 0, a]], tip: '예수금(부채)이 없어지니 차변입니다. 비용이 아닙니다.'}; }},
  {id: 'ad_card', type: '광고비 신용카드 결제', lv: 2, w: 2, can: () => true,
    make: (s, r) => { const a = money(r, 100000, 500000); return {text: `전단지 광고비 ${won(a)}을 신용카드로 결제하였다.`, lines: [[833, a, 0], [253, 0, a]], tip: '상품이 아닌 것을 외상(카드)으로 결제하면 외상매입금이 아니라 미지급금(부채)입니다.'}; }},
  {id: 'pay_card', type: '카드대금 결제', lv: 2, w: 2, can: s => B(s, 253) >= 10000 && B(s, 103) - MIN_BANK >= B(s, 253),
    make: (s) => { const a = B(s, 253); return {text: `미지급금(카드대금·비품 대금) ${won(a)}을 보통예금에서 모두 지급하였다.`, lines: [[253, a, 0], [103, 0, a]], tip: '미지급금(부채)을 갚았으니 차변입니다. 비용은 카드를 쓸 때 이미 잡았습니다.'}; }},
  {id: 'equip_credit', type: '비품 외상 구입', lv: 2, w: 2, can: () => true,
    make: (s, r) => { const a = money(r, 300000, 1500000); return {text: `매장 진열대 ${won(a)}을 구입하고 대금은 다음 달에 주기로 하였다.`, lines: [[212, a, 0], [253, 0, a]], tip: '팔 물건이 아닌 비품을 외상으로 사면 외상매입금이 아니라 미지급금입니다. 시험에 자주 나오는 구분입니다.'}; }},
  {id: 'lend', type: '단기 대여', lv: 2, w: 1, role: 'sup', can: s => B(s, 103) - MIN_BANK >= 1000000,
    make: (s, r, x) => { const a = money(r, 300000, Math.min(1000000, B(s, 103) - MIN_BANK));
      return {text: `거래처 ${x.sup}에 ${won(a)}을 3개월간 빌려주고 보통예금에서 이체하였다.`, lines: [[114, a, 0], [103, 0, a]], tip: '빌려준 돈은 돌려받을 권리라 단기대여금(자산)입니다.'}; }},
  {id: 'advance', type: '가지급금 지급', lv: 2, w: 1, can: s => B(s, 101) - MIN_CASH >= 300000,
    make: (s, r) => { const a = money(r, 100000, 300000); return {text: `직원 출장을 보내며 출장비 ${won(a)}을 현금으로 미리 주었다 (정확한 사용액은 출장 후 정산).`, lines: [[134, a, 0], [101, 0, a]], tip: '쓸 곳이 확정되지 않은 채 먼저 준 돈은 가지급금(임시 자산)입니다. 결산 때 정리합니다.'}; }},
  // ---- 상
  {id: 'buy_freight', type: '상품 매입 (운반비 포함)', lv: 3, w: 3, role: 'sup', can: s => B(s, 101) - MIN_CASH >= 50000,
    make: (s, r, x) => { const a = money(r, 500000, 2500000), f = money(r, 10000, 50000);
      return {text: `${x.sup}에서 ${x.g} ${won(a)}을 외상으로 매입하고, 운반비 ${won(f)}은 현금으로 지급하였다.`, lines: [[146, a + f, 0], [251, 0, a], [101, 0, f]],
        tip: `상품을 들여오는 데 든 운반비는 따로 비용으로 쓰지 않고 상품 원가에 더합니다. 상품 = ${won(a)} + ${won(f)} = ${won(a + f)}.`}; }},
  {id: 'sell_return', type: '매출 환입 (반품)', lv: 3, w: 2, nr: 1, role: 'cus', can: s => B(s, 108) >= 100000,
    make: (s, r, x) => { const a = money(r, 50000, Math.min(500000, B(s, 108)));
      return {text: `${x.cus}에 외상으로 판 ${x.g} 중 ${won(a)}어치가 불량으로 반품되어 왔다 (매출 환입).`, lines: [[401, a, 0], [108, 0, a]], tip: '팔았던 상품이 반품되면 매출을 줄이고(상품매출 차변), 받을 돈(외상매출금)도 줄입니다.'}; }},
  {id: 'sell_allow', type: '매출 에누리', lv: 3, w: 1, nr: 1, role: 'cus', can: s => B(s, 108) >= 100000,
    make: (s, r, x) => { const a = money(r, 10000, Math.min(200000, B(s, 108)));
      return {text: `${x.cus}에 외상으로 판 ${x.g}에 흠이 있어 외상 대금에서 ${won(a)}을 깎아 주었다 (매출 에누리).`, lines: [[401, a, 0], [108, 0, a]], tip: '값을 깎아 준 에누리도 매출을 줄이고(상품매출 차변), 외상매출금도 줄입니다.'}; }},
  {id: 'equip_dispose', type: '비품 처분 (처분손익)', lv: 3, w: 2, can: s => B(s, 212) >= 500000,
    make: (s, r) => {
      const c = money(r, 200000, Math.min(1500000, B(s, 212)));
      const acc = Math.floor(B(s, 213) * c / B(s, 212) / 1000) * 1000;
      const book = c - acc, p = Math.max(10000, money(r, book * 0.4, book * 1.3));
      const diff = p - book;
      const lines = [[103, p, 0]]; if (acc) lines.push([213, acc, 0]); if (diff < 0) lines.push([970, -diff, 0]);
      lines.push([212, 0, c]); if (diff > 0) lines.push([914, 0, diff]);
      return {text: `사용하던 진열대(취득원가 ${won(c)}, 감가상각누계액 ${won(acc)})를 ${won(p)}에 팔고 대금은 보통예금으로 받았다.`, lines,
        tip: `장부금액 = 취득원가 ${won(c)} - 감가상각누계액 ${won(acc)} = ${won(book)}. 판 값 ${won(p)}이 장부금액보다 ${diff > 0 ? '크니 차이 ' + won(diff) + '은 유형자산처분이익' : diff < 0 ? '작으니 차이 ' + won(-diff) + '은 유형자산처분손실' : '같으니 처분손익이 없습니다'}. 비품은 취득원가 전액을 대변에, 누계액은 차변에 적어 없앱니다.`};
    }},
  {id: 'bad_debt', type: '대손 발생 (대손충당금 상계)', lv: 3, w: 2, nr: 1, role: 'cus', can: s => B(s, 108) >= 100000,
    make: (s, r, x) => { const a = money(r, 50000, Math.min(500000, B(s, 108))), al = B(s, 109), use = Math.min(al, a);
      const lines = []; if (use) lines.push([109, use, 0]); if (a - use) lines.push([835, a - use, 0]); lines.push([108, 0, a]);
      return {text: `${x.cus}의 파산으로 외상매출금 ${won(a)}을 받을 수 없게 되었다 (현재 대손충당금 잔액 ${won(al)}).`, lines,
        tip: al ? `먼저 대손충당금 ${won(use)}으로 메우고${a - use ? `, 모자라는 ${won(a - use)}은 대손상각비(비용)로 처리합니다` : '면 됩니다. 비용은 결산 때 이미 잡았습니다'}.` : '쌓아 둔 대손충당금이 없으므로 전액 대손상각비(비용)로 처리합니다.'}; }},
  {id: 'note_discount', type: '받을어음 할인', lv: 3, w: 2, nr: 1, can: s => B(s, 110) >= 300000,
    make: (s, r) => { const a = money(r, 300000, B(s, 110)), d = Math.max(1000, Math.round(a * 0.02 / 1000) * 1000);
      return {text: `보관 중인 받을어음 ${won(a)}을 만기 전에 은행에서 할인받고, 할인료 ${won(d)}을 뺀 금액을 보통예금으로 받았다 (매각거래).`, lines: [[103, a - d, 0], [956, d, 0], [110, 0, a]],
        tip: '어음을 팔아(매각거래) 받을어음이 없어지고, 할인료는 매출채권처분손실(비용)입니다.'}; }},
  {id: 'deposit_paid', type: '상품 계약금 지급 (선급금)', lv: 3, w: 2, role: 'sup', can: s => B(s, 103) - MIN_BANK >= 300000 && B(s, 131) === 0,
    make: (s, r, x) => { const a = money(r, 100000, 300000);
      return {text: `${x.sup}에 ${x.g}을 주문하고 계약금 ${won(a)}을 보통예금에서 지급하였다.`, lines: [[131, a, 0], [103, 0, a]], tip: '주문만으로는 거래가 아니지만, 계약금을 실제로 주었으면 거래입니다. 상품을 받을 권리인 선급금(자산)으로 적습니다.'}; }},
  {id: 'deposit_goods', type: '계약금 지급한 상품 인수', lv: 3, w: 3, role: 'sup', can: s => B(s, 131) > 0,
    make: (s, r, x) => { const d = B(s, 131), t = money(r, d + 300000, d + 2000000);
      return {text: `계약금 ${won(d)}을 미리 주었던 ${x.g} ${won(t)}을 받고, 나머지는 외상으로 하였다.`, lines: [[146, t, 0], [131, 0, d], [251, 0, t - d]], tip: '먼저 준 계약금(선급금)을 없애고, 나머지만 외상매입금으로 적습니다.'}; }},
];
const TMAP = Object.fromEntries(T.map(t => [t.id, t]));
const INSURANCE = {id: 'insurance', type: '보험료 1년분 지급', make: (s, r, x, d) => {
  const a = money(r, 600000, 1800000, 120000);
  return {text: `매장 화재보험료 1년분 ${won(a)}을 보통예금에서 지급하고 비용으로 처리하였다 (보험 기간 ${md(d)}부터 1년).`, lines: [[821, a, 0], [103, 0, a]], tip: '1년분을 한꺼번에 내고 비용으로 처리했습니다. 결산 때 아직 지나지 않은 기간분은 선급비용으로 옮깁니다.'}; }};
const NOT_TX = [
  (r, x) => `${x.sup}에 ${x.g} ${won(money(r, 500000, 3000000))}어치를 주문하였다 (상품은 아직 오지 않았고 대금도 주지 않았다).`,
  (r) => `직원 1명을 월급 ${won(money(r, 2000000, 3000000, 100000))}에 다음 달부터 채용하기로 계약하였다.`,
  (r) => `창고 임대 계약을 맺었다 (보증금과 임차료는 아직 주고받지 않았다).`,
  (r, x) => `${x.sup}로부터 ${x.g} 납품 견적서 ${won(money(r, 500000, 3000000))}을 받았다.`,
  (r) => `다음 분기에 매장을 넓히기로 계획하고 예산 ${won(money(r, 5000000, 20000000, 1000000))}을 정하였다.`,
];
const NOT_TX_TIP = '주문·계약·견적·계획만으로는 자산·부채·자본·수익·비용이 변하지 않으므로 회계상 거래가 아닙니다. 분개하지 않습니다. (반대로 계약금을 실제로 주고받았거나, 화재·도난처럼 계약이 없어도 재산이 줄면 회계상 거래입니다.)';

// ---------------------------------------------------------------- 가게
function rngFrom(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function newStore(industry, year, rnd = Math.random) {
  const ind = INDUSTRIES[industry]; if (!ind) throw new C.AcctError('업종을 고르세요');
  const name = pick(rnd, ind.names);
  const L = C.newLedger();
  C.addEntry(L, `${year}-01-01`, `${name} 개업 (기초 잔액)`, [[101, 1000000, 0], [103, 10000000, 0], [146, 2000000, 0], [212, 3000000, 0], [260, 0, 5000000], [331, 0, 11000000]], {kind: '개시'});
  return {name, industry, startYear: year, year, roundNo: 0, ledger: L, round: null, history: [], stats: {}, review: {}, pref: {mode: 'drill', level: 1, size: 10}};
}
function profile(P) {
  const ind = INDUSTRIES[P.industry], Y = P.round ? P.round.year : P.year;
  const s = Y === P.startYear ? C.sums(P.ledger, {kinds: ['개시']}) : C.sums(P.ledger, {end: `${Y - 1}-12-31`});
  const rows = {자산: [], 부채: [], 자본: []};
  for (const k of Object.keys(s).map(Number).sort((a, b) => a - b)) { const a = C.ACC[k]; if (!rows[a.type]) continue;
    const v = a.type === '자산' ? s[k][0] - s[k][1] : s[k][1] - s[k][0]; if (v) rows[a.type].push({name: a.name, v}); }
  return {name: P.name, label: ind.label, year: Y, goods: ind.goods, sup: ind.sup, cus: ind.retail ? ['개인 손님 (현금·카드)'] : ind.cus, retail: ind.retail, bs: rows,
    bsTitle: Y === P.startYear ? `${Y}년 1월 1일 개업 때 재무상태표` : `기초 재무상태표 (${Y - 1}년 말 마감 후 = ${Y}년 1월 1일)`};
}

function randomDates(rnd, year, n, from = '02-01', to = '12-20') {
  const a = Date.UTC(year, Number(from.slice(0, 2)) - 1, Number(from.slice(3))), b = Date.UTC(year, Number(to.slice(0, 2)) - 1, Number(to.slice(3)));
  const out = []; for (let i = 0; i < n; i++) out.push(new Date(a + Math.floor(rnd() * ((b - a) / 864e5 + 1)) * 864e5).toISOString().slice(0, 10));
  return out.sort();
}

// ---------------------------------------------------------------- 판 만들기
// mode: 'drill'(분개 연습: 거래 문제만, 회사 장부에 남지 않음) / 'year'(1년 운영: 결산·마감·이월·역분개까지, 회사 장부에 기록)
function newRound(P, opt = {}, rnd = Math.random) {
  if (P.round) throw new C.AcctError('진행 중인 판이 있습니다');
  const mode = opt.mode === 'year' ? 'year' : 'drill', level = [1, 2, 3].includes(Number(opt.level)) ? Number(opt.level) : 1;
  const size = Math.max(5, Math.min(200, Math.round(Number(opt.size) || 10)));
  P.pref = {mode, level, size};
  const ind = INDUSTRIES[P.industry], Y = P.year; P.roundNo++;
  const sim = simFrom(P.ledger);
  const pool = T.filter(t => t.lv <= level && !(ind.retail && t.nr));
  const nNot = Math.max(1, Math.round(size * 0.15));
  const kinds = Array(size).fill('tx'); for (let i = 0; i < nNot; i++) kinds[Math.floor(rnd() * size)] = 'notx';
  const dates = randomDates(rnd, Y, size);
  let insIdx = -1;
  if (mode === 'year' && level >= 2) {
    insIdx = kinds.findIndex((k, i) => k === 'tx' && dates[i] >= `${Y}-03-01` && dates[i] <= `${Y}-09-30`);
    if (insIdx >= 0) dates[insIdx] = dates[insIdx].slice(0, 8) + '01';
  }
  const due = Object.entries(P.review).filter(([, v]) => v.due <= P.roundNo).map(([k]) => k).filter(k => pool.includes(TMAP[k]));
  const items = []; let insMonth = null, insAmt = 0;
  for (let i = 0; i < size; i++) {
    const d = dates[i], x = {sup: pick(rnd, ind.sup), cus: ind.retail ? '손님' : pick(rnd, ind.cus), g: pick(rnd, ind.goods), retail: ind.retail};
    if (kinds[i] === 'notx') { items.push({kind: 'notx', date: d, text: pick(rnd, NOT_TX)(rnd, x), type: '회계상 거래 식별', tip: NOT_TX_TIP}); continue; }
    let t;
    if (i === insIdx && B(sim, 103) - MIN_BANK >= 1800000) t = INSURANCE;
    else {
      const dueOk = due.filter(k => TMAP[k].can(sim) && !items.some(it => it.id === k));
      if (dueOk.length) t = TMAP[dueOk[0]];
      else { const ok = pool.filter(z => z.can(sim)); let w = ok.reduce((sm, z) => sm + z.w, 0) * rnd(); t = ok.find(z => (w -= z.w) < 0) || ok[0]; }
    }
    const m = t.make(sim, rnd, x, d);
    if (t === INSURANCE) { insMonth = Number(d.slice(5, 7)); insAmt = m.lines[0][1]; }
    simApply(sim, m.lines);
    const partner = t.role === 'sup' ? x.sup : (t.role === 'cus' && !ind.retail ? x.cus : null);
    items.push({kind: 'tx', id: t.id, type: t.type, lv: t.lv || 2, date: d, text: m.text, lines: m.lines, tip: m.tip, partner});
  }
  const R = {no: P.roundNo, mode, level, year: Y, size, items, adj: [], steps: [], pos: 0, phase: 'ask', score: 0, total: 0, startedAt: Date.now(), wrongTypes: [], next: `${Y + 1}-01-01`};
  items.forEach((_, i) => R.steps.push({k: 'tx', i}));
  if (mode === 'year') {
    const add = (key, type, text, lines, rev, tip) => { simApply(sim, lines); R.adj.push({key, type, text, lines, rev, tip}); };
    if (level >= 2 && B(sim, 134) > 0) { const a = B(sim, 134);
      add('adj_advance', '가지급금 정리', `출장비로 미리 준 가지급금 ${won(a)}은 모두 여비교통비로 쓴 것으로 확인되었다.`, [[810, a, 0], [134, 0, a]], false, '쓰임이 확정된 가지급금은 맞는 비용 계정(여비교통비)으로 옮깁니다. 돈이 새로 오가지 않으니 역분개 대상이 아닙니다.'); }
    { const a = money(rnd, 30000, 90000);
      add('adj_accr_int', '미지급 이자', `단기차입금에 대한 12월분 이자 ${won(a)}을 아직 지급하지 않았다.`, [[951, a, 0], [262, 0, a]], true, '올해 생긴 비용이지만 돈은 내년에 냅니다. 이자비용을 올해 잡고 미지급비용(부채)으로 적습니다. 내년에 실제로 낼 때 평소대로 적을 수 있도록 역분개 대상입니다.'); }
    if (level >= 2) { const a = money(rnd, 10000, 50000);
      add('adj_accr_rev', '미수 이자', `보통예금에 대한 이자 중 ${won(a)}이 올해분으로 발생하였으나 아직 받지 못했다.`, [[116, a, 0], [901, 0, a]], true, '올해 생긴 수익이지만 돈은 내년에 받습니다. 이자수익을 올해 잡고 미수수익(자산)으로 적습니다. 역분개 대상입니다.'); }
    if (insMonth) { const a = insAmt * (insMonth - 1) / 12;
      add('adj_prepaid', '선급 보험료', `${insMonth}월 1일에 비용으로 처리한 1년분 보험료 ${won(insAmt)} 중 내년분(미경과분)을 월할 계산하여 정리한다.`, [[133, a, 0], [821, 0, a]], true,
        `보험 기간 12개월 중 올해 지난 기간은 ${13 - insMonth}개월, 남은 기간은 ${insMonth - 1}개월입니다. ${won(insAmt)} × ${insMonth - 1}/12 = ${won(a)}을 보험료(비용)에서 빼서 선급비용(자산)으로 옮깁니다. 처음에 비용으로 처리했으므로 역분개 대상입니다.`); }
    { const a = Math.min(Math.round(B(sim, 212) / 5 / 1000) * 1000, B(sim, 212) - B(sim, 213));   // 장부금액보다 많이 상각하지 않음
      if (a > 0) add('adj_dep', '감가상각', `비품의 당기 감가상각비는 ${won(a)}이다.`, [[818, a, 0], [213, 0, a]], false, '감가상각비(비용)를 잡고, 비품에서 직접 빼지 않고 감가상각누계액(차감 계정)을 대변에 적습니다. 돈이 오가지 않으니 역분개 대상이 아닙니다.'); }
    if (level >= 3) { const need = Math.floor(B(sim, 108) * 0.01) - B(sim, 109);
      if (need > 0) add('adj_bad', '대손충당금 설정', `외상매출금 잔액 ${won(B(sim, 108))}의 1%를 대손충당금으로 설정한다 (보충법, 현재 대손충당금 잔액 ${won(B(sim, 109))}).`, [[835, need, 0], [109, 0, need]], false,
        `필요한 충당금 ${won(Math.floor(B(sim, 108) * 0.01))}에서 이미 있는 ${won(B(sim, 109))}을 뺀 ${won(need)}만 더 설정합니다(보충법). 대손상각비(비용) / 대손충당금(차감 계정)입니다. 역분개 대상이 아닙니다.`); }
    { const S = B(sim, 146), E = Math.max(10000, Math.round(S * (0.2 + rnd() * 0.2) / 10000) * 10000), cogs = S - E;
      add('adj_cogs', '매출원가 (기말 재고)', `기말 상품 재고액은 ${won(E)}이다. (현재 상품 계정 잔액 ${won(S)})`, [[451, cogs, 0], [146, 0, cogs]], false,
        `팔린 상품의 원가 = 기초 재고 + 올해 매입 - 기말 재고 = 상품 계정 잔액 ${won(S)} - 기말 재고 ${won(E)} = ${won(cogs)}. 상품(자산)에서 상품매출원가(비용)로 옮깁니다. 역분개 대상이 아닙니다.`); }
    const fi = R.adj.find(a => a.key === 'adj_accr_int'), extra = money(rnd, 10000, 30000), fTotal = fi.lines[0][1] + extra;
    R.follow = {date: `${Y + 1}-01-20`, text: `${Y + 1}년 1월 20일, 작년 12월분 미지급 이자 ${won(fi.lines[0][1])}과 올해 1월분 이자 ${won(extra)}, 합계 ${won(fTotal)}을 보통예금에서 지급하였다.`,
      lines: [[951, fTotal, 0], [103, 0, fTotal]], tip: `1월 1일 역분개로 미지급비용이 이미 없어지고 이자비용이 (${won(fi.lines[0][1])}) 줄어 있으므로, 지금은 평소처럼 이자비용 ${won(fTotal)} / 보통예금으로 적으면 됩니다. 그 결과 올해 이자비용은 1월분 ${won(extra)}만 남습니다. 역분개를 하지 않았다면 (차) 미지급비용 ${won(fi.lines[0][1])}, 이자비용 ${won(extra)} / (대) 보통예금으로 나눠 적어야 합니다.`};
    R.steps.push({k: 'query'}, {k: 'tb'});
    R.adj.forEach((_, i) => R.steps.push({k: 'adj', i}));
    R.steps.push({k: 'fs'}, {k: 'close'}, {k: 'carry'});
    R.adj.forEach((a, i) => { if (a.rev) R.steps.push({k: 'rev', i}); });
    R.steps.push({k: 'follow'});
    // 장부 조회 문제 (거래를 모두 반영한 뒤 장부에서 찾아야 하는 숫자)
    const ms = [...new Set(items.filter(it => it.kind === 'tx').map(it => Number(it.date.slice(5, 7))))].filter(m => m < 12);
    const month = ms.length ? pick(rnd, ms) : 6;
    const qcode = pick(rnd, ind.retail ? [103, 101, 251] : [108, 251, 103]);
    const sups = [...new Set(items.filter(it => it.kind === 'tx' && it.partner && ind.sup.includes(it.partner) && it.lines.some(l => l[0] === 146 && l[1] > 0)).map(it => it.partner))];
    R.query = [{label: `${Y}년 ${month}월 말 ${NAME(qcode)} 잔액`, type: 'bal', code: qcode, end: `${Y}-${String(month).padStart(2, '0')}-${String(new Date(Date.UTC(Y, month, 0)).getUTCDate()).padStart(2, '0')}`},
      sups.length ? {label: `${Y}년에 ${pick(rnd, sups)}에서 매입한 상품 금액 합계 (상품 계정 차변 기준)`, type: 'sup'} : {label: `${Y}년 상품매출 합계 (반품·에누리 차감 후)`, type: 'sales'}];
    if (R.query[1].type === 'sup') R.query[1].partner = R.query[1].label.match(/년에 (.+)에서 매입/)[1];
  }
  R.steps.push({k: 'done'});
  P.round = R;
  return R;
}

// ---------------------------------------------------------------- 채점
function normalize(lines) {
  const m = {};
  for (const [c, d, cr] of lines) { const code = Number(c); if (!code) continue; m[code] = (m[code] || 0) + Math.round(Number(d) || 0) - Math.round(Number(cr) || 0); }
  for (const k in m) if (m[k] === 0) delete m[k];
  return m;
}
function sameLines(a, b) { const x = normalize(a), y = normalize(b); const kx = Object.keys(x), ky = Object.keys(y); return kx.length === ky.length && kx.every(k => x[k] === y[k]); }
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
function post(P, date, memo, lines, o = {}) { const id = C.addEntry(P.ledger, date, memo, lines, {system: true, ...o}); if (o.partner) C.getEntry(P.ledger, id).partner = o.partner; return id; }
function balAt(P, code, end) { const s = C.sums(P.ledger, {end})[code] || [0, 0]; return C.balanceOf(C.ACC[code], s[0], s[1]); }
function queryAnswer(P, q) {
  const Y = P.round.year;
  if (q.type === 'bal') return balAt(P, q.code, q.end);
  if (q.type === 'sup') return P.ledger.entries.filter(e => e.partner === q.partner && e.date >= `${Y}-01-01` && e.date <= `${Y}-12-31`).reduce((s, e) => s + e.lines.filter(l => l.code === 146).reduce((a, l) => a + l.debit - l.credit, 0), 0);
  const s = C.sums(P.ledger, {start: `${Y}-01-01`, end: `${Y}-12-31`, exclude: [['마감', '>=', `${Y}-01-01`]]})[401] || [0, 0]; return s[1] - s[0];
}

function current(P) {
  const R = P.round; if (!R) return null;
  const st = R.steps[R.pos], Y = R.year;
  const q = {step: st, pos: R.pos, count: R.steps.length, year: Y, mode: R.mode, level: R.level};
  if (st.k === 'tx') { const it = R.items[st.i]; Object.assign(q, {title: `거래 ${st.i + 1} / ${R.items.length}`, date: it.date, text: `${md(it.date)}, ${it.text}`}); }
  else if (st.k === 'query') { q.title = '장부 조회'; q.text = '회사 장부(분개장·총계정원장)에서 찾아 답하세요. 아래쪽 "회사 장부" 탭에서 볼 수 있습니다.'; q.asks = R.query.map(x => ({label: x.label})); }
  else if (st.k === 'tb') { const tb = C.trialBalance(P.ledger, String(Y), 'pre');
    q.title = '수정전 시산표'; q.asks = [108, 251, 146, 103].filter(c => tb.rows.some(r => r.code === c)).slice(0, 2).map(c => ({label: `결산 전 ${NAME(c)} 잔액`, code: c})); }
  else if (st.k === 'adj') { const a = R.adj[st.i]; Object.assign(q, {title: `결산 자료 ${st.i + 1} / ${R.adj.length} · ${a.type}`, text: a.text}); }
  else if (st.k === 'fs') { q.title = '재무제표'; q.asks = [{label: `${Y}년 당기순이익 (손실이면 앞에 -)`}, {label: `${Y}년 말 자산 총계`}]; }
  else if (st.k === 'close') { q.title = '마감분개'; q.asks = [{label: '① 수익 계정을 손익 계정으로 옮길 때, 손익 계정 대변에 적을 금액 (수익 합계)'}, {label: '② 비용 계정을 손익 계정으로 옮길 때, 손익 계정 차변에 적을 금액 (비용 합계)'}]; q.text = '③ 손익 계정에 남은 금액(순손익)을 이월이익잉여금으로 옮기는 분개를 입력하세요.'; }
  else if (st.k === 'carry') { const tb = C.trialBalance(P.ledger, String(Y), 'closed'); q.title = '이월 (다음 해 개시)';
    q.asks = [103, 108, 375].filter(c => tb.rows.some(r => r.code === c && (r.dbal || r.cbal))).slice(0, 2).map(c => ({label: `${Y + 1}년 1월 1일 기초 ${NAME(c)} 잔액`, code: c})); }
  else if (st.k === 'rev') { const a = R.adj[st.i]; Object.assign(q, {title: `역분개 · ${a.type}`, text: `${Y + 1}년 1월 1일, 작년 결산 때 적은 "${a.text}"의 결산수정분개를 역분개하세요.`, shown: a.lines}); }
  else if (st.k === 'follow') Object.assign(q, {title: '역분개 뒤 실제 거래', text: R.follow.text});
  else if (st.k === 'done') q.title = '판 결과';
  return q;
}

function answerIdentify(P, saysTx) {
  const R = P.round, st = R.steps[R.pos]; if (st.k !== 'tx' || R.phase !== 'ask') throw new C.AcctError('지금은 거래 식별 단계가 아닙니다');
  const it = R.items[st.i], ok = (it.kind === 'tx') === !!saysTx;
  record(P, '회계상 거래 식별', ok);
  if (it.kind === 'notx') { R.phase = 'fed'; return {ok, isTx: false, tip: it.tip}; }
  R.phase = 'journal';
  return {ok, isTx: true, tip: ok ? '회계상 거래가 맞습니다. 분개하세요.' : '이것은 회계상 거래입니다. 자산·부채·수익·비용에 실제 변화가 생겼습니다. 분개하세요.'};
}

function answer(P, a) {
  const R = P.round, st = R.steps[R.pos], Y = R.year;
  if (R.phase === 'fed') throw new C.AcctError('이미 채점했습니다. 다음으로 넘어가세요');
  let res;
  const numsOk = (wants, labels) => { const det = []; let all = true;
    wants.forEach((w, i) => { const ok = S((a.nums || [])[i]) === w; all = all && ok; det.push(`${labels[i]}: 정답 ${won(w)} ${ok ? '(맞음)' : '(틀림)'}`); }); return [all, det]; };
  if (st.k === 'tx') {
    if (R.phase !== 'journal') throw new C.AcctError('먼저 회계상 거래인지 답하세요');
    const it = R.items[st.i], ok = sameLines(a.lines || [], it.lines);
    record(P, it.type, ok); review(P, it.id, ok);
    if (R.mode === 'year') post(P, it.date, it.text, it.lines, {partner: it.partner});
    res = {ok, correct: it.lines, tip: it.tip};
  } else if (st.k === 'query') {
    const [ok, det] = numsOk(R.query.map(q => queryAnswer(P, q)), R.query.map(q => q.label));
    record(P, '장부 조회', ok);
    res = {ok, details: det, tip: '잔액은 총계정원장에서 그 달 마지막 거래의 잔액을, 거래처별 금액은 분개장에서 그 거래처 거래만 모아 더해 찾습니다. 실제 회계 프로그램에서는 계정별·거래처별 원장 조회 기능으로 찾습니다.'};
  } else if (st.k === 'adj') {
    const ad = R.adj[st.i], okJ = sameLines(a.lines || [], ad.lines), okR = !!a.rev === ad.rev;
    record(P, '결산 · ' + ad.type, okJ); record(P, '역분개 대상 판단', okR);
    post(P, `${Y}-12-31`, ad.text, ad.lines, {kind: '결산수정', reversal_date: ad.rev ? R.next : null});
    res = {ok: okJ && okR, correct: ad.lines, tip: ad.tip, details: [`분개 ${okJ ? '정답' : '오답'}`, `역분개 대상 판단 ${okR ? '정답' : '오답'} (정답: ${ad.rev ? '역분개 대상' : '대상 아님'})`]};
  } else if (st.k === 'tb' || st.k === 'carry') {
    const asks = current(P).asks, end = `${Y}-12-31`;
    const wants = asks.map(q => st.k === 'tb' ? (s => C.balanceOf(C.ACC[q.code], s[0], s[1]))(C.sums(P.ledger, {end, exclude: [['결산수정', '=', end], ['마감', '>=', `${Y}-01-01`]]})[q.code] || [0, 0]) : balAt(P, q.code, end));
    const [ok, det] = numsOk(wants, asks.map(q => q.label));
    record(P, st.k === 'tb' ? '시산표 잔액' : '이월 잔액', ok);
    res = {ok, details: det, tip: st.k === 'tb' ? '시산표 잔액 = 기초 잔액 + 올해 늘어난 쪽 합계 - 줄어든 쪽 합계. 원장을 계정별로 모은 결과입니다.' : '마감 후에는 자산·부채·자본 계정의 잔액만 다음 해로 넘어갑니다. 수익·비용은 0에서 다시 시작합니다.'};
  } else if (st.k === 'fs') {
    const [ok, det] = numsOk([C.incomeStatement(P.ledger, String(Y)).ni[0], C.balanceSheet(P.ledger, String(Y)).ta], ['당기순이익', '자산 총계']);
    record(P, '재무제표 금액', ok);
    res = {ok, details: det, tip: '당기순이익 = 수익 합계 - 비용 합계 (결산수정 반영 후). 자산 총계는 차감 계정(감가상각누계액, 대손충당금)을 뺀 금액입니다.'};
  } else if (st.k === 'close') {
    const is = C.incomeStatement(P.ledger, String(Y)), tr = is.trev[0], te = is.texp[0], ni = tr - te;
    const want = ni >= 0 ? [[400, ni, 0], [375, 0, ni]] : [[375, -ni, 0], [400, 0, -ni]];
    const [ok12, det] = numsOk([tr, te], ['① 수익 합계', '② 비용 합계']), ok3 = sameLines(a.lines || [], want);
    record(P, '마감분개', ok12 && ok3);
    C.yearClose(P.ledger, Y);
    res = {ok: ok12 && ok3, correct: want, details: [...det, `③ 분개 ${ok3 ? '(맞음)' : '(틀림)'}`],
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
  P.history.push({no: R.no, mode: R.mode, level: R.level, year: R.year, size: R.size, score: R.score, total: R.total, secs: Math.round((Date.now() - R.startedAt) / 1000), wrong: R.wrongTypes});
  if (R.mode === 'year') P.year = R.year + 1;
  P.round = null;
  return null;
}
// 난이도 올리기 권하기: 같은 난이도에서 정답률 80% 이상이 두 판 연속이면
function suggestLevel(P) {
  const h = P.history; if (h.length < 2) return null;
  const a = h[h.length - 1], b = h[h.length - 2];
  if (a.level === b.level && a.level < 3 && a.score / a.total >= 0.8 && b.score / b.total >= 0.8 && (P.pref.level || 1) <= a.level) return a.level + 1;
  return null;
}
function weakTypes(P, n = 5) {
  return Object.entries(P.stats).map(([t, s]) => ({type: t, n: s.n, ok: s.ok, rate: s.ok / s.n})).sort((a, b) => a.rate - b.rate || b.n - a.n).slice(0, n);
}
const PRACTICE_CODES = () => C.CODES.filter(c => { const a = C.ACC[c]; return c === 400 || (a.pr || [101, 103, 114, 116, 120, 122, 133, 134, 141, 208, 209, 212, 213, 253, 257, 260, 262, 263, 293, 331, 375, 814, 815, 817, 818, 819, 821, 830, 831, 901, 930, 951, 960].includes(c)); });

return {INDUSTRIES, LEVELS, T, newStore, profile, newRound, current, answerIdentify, answer, next, sameLines, normalize, weakTypes, suggestLevel, PRACTICE_CODES, rngFrom, queryAnswer};
})();
if (typeof module !== 'undefined') module.exports = Practice;
