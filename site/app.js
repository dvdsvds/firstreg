import { QUESTIONS, SOURCES, CHECKED_AT } from './data.js';
import { buildPlan, planToText, TAX_LABEL } from './rules.js';

const $ = id => document.getElementById(id);
let answers = {};
let order = [];
let pos = 0;

function visible() {
  return QUESTIONS.filter(q => !q.when || q.when(answers));
}

function optionsFor(q) {
  if (q.id === 'extra') return q.options.filter(o => o.value !== answers.activity);
  return q.options;
}

function render() {
  order = visible();
  const q = order[pos];
  $('bar').style.width = `${Math.round((pos / order.length) * 100)}%`;
  $('count').textContent = `${pos + 1} / ${order.length}`;
  $('qtitle').textContent = q.title;
  $('qhelp').textContent = q.help ?? '';
  $('err').textContent = '';
  $('back').disabled = pos === 0;
  $('next').textContent = pos === order.length - 1 ? '결과 보기' : '다음';
  const body = $('qbody');
  body.replaceChildren();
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
  for (const o of optionsFor(q)) {
    const label = document.createElement('label');
    label.className = 'opt';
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
    label.append(input, text);
    body.append(label);
  }
  body.querySelector('input')?.focus();
}

function readAnswer(q) {
  if (q.text) return $('textAnswer').value.trim();
  const checked = [...document.querySelectorAll(`input[name="${q.id}"]:checked`)].map(i => i.value);
  return q.multi ? checked : checked[0];
}

function cleanup() {
  const ids = new Set(visible().map(q => q.id));
  for (const k of Object.keys(answers)) if (!ids.has(k)) delete answers[k];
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
    if (s.note) {
      const n = document.createElement('span');
      n.className = 'note';
      n.textContent = s.note;
      item.append(n);
    }
    steps.append(item);
  }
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
    item.append(t, w, d);
    next.append(item);
  }
  $('notesCard').hidden = plan.notes.length === 0;
  $('notes').replaceChildren(...plan.notes.map(li));
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(planToText(plan));
      $('copied').textContent = '복사했어요. 메모장이나 카톡 나에게 보내기에 붙여 넣어 두세요.';
    } catch {
      $('copied').textContent = '복사가 막혀 있어요. 인쇄 버튼으로 PDF로 저장해요.';
    }
  };
  const { name, ...shareable } = answers;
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
  answers[q.id] = v;
  cleanup();
  order = visible();
  if (pos >= order.length - 1) { renderResult(); return; }
  pos++;
  render();
};

$('checked').textContent = CHECKED_AT;
$('sources').replaceChildren(...SOURCES.map(s => {
  const item = document.createElement('li');
  const a = document.createElement('a');
  a.href = s.url;
  a.rel = 'noopener';
  a.textContent = s.label;
  item.append(a);
  return item;
}));

const m = location.hash.match(/^#a=(.+)$/);
if (m) {
  try {
    const saved = JSON.parse(decodeURIComponent(m[1]));
    if (saved && typeof saved.activity === 'string') { answers = saved; renderResult(); }
  } catch {}
}
