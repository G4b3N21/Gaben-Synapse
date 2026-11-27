const KEY = 'synapse_items';
const CNT = 'synapse_since_export';
const $ = id => document.getElementById(id);
let items = [];
let filterCat = '';
let editId = null;

try { items = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { items = []; }

const save = () => localStorage.setItem(KEY, JSON.stringify(items));
const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const hue = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const fmt = t => new Date(t).toLocaleDateString('hu-HU');

function cats() {
  return [...new Set(items.map(i => i.cat).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'hu'));
}

function renderChips() {
  const box = $('chips');
  box.innerHTML = '';
  const mk = (label, val) => {
    const b = document.createElement('button');
    b.className = 'chip' + (filterCat === val ? ' on' : '');
    b.textContent = label;
    b.onclick = () => { filterCat = val; render(); };
    box.appendChild(b);
  };
  mk('Mind', '');
  cats().forEach(c => mk(c, c));
  $('cats').innerHTML = '';
  cats().forEach(c => { const o = document.createElement('option'); o.value = c; $('cats').appendChild(o); });
}

function render() {
  renderChips();
  const q = norm($('q').value.trim());
  const list = $('list');
  list.innerHTML = '';
  const shown = items
    .filter(i => !filterCat || i.cat === filterCat)
    .filter(i => !q || norm(i.text + ' ' + i.cat + ' ' + i.who).includes(q))
    .sort((a, b) => b.created - a.created);
  $('empty').style.display = shown.length ? 'none' : 'block';
  shown.forEach(i => {
    const d = document.createElement('div');
    d.className = 'item';
    const t = document.createElement('div');
    t.className = 'txt';
    t.textContent = i.text;
    const m = document.createElement('div');
    m.className = 'meta';
    if (i.cat) {
      const c = document.createElement('span');
      const dot = document.createElement('i');
      dot.className = 'dot';
      dot.style.background = `hsl(${hue(i.cat)},70%,60%)`;
      c.appendChild(dot);
      c.appendChild(document.createTextNode(i.cat));
      m.appendChild(c);
    }
    if (i.who) { const w = document.createElement('span'); w.textContent = '→ ' + i.who; m.appendChild(w); }
    const dt = document.createElement('span');
    dt.textContent = fmt(i.created);
    m.appendChild(dt);
    d.appendChild(t);
    d.appendChild(m);
    d.onclick = () => openForm(i.id);
    list.appendChild(d);
  });
  updateBanner();
}

function openForm(id) {
  editId = id || null;
  const i = items.find(x => x.id === id);
  $('f-text').value = i ? i.text : '';
  $('f-cat').value = i ? i.cat : (filterCat || '');
  $('f-who').value = i ? i.who : '';
  $('del').style.display = i ? 'block' : 'none';
  $('ov').classList.add('show');
  setTimeout(() => $('f-text').focus(), 50);
}
const closeForm = () => $('ov').classList.remove('show');

$('fab').onclick = () => openForm();
$('cancel').onclick = closeForm;
$('ov').onclick = e => { if (e.target === $('ov')) closeForm(); };
$('q').oninput = render;

$('save').onclick = () => {
  const text = $('f-text').value.trim();
  if (!text) { $('f-text').focus(); return; }
  const cat = $('f-cat').value.trim();
  const who = $('f-who').value.trim();
  if (editId) {
    const i = items.find(x => x.id === editId);
    Object.assign(i, { text, cat, who, updated: Date.now() });
  } else {
    items.push({ id: Date.now(), text, cat, who, created: Date.now() });
    localStorage.setItem(CNT, (+localStorage.getItem(CNT) || 0) + 1);
  }
  save();
  closeForm();
  render();
};

$('del').onclick = () => {
  if (!confirm('Biztosan törlöd?')) return;
  items = items.filter(x => x.id !== editId);
  if (filterCat && !items.some(i => i.cat === filterCat)) filterCat = '';
  save();
  closeForm();
  render();
};

function updateBanner() {
  const n = +localStorage.getItem(CNT) || 0;
  const b = $('banner');
  if (n >= 5) {
    b.style.display = 'block';
    b.textContent = n + ' új ötlet az utolsó mentés óta. Ideje exportálni!';
  } else {
    b.style.display = 'none';
  }
}

$('exp').onclick = async () => {
  const name = 'synapse-' + new Date().toISOString().slice(0, 10) + '.json';
  const file = new File([JSON.stringify(items, null, 2)], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Gaben Synapse mentés' });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = name;
      a.click();
    }
    localStorage.setItem(CNT, 0);
    updateBanner();
  } catch (e) { /* megszakítva */ }
};

$('imp').onclick = () => $('file').click();
$('file').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!Array.isArray(data)) throw 0;
    const ids = new Set(items.map(i => i.id));
    let added = 0;
    data.forEach(i => { if (i && i.text && !ids.has(i.id)) { items.push(i); added++; } });
    save();
    render();
    alert(added + ' új ötlet importálva.');
  } catch (err) { alert('Hibás fájl.'); }
  e.target.value = '';
};

if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

render();
