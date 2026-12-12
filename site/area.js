export const PYEONG_M2 = 400 / 121;
export const BLD_BASE = 'https://apis.data.go.kr/1613000/BldRgstHubService';
export const POSTCODE_SRC = 'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';

export const round2 = n => Math.round(n * 100) / 100;
export const toPyeong = m2 => round2(m2 / PYEONG_M2);
export const unitName = s => String(s ?? '').replace(/\s/g, '').replace(/^제/, '').replace(/(동|호|층)$/, '').replace(/^0+(?=\d)/, '').toUpperCase();
const list = x => (Array.isArray(x) ? x : x ? [x] : []);

export function keyFromBuildingCode(code) {
  const c = String(code ?? '');
  if (!/^\d{25}$/.test(c)) return null;
  return `${c.slice(0, 10)}-${c[10] === '2' ? '1' : '0'}-${Number(c.slice(11, 15))}-${Number(c.slice(15, 19))}`;
}

export function keyFromJibun(bcode, jibun) {
  const b = String(bcode ?? '');
  const m = /(산\s*)?(\d{1,4})(?:-(\d{1,4}))?\s*$/.exec(String(jibun ?? '').trim());
  if (!/^\d{10}$/.test(b) || !m) return null;
  return `${b}-${m[1] ? '1' : '0'}-${Number(m[2])}-${Number(m[3] ?? 0)}`;
}

export const addrKeys = d => [...new Set([keyFromBuildingCode(d?.buildingCode), keyFromJibun(d?.bcode, d?.jibunAddress), keyFromJibun(d?.bcode, d?.autoJibunAddress)].filter(Boolean))];

export function parseKey(key) {
  const m = /^(\d{5})(\d{5})-([01])-(\d{1,4})-(\d{1,4})$/.exec(key ?? '');
  if (!m) return null;
  return { sigunguCd: m[1], bjdongCd: m[2], platGbCd: m[3], bun: m[4].padStart(4, '0'), ji: m[5].padStart(4, '0') };
}

export function bldUrl(base, op, params, serviceKey) {
  const u = new URL(`${base}/${op}`);
  if (serviceKey) u.searchParams.set('serviceKey', serviceKey);
  u.searchParams.set('_type', 'json');
  u.searchParams.set('numOfRows', '300');
  u.searchParams.set('pageNo', '1');
  for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
  return u;
}

export function bldItems(json) {
  const body = json?.response?.body;
  if (!body) throw new Error(json?.response?.header?.resultMsg || '건축물대장 조회 실패');
  return list(body.items?.item);
}

export function pickUnit(items, dong, ho) {
  const d = unitName(dong);
  const h = unitName(ho);
  const rows = list(items).filter(r => String(r.exposPubuseGbCd) === '1' && unitName(r.hoNm) === h && (!d || unitName(r.dongNm) === d));
  if (!rows.length) return { kind: 'none' };
  const byDong = new Map();
  for (const r of rows) {
    const k = String(r.dongNm ?? '').trim();
    byDong.set(k, (byDong.get(k) ?? 0) + Number(r.area || 0));
  }
  if (byDong.size > 1) return { kind: 'pickDong', dongs: [...byDong.keys()] };
  const [[dongNm, m2]] = byDong;
  return { kind: 'unit', dong: dongNm, ho: String(rows[0].hoNm).trim(), m2: round2(m2), pyeong: toPyeong(m2) };
}

export function pickBuilding(items) {
  const rows = list(items).filter(r => Number(r.totArea) > 0);
  if (!rows.length) return { kind: 'none' };
  return { kind: 'building', buildings: rows.slice(0, 5).map(r => ({ name: String(r.bldNm || r.dongNm || '').trim(), purpose: r.mainPurpsCdNm || '', m2: round2(Number(r.totArea)), pyeong: toPyeong(Number(r.totArea)) })) };
}

async function bldCall(fetchFn, op, params, serviceKey, log) {
  const res = await fetchFn(bldUrl(BLD_BASE, op, params, serviceKey));
  const json = await res.json();
  const h = json?.response?.header ?? {};
  log.push(`${op} ${Object.values(params).join('/')} → ${h.resultCode ?? '?'} ${h.resultMsg ?? ''} ${json?.response?.body?.totalCount ?? '-'}건`);
  return bldItems(json);
}

export async function lookupArea({ key, keys, dong, ho }, { proxy, serviceKey, fetchFn = fetch }) {
  const all = [...new Set([...(keys ?? []), key].filter(k => parseKey(k)))];
  if (!all.length) return { kind: 'none' };
  const d = String(dong ?? '').trim().slice(0, 12);
  const h = String(ho ?? '').trim().slice(0, 12);
  if (proxy) {
    const u = new URL('area', proxy.endsWith('/') ? proxy : `${proxy}/`);
    u.searchParams.set('key', all[0]);
    if (d) u.searchParams.set('dong', d);
    if (h) u.searchParams.set('ho', h);
    const res = await fetchFn(u);
    if (!res.ok) throw new Error('조회 실패');
    return res.json();
  }
  const log = [];
  for (const one of all) {
    const k = parseKey(one);
    if (h) {
      const bare = unitName(h);
      for (const hoNm of [...new Set([h, bare, `${bare}호`])]) {
        const r = pickUnit(await bldCall(fetchFn, 'getBrExposPubuseAreaInfo', { ...k, hoNm }, serviceKey, log), d, h);
        if (r.kind !== 'none') return r;
      }
    } else {
      const r = pickBuilding(await bldCall(fetchFn, 'getBrTitleInfo', k, serviceKey, log));
      if (r.kind !== 'none') return r;
    }
  }
  return { kind: 'none', log };
}
