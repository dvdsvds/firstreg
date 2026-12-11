import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, codeFor, planToText } from '../site/rules.js';
import { QUESTIONS, CODES, ACTIVITIES } from '../site/data.js';

const base = { customer: 'consumer', revenue: 'lt48', purchase: 'small', place: 'home_own', employed: 'no' };
const dec = new Date(2026, 11, 12);
const mar = new Date(2027, 2, 3);

test('쿠팡 위탁판매 직장인: 525101, 간이과세, 통신판매업 신고', () => {
  const p = buildPlan({ ...base, activity: 'shop', employed: 'yes', name: '빈틈' }, dec);
  assert.equal(p.primary.code, '525101');
  assert.equal(p.tax.type, 'simple');
  assert.ok(p.steps.some(s => s.field === '상호' && s.value === '빈틈'));
  assert.ok(p.next.some(n => n.title === '통신판매업 신고'));
  assert.ok(p.notes.some(n => n.includes('취업규칙')));
  assert.ok(p.notes.some(n => n.includes('2,000만원')));
  assert.ok(p.notes.some(n => n.includes('비상주')));
  assert.equal(p.next.find(n => n.title === '부가세 신고').when, '2027년 1월 25일');
});

test('매출 1억400만원 이상이면 일반과세', () => {
  assert.equal(buildPlan({ ...base, activity: 'shop', revenue: 'ge104' }, dec).tax.type, 'general');
});

test('회사 거래처면 일반과세', () => {
  const p = buildPlan({ ...base, activity: 'saas', customer: 'business' }, dec);
  assert.equal(p.primary.code, '722000');
  assert.equal(p.tax.type, 'general');
});

test('처음에 크게 사면 일반과세', () => {
  assert.equal(buildPlan({ ...base, activity: 'shop', purchase: 'big' }, dec).tax.type, 'general');
});

test('혼자 개발 외주는 940926 면세, 사업장현황신고', () => {
  const p = buildPlan({ ...base, activity: 'dev', setup: 'solo', customer: 'business' }, dec);
  assert.equal(p.primary.code, '940926');
  assert.equal(p.tax.type, 'exempt');
  assert.ok(p.next.some(n => n.title === '사업장현황신고' && n.when === '2027년 2월 10일'));
  assert.ok(p.notes.some(n => n.includes('3.3%')));
  assert.ok(p.notes.some(n => n.includes('세금계산서')));
});

test('사람·작업실을 두면 과세 코드', () => {
  assert.equal(codeFor('dev', 'facility').code, '722000');
  assert.equal(codeFor('creator', 'facility').code, '921505');
  assert.equal(codeFor('creator', 'solo').code, '940306');
  assert.equal(codeFor('freelance', 'facility').code, null);
});

test('과세+면세 같이 하면 과세사업자, 부업종 추가', () => {
  const p = buildPlan({ ...base, activity: 'shop', extra: ['creator'], setup: 'solo' }, dec);
  assert.equal(p.tax.type, 'simple');
  assert.deepEqual(p.extras.map(e => e.code), ['940306']);
  assert.ok(p.steps.some(s => s.field === '부업종' && s.value.includes('940306')));
  assert.ok(p.tax.warnings.some(w => w.includes('부업종')));
});

test('같은 코드는 부업종에 다시 넣지 않음', () => {
  const p = buildPlan({ ...base, activity: 'saas', extra: ['dev', 'saas'], setup: 'facility' }, dec);
  assert.equal(p.extras.length, 0);
});

test('일반과세 상반기 등록이면 7월 25일', () => {
  const p = buildPlan({ ...base, activity: 'shop', revenue: 'ge104' }, mar);
  assert.equal(p.next.find(n => n.title === '부가세 신고').when, '2027년 7월 25일');
  assert.equal(p.next.find(n => n.title === '종합소득세 신고').when, '2028년 5월 1일 ~ 31일');
});

test('사업장별 첨부 서류', () => {
  assert.deepEqual(buildPlan({ ...base, activity: 'shop' }, dec).documents, []);
  assert.ok(buildPlan({ ...base, activity: 'shop', place: 'home_rent' }, dec).documents[0].includes('임대차계약서'));
  assert.equal(buildPlan({ ...base, activity: 'shop', place: 'shared' }, dec).documents.length, 2);
  assert.ok(buildPlan({ ...base, activity: 'shop', place: 'home_family' }, dec).documents[0].includes('사용승낙서'));
});

test('사무실이면 간이과세 배제지역 경고', () => {
  assert.ok(buildPlan({ ...base, activity: 'shop', place: 'office' }, dec).tax.warnings.some(w => w.includes('배제지역')));
});

test('둘 다 거래면 간이지만 세금계산서 경고', () => {
  const p = buildPlan({ ...base, activity: 'shop', customer: 'both' }, dec);
  assert.equal(p.tax.type, 'simple');
  assert.ok(p.tax.warnings.some(w => w.includes('세금계산서')));
});

test('모든 활동이 코드로 이어짐', () => {
  for (const a of ACTIVITIES) {
    for (const setup of ['solo', 'facility']) {
      const c = codeFor(a.id, setup);
      assert.ok(c, a.id);
      if (c.code) assert.ok(CODES[c.code], c.code);
    }
  }
});

test('잘못된 활동은 에러', () => {
  assert.throws(() => buildPlan({ ...base, activity: 'nope' }));
});

test('setup 질문은 서비스 업종일 때만', () => {
  const q = QUESTIONS.find(x => x.id === 'setup');
  assert.equal(q.when({ activity: 'shop' }), false);
  assert.equal(q.when({ activity: 'shop', extra: ['dev'] }), true);
});

test('텍스트 요약에 핵심 값이 들어감', () => {
  const t = planToText(buildPlan({ ...base, activity: 'shop' }, dec));
  assert.ok(t.includes('525101 전자상거래 소매업'));
  assert.ok(t.includes('[과세 유형] 간이과세자'));
});
