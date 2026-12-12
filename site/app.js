import { QUESTIONS, SOURCES, CHECKED_AT } from './data.js?v=__V__';
import { buildPlan, planToText, TAX_LABEL, areaM2 } from './rules.js?v=__V__';
import { addrKeys, lookupArea, POSTCODE_SRC } from './area.js?v=__V__';
import { AREA } from './config.js?v=__V__';
const DEBUG = new URLSearchParams(location.search).has('debug');

const $ = id => document.getElementById(id);
let answers = {};
let order = [];
let pos = 0;
let advance;
let autoAt = 0;
const KEYS = ['가', '나', '다', '라', '마', '바', '사', '아', '자', '차'];

function visible() {
  return QUESTIONS.filter(q => !q.when || q.when(answers));
}

function optionsFor(q) {
  if (q.id === 'extra') return q.options.filter(o => o.value !== answers.activity);
  return q.options;
}

function render() {
  clearTimeout(advance);
  order = visible();
  const q = order[pos];
  $('count').textContent = `${String(pos + 1).padStart(2, '0')} / ${String(order.length).padStart(2, '0')}`;
  $('ticks').replaceChildren(...order.map((_, i) => {
    const t = document.createElement('i');
    if (i < pos) t.className = 'on';
    else if (i === pos) t.className = 'now';
    return t;
  }));
  $('qtitle').textContent = q.title;
  $('qhelp').textContent = (typeof q.help === 'function' ? q.help(answers) : q.help) ?? '';
  $('err').textContent = '';
  $('back').disabled = pos === 0;
  $('next').textContent = pos === order.length - 1 ? '결과 보기' : '다음';
  const body = $('qbody');
  body.replaceChildren();
  if (q.area) {
    renderArea(body, answers.area);
    return;
  }
  if (q.codeSearch) {
    renderCodeSearch(body, answers.custom);
    return;
  }
  if (q.text) {
    const input = document.createElement('input');
    input.type = 'text';
    input.id = 'textAnswer';
    input.maxLength = 40;
    input.autocomplete = 'off';
    input.placeholder = '예: 빈틈';
    input.value = answers[q.id] ?? '';
    input.setAttribute('aria-label', q.title);
    body.append(input);
    input.focus();
    return;
  }
  const type = q.multi ? 'checkbox' : 'radio';
  optionsFor(q).forEach((o, i) => {
    const label = document.createElement('label');
    label.className = q.multi ? 'opt multi' : 'opt';
    const key = document.createElement('span');
    key.className = 'key';
    key.setAttribute('aria-hidden', 'true');
    const input = document.createElement('input');
    input.type = type;
    input.name = q.id;
    input.value = o.value;
    input.checked = q.multi ? (answers[q.id] ?? []).includes(o.value) : answers[q.id] === o.value;
    const text = document.createElement('span');
    text.className = 'opt-text';
    const main = document.createElement('span');
    main.className = 'opt-label';
    main.textContent = o.label;
    text.append(main);
    if (o.hint) {
      const hint = document.createElement('span');
      hint.className = 'opt-hint';
      hint.textContent = o.hint;
      text.append(hint);
    }
    key.textContent = q.multi ? (input.checked ? '✓' : '') : KEYS[i] ?? '';
    if (q.multi) input.onchange = () => { key.textContent = input.checked ? '✓' : ''; };
    else label.addEventListener('click', e => {
      if (e.detail === 0) return;
      clearTimeout(advance);
      advance = setTimeout(() => { if (input.checked) { autoAt = Date.now(); $('qform').requestSubmit(); } }, 180);
    });
    label.append(input, key, text);
    body.append(label);
  });
  body.querySelector('input')?.focus({ preventScroll: true });
}

let postcodeLoad;
function loadPostcode() {
  postcodeLoad ??= new Promise((ok, fail) => {
    const sc = document.createElement('script');
    sc.src = POSTCODE_SRC;
    sc.onload = () => ok(window.daum);
    sc.onerror = () => { postcodeLoad = undefined; fail(new Error('load')); };
    document.head.append(sc);
  });
  return postcodeLoad;
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function renderAddr(body) {
  const box = el('div', 'addr');
  const head = el('div', 'addr-head');
  const find = el('button', 'btn line', answers.addr ? '주소 다시 찾기' : '주소 검색 (우편번호)');
  find.type = 'button';
  const picked = el('p', 'addr-picked');
  const showPicked = () => {
    const a = answers.addr;
    picked.textContent = a ? `[${a.zonecode}] ${a.road}${a.building ? ` (${a.building})` : ''}` : '';
    picked.hidden = !a;
  };
  head.append(find);
  const embed = el('div', 'addr-embed');
  embed.hidden = true;
  const detail = el('div', 'addr-detail');
  const field = (id, label, ph) => {
    const l = el('label', 'mini');
    const t = el('span', '', label);
    const i = document.createElement('input');
    i.type = 'text';
    i.id = id;
    i.maxLength = 10;
    i.autocomplete = 'off';
    i.placeholder = ph;
    i.value = answers.addr?.[id === 'addrDong' ? 'dong' : 'ho'] ?? '';
    i.oninput = () => { if (answers.addr) answers.addr[id === 'addrDong' ? 'dong' : 'ho'] = i.value.trim(); };
    l.append(t, i);
    return l;
  };
  detail.append(field('addrDong', '동', '예: 101'), field('addrHo', '호', '예: 304'));
  const can = Boolean(AREA.serviceKey || AREA.proxy);
  const look = el('button', 'btn ink', '이 호실 면적 찾기');
  look.type = 'button';
  const msg = el('p', 'addr-msg');
  msg.setAttribute('aria-live', 'polite');
  const sync = () => {
    showPicked();
    detail.hidden = !answers.addr;
    look.hidden = !can || !answers.addr?.key;
  };
  find.onclick = async () => {
    msg.textContent = '';
    try {
      const daum = await loadPostcode();
      embed.hidden = false;
      embed.replaceChildren();
      new daum.Postcode({
        width: '100%',
        height: '100%',
        oncomplete: d => {
          const keep = answers.addr ?? {};
          answers.addr = { zonecode: d.zonecode, road: d.roadAddress || d.autoRoadAddress || d.jibunAddress, building: d.buildingName || '', keys: addrKeys(d), jibun: DEBUG ? d.jibunAddress || d.autoJibunAddress : '', dong: keep.dong ?? '', ho: keep.ho ?? '' };
          embed.hidden = true;
          find.textContent = '주소 다시 찾기';
          sync();
          $('addrHo').focus();
        },
      }).embed(embed);
    } catch {
      msg.textContent = '주소 검색을 불러오지 못했어요. 면적은 아래에 직접 적어 주세요.';
    }
  };
  look.onclick = async () => {
    const a = answers.addr;
    msg.textContent = '건축물대장에서 찾는 중이에요...';
    try {
      const r = await lookupArea({ keys: a.keys, dong: a.dong, ho: a.ho }, AREA);
      if (r.kind === 'unit') {
        setArea(String(r.m2), 'm2');
        msg.textContent = `건축물대장 전용면적 ${r.m2}㎡(${r.pyeong}평)을 넣었어요. 집 전체 넓이라서, 일하는 공간만 쓰면 그만큼으로 줄여 적어도 돼요.`;
      } else if (r.kind === 'pickDong') {
        msg.textContent = `같은 호수가 여러 동에 있어요. 동을 적어 주세요: ${r.dongs.join(', ')}`;
        $('addrDong').focus();
      } else if (r.kind === 'building') {
        const b = r.buildings[0];
        setArea(String(b.m2), 'm2');
        msg.textContent = r.buildings.length > 1
          ? `이 번지에 건물이 ${r.buildings.length}개 있어요. 첫 번째 건물 연면적 ${b.m2}㎡를 넣었어요. 호수가 있으면 호를 적고 다시 찾아 주세요.`
          : `건물 전체 연면적 ${b.m2}㎡(${b.pyeong}평)를 넣었어요. 호수가 있으면 호를 적고 다시 찾아 주세요.`;
      } else {
        msg.textContent = '건축물대장에서 찾지 못했어요. 아파트는 대장이 다른 지번으로 올라가 있을 때가 많아요. \'주소 다시 찾기\'로 같은 주소를 검색한 뒤 \'지번 주소 더보기\'를 눌러 다른 지번을 골라 다시 찾아 보세요. 그래도 없으면 아래에 직접 적어 주세요.';
        if (DEBUG) msg.textContent += ` [${a.jibun} ${(a.keys ?? []).join(',')} | ${(r.log ?? []).join(' ; ')}]`;
      }
    } catch (e) {
      msg.textContent = '지금은 면적을 찾을 수 없어요. 아래에 직접 적어 주세요.';
      if (DEBUG) msg.textContent += ` [${(a.keys ?? []).join(',')} | ${e?.message ?? e}]`;
    }
  };
  box.append(head, picked, embed, detail, look, msg);
  body.append(box);
  sync();
}

function setArea(n, unit) {
  $('areaNum').value = n;
  for (const r of document.querySelectorAll('input[name="areaUnit"]')) r.checked = r.value === unit;
  $('areaNum').dispatchEvent(new Event('input'));
}

function renderArea(body, saved) {
  renderAddr(body);
  const row = document.createElement('div');
  row.className = 'area-row';
  const input = document.createElement('input');
  input.type = 'text';
  input.id = 'areaNum';
  input.inputMode = 'decimal';
  input.autocomplete = 'off';
  input.maxLength = 8;
  input.placeholder = '예: 3';
  input.value = saved?.n ?? '';
  input.setAttribute('aria-label', '면적 숫자');
  const units = document.createElement('div');
  units.className = 'units';
  units.setAttribute('role', 'radiogroup');
  units.setAttribute('aria-label', '단위');
  for (const [value, label] of [['py', '평'], ['m2', '㎡']]) {
    const l = document.createElement('label');
    const r = document.createElement('input');
    r.type = 'radio';
    r.name = 'areaUnit';
    r.value = value;
    r.checked = (saved?.unit ?? 'py') === value;
    const t = document.createElement('span');
    t.textContent = label;
    l.append(r, t);
    units.append(l);
  }
  row.append(input, units);
  const conv = document.createElement('p');
  conv.id = 'areaConv';
  conv.className = 'area-conv';
  conv.setAttribute('aria-live', 'polite');
  const update = () => {
    const a = readArea();
    const m2 = areaM2(a);
    conv.textContent = !a ? '모르면 비워 두고 다음으로 넘어가요.' : m2 === null ? '숫자만 적어 주세요.' : a.unit === 'py' ? `= ${m2}㎡ (1평 = 3.3058㎡)` : `= 약 ${Math.round(m2 / (400 / 121) * 100) / 100}평`;
  };
  input.oninput = update;
  units.onchange = update;
  body.append(row, conv);
  update();
}

function readArea() {
  const n = $('areaNum').value.trim();
  if (!n) return undefined;
  return { n, unit: document.querySelector('input[name="areaUnit"]:checked')?.value ?? 'py' };
}

function readAnswer(q) {
  if (q.area) return readArea();
  if (q.codeSearch) {
    const r = document.querySelector('input[name="custom"]:checked');
    return r ? $('qbody').querySelector('.code-results').pickedValue() : undefined;
  }
  if (q.text) return $('textAnswer').value.trim();
  const checked = [...document.querySelectorAll(`input[name="${q.id}"]:checked`)].map(i => i.value);
  return q.multi ? checked : checked[0];
}

function cleanup() {
  const ids = new Set(visible().map(q => q.id));
  for (const k of Object.keys(answers)) if (!ids.has(k) && !(k === 'addr' && ids.has('area'))) delete answers[k];
  if (answers.extra) answers.extra = answers.extra.filter(v => v !== answers.activity);
}

function show(id) {
  for (const s of ['intro', 'wizard', 'result']) $(s).hidden = s !== id;
  window.scrollTo(0, 0);
}

function li(text) {
  const el = document.createElement('li');
  el.textContent = text;
  return el;
}

function copyButton(text) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'cp';
  b.textContent = '복사';
  b.setAttribute('aria-label', `${text} 복사`);
  b.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      b.textContent = '복사됨';
    } catch {
      b.textContent = '직접 복사';
    }
    setTimeout(() => { b.textContent = '복사'; }, 1600);
  };
  return b;
}

function setupFollow(screens) {
  let at = 0;
  const block = $('stepsBlock');
  const nav = $('followNav');
  const show = () => {
    const on = block.classList.contains('follow');
    for (const row of $('steps').children) row.hidden = on && Number(row.dataset.screen) !== at;
    nav.hidden = !on;
    $('followPos').textContent = `${at + 1} / ${screens.length} · ${screens[at]}`;
    $('followPrev').disabled = at === 0;
    $('followNext').textContent = at === screens.length - 1 ? '다 했어요' : '다음 화면';
    $('followToggle').textContent = on ? '전체 보기' : '화면별로 따라하기';
  };
  $('followToggle').onclick = () => { block.classList.toggle('follow'); at = 0; show(); };
  $('followPrev').onclick = () => { if (at > 0) { at--; show(); } };
  $('followNext').onclick = () => {
    if (at < screens.length - 1) { at++; show(); block.scrollIntoView?.({ block: 'start' }); }
    else { block.classList.remove('follow'); show(); }
  };
  block.classList.remove('follow');
  show();
}

let codesLoad;
function loadCodes() {
  codesLoad ??= fetch('codes.json?v=__V__').then(r => { if (!r.ok) throw new Error('codes'); return r.json(); }).then(d => d.rows.map(([code, g, name]) => ({ code, name, group: d.groups[g] }))).catch(e => { codesLoad = undefined; throw e; });
  return codesLoad;
}

const norm = t => String(t).replace(/[\s·,()]/g, '').toLowerCase();

function searchCodes(list, q, limit = 30) {
  const k = norm(q);
  if (!k) return [];
  if (/^\d+$/.test(k)) return list.filter(c => c.code.startsWith(k)).slice(0, limit);
  const hit = list.filter(c => norm(c.name).includes(k));
  const more = hit.length < limit ? list.filter(c => !hit.includes(c) && norm(c.group).includes(k)) : [];
  return [...hit.sort((x, y) => norm(x.name).indexOf(k) - norm(y.name).indexOf(k) || x.name.length - y.name.length), ...more].slice(0, limit);
}

function renderCodeSearch(body, saved) {
  const input = document.createElement('input');
  input.type = 'text';
  input.id = 'codeQ';
  input.autocomplete = 'off';
  input.maxLength = 30;
  input.placeholder = '예: 카페, 인테리어, 940909';
  input.setAttribute('aria-label', '업종 검색');
  const status = el('p', 'code-status');
  status.setAttribute('aria-live', 'polite');
  const results = el('div', 'options code-results');
  let picked = saved;
  const draw = items => {
    results.replaceChildren();
    const list = picked && !items.some(c => c.code === picked.code) ? [picked, ...items] : items;
    list.forEach(c => {
      const label = el('label', 'opt');
      const r = document.createElement('input');
      r.type = 'radio';
      r.name = 'custom';
      r.value = c.code;
      r.checked = picked?.code === c.code;
      r.onchange = () => { picked = c; };
      const key = el('span', 'key num code-key', c.code);
      key.setAttribute('aria-hidden', 'true');
      const text = el('span', 'opt-text');
      text.append(el('span', 'opt-label', c.name), el('span', 'opt-hint', `${c.code} · 업태 ${c.group}`));
      label.append(r, key, text);
      results.append(label);
    });
  };
  input.oninput = async () => {
    try {
      const list = await loadCodes();
      const found = searchCodes(list, input.value);
      status.textContent = !input.value.trim() ? '' : found.length ? `${found.length >= 30 ? '30개 넘게' : `${found.length}개`} 찾았어요. 하는 일과 가장 가까운 것을 골라요.` : '찾는 업종이 없어요. 다른 말로 찾아 보세요.';
      draw(found);
    } catch {
      status.textContent = '업종 목록을 불러오지 못했어요. 새로고침해 주세요.';
    }
  };
  body.append(input, status, results);
  if (picked) { input.value = picked.name; input.oninput(); } else draw([]);
  input.focus();
  results.pickedValue = () => picked;
}

function renderResult() {
  cleanup();
  const plan = buildPlan(answers);
  $('sumCode').textContent = plan.primary.code ?? '직접 검색';
  $('sumName').textContent = plan.primary.name;
  $('sumGroup').textContent = plan.primary.group ? `업태 ${plan.primary.group}` : '';
  $('sumTax').textContent = TAX_LABEL[plan.tax.type];
  $('reasons').replaceChildren(...plan.tax.reasons.map(li));
  $('warnings').replaceChildren(...plan.tax.warnings.map(li));
  const notes = $('codeNotes');
  notes.replaceChildren();
  for (const c of [plan.primary, ...plan.extras]) {
    const p = document.createElement('p');
    p.className = 'code-note';
    const b = document.createElement('strong');
    b.textContent = `${c.code ?? ''} ${c.name}`.trim();
    p.append(b, document.createTextNode(` · ${c.note}`));
    notes.append(p);
  }
  const steps = $('steps');
  steps.replaceChildren();
  const screens = [...new Set(plan.steps.map(x => x.screen))];
  for (const s of plan.steps) {
    const si = screens.indexOf(s.screen);
    if (!steps.querySelector(`[data-head="${si}"]`)) {
      const h = el('li', 'screen-head');
      h.dataset.head = si;
      h.dataset.screen = si;
      h.append(el('span', 'num', `화면 ${si + 1}`), el('span', '', s.screen));
      steps.append(h);
    }
    const item = document.createElement('li');
    item.dataset.screen = si;
    item.append(el('span', 'field', s.field), el('span', 'value', s.value));
    if (s.copy) item.append(copyButton(s.copy));
    if (s.note) item.append(el('span', 'note', s.note));
    steps.append(item);
  }
  setupFollow(screens);
  $('today').textContent = new Date().toLocaleDateString('ko-KR');
  $('docsCard').hidden = plan.documents.length === 0;
  $('docs').replaceChildren(...plan.documents.map(li));
  const next = $('nextList');
  next.replaceChildren();
  for (const n of plan.next) {
    const item = document.createElement('li');
    const t = document.createElement('strong');
    t.textContent = n.title;
    const w = document.createElement('span');
    w.className = 'when';
    w.textContent = n.when;
    const d = document.createElement('p');
    d.textContent = n.detail;
    item.append(w, t, d);
    next.append(item);
  }
  $('notesCard').hidden = plan.notes.length === 0;
  $('notes').replaceChildren(...plan.notes.map(li));
  const n = plan.documents.length ? 3 : 2;
  $('nNext').textContent = n;
  $('nNotes').textContent = n + 1;
  $('nRefs').textContent = plan.notes.length ? n + 2 : n + 1;
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(planToText(plan));
      $('copied').textContent = '복사했어요. 메모장이나 카톡 나에게 보내기에 붙여 넣어 두세요.';
    } catch {
      $('copied').textContent = '복사가 막혀 있어요. 인쇄 버튼으로 PDF로 저장해요.';
    }
  };
  const { name, addr, ...shareable } = answers;
  history.replaceState(null, '', `#a=${encodeURIComponent(JSON.stringify(shareable))}`);
  show('result');
}

$('start').onclick = () => { answers = {}; pos = 0; show('wizard'); render(); };
$('restart').onclick = () => { answers = {}; pos = 0; history.replaceState(null, '', location.pathname); show('wizard'); render(); };
$('print').onclick = () => window.print();
$('back').onclick = () => { if (pos > 0) { answers[order[pos].id] = readAnswer(order[pos]); pos--; render(); } };
$('qform').onsubmit = e => {
  e.preventDefault();
  if (e.submitter && Date.now() - autoAt < 700) return;
  const q = order[pos];
  const v = readAnswer(q);
  if (!q.optional && (v === undefined || v === '')) {
    $('err').textContent = '하나를 골라 주세요.';
    return;
  }
  if (q.area && v && areaM2(v) === null) {
    $('err').textContent = '면적은 숫자로 적어 주세요. 예: 3';
    return;
  }
  answers[q.id] = v;
  cleanup();
  order = visible();
  if (pos >= order.length - 1) { renderResult(); return; }
  pos++;
  render();
};

$('checked').textContent = CHECKED_AT;
const sourceItems = () => SOURCES.map(s => {
  const item = document.createElement('li');
  const a = document.createElement('a');
  a.href = s.url;
  a.rel = 'noopener';
  a.textContent = s.label;
  const host = document.createElement('span');
  host.className = 'host';
  host.textContent = new URL(s.url).hostname.replace(/^www\./, '');
  item.append(a, host);
  return item;
});
$('sources').replaceChildren(...sourceItems());
$('introSources').replaceChildren(...sourceItems());

const m = location.hash.match(/^#a=(.+)$/);
if (m) {
  try {
    const saved = JSON.parse(decodeURIComponent(m[1]));
    if (saved && typeof saved.activity === 'string') { answers = saved; renderResult(); }
  } catch {}
}
