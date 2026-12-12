import { QUESTIONS, SOURCES, CHECKED_AT } from './data.js?v=__V__';
import { buildPlan, planToText, TAX_LABEL, areaM2 } from './rules.js?v=__V__';
import { keyFromBuildingCode, lookupArea, POSTCODE_SRC } from './area.js?v=__V__';
import { AREA } from './config.js?v=__V__';

const $ = id => document.getElementById(id);
let answers = {};
let order = [];
let pos = 0;
let advance;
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
      advance = setTimeout(() => { if (input.checked) $('qform').requestSubmit(); }, 180);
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
          answers.addr = { zonecode: d.zonecode, road: d.roadAddress || d.autoRoadAddress || d.jibunAddress, building: d.buildingName || '', key: keyFromBuildingCode(d.buildingCode), dong: keep.dong ?? '', ho: keep.ho ?? '' };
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
      const r = await lookupArea({ key: a.key, dong: a.dong, ho: a.ho }, AREA);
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
        msg.textContent = '건축물대장에서 찾지 못했어요. 동·호를 확인하거나 아래에 직접 적어 주세요.';
      }
    } catch {
      msg.textContent = '지금은 면적을 찾을 수 없어요. 아래에 직접 적어 주세요.';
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

function renderResult() {
  cleanup();
  const plan = buildPlan(answers);
  $('sumCode').textContent = plan.primary.code ?? '직접 검색';
  $('sumName').textContent = plan.primary.name;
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
  for (const s of plan.steps) {
    const item = document.createElement('li');
    const f = document.createElement('span');
    f.className = 'field';
    f.textContent = s.field;
    const v = document.createElement('span');
    v.className = 'value';
    v.textContent = s.value;
    item.append(f, v);
    const copyText = s.field === '상호' ? answers.name?.trim() : (s.field === '업종' || s.field === '부업종') ? s.value.match(/\b\d{6}\b/)?.[0] : undefined;
    if (copyText) item.append(copyButton(copyText));
    if (s.note) {
      const n = document.createElement('span');
      n.className = 'note';
      n.textContent = s.note;
      item.append(n);
    }
    steps.append(item);
  }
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
