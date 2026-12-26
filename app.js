const KEY = 'my-hours';
const $ = id => document.getElementById(id);

// Saved as { "2026-12-26": 8.5 }
let data = JSON.parse(localStorage.getItem(KEY) || '{}');
const now = new Date();
let shown = new Date(now.getFullYear(), now.getMonth(), 1);
let editing = null;

const keyOf = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()]
  .map(n => String(n).padStart(2, '0')).join('-');
const nice = n => String(Math.round(n * 100) / 100);

// Accepts "8", "8.5" or "8,5". Returns null if it is not a valid day.
function parseHours(text) {
  const t = text.trim().replace(',', '.');
  if (t === '') return 0;
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  return n <= 24 ? n : null;
}

function cell(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  $('grid').appendChild(el);
  return el;
}

function draw() {
  const year = shown.getFullYear(), month = shown.getMonth();
  $('title').textContent = shown.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  $('grid').textContent = '';
  ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su', 'Week'].forEach(t => cell('div', 'head', t));

  let total = 0, worked = 0;
  // Weeks start on Monday and are shown whole, so a week total is never cut in half.
  const d = new Date(year, month, 1 - (shown.getDay() + 6) % 7);
  do {
    let week = 0;
    for (let i = 0; i < 7; i++) {
      const key = keyOf(d), hours = data[key] || 0;
      week += hours;
      if (d.getMonth() === month) {
        total += hours;
        if (hours) worked++;
        const el = cell('button', 'day' + (hours ? ' has' : '') + (key === keyOf(now) ? ' today' : ''), d.getDate());
        const b = document.createElement('b');
        b.textContent = hours ? nice(hours) : '';
        el.appendChild(b);
        const date = new Date(d);
        el.onclick = () => open(date);
      } else {
        cell('div', '', '');
      }
      d.setDate(d.getDate() + 1);
    }
    cell('div', 'week', week ? nice(week) : '–');
  } while (d.getMonth() === month);

  $('month').textContent = nice(total) + ' h';
  $('days').textContent = 'this month · ' + worked + (worked === 1 ? ' day' : ' days');
}

function open(date) {
  editing = keyOf(date);
  $('date').textContent = date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  $('hours').value = data[editing] ? nice(data[editing]) : '';
  $('error').textContent = '';
  $('dialog').showModal();
  $('hours').focus();
}

function store(hours) {
  if (hours) data[editing] = hours; else delete data[editing];
  localStorage.setItem(KEY, JSON.stringify(data));
  $('dialog').close();
  draw();
}

$('save').onclick = () => {
  const hours = parseHours($('hours').value);
  if (hours === null) $('error').textContent = 'Type a number from 0 to 24';
  else store(hours);
};
$('hours').onkeydown = e => { if (e.key === 'Enter') $('save').onclick(); };
$('clear').onclick = () => store(0);
$('cancel').onclick = () => $('dialog').close();
$('prev').onclick = () => { shown.setMonth(shown.getMonth() - 1); draw(); };
$('next').onclick = () => { shown.setMonth(shown.getMonth() + 1); draw(); };

$('backup').onclick = async () => {
  const name = 'my-hours-' + keyOf(new Date()) + '.json';
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch (e) { /* user closed the share sheet */ }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
};

$('restore').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  try {
    const loaded = JSON.parse(await file.text());
    const good = Object.entries(loaded).filter(([k, v]) =>
      /^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && v > 0 && v <= 24);
    if (!good.length) throw new Error('empty');
    if (!confirm('Restore ' + good.length + ' days? Days with the same date will be replaced.')) return;
    Object.assign(data, Object.fromEntries(good));
    localStorage.setItem(KEY, JSON.stringify(data));
    draw();
  } catch (e) {
    alert('This is not a My Hours backup file.');
  }
};

draw();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
