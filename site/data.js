export const CHECKED_AT = '2026-12-12';

export const CODES = {
  '525101': { name: '전자상거래 소매업', group: '도매 및 소매업', vat: 'taxable', note: '스마트스토어·쿠팡 같은 오픈마켓 판매자와 내 쇼핑몰이 여기에 들어가요. SNS 판매는 525104예요.' },
  '525104': { name: 'SNS마켓', group: '도매 및 소매업', vat: 'taxable', note: '블로그·카페·인스타그램 같은 SNS로 물건을 팔 때 골라요.' },
  '525105': { name: '해외직구대행업', group: '도매 및 소매업', vat: 'taxable', note: '해외 상품을 대신 사 주고 수수료를 받는 구매대행이에요.' },
  '722000': { name: '응용 소프트웨어 개발 및 공급업', group: '정보통신업', vat: 'taxable', note: '앱·웹서비스·프로그램을 만들어 팔거나, 사무실·직원을 두고 개발 외주를 받을 때 골라요.' },
  '940926': { name: '소프트웨어 프리랜서', group: '협회 및 단체, 수리 및 기타 개인서비스업', vat: 'exempt', note: '직원·사무실 없이 혼자 개발 일을 받는 경우예요. 부가세가 없는 면세 업종이에요.' },
  '921505': { name: '미디어콘텐츠창작업', group: '정보통신업', vat: 'taxable', note: '직원·편집자를 두거나 스튜디오·전문 장비를 갖추고 영상을 만드는 경우예요.' },
  '940306': { name: '1인 미디어 콘텐츠창작자', group: '협회 및 단체, 수리 및 기타 개인서비스업', vat: 'exempt', note: '혼자 개인 장비로 영상·글을 만드는 크리에이터예요. 면세 업종이에요.' },
  '940909': { name: '기타자영업', group: '협회 및 단체, 수리 및 기타 개인서비스업', vat: 'exempt', note: '디자인·번역·영상편집처럼 혼자 받는 외주 중 따로 정해진 코드가 없는 일이에요. 면세 업종이에요.' },
  '940100': { name: '저술가', group: '협회 및 단체, 수리 및 기타 개인서비스업', vat: 'exempt', note: '글을 써서 원고료·인세를 받는 경우예요. 면세 업종이에요.' },
  '940903': { name: '학원강사·강사·과외교습자', group: '협회 및 단체, 수리 및 기타 개인서비스업', vat: 'exempt', note: '강의·과외로 돈을 받는 경우예요. 면세 업종이에요.' },
};

export const ACTIVITIES = [
  { id: 'shop', label: '오픈마켓이나 내 쇼핑몰에서 물건 팔기', hint: '스마트스토어, 쿠팡, 자사몰, 위탁판매', goods: true },
  { id: 'sns', label: 'SNS에서 물건 팔기', hint: '인스타그램, 블로그, 카페 공구', goods: true },
  { id: 'overseas', label: '해외 상품 구매대행', hint: '해외 직구를 대신 해 주고 수수료 받기', goods: true },
  { id: 'saas', label: '내가 만든 앱·웹서비스 팔기', hint: '구독, 유료 앱, 프로그램 판매' },
  { id: 'dev', label: '개발 외주 받기', hint: '회사나 개인에게 개발 일을 받아서 하기', service: true },
  { id: 'creator', label: '유튜브·블로그 수익', hint: '광고 수익, 후원, 협찬', service: true },
  { id: 'freelance', label: '디자인·번역·영상편집 외주', hint: '혼자 받는 일', service: true },
  { id: 'writer', label: '글쓰기', hint: '원고료, 인세', service: true },
  { id: 'teach', label: '강의·과외', hint: '온라인 강의, 과외, 출강', service: true },
  { id: 'other', label: '여기에 없어요', hint: '전체 업종코드 1,542개에서 이름이나 코드로 찾아 골라요' },
];

export const QUESTIONS = [
  { id: 'activity', title: '어떤 일로 돈을 벌 건가요?', help: '가장 큰 수입이 될 일 하나를 골라요. 다른 일도 하면 다음 질문에서 더해요.', options: ACTIVITIES.map(a => ({ value: a.id, label: a.label, hint: a.hint })) },
  { id: 'extra', title: '같이 하는 일이 더 있나요?', help: '여러 개 고를 수 있어요. 없으면 그냥 다음으로 넘어가요.', multi: true, optional: true, options: ACTIVITIES.filter(a => a.id !== 'other').map(a => ({ value: a.id, label: a.label, hint: a.hint })) },
  { id: 'custom', title: '업종코드를 찾아 골라요', help: '하는 일을 한두 단어로 적거나 6자리 코드를 넣어요. 예: 카페, 인테리어, 940909', when: a => a.activity === 'other', codeSearch: true },
  { id: 'setup', title: '일을 어떻게 하나요?', help: '부가세를 내는 업종인지 정하는 기준이에요.', when: a => [a.activity, ...(a.extra || [])].some(isService), options: [
    { value: 'solo', label: '혼자, 개인 장비로만 해요', hint: '직원·외주 인력·따로 빌린 작업실이 없어요' },
    { value: 'facility', label: '사람이나 작업 공간을 따로 둬요', hint: '직원, 외주 인력, 사무실, 스튜디오, 전문 장비' },
  ] },
  { id: 'customer', title: '주로 누구에게 받나요?', help: '세금계산서를 끊어야 하는지 보는 질문이에요.', options: [
    { value: 'consumer', label: '일반 개인 손님', hint: '쇼핑몰 구매자, 구독자, 수강생' },
    { value: 'business', label: '회사', hint: '거래처가 세금계산서를 달라고 해요' },
    { value: 'both', label: '둘 다', hint: '' },
  ] },
  { id: 'revenue', title: '1년 매출을 얼마로 예상하나요?', help: '대충이면 돼요. 과세 유형을 고르는 기준이에요.', options: [
    { value: 'lt48', label: '4,800만원 미만', hint: '한 달 400만원 미만' },
    { value: 'lt104', label: '4,800만원 ~ 1억400만원 미만', hint: '' },
    { value: 'ge104', label: '1억400만원 이상', hint: '' },
    { value: 'unknown', label: '아직 모르겠어요', hint: '' },
  ] },
  { id: 'purchase', title: '처음에 크게 사는 게 있나요?', help: '장비, 재고, 인테리어처럼 시작할 때 드는 돈이에요.', options: [
    { value: 'big', label: '네, 500만원 넘게 써요', hint: '' },
    { value: 'small', label: '아니요, 거의 없어요', hint: '' },
  ] },
  { id: 'place', title: '사업장은 어디로 하나요?', help: '주소지와 첨부할 서류가 여기서 정해져요.', options: [
    { value: 'home_own', label: '집, 내 명의', hint: '' },
    { value: 'home_family', label: '집, 가족 명의', hint: '부모님 집 등, 돈은 안 내요' },
    { value: 'home_rent', label: '집, 전세·월세', hint: '' },
    { value: 'office', label: '따로 빌린 사무실·상가', hint: '' },
    { value: 'shared', label: '공유오피스·비상주 사무실', hint: '' },
  ] },
  { id: 'area', title: '사업장 주소와 면적을 알려 주세요', help: a => ({
    office: '주소를 찾으면 우편번호와 도로명주소를 결과에 넣어 드려요. 면적은 임대차계약서에 적힌 값을 그대로 적어요.',
    shared: '주소를 찾으면 우편번호와 도로명주소를 결과에 넣어 드려요. 면적은 계약서에 적힌 값을 적어요. 비상주 사무실은 보통 1평(3.3㎡)이에요.',
  }[a.place] ?? '주소를 찾으면 우편번호와 도로명주소를 결과에 넣어 드려요. 면적은 집 전체가 아니라 일하는 방처럼 사업에 쓰는 공간만 적어도 돼요. 모르면 비워 두세요.'), area: true, optional: true },
  { id: 'employed', title: '지금 회사에 다니나요?', help: '직장인 부업이면 따로 챙길 게 있어요.', options: [
    { value: 'yes', label: '네, 다니면서 부업으로 해요', hint: '' },
    { value: 'no', label: '아니요', hint: '' },
  ] },
  { id: 'name', title: '상호를 정했나요?', help: '사업자등록증에 들어가는 이름이에요. 나중에 바꿀 수 있어요. 비워 둬도 돼요.', text: true, optional: true },
];

export function isService(id) {
  return ACTIVITIES.find(a => a.id === id)?.service === true;
}

export function isGoods(id) {
  return ACTIVITIES.find(a => a.id === id)?.goods === true;
}

export const SOURCES = [
  { label: '업종코드 525101 설명(업종코드 조회 사이트)', url: 'https://upjong.co.kr/business-code/upjong-525101/' },
  { label: '간이과세 기준 1억400만원(국세청 보도자료)', url: 'https://nts.go.kr/nts/na/ntt/selectNttInfo.do?nttSn=1350285' },
  { label: '사업자등록 신청 기한과 서류(찾기쉬운 생활법령)', url: 'https://www.easylaw.go.kr/CSA/template/hwp/csm/632/3-1-1-17/parsed/content.view.html' },
  { label: '전체 업종코드: 2025년 귀속 경비율 고시(국세청 고시 제2026-14호)', url: 'https://nts.go.kr/nts/na/ntt/selectNttInfo.do?nttSn=1350024' },
  { label: '홈택스 개인 사업자등록 신청 화면 순서(sugar 도움말)', url: 'https://docs.channel.io/sugar/ko/articles/%EA%B0%9C%EC%9D%B8%EC%82%AC%EC%97%85%EC%9E%90-%EC%8B%A0%EC%B2%AD-%EA%B0%9C%EC%84%A4-%EB%B0%A9%EB%B2%95-b13a14e9' },
  { label: '집을 사업장으로 쓸 때 면적 적는 법(세무사 답변)', url: 'https://findsemusa.com/service/consult/consultView.do?qidx=36346' },
  { label: '통신판매업 신고(정부24)', url: 'https://plus.gov.kr' },
];
