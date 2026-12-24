// Melda Hub — alat bersama untuk tim WO dan halaman klien: cetak PDF, unduh Excel, tabel isian, dan editor denah.

// Cetak satu bagian halaman. Di jendela cetak, pilih "Save as PDF" untuk menyimpannya sebagai PDF.
function printNode(node, title) {
  const area = $('#printArea');
  area.replaceChildren(el('h2', { style: 'margin-bottom:12px' }, title), node.cloneNode(true));
  document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); area.replaceChildren(); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
}

function loadScript(src) {
  return new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.append(s); });
}
// Unduh sebagai file Excel (.xlsx). Bila pustaka Excel gagal dimuat, jatuh ke CSV yang tetap bisa dibuka di Excel.
async function downloadXlsx(filename, sheets) {
  try {
    if (!window.XLSX) await loadScript('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js');
    const wb = XLSX.utils.book_new();
    for (const s of sheets) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([s.header, ...s.rows]), s.name.slice(0, 30));
    XLSX.writeFile(wb, filename + '.xlsx');
  } catch (e) {
    const esc = v => { const t = String(v ?? ''); return '"' + (/^[=+\-@]/.test(t) ? "'" + t : t).replace(/"/g, '""') + '"'; };
    const text = sheets.map(s => [s.header, ...s.rows].map(r => r.map(esc).join(',')).join('\r\n')).join('\r\n\r\n');
    const a = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' })), download: filename + '.csv' });
    document.body.append(a); a.click(); a.remove();
  }
}

// ---------- Tabel isian seperti Excel, simpan otomatis ----------
// cols: [{ k, label, type: text|number|select|checkbox, options, width, placeholder }]
// save(row) -> { row, error }; remove(row) -> error atau null; blank() -> nilai awal baris baru.
function gridTable({ cols, rows, save, remove, blank, readonly, onChange, addLabel = '+ Tambah baris' }) {
  const status = el('span', { class: 'note', role: 'status' }, readonly ? '' : 'Perubahan tersimpan otomatis.');
  const tbody = el('tbody');
  const timers = new Map();
  const commit = row => {
    clearTimeout(timers.get(row));
    timers.set(row, setTimeout(async () => {
      if (row._saving) { row._again = true; return; }
      row._saving = true; status.textContent = 'Menyimpan…';
      const res = await save(row);
      row._saving = false;
      if (res.error) { status.textContent = 'Gagal menyimpan: ' + (res.error.message || res.error); return; }
      if (res.row && res.row.id) row.id = res.row.id;
      status.textContent = 'Tersimpan otomatis ✓';
      if (row._again) { row._again = false; commit(row); }
    }, 500));
  };
  const setCell = (row, c, raw) => {
    if (c.type === 'number') { const n = Number(String(raw).replace(/[^\d.-]/g, '')); row[c.k] = String(raw).trim() === '' || isNaN(n) ? null : n; }
    else if (c.type === 'checkbox') row[c.k] = raw === true || /^(ya|y|true|1|sudah)$/i.test(String(raw).trim());
    else if (c.type === 'select') {
      const o = c.options.find(x => String(x.value) === String(raw).trim() || x.label.toLowerCase() === String(raw).trim().toLowerCase());
      if (o) row[c.k] = o.value;
    } else row[c.k] = String(raw);
  };
  const newRow = () => { const r = Object.assign({ position: rows.length }, blank ? blank() : {}); rows.push(r); return r; };
  const focusCell = (ri, ci) => { const tr = tbody.children[ri]; if (tr) { const inp = tr.querySelectorAll('input,select')[ci]; if (inp) inp.focus(); } };

  function draw() {
    tbody.replaceChildren(...rows.map((row, ri) => el('tr', {},
      el('td', { class: 'idx' }, String(ri + 1)),
      cols.map((c, ci) => {
        let inp;
        if (c.type === 'select') { inp = el('select', {}, c.options.map(o => el('option', { value: o.value }, o.label))); inp.value = row[c.k] ?? c.options[0].value; }
        else if (c.type === 'checkbox') { inp = el('input', { type: 'checkbox' }); inp.checked = !!row[c.k]; }
        else { inp = el('input', { type: c.type === 'number' ? 'number' : 'text', min: c.type === 'number' ? '0' : null, placeholder: c.placeholder }); inp.value = row[c.k] ?? ''; }
        inp.disabled = !!readonly;
        inp.setAttribute('aria-label', c.label + ' baris ' + (ri + 1));
        inp.addEventListener(c.type === 'select' || c.type === 'checkbox' ? 'change' : 'input', () => {
          setCell(row, c, c.type === 'checkbox' ? inp.checked : inp.value);
          commit(row); if (onChange) onChange();
        });
        inp.addEventListener('keydown', e => {
          if (e.key !== 'Enter' || readonly) return;
          e.preventDefault();
          if (ri === rows.length - 1) { newRow(); draw(); }
          focusCell(ri + 1, ci);
        });
        // Tempel beberapa baris sekaligus dari Excel
        if (c.type !== 'checkbox' && c.type !== 'select') inp.addEventListener('paste', e => {
          const text = (e.clipboardData || window.clipboardData).getData('text');
          if (readonly || !/[\t\n]/.test(text.trim())) return;
          e.preventDefault();
          text.replace(/\r/g, '').split('\n').filter(l => l.trim() !== '').slice(0, 500).forEach((line, i) => {
            const target = rows[ri + i] || newRow();
            line.split('\t').forEach((v, j) => { if (cols[ci + j]) setCell(target, cols[ci + j], v); });
            commit(target);
          });
          draw(); if (onChange) onChange();
        });
        return el('td', { style: c.width ? 'width:' + c.width : null, class: c.type === 'checkbox' ? 'chk' : '' }, inp);
      }),
      !readonly && el('td', { class: 'idx' }, el('button', { class: 'mv', type: 'button', 'aria-label': 'Hapus baris ' + (ri + 1), title: 'Hapus baris', onclick: async () => {
        if (row.id) {
          if (!confirm('Hapus baris ini?')) return;
          const error = await remove(row);
          if (error) { status.textContent = 'Gagal menghapus: ' + (error.message || error); return; }
        }
        rows.splice(ri, 1); draw(); if (onChange) onChange();
      } }, '×')))));
    if (!rows.length) tbody.append(el('tr', {}, el('td', { colspan: String(cols.length + 2), style: 'text-align:center;color:var(--muted);padding:1rem' }, readonly ? 'Belum ada isi.' : 'Belum ada isi. Klik "' + addLabel + '" atau tempel dari Excel.')));
  }
  draw();
  const node = el('div', {},
    el('div', { class: 'tablewrap' }, el('table', { class: 'grid' },
      el('thead', {}, el('tr', {}, el('th', { class: 'idx' }, '#'), cols.map(c => el('th', {}, c.label)), !readonly && el('th', {}))), tbody)),
    el('div', { class: 'actions', style: 'justify-content:space-between' },
      !readonly ? btn(addLabel, () => { newRow(); draw(); focusCell(rows.length - 1, 0); }, 'ghost small') : el('span'), status));
  return { node, redraw: draw };
}

// ---------- Editor denah 2D sederhana ----------
// Bentuk: [label bawaan, lebar, tinggi, gaya]
const FLOOR_TYPES = {
  lahan: ['Luas lahan … x … m', 620, 430, 'area'], gedung: ['Gedung … x … m', 520, 360, 'area'], rumah: ['Rumah', 200, 140, 'thick'],
  pelaminan: ['Dekor pelaminan', 220, 70, 'box'], panggung: ['Panggung', 180, 80, 'box'], prasmanan: ['Meja prasmanan', 200, 40, 'box'],
  meja_bulat: ['Meja', 60, 60, 'round'], meja_kotak: ['Meja', 80, 50, 'box'], kursi: ['', 22, 22, 'box'],
  dapur: ['Area dapur', 160, 110, 'dash'], sound: ['Sound', 54, 54, 'box'], pintu: ['Pintu masuk', 110, 26, 'door'], teks: ['Keterangan', 150, 30, 'text']
};
const FLOOR_NAMES = { lahan: 'Luas lahan', gedung: 'Gedung', rumah: 'Posisi rumah', pelaminan: 'Dekor pelaminan', panggung: 'Panggung', prasmanan: 'Meja prasmanan',
  meja_bulat: 'Meja bulat', meja_kotak: 'Meja kotak', kursi: 'Kursi', dapur: 'Area dapur', sound: 'Sound system', pintu: 'Pintu masuk', teks: 'Keterangan' };
function svgEl(tag, attrs = {}, ...kids) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) n.setAttribute(k, v);
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c);
  return n;
}
// data: { items: [{id,type,x,y,w,h,label}], strokes: [{pts:[[x,y]]}] }. onSave(data) dipanggil otomatis setelah perubahan.
function floorEditor({ data, readonly, onSave, title = 'Denah' }) {
  const items = ((data && data.items) || []).map(i => Object.assign({}, i));
  const strokes = ((data && data.strokes) || []).map(s => ({ pts: s.pts }));
  let sel = null, mode = 'select', penTemp = !!readonly, drag = null, stroke = null, saveTimer;
  const svg = svgEl('svg', { viewBox: '0 0 1000 680', class: 'floor', role: 'img', 'aria-label': 'Denah acara' });
  const status = el('span', { class: 'note', role: 'status' }, '');
  const bar2 = el('div', { class: 'actions' });
  const uid = () => Math.random().toString(36).slice(2, 9);
  const changed = () => {
    if (readonly || !onSave) return;
    status.textContent = 'Menyimpan…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const error = await onSave({ items, strokes: strokes.filter(s => !s.temp).map(s => ({ pts: s.pts })) });
      status.textContent = error ? 'Gagal menyimpan: ' + (error.message || error) : 'Tersimpan otomatis ✓';
    }, 900);
  };
  const point = e => {
    const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    const q = p.matrixTransform(svg.getScreenCTM().inverse());
    return [Math.round(q.x), Math.round(q.y)];
  };
  function shape(it) {
    const style = (FLOOR_TYPES[it.type] || FLOOR_TYPES.teks)[3], on = it.id === sel;
    const base = { fill: style === 'area' || style === 'text' || style === 'dash' || style === 'door' ? 'none' : '#fff', stroke: '#111',
      'stroke-width': style === 'thick' ? 4 : style === 'area' ? 2.5 : 1.5, 'stroke-dasharray': style === 'dash' ? '7 5' : style === 'text' ? (on ? '3 3' : '0 1000') : null };
    const body = style === 'round' ? svgEl('ellipse', Object.assign({ cx: it.w / 2, cy: it.h / 2, rx: it.w / 2, ry: it.h / 2 }, base))
      : svgEl('rect', Object.assign({ x: 0, y: 0, width: it.w, height: it.h }, base));
    const top = style === 'area';
    const text = it.label ? svgEl('text', { x: top ? 8 : it.w / 2, y: top ? 18 : it.h / 2, 'text-anchor': top ? 'start' : 'middle', 'dominant-baseline': top ? 'auto' : 'middle',
      'font-size': 13, 'font-family': 'system-ui, sans-serif', fill: '#111', style: 'pointer-events:none' }, (style === 'door' ? '⇨ ' : '') + it.label) : null;
    return svgEl('g', { transform: 'translate(' + it.x + ',' + it.y + ')', 'data-id': it.id, style: readonly ? null : 'cursor:move' },
      svgEl('rect', { x: 0, y: 0, width: it.w, height: it.h, fill: 'transparent', stroke: on ? '#b08d4c' : 'none', 'stroke-width': 2, 'stroke-dasharray': '4 3' }),
      body, text,
      on && !readonly && svgEl('rect', { x: it.w - 7, y: it.h - 7, width: 14, height: 14, fill: '#b08d4c', 'data-h': '1', style: 'cursor:nwse-resize' }));
  }
  function draw() {
    svg.replaceChildren(
      svgEl('rect', { x: 1, y: 1, width: 998, height: 678, fill: '#fff', stroke: '#bbb' }),
      ...items.slice().sort((a, b) => (b.w * b.h) - (a.w * a.h)).map(shape),
      ...strokes.map(s => svgEl('polyline', { points: s.pts.map(p => p.join(',')).join(' '), fill: 'none', stroke: s.temp ? '#a3392f' : '#111', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', style: 'pointer-events:none' })));
    const it = items.find(i => i.id === sel);
    bar2.replaceChildren(...(it && !readonly ? [
      el('span', { class: 'note' }, 'Terpilih: ' + (FLOOR_NAMES[it.type] || 'Bentuk')),
      btn('Ubah keterangan', () => { const t = prompt('Keterangan (contoh: Lahan 20 x 30 m, Meja VIP):', it.label || ''); if (t !== null) { it.label = t.trim().slice(0, 60); draw(); changed(); } }, 'ghost small'),
      btn('Putar', () => { [it.w, it.h] = [it.h, it.w]; draw(); changed(); }, 'ghost small'),
      btn('Duplikat', () => { const c = Object.assign({}, it, { id: uid(), x: it.x + 20, y: it.y + 20 }); items.push(c); sel = c.id; draw(); changed(); }, 'ghost small'),
      btn('Hapus', () => { items.splice(items.indexOf(it), 1); sel = null; draw(); changed(); }, 'danger small')
    ] : [el('span', { class: 'note' }, readonly ? 'Pakai pena untuk menunjuk saat berdiskusi; coretan hilang sendiri dalam 5 detik.' : mode === 'pen' ? 'Mode pena: gambar langsung di denah.' : 'Klik bentuk untuk memilih, seret untuk memindah, tarik kotak emas untuk mengubah ukuran.')]));
  }
  svg.addEventListener('pointerdown', e => {
    const [x, y] = point(e);
    if (mode === 'pen') { stroke = { pts: [[x, y]], temp: penTemp }; strokes.push(stroke); svg.setPointerCapture(e.pointerId); draw(); return; }
    if (readonly) return;
    const g = e.target.closest('[data-id]');
    if (!g) { sel = null; draw(); return; }
    sel = g.dataset.id;
    const it = items.find(i => i.id === sel);
    drag = { it, sx: x, sy: y, ox: it.x, oy: it.y, ow: it.w, oh: it.h, resize: !!e.target.closest('[data-h]') };
    svg.setPointerCapture(e.pointerId); draw();
  });
  svg.addEventListener('pointermove', e => {
    if (!stroke && !drag) return;
    const [x, y] = point(e);
    if (stroke) { stroke.pts.push([x, y]); draw(); return; }
    const d = drag, dx = x - d.sx, dy = y - d.sy;
    if (d.resize) { d.it.w = Math.max(14, d.ow + dx); d.it.h = Math.max(14, d.oh + dy); }
    else { d.it.x = Math.max(0, Math.min(1000 - 10, d.ox + dx)); d.it.y = Math.max(0, Math.min(680 - 10, d.oy + dy)); }
    draw();
  });
  const end = () => {
    if (stroke) {
      const s = stroke; stroke = null;
      if (s.temp) setTimeout(() => { const i = strokes.indexOf(s); if (i >= 0) { strokes.splice(i, 1); draw(); } }, 5000);
      else changed();
    }
    if (drag) { drag = null; changed(); }
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);

  const seg = (label, active, onclick) => el('button', { type: 'button', 'aria-pressed': String(active), onclick }, label);
  const tools = el('div', { class: 'actions', style: 'margin-bottom:.4rem' });
  const drawTools = () => tools.replaceChildren(...[
    !readonly && el('div', { class: 'seg' }, seg('Pilih & geser', mode === 'select', () => { mode = 'select'; drawTools(); draw(); }), seg('Pena', mode === 'pen', () => { mode = 'pen'; sel = null; drawTools(); draw(); })),
    readonly && el('div', { class: 'seg' }, seg('Lihat', mode === 'select', () => { mode = 'select'; drawTools(); draw(); }), seg('Pena sementara', mode === 'pen', () => { mode = 'pen'; drawTools(); draw(); })),
    !readonly && mode === 'pen' && el('div', { class: 'seg' }, seg('Permanen', !penTemp, () => { penTemp = false; drawTools(); }), seg('Hilang 5 detik', penTemp, () => { penTemp = true; drawTools(); })),
    !readonly && strokes.some(s => !s.temp) && btn('Hapus coretan', () => { if (confirm('Hapus semua coretan pena permanen?')) { strokes.splice(0); draw(); drawTools(); changed(); } }, 'ghost small'),
    btn('Unduh PDF', () => printNode(svg, title), 'ghost small'),
    status
  ].filter(Boolean));
  const palette = !readonly && el('div', { class: 'actions', style: 'margin-bottom:.4rem' }, el('span', { class: 'note' }, 'Tambah:'),
    Object.keys(FLOOR_TYPES).map(t => el('button', { class: 'badge', type: 'button', onclick: () => {
      const [label, w, h] = FLOOR_TYPES[t];
      const it = { id: uid(), type: t, x: Math.round(500 - w / 2 + items.length % 7 * 12), y: Math.round(340 - h / 2 + items.length % 7 * 12), w, h, label };
      items.push(it); sel = it.id; mode = 'select'; drawTools(); draw(); changed();
    } }, '+ ' + FLOOR_NAMES[t])));
  drawTools(); draw();
  return el('div', {}, palette, tools, svg, el('div', { style: 'margin-top:.4rem' }, bar2));
}
