import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keyFromBuildingCode, parseKey, pickUnit, pickBuilding, lookupArea, unitName, toPyeong } from '../site/area.js';

const code = '1168010100100120003012345';

test('building code from the postcode service becomes a register key', () => {
  assert.equal(keyFromBuildingCode(code), '1168010100-0-12-3');
  assert.deepEqual(parseKey('1168010100-0-12-3'), { sigunguCd: '11680', bjdongCd: '10100', platGbCd: '0', bun: '0012', ji: '0003' });
  assert.equal(keyFromBuildingCode('1168010100212340000012345'), '1168010100-1-1234-0');
  assert.equal(keyFromBuildingCode(''), null);
  assert.equal(parseKey('x'), null);
});

test('unit names compare without 동, 호, 제 or leading zeros', () => {
  assert.equal(unitName('제304호'), '304');
  assert.equal(unitName(' 101동 '), '101');
  assert.equal(unitName('B01'), 'B01');
  assert.equal(unitName('0304'), '304');
});

const rows = [
  { dongNm: '101동', hoNm: '304호', exposPubuseGbCd: '1', area: '59.84' },
  { dongNm: '101동', hoNm: '304호', exposPubuseGbCd: '2', area: '20.1' },
  { dongNm: '102동', hoNm: '304호', exposPubuseGbCd: '1', area: '84.97' },
  { dongNm: '', hoNm: '201호', exposPubuseGbCd: '1', area: 18.2 },
  { dongNm: '', hoNm: '201호', exposPubuseGbCd: '1', area: 3.1 },
];

test('picks the exclusive area of one unit', () => {
  assert.deepEqual(pickUnit(rows, '101', '304'), { kind: 'unit', dong: '101동', ho: '304호', m2: 59.84, pyeong: 18.1 });
  assert.deepEqual(pickUnit(rows, '', '304'), { kind: 'pickDong', dongs: ['101동', '102동'] });
  assert.equal(pickUnit(rows, '', '201').m2, 21.3);
  assert.deepEqual(pickUnit(rows, '', '999'), { kind: 'none' });
  assert.deepEqual(pickUnit({ dongNm: '', hoNm: '5', exposPubuseGbCd: 1, area: '10' }, '', '5호').m2, 10);
});

test('house without a unit number uses the whole floor area', () => {
  assert.deepEqual(pickBuilding({ bldNm: '', dongNm: '', mainPurpsCdNm: '단독주택', totArea: '99.17' }), { kind: 'building', buildings: [{ name: '', purpose: '단독주택', m2: 99.17, pyeong: 30 }] });
  assert.deepEqual(pickBuilding([]), { kind: 'none' });
  assert.equal(toPyeong(3.31), 1);
});

test('lookup calls the register directly with the key, or the proxy', async () => {
  const seen = [];
  const fetchFn = async u => { seen.push(String(u)); return { ok: true, json: async () => ({ response: { header: { resultCode: '00' }, body: { items: { item: rows } } } }) }; };
  const r = await lookupArea({ key: '1168010100-0-12-3', dong: '101', ho: '304' }, { serviceKey: 'K', fetchFn });
  assert.equal(r.m2, 59.84);
  assert.match(seen[0], /getBrExposPubuseAreaInfo\?serviceKey=K&_type=json/);
  assert.match(seen[0], /sigunguCd=11680&bjdongCd=10100&platGbCd=0&bun=0012&ji=0003&hoNm=304/);
  seen.length = 0;
  const p = await lookupArea({ key: '1168010100-0-12-3', ho: '304' }, { proxy: 'https://x.workers.dev', fetchFn: async u => { seen.push(String(u)); return { ok: true, json: async () => ({ kind: 'unit', m2: 1 }) }; } });
  assert.equal(p.m2, 1);
  assert.equal(seen[0], 'https://x.workers.dev/area?key=1168010100-0-12-3&ho=304');
  assert.deepEqual(await lookupArea({ key: 'bad' }, { serviceKey: 'K', fetchFn }), { kind: 'none' });
});
