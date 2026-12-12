import { CODES, ACTIVITIES, isGoods } from './data.js?v=__V__';
import { PYEONG_M2 } from './area.js?v=__V__';

const NO_CODE = {
  freelance: { code: null, name: '디자인·번역 등 과세 업종', vat: 'taxable', note: '사람이나 작업실을 두고 하면 면세 인적용역이 아니라 과세 업종이에요. 홈택스 업종코드 검색에 "디자인"이나 "번역"을 넣어 하는 일과 가장 가까운 코드를 골라요.' },
};

export function codeFor(activity, setup, custom) {
  if (activity === 'other') {
    if (!custom || !/^\d{6}$/.test(custom.code ?? '')) return null;
    const known = CODES[custom.code];
    return { code: custom.code, name: known?.name ?? String(custom.name ?? ''), group: known?.group ?? String(custom.group ?? ''), vat: known?.vat ?? 'taxable', note: known?.note ?? '직접 고른 업종이에요. 하는 일과 맞는지, 면세 업종인지는 홈택스 업종코드 검색에서 한 번 더 확인해요.', activity, picked: true };
  }
  const solo = setup !== 'facility';
  const id = {
    shop: '525101', sns: '525104', overseas: '525105', saas: '722000',
    dev: solo ? '940926' : '722000',
    creator: solo ? '940306' : '921505',
    freelance: solo ? '940909' : null,
    writer: '940100', teach: '940903',
  }[activity];
  if (id === undefined) return null;
  if (id === null) return { ...NO_CODE[activity], activity };
  return { code: id, ...CODES[id], activity };
}

function activityLabel(id) {
  return ACTIVITIES.find(a => a.id === id)?.label ?? id;
}

export function decideTaxType(a, codes) {
  const taxable = codes.some(c => c.vat === 'taxable');
  const reasons = [];
  const warnings = [];
  if (!taxable) {
    reasons.push('고른 일이 모두 부가세가 없는 면세 업종이라 면세사업자로 등록해요.');
    return { type: 'exempt', reasons, warnings };
  }
  if (codes.some(c => c.vat === 'exempt')) {
    warnings.push('과세 업종과 면세 업종을 같이 하면 과세사업자로 등록하고, 면세 업종은 부업종으로 넣어요.');
  }
  let general = false;
  if (a.revenue === 'ge104') {
    general = true;
    reasons.push('1년 매출이 1억400만원 이상이면 간이과세자가 될 수 없어요.');
  }
  if (a.customer === 'business') {
    general = true;
    reasons.push('회사 거래처는 보통 세금계산서를 달라고 해요. 간이과세자는 매출이 4,800만원 미만이면 세금계산서를 끊을 수 없어요.');
  }
  if (a.purchase === 'big') {
    general = true;
    reasons.push('일반과세자는 시작할 때 산 장비·재고에 붙은 부가세 10%를 돌려받을 수 있어요. 간이과세자는 돌려받지 못해요.');
  }
  if (a.place === 'office') {
    warnings.push('사업장이 국세청이 정한 간이과세 배제지역(일부 상가·시장 등)에 있으면 간이과세자를 고를 수 없어요. 홈택스가 막으면 일반과세자로 해요.');
  }
  if (general) return { type: 'general', reasons, warnings };
  reasons.push('매출이 작을 때는 간이과세자가 부가세를 훨씬 적게 내요. 1년 매출이 4,800만원 미만이면 부가세를 내지 않아요.');
  reasons.push('매출이 1억400만원을 넘으면 다음 해에 국세청이 알아서 일반과세자로 바꿔요.');
  if (a.customer === 'both') {
    warnings.push('회사 거래처가 세금계산서를 달라고 하면, 간이과세자는 매출 4,800만원 미만일 때 끊어 줄 수 없어요. 그런 거래가 많아지면 일반과세자로 바꿔요.');
  }
  return { type: 'simple', reasons, warnings };
}

export const TAX_LABEL = { simple: '간이과세자', general: '일반과세자', exempt: '면세사업자' };

const PLACE = {
  home_own: { kind: '자가', address: '지금 사는 집 주소예요. "주소지 동일" 칸에 체크하면 자동으로 들어가요.', docs: [] },
  home_family: { kind: '타가(무상 사용)', address: '지금 사는 집 주소예요. "주소지 동일" 칸에 체크해요.', docs: ['가족이 집을 사업장으로 쓰게 허락한다는 사용승낙서(또는 무상임대차계약서). 세무서가 집주인 신분증 사본 같은 서류를 더 달라고 할 수 있어요.'] },
  home_rent: { kind: '타가(임대차)', address: '지금 사는 집 주소예요. "주소지 동일" 칸에 체크하고, 집주인 정보와 보증금·월세를 적어요.', docs: ['임대차계약서 사본(사진이나 PDF)'] },
  office: { kind: '타가(임대차)', address: '빌린 사무실·상가 주소와 집주인 정보, 보증금·월세를 적어요.', docs: ['임대차계약서 사본'] },
  shared: { kind: '타가(전대차)', address: '공유오피스나 비상주 사무실 계약서에 적힌 주소예요.', docs: ['전대차계약서 사본(공유오피스와 맺은 계약서)', '건물주가 전대를 허락한다는 동의서. 보통 공유오피스 업체가 줘요.'] },
};

export function areaM2(area) {
  if (!area || typeof area.n !== 'string') return null;
  const n = Number(area.n.replace(/,/g, '').trim());
  if (!Number.isFinite(n) || n <= 0 || n > 100000) return null;
  return Math.round((area.unit === 'py' ? n * PYEONG_M2 : n) * 100) / 100;
}

const AREA_NOTE = {
  home_own: '집 전체가 아니라 일하는 공간(방 하나 등)의 넓이를 적어요. 집 전용면적은 건축물대장(정부24)이나 분양계약서에서 확인할 수 있어요.',
  home_family: '가족에게 받은 사용승낙서(무상임대차계약서)에 적은 면적과 같은 값으로 적어요. 집 전체가 아니라 일하는 공간만 적으면 돼요.',
  home_rent: '집 전체가 아니라 일하는 공간의 넓이를 적고, 임대차 내역의 면적 칸에도 같은 값을 적어요. 집 전체 전용면적은 임대차계약서에 있어요.',
  office: '임대차계약서에 적힌 면적을 그대로 적고, 임대차 내역의 면적 칸에도 같은 값을 적어요.',
  shared: '계약서에 적힌 면적을 그대로 적어요. 비상주 사무실은 보통 3.3㎡(1평)로 적혀 있어요.',
};

function addressStep(a, place) {
  const ad = a.addr;
  if (!ad?.road) return { screen: '사업장 정보', field: '사업장 소재지', value: place.address };
  const unit = [ad.dong && `${String(ad.dong).replace(/동$/, '')}동`, ad.ho && `${String(ad.ho).replace(/호$/, '')}호`].filter(Boolean).join(' ');
  const value = `[${ad.zonecode}] ${ad.road}${ad.building ? ` (${ad.building})` : ''}${unit ? `, ${unit}` : ''}`;
  return { screen: '사업장 정보', field: '사업장 소재지', value, copy: ad.road, note: `${place.address}${unit ? ` 상세주소 칸에는 "${unit}"를 적어요.` : ''}` };
}

function areaStep(a, place) {
  const slot = place.kind.startsWith('자가') ? '자가' : '타가';
  const m2 = areaM2(a.area);
  const value = m2 === null
    ? `${slot} 면적 칸에 사업에 쓰는 공간의 넓이를 ㎡로 적어요.`
    : `${slot} 면적 칸에 ${m2}㎡${a.area.unit === 'py' ? ` (${a.area.n.trim()}평)` : ''}`;
  const conv = m2 !== null && a.area.unit === 'py' ? ' 평은 1평 = 3.3058㎡로 바꿨어요.' : '';
  return { screen: '임대차 내역', field: '사업장 면적', value, copy: m2 === null ? undefined : String(m2), note: (AREA_NOTE[a.place] ?? AREA_NOTE.home_own) + conv };
}

const codeLine = c => `업태 "${c.group}", 종목 "${c.name}"`;

export function hometaxSteps(a, primary, extras, taxType) {
  const place = PLACE[a.place] ?? PLACE.home_own;
  const name = a.name?.trim();
  const addr = addressStep(a, place);
  const area = areaStep(a, place);
  const steps = [
    { screen: '로그인', field: '들어가기', value: '홈택스(hometax.go.kr)나 손택스 앱에 간편인증으로 로그인해요.', note: '위쪽 검색창에 "사업자등록 신청"을 넣으면 "개인 사업자등록 신청" 메뉴가 나와요. 손택스 앱은 "신청/제출 → 사업자등록 신청(개인)"이에요. 메뉴 위치는 자주 바뀌어서 검색이 제일 빨라요.' },
    { screen: '기본 정보', field: '인적사항', value: '이름·주민등록번호는 자동으로 들어가요. 휴대전화와 전자메일만 확인하고 수신 동의를 골라요.' },
    { screen: '사업장 정보', field: '상호', value: name || '정한 이름을 적어요.', copy: name || undefined, note: '나중에 사업자등록 정정으로 바꿀 수 있어요.' },
    { screen: '사업장 정보', field: '종업원 수', value: a.setup === 'facility' ? '실제 직원 수(외주 인력은 빼요)' : '0명' },
    { screen: '사업장 정보', field: '자기자금', value: '처음 들어가는 돈을 대략 적어요. 없으면 0원이어도 돼요. 타인자금은 빌린 돈이 없으면 0원이에요.' },
    { screen: '사업장 정보', field: '공동사업', value: '없음' },
    addr,
    { screen: '사업장 정보', field: '개업일자', value: '실제로 사업을 시작한 날(또는 시작할 날)', note: '시작한 날부터 20일 안에 신청해야 해요. 늦으면 그 사이 매출의 1%가 가산세로 붙어요.' },
  ];
  if ([a.activity, ...(a.extra ?? [])].some(isGoods)) {
    steps.push({ screen: '사업장 정보', field: '사이버몰 정보', value: '내 쇼핑몰이 있으면 이름과 주소를 적어요. 오픈마켓만 쓰면 비워 둬도 돼요.' });
  }
  steps.push(
    { screen: '임대차 내역', field: '사업장 구분', value: place.kind },
    area,
    { screen: '업종', field: '업종', value: primary.code ? `[업종 입력/수정] → [업종코드 검색]에 ${primary.code} → ${codeLine(primary)} → 주업종으로 등록` : `[업종 입력/수정] → ${primary.note}`, copy: primary.code ?? undefined, note: primary.code ? '업태와 종목은 코드를 고르면 홈택스가 자동으로 채워요.' : undefined },
  );
  for (const e of extras) {
    steps.push({ screen: '업종', field: '부업종', value: e.code ? `업종코드 ${e.code}(${codeLine(e)})를 부업종으로 하나 더 추가` : `${e.name}: ${e.note}`, copy: e.code ?? undefined });
  }
  steps.push(
    { screen: '사업자 유형', field: '과세 유형', value: TAX_LABEL[taxType], note: taxType === 'exempt' ? '면세 업종만 고르면 면세사업자로 잡혀요.' : undefined },
    { screen: '서류·제출', field: '제출', value: place.docs.length ? '아래 서류를 첨부하고 [제출서류 확인하기] → 신청서 제출' : '첨부 없이 [제출서류 확인하기] → 신청서 제출', note: '제출한 뒤 "민원처리상태 조회"에서 접수됐는지 확인해요.' },
  );
  return { steps, documents: place.docs };
}

function deadlines(taxType, now) {
  const y = now.getFullYear();
  const half = now.getMonth() < 6;
  const out = [];
  if (taxType === 'general') {
    out.push({ title: '부가세 신고', when: half ? `${y}년 7월 25일` : `${y + 1}년 1월 25일`, detail: '일반과세자는 1년에 두 번(1월 25일, 7월 25일) 신고해요. 4월·10월에는 국세청이 보내는 고지서대로 미리 내요.' });
  } else if (taxType === 'simple') {
    out.push({ title: '부가세 신고', when: `${y + 1}년 1월 25일`, detail: '간이과세자는 1년에 한 번 신고해요. 매출이 4,800만원 미만이면 낼 세금은 없지만 신고는 해요.' });
  } else {
    out.push({ title: '사업장현황신고', when: `${y + 1}년 2월 10일`, detail: '면세사업자는 부가세 대신 1년 매출을 신고해요.' });
  }
  out.push({ title: '종합소득세 신고', when: `${y + 1}년 5월 1일 ~ 31일`, detail: '1년 동안 번 돈에서 경비를 빼고 소득세를 내요.' });
  return out;
}

export function buildPlan(a, now = new Date()) {
  const primary = codeFor(a.activity, a.setup, a.custom);
  if (!primary) throw new Error('activity');
  const extras = [];
  const seen = new Set([primary.code ?? primary.activity]);
  for (const id of a.extra ?? []) {
    const c = codeFor(id, a.setup);
    const key = c?.code ?? c?.activity;
    if (c && !seen.has(key)) { seen.add(key); extras.push(c); }
  }
  const codes = [primary, ...extras];
  const tax = decideTaxType(a, codes);
  const { steps, documents } = hometaxSteps(a, primary, extras, tax.type);
  const next = [];
  const all = [a.activity, ...(a.extra ?? [])];
  next.push({ title: '사업자등록증 받기', when: '신청하고 보통 2영업일', detail: '홈택스 "사업자등록 민원처리상태 조회"에서 진행 상황을 볼 수 있어요. 나오면 홈택스에서 바로 출력해요.' });
  if (all.some(isGoods)) {
    next.push({ title: '통신판매업 신고', when: '사업자등록증이 나온 뒤', detail: '정부24에서 "통신판매업 신고"를 검색해 신청해요. 파는 오픈마켓 판매자센터에서 "구매안전서비스 이용확인증"을 받아 첨부해요. 등록면허세는 사는 곳에 따라 12,000원~40,500원이고 처리에 3일쯤 걸려요. 간이과세자는 신고를 면제하는 고시가 있지만, 오픈마켓이 신고번호를 요구하는 경우가 많아요.' });
  }
  next.push({ title: '사업용 카드 등록', when: '선택', detail: '홈택스에 사업에 쓸 카드를 등록해 두면 경비 내역이 자동으로 모여서 세금 신고 때 편해요.' });
  next.push(...deadlines(tax.type, now));
  const notes = [];
  if (a.employed === 'yes') {
    notes.push('회사 취업규칙에 겸업을 막거나 신고하게 하는 조항이 있는지 먼저 확인해요.');
    notes.push('5월 종합소득세 신고 때 월급(근로소득)과 사업소득을 합쳐서 신고해요. 회사 연말정산으로 끝나지 않아요.');
    notes.push('월급 말고 다른 소득(사업에서 경비를 뺀 소득 등)이 1년에 2,000만원을 넘으면 건강보험료가 따로 더 나와요.');
  }
  if (all.some(isGoods) && a.place?.startsWith('home')) {
    notes.push('온라인 판매자는 사업장 주소가 판매 페이지에 공개돼요. 집 주소를 숨기고 싶으면 비상주 사무실을 사업장으로 써요.');
  }
  if (tax.type === 'exempt') {
    notes.push('면세 업종은 사업자등록 없이 일하고 3.3%를 떼고 받은 뒤, 5월에 종합소득세 신고만 해도 돼요. 거래처가 사업자등록증을 달라고 할 때 등록하면 돼요.');
    if (a.customer !== 'consumer') notes.push('거래처가 꼭 세금계산서를 달라고 하면 면세사업자는 끊어 줄 수 없어요. 그때는 과세 업종 코드로 바꿔야 해요.');
  }
  if (a.activity === 'teach' && a.setup === 'facility') {
    notes.push('강의실을 두고 학원처럼 운영하면 교육청 학원 등록이 먼저 필요할 수 있어요. 이 안내는 개인 강사 기준이에요.');
  }
  return { primary, extras, tax, steps, documents, next, notes, labels: { activity: activityLabel(a.activity) } };
}

export function planToText(plan) {
  const lines = [];
  lines.push(`[업종] ${plan.primary.code ?? '-'} ${plan.primary.name}${plan.primary.group ? ` · 업태 ${plan.primary.group}` : ''} (주업종)`);
  for (const e of plan.extras) lines.push(`[부업종] ${e.code ?? '-'} ${e.name}${e.group ? ` · 업태 ${e.group}` : ''}`);
  lines.push(`[과세 유형] ${TAX_LABEL[plan.tax.type]}`);
  lines.push('');
  lines.push('[홈택스 입력값]');
  let screen;
  plan.steps.forEach((s, i) => {
    if (s.screen !== screen) { screen = s.screen; lines.push(`- ${screen}`); }
    lines.push(`${i + 1}. ${s.field}: ${s.value}`);
  });
  if (plan.documents.length) {
    lines.push('');
    lines.push('[첨부 서류]');
    plan.documents.forEach(d => lines.push(`- ${d}`));
  }
  lines.push('');
  lines.push('[다음 할 일]');
  plan.next.forEach(n => lines.push(`- ${n.title} (${n.when}): ${n.detail}`));
  if (plan.notes.length) {
    lines.push('');
    lines.push('[챙길 것]');
    plan.notes.forEach(n => lines.push(`- ${n}`));
  }
  return lines.join('\n');
}
