// Melda Hub — tab Database: Ringkasan, Finance, HRIS, Vendor, Klien, Roles, Event, Checklist.

const here = sub => route.top === 'db' && route.sub === sub;
const head = (title, sub, ...actions) => el('div', { class: 'head' },
  el('div', {}, el('h2', {}, title), sub && el('p', {}, sub)), el('div', { class: 'actions' }, actions));

// ---------- Ringkasan (dashboard grafik) ----------
function addChart(canvas, config) {
  if (!window.Chart) return;
  config.options = Object.assign({ responsive: true, maintainAspectRatio: false }, config.options);
  charts.push(new Chart(canvas, config));
}
PAGES.ringkasan = function () {
  const today = todayStr(), month = today.slice(0, 7), tx = db.transactions, showFin = can('finance', false);
  const flow = (type, m) => sum(tx.filter(t => t.type === type && paid(t) && t.txn_date.startsWith(m)));
  const inM = flow('masuk', month), outM = flow('keluar', month);
  const active = db.events.filter(e => e.status !== 'selesai');
  const upcoming = active.filter(e => e.event_date && e.event_date >= today).slice(0, 5);
  const due = tx.filter(t => !paid(t)).sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999')).slice(0, 5);
  const past = monthsFrom(-5, 6), next = monthsFrom(0, 6);
  const cats = {};
  tx.filter(t => t.type === 'keluar' && paid(t) && t.txn_date >= past[0] + '-01').forEach(t => { cats[t.category] = (cats[t.category] || 0) + Number(t.amount); });
  const canvas = label => el('canvas', { role: 'img', 'aria-label': label });
  const c1 = canvas('Grafik pemasukan dan pengeluaran enam bulan terakhir'), c2 = canvas('Grafik laba enam bulan terakhir');
  const c3 = canvas('Grafik pengeluaran per kategori'), c4 = canvas('Grafik jumlah acara enam bulan ke depan'), c5 = canvas('Grafik status acara');
  const hasTx = tx.some(paid);
  const chartPanel = (title, ok, c, empty) => el('div', { class: 'panel' }, el('h3', {}, title), ok ? el('div', { class: 'chartbox' }, c) : note(empty));

  $('#view').replaceChildren(
    head('Ringkasan', org.name + ' · ' + fmtDate(today),
      can('acara', true) && btn('+ Acara baru', () => openEventForm())),
    el('div', { class: 'stats' },
      showFin && [stat(money(inM), 'Pemasukan bulan ini'), stat(money(outM), 'Pengeluaran bulan ini'),
        stat(money(inM - outM), 'Laba bulan ini', inM - outM < 0 ? 'neg' : 'pos'),
        stat(money(sum(tx.filter(t => t.type === 'masuk' && !paid(t)))), 'Piutang klien'),
        stat(money(sum(tx.filter(t => t.type === 'keluar' && !paid(t)))), 'Utang ke vendor')],
      stat(String(active.length), 'Acara aktif'), stat(String(db.employees.length), 'Pegawai'), stat(String(db.vendors.length), 'Vendor')),
    showFin && el('div', { class: 'grid3' },
      chartPanel('Arus kas 6 bulan', hasTx, c1, 'Belum ada transaksi lunas.'),
      chartPanel('Laba per bulan', hasTx, c2, 'Belum ada transaksi lunas.'),
      chartPanel('Pengeluaran per kategori', Object.keys(cats).length, c3, 'Belum ada pengeluaran lunas.')),
    el('div', { class: 'grid3' },
      chartPanel('Acara 6 bulan ke depan', true, c4),
      chartPanel('Status acara', db.events.length, c5, 'Belum ada acara.'),
      el('div', { class: 'panel' }, el('h3', {}, 'Acara terdekat'),
        upcoming.length
          ? el('ul', { class: 'rows' }, upcoming.map(ev => el('li', {},
              el('button', { class: 'row', type: 'button', onclick: () => go({ top: 'acara', id: ev.id }) },
                el('b', {}, ev.couple_name), el('small', {}, shortDate(ev.event_date) + ' · ' + countdown(ev.event_date))),
              el('span', { class: 'badge ' + ev.status }, STATUS[ev.status]))))
          : note('Belum ada acara mendatang yang bertanggal.'))),
    showFin && el('div', { class: 'panel' }, el('h3', {}, 'Tagihan belum dibayar'),
      due.length
        ? el('ul', { class: 'rows' }, due.map(t => el('li', {},
            el('div', {}, el('b', {}, [t.category, t.term].filter(Boolean).join(' · ')), el('small', {}, [eventName(t.event_id), t.type === 'masuk' ? clientName(t.client_id) : vendorName(t.vendor_id),
              t.due_date ? 'jatuh tempo ' + shortDate(t.due_date) : 'tanpa jatuh tempo'].filter(Boolean).join(' · '))),
            el('span', { class: 'amt ' + (t.type === 'masuk' ? 'in' : 'out') }, (t.type === 'masuk' ? '+' : '−') + money(t.amount)))))
        : note('Tidak ada piutang atau utang yang tertunda.'))
  );

  if (!window.Chart) return;
  Chart.defaults.font.family = '"Plus Jakarta Sans", system-ui, sans-serif';
  Chart.defaults.font.size = 11;
  Chart.defaults.color = '#5f6675';
  const moneyTip = { tooltip: { callbacks: { label: c => c.dataset.label + ': ' + money(c.parsed.y) } } };
  const small = { boxWidth: 10, font: { size: 10 } };
  if (showFin && hasTx) {
    addChart(c1, { type: 'bar', data: { labels: past.map(monthLabel), datasets: [
      { label: 'Pemasukan', data: past.map(m => flow('masuk', m)), backgroundColor: '#12233f', borderRadius: 3 },
      { label: 'Pengeluaran', data: past.map(m => flow('keluar', m)), backgroundColor: '#b08d4c', borderRadius: 3 }
    ] }, options: { scales: { y: { beginAtZero: true, ticks: { callback: v => compact(v) } } }, plugins: Object.assign({ legend: { labels: small } }, moneyTip) } });
    addChart(c2, { type: 'line', data: { labels: past.map(monthLabel), datasets: [
      { label: 'Laba', data: past.map(m => flow('masuk', m) - flow('keluar', m)), borderColor: '#12233f', backgroundColor: '#12233f', tension: .3, pointRadius: 3 }
    ] }, options: { scales: { y: { ticks: { callback: v => compact(v) } } }, plugins: Object.assign({ legend: { display: false } }, moneyTip) } });
  }
  if (showFin && Object.keys(cats).length) {
    addChart(c3, { type: 'doughnut', data: { labels: Object.keys(cats), datasets: [{ data: Object.values(cats), backgroundColor: PALETTE, borderWidth: 2, borderColor: '#fff' }] },
      options: { plugins: { legend: { position: 'right', labels: small }, tooltip: { callbacks: { label: c => c.label + ': ' + money(c.parsed) } } } } });
  }
  addChart(c4, { type: 'bar', data: { labels: next.map(monthLabel), datasets: [
    { label: 'Acara', data: next.map(m => db.events.filter(e => (e.event_date || '').startsWith(m)).length), backgroundColor: '#b08d4c', borderRadius: 3 }
  ] }, options: { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }, plugins: { legend: { display: false } } } });
  if (db.events.length) {
    addChart(c5, { type: 'doughnut', data: { labels: Object.values(STATUS), datasets: [{ data: Object.keys(STATUS).map(s => db.events.filter(e => e.status === s).length),
      backgroundColor: ['#dcc48e', '#b08d4c', '#12233f'], borderWidth: 2, borderColor: '#fff' }] }, options: { plugins: { legend: { position: 'right', labels: small } } } });
  }
};

// ---------- Finance ----------
function openTxForm(type, row, preset = {}) {
  const isIn = type === 'masuk';
  openForm({
    title: (row ? 'Edit ' : 'Catat ') + (isIn ? 'pemasukan' : 'pengeluaran'),
    values: row || Object.assign({ txn_date: todayStr(), status: 'lunas' }, preset),
    fields: [
      { k: 'txn_date', label: 'Tanggal', type: 'date', required: true },
      { k: 'amount', label: 'Jumlah (Rp)', type: 'number', required: true, placeholder: '5000000' },
      { k: 'category', label: 'Kategori', type: 'select', options: opts(isIn ? INCOME_CATS : EXPENSE_CATS) },
      { k: 'term', label: 'Termin', type: 'select', options: opts(TERMS, '— Bukan termin —') },
      { k: 'event_id', label: 'Acara terkait', type: 'select', options: byId(db.events, 'couple_name', '— Operasional (bukan acara) —') },
      isIn ? { k: 'client_id', label: 'Klien', type: 'select', options: byId(db.clients, 'name', '— Tidak dipilih —') }
           : { k: 'vendor_id', label: 'Vendor', type: 'select', options: byId(db.vendors, 'name', '— Tidak dipilih —') },
      { k: 'status', label: 'Status', type: 'select', options: [{ value: 'lunas', label: 'Lunas' }, { value: 'belum', label: 'Belum dibayar' }] },
      { k: 'due_date', label: 'Jatuh tempo', type: 'date', show: v => v.status === 'belum' },
      { k: 'description', label: 'Keterangan', wide: true, placeholder: isIn ? 'Contoh: transfer DP 30%' : 'Contoh: DP dekorasi' }
    ],
    onSave: async out => {
      if (!(out.amount > 0)) return { message: 'Jumlah harus lebih dari 0.' };
      if (!out.txn_date) return { message: 'Tanggal wajib diisi.' };
      out.type = type;
      const { error } = row
        ? await sb.from('transactions').update(out).eq('id', row.id)
        : await sb.from('transactions').insert(Object.assign(out, { org_id: org.id }));
      if (error) return error;
      await loadAll();
    }
  });
}
function exportCsv(rows) {
  const safe = v => { const s = String(v ?? ''); return /^[=+\-@]/.test(s) ? "'" + s : s; };
  const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const headRow = ['Tanggal', 'Jenis', 'Kategori', 'Termin', 'Keterangan', 'Acara', 'Klien', 'Vendor', 'Jumlah', 'Status', 'Jatuh tempo'];
  const lines = rows.map(t => [t.txn_date, t.type === 'masuk' ? 'Pemasukan' : 'Pengeluaran', t.category, t.term, safe(t.description), safe(eventName(t.event_id)),
    safe(clientName(t.client_id)), safe(vendorName(t.vendor_id)), Number(t.amount), paid(t) ? 'Lunas' : 'Belum dibayar', t.due_date].map(esc).join(','));
  const blob = new Blob(['\ufeff' + [headRow.map(esc).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = el('a', { href: URL.createObjectURL(blob), download: 'transaksi-' + org.slug + (fin.month ? '-' + fin.month : '') + '.csv' });
  document.body.append(a); a.click(); a.remove();
}
PAGES.finance = function () {
  if (!can('finance', false)) return go({ top: 'db', sub: 'ringkasan' });
  const tx = db.transactions, today = todayStr(), edit = can('finance', true);
  const months = [...new Set([today.slice(0, 7), ...tx.map(t => t.txn_date.slice(0, 7))])].sort().reverse();
  const period = tx.filter(t => !fin.month || t.txn_date.startsWith(fin.month));
  const income = period.filter(t => t.type === 'masuk' && paid(t)), expense = period.filter(t => t.type === 'keluar' && paid(t));
  const totalIn = sum(income), totalOut = sum(expense);
  const byCat = rows => { const o = {}; rows.forEach(t => { o[t.category] = (o[t.category] || 0) + Number(t.amount); }); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
  const pl = (title, entries, total) => el('div', { class: 'panel' }, el('h3', {}, title),
    entries.length ? el('ul', { class: 'rows' }, entries.map(([c, v]) => el('li', {}, el('span', {}, c), el('span', { class: 'amt' }, money(v))))) : note('Belum ada.'),
    el('p', { style: 'margin-top:.4rem;font-weight:700;display:flex;justify-content:space-between' }, el('span', {}, 'Total'), el('span', {}, money(total))));
  const monthSel = el('select', { 'aria-label': 'Periode', onchange: e => { fin.month = e.target.value; render(); } },
    el('option', { value: '' }, 'Semua waktu'), months.map(m => el('option', { value: m }, monthLong(m))));
  monthSel.value = fin.month;
  const typeSel = el('select', { 'aria-label': 'Jenis transaksi', onchange: e => { fin.type = e.target.value; draw(); } },
    el('option', { value: '' }, 'Semua jenis'), el('option', { value: 'masuk' }, 'Pemasukan'), el('option', { value: 'keluar' }, 'Pengeluaran'));
  typeSel.value = fin.type;
  const search = el('input', { type: 'search', class: 'search', placeholder: 'Cari transaksi…', 'aria-label': 'Cari transaksi' });
  search.value = fin.q;
  const holder = el('div');
  let shown = [];
  const draw = () => {
    const q = fin.q.toLowerCase();
    shown = period.filter(t => (!fin.type || t.type === fin.type) &&
      (!q || [t.category, t.term, t.description, eventName(t.event_id), clientName(t.client_id), vendorName(t.vendor_id)].some(v => (v || '').toLowerCase().includes(q))));
    holder.replaceChildren(table([
      { label: 'Tanggal', cell: t => shortDate(t.txn_date) },
      { label: 'Kategori', cell: t => [el('b', {}, [t.category, t.term].filter(Boolean).join(' · ')), t.description && el('small', {}, t.description)] },
      { label: 'Terkait', cell: t => [eventName(t.event_id), clientName(t.client_id), vendorName(t.vendor_id)].filter(Boolean).join(' · ') || 'Operasional' },
      { label: 'Jumlah', num: true, cell: t => el('span', { class: 'amt ' + (t.type === 'masuk' ? 'in' : 'out') }, (t.type === 'masuk' ? '+' : '−') + money(t.amount)) },
      { label: 'Status', cell: t => {
        const late = !paid(t) && t.due_date && t.due_date < today;
        return [el('button', { class: 'badge ' + (paid(t) ? 'selesai' : late ? 'late' : 'warn'), type: 'button', title: 'Klik untuk mengubah status', onclick: need(async () => {
          if (!edit) return;
          const { error } = await sb.from('transactions').update({ status: paid(t) ? 'belum' : 'lunas' }).eq('id', t.id);
          if (error) return fail(error);
          loadAll();
        }) }, paid(t) ? 'Lunas' : late ? 'Terlambat' : 'Belum dibayar'), !paid(t) && t.due_date && el('small', {}, 'Jatuh tempo ' + shortDate(t.due_date))];
      } },
      { label: '', ops: true, cell: t => edit && [link('Edit', need(() => openTxForm(t.type, t))), link('Hapus', need(async () => {
        if (!confirm('Hapus transaksi ' + t.category + ' sebesar ' + money(t.amount) + '?')) return;
        const { error } = await sb.from('transactions').delete().eq('id', t.id);
        if (error) return fail(error);
        loadAll();
      }), 'red')] }
    ], shown, tx.length ? 'Tidak ada transaksi pada filter ini.' : 'Belum ada transaksi. Catat pemasukan atau pengeluaran pertama Anda.'));
  };
  search.addEventListener('input', () => { fin.q = search.value.trim(); draw(); });

  $('#view').replaceChildren(
    head('Finance', 'Pembukuan perusahaan: pemasukan klien, pembayaran vendor, dan biaya operasional.' + (pro() ? '' : ' 🔒 Mencatat transaksi termasuk paket berlangganan.'),
      edit && btn('+ Pemasukan', need(() => openTxForm('masuk'))), edit && btn('+ Pengeluaran', need(() => openTxForm('keluar')), 'ghost')),
    el('div', { class: 'stats' },
      stat(money(totalIn), 'Pemasukan (lunas)'), stat(money(totalOut), 'Pengeluaran (lunas)'),
      stat(money(totalIn - totalOut), 'Laba bersih', totalIn - totalOut < 0 ? 'neg' : 'pos'),
      stat(money(sum(tx.filter(t => t.type === 'masuk' && !paid(t)))), 'Piutang klien'),
      stat(money(sum(tx.filter(t => t.type === 'keluar' && !paid(t)))), 'Utang vendor')),
    el('div', { class: 'toolbar' }, monthSel, typeSel, search, btn('Ekspor CSV', () => exportCsv(shown), 'ghost small')),
    holder,
    el('div', { class: 'grid2' }, pl('Pemasukan per kategori', byCat(income), totalIn), pl('Pengeluaran per kategori', byCat(expense), totalOut))
  );
  draw();
};

// ---------- HRIS ----------
PAGES.hris = async function () {
  const edit = can('hris', true), owner = role === 'owner';
  const [pv, mem, inv] = await Promise.all([
    can('hris', false) ? sb.from('employee_private').select('*').eq('org_id', org.id) : { data: [] },
    sb.from('org_members').select('*').eq('org_id', org.id),
    owner ? sb.from('org_invites').select('*').eq('org_id', org.id) : { data: [] }
  ]);
  for (const r of [pv, mem, inv]) if (r.error) return fail(r.error);
  if (!here('hris')) return;
  const priv = Object.fromEntries(pv.data.map(p => [p.employee_id, p]));
  const lower = s => (s || '').toLowerCase();
  const memberOf = e => mem.data.find(m => lower(m.email) === lower(e.email) && e.email);
  const inviteOf = e => inv.data.find(i => lower(i.email) === lower(e.email) && e.email);
  const access = e => !e.hub_access ? ['Tanpa akses', ''] : memberOf(e) ? ['Aktif', 'on'] : inviteOf(e) ? ['Diundang', 'warn'] : ['Belum diundang', 'late'];
  const dropAccess = async e => {
    const m = memberOf(e), i = inviteOf(e);
    if (m && m.user_id !== user.id) await sb.from('org_members').delete().eq('org_id', org.id).eq('user_id', m.user_id);
    if (i) await sb.from('org_invites').delete().eq('id', i.id);
  };

  const openEmp = row => openForm({
    title: row ? 'Edit data pegawai' : 'Tambah tim',
    values: row ? Object.assign({}, row, priv[row.id] || {}) : {},
    fields: [
      { k: 'full_name', label: 'Nama lengkap', required: true },
      { k: 'employee_no', label: 'No. pegawai' },
      { k: 'job_role_id', label: 'Pegawai apa (role)', type: 'select', options: byId(db.roles, 'name', '— Pilih role —'), hint: 'Daftar role diatur di subtab Roles.' },
      { k: 'phone', label: 'No. telepon / WhatsApp', type: 'tel', placeholder: '0812xxxxxxxx' },
      { k: 'email', label: 'Email', type: 'email', hint: 'Wajib bila pegawai ini akan diberi akses ke hub.' },
      { k: 'nik', label: 'No. KTP (NIK)' },
      { k: 'address', label: 'Alamat lengkap', type: 'textarea' }
    ],
    onSave: async out => {
      if (!out.full_name) return { message: 'Nama lengkap wajib diisi.' };
      const { nik, address, ...emp } = out;
      emp.phone = normPhone(emp.phone);
      emp.email = emp.email ? emp.email.toLowerCase() : null;
      const res = row
        ? await sb.from('employees').update(emp).eq('id', row.id).select().single()
        : await sb.from('employees').insert(Object.assign(emp, { org_id: org.id })).select().single();
      if (res.error) return res.error;
      const p = await sb.from('employee_private').upsert({ employee_id: res.data.id, org_id: org.id, nik, address });
      if (p.error) return p.error;
      await loadAll();
    }
  });

  const openAccess = e => openForm({
    title: 'Akses hub: ' + e.full_name,
    values: Object.assign({ hub_access: e.hub_access }, Object.fromEntries(FEATURES.map(([k]) => ['p_' + k, e.perms?.[k] || '']))),
    fields: [
      { k: 'hub_access', label: 'Boleh masuk ke Melda Hub', type: 'checkbox' },
      ...FEATURES.map(([k, label]) => ({ k: 'p_' + k, label, type: 'select', show: v => v.hub_access,
        options: [{ value: '', label: 'Tidak ada akses' }, { value: 'view', label: 'Lihat saja' }, { value: 'edit', label: 'Lihat dan edit' }] }))
    ],
    onSave: async out => {
      if (out.hub_access && !e.email) return { message: 'Isi email pegawai ini dulu lewat tombol Edit.' };
      if (out.hub_access && !pro()) { upgrade(); return { message: 'memberi akses tim termasuk paket berlangganan.' }; }
      const perms = {};
      for (const [k] of FEATURES) if (out['p_' + k]) perms[k] = out['p_' + k];
      const { error } = await sb.from('employees').update({ hub_access: out.hub_access, perms: out.hub_access ? perms : {} }).eq('id', e.id);
      if (error) return error;
      if (out.hub_access && !memberOf(e) && !inviteOf(e)) {
        const i = await sb.from('org_invites').insert({ org_id: org.id, org_name: org.name, email: e.email.toLowerCase(), role: 'staff' });
        if (i.error) return i.error;
        toast('Undangan dibuat. Minta ' + e.full_name + ' mendaftar di Melda Hub dengan email ' + e.email + ', lalu menekan Gabung.');
      } else if (!out.hub_access) await dropAccess(e);
      await loadAll();
    }
  });

  const search = el('input', { type: 'search', class: 'search', placeholder: 'Cari pegawai…', 'aria-label': 'Cari pegawai' });
  const roleSel = el('select', { 'aria-label': 'Filter role' }, el('option', { value: '' }, 'Semua role'), db.roles.map(r => el('option', { value: r.id }, r.name)));
  const holder = el('div');
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    const rows = db.employees.filter(e => (!roleSel.value || e.job_role_id === roleSel.value) &&
      (!q || [e.full_name, e.employee_no, e.phone, e.email].some(v => (v || '').toLowerCase().includes(q))));
    holder.replaceChildren(table([
      { label: 'Nama', cell: e => [el('b', {}, e.full_name), e.employee_no && el('small', {}, 'No. ' + e.employee_no)] },
      { label: 'Role', cell: e => roleName(e.job_role_id) || '—' },
      { label: 'Telepon', cell: e => waLink(e.phone) },
      { label: 'Email', cell: e => e.email || '—' },
      can('hris', false) && { label: 'KTP / alamat', cell: e => [priv[e.id]?.nik || '—', priv[e.id]?.address && el('small', {}, priv[e.id].address)] },
      { label: 'Akses hub', cell: e => { const [t, c] = access(e); return el('span', { class: 'badge ' + c }, t); } },
      { label: '', ops: true, cell: e => [edit && link('Edit', () => openEmp(e)), owner && link('Akses', () => openAccess(e)),
        edit && link('Hapus', async () => {
          if (!confirm('Hapus ' + e.full_name + ' dari HRIS? Namanya akan hilang dari PIC rundown dan anggaran.')) return;
          if (owner && e.hub_access) await dropAccess(e);
          const { error } = await sb.from('employees').delete().eq('id', e.id);
          if (error) return fail(error);
          loadAll();
        }, 'red')] }
    ].filter(Boolean), rows, db.employees.length ? 'Tidak ada yang cocok.' : 'Belum ada pegawai. Klik "Tambah tim".'));
  };
  search.addEventListener('input', draw); roleSel.addEventListener('change', draw);

  $('#view').replaceChildren(
    head('HRIS', 'Data tim. Pegawai di sini muncul sebagai pilihan PIC di rundown dan anggaran. Akses ke hub diatur pemilik lewat tombol Akses.',
      edit && btn('+ Tambah tim', () => openEmp())),
    el('div', { class: 'toolbar' }, search, roleSel),
    holder
  );
  draw();
};

// ---------- Vendor dan Klien ----------
function openCatalog(v) {
  const edit = can('vendor', true);
  const files = v.files || [];
  const save = async next => {
    const { error } = await sb.from('vendors').update({ files: next }).eq('id', v.id);
    if (error) return fail(error);
    v.files = next; openCatalog(v); loadAll();
  };
  const input = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,application/pdf', onchange: async e => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast('Ukuran file maksimal 5 MB.');
    const path = org.id + '/' + v.id + '/' + Date.now() + '-' + file.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-60);
    toast('Mengunggah…');
    const { error } = await sb.storage.from('vendor-files').upload(path, file, { contentType: file.type });
    if (error) return fail(error);
    save([...files, { path, name: file.name, type: file.type }]);
  } });
  openPanel('Katalog ' + v.name,
    files.length
      ? el('ul', { class: 'rows' }, files.map(f => el('li', {},
          el('div', {}, el('b', {}, f.name), el('small', {}, f.type === 'application/pdf' ? 'PDF' : 'Foto')),
          el('div', { class: 'actions' },
            link('Buka', async () => {
              const { data, error } = await sb.storage.from('vendor-files').createSignedUrl(f.path, 600);
              if (error) return fail(error);
              window.open(data.signedUrl, '_blank', 'noopener');
            }),
            edit && link('Hapus', async () => {
              if (!confirm('Hapus file "' + f.name + '"?')) return;
              const { error } = await sb.storage.from('vendor-files').remove([f.path]);
              if (error) return fail(error);
              save(files.filter(x => x.path !== f.path));
            }, 'red')))))
      : note('Belum ada katalog untuk vendor ini.'),
    edit && el('label', {}, 'Tambah foto atau PDF katalog (maksimal 5 MB)', input));
}

const CONTACT_FIELDS = [
  { k: 'phone', label: 'Nomor WhatsApp', type: 'tel', placeholder: '0812xxxxxxxx' },
  { k: 'email', label: 'Email', type: 'email' }
];
const ENTITIES = {
  clients: { feature: 'klien', title: 'Klien', one: 'klien', sub: 'Database klien. Hanya terlihat oleh tim Anda.',
    fields: [{ k: 'name', label: 'Nama klien', required: true, placeholder: 'Rania Putri' }, ...CONTACT_FIELDS,
      { k: 'address', label: 'Alamat' }, { k: 'notes', label: 'Catatan', type: 'textarea' },
      { k: 'wa_consent', label: 'Bersedia menerima pesan WhatsApp', type: 'checkbox' }] },
  vendors: { feature: 'vendor', title: 'Vendor', one: 'vendor', sub: 'Database vendor beserta katalognya. Tugaskan vendor ke acara dari halaman acara.',
    fields: [{ k: 'name', label: 'Nama vendor', required: true, placeholder: 'Dapur Kenanga Catering' },
      { k: 'category', label: 'Kategori', type: 'select', options: opts(VENDOR_CATEGORIES, '— Pilih kategori —') },
      { k: 'contact_person', label: 'Nama kontak' }, ...CONTACT_FIELDS,
      { k: 'notes', label: 'Catatan (isi paket, harga)', type: 'textarea' },
      { k: 'wa_consent', label: 'Bersedia menerima pesan WhatsApp', type: 'checkbox' }] }
};
function entityPage(kind) {
  const cfg = ENTITIES[kind], isVendor = kind === 'vendors', edit = can(cfg.feature, true), showMoney = can('finance', false);
  const openEntity = row => openForm({
    title: (row ? 'Edit ' : 'Tambah ') + cfg.one, fields: cfg.fields, values: row || {},
    onSave: async out => {
      if (!out.name) return { message: 'Nama wajib diisi.' };
      out.phone = normPhone(out.phone);
      out.email = out.email ? out.email.toLowerCase() : null;
      const { error } = row ? await sb.from(kind).update(out).eq('id', row.id) : await sb.from(kind).insert(Object.assign(out, { org_id: org.id }));
      if (error) return error;
      await loadAll();
    }
  });
  const search = el('input', { type: 'search', class: 'search', placeholder: 'Cari ' + cfg.one + '…', 'aria-label': 'Cari ' + cfg.one });
  const catSel = el('select', { 'aria-label': 'Filter kategori' }, el('option', { value: '' }, 'Semua kategori'), VENDOR_CATEGORIES.map(c => el('option', { value: c }, c)));
  const waSel = el('select', { 'aria-label': 'Filter WhatsApp' }, el('option', { value: '' }, 'Semua kontak'), el('option', { value: 'ya' }, 'Setuju dikirimi pesan'), el('option', { value: 'tidak' }, 'Belum setuju'));
  const holder = el('div');
  const totalOf = r => sum(db.transactions.filter(t => paid(t) && (isVendor ? t.vendor_id === r.id : t.client_id === r.id)));
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    const rows = db[kind].filter(r => (!isVendor || !catSel.value || r.category === catSel.value) &&
      (!waSel.value || (waSel.value === 'ya') === !!r.wa_consent) &&
      (!q || [r.name, r.phone, r.email, r.category, r.contact_person, r.notes].some(v => (v || '').toLowerCase().includes(q))));
    holder.replaceChildren(table([
      { label: 'Nama', cell: r => [el('b', {}, r.name), isVendor ? r.contact_person && el('small', {}, r.contact_person) : r.address && el('small', {}, r.address)] },
      isVendor && { label: 'Kategori', cell: r => r.category || '—' },
      { label: 'WhatsApp', cell: r => [waLink(r.phone), r.phone && !r.wa_consent && el('small', {}, 'Belum setuju dikirimi pesan')] },
      { label: 'Email', cell: r => r.email || '—' },
      isVendor && { label: 'Katalog', cell: r => link((r.files || []).length ? (r.files.length + ' file') : (edit ? 'Unggah' : '—'), () => openCatalog(r)) },
      !isVendor && { label: 'Acara', cell: r => String(db.events.filter(e => e.client_id === r.id).length) },
      showMoney && { label: isVendor ? 'Total dibayar' : 'Total diterima', num: true, cell: r => money(totalOf(r)) },
      { label: '', ops: true, cell: r => edit && [link('Edit', () => openEntity(r)), link('Hapus', async () => {
        const extra = isVendor ? ' Vendor ini juga akan dilepas dari semua acara.' : ' Acara yang ditautkan ke klien ini tidak ikut terhapus.';
        if (!confirm('Hapus ' + cfg.one + ' "' + r.name + '"?' + extra)) return;
        const { error } = await sb.from(kind).delete().eq('id', r.id);
        if (error) return fail(error);
        loadAll();
      }, 'red')] }
    ].filter(Boolean), rows, db[kind].length ? 'Tidak ada yang cocok dengan filter.' : 'Belum ada ' + cfg.one + '.'));
  };
  for (const n of [search, catSel, waSel]) n.addEventListener(n === search ? 'input' : 'change', draw);
  $('#view').replaceChildren(
    head(cfg.title, cfg.sub, edit && btn('+ Tambah ' + cfg.one, () => openEntity())),
    el('div', { class: 'toolbar' }, search, isVendor && catSel, waSel),
    holder
  );
  draw();
}
PAGES.vendor = () => entityPage('vendors');
PAGES.klien = () => entityPage('clients');

// ---------- Roles ----------
let roleSelId = null;
PAGES.roles = function () {
  const edit = can('roles', true);
  const r = db.roles.find(x => x.id === roleSelId) || db.roles[0];
  const openRole = row => openForm({
    title: row ? 'Edit role' : 'Tambah role custom', values: row || {},
    fields: [
      { k: 'name', label: 'Nama role', required: true, placeholder: 'Contoh: Kids Corner PIC', hint: row ? 'Mengganti nama tidak mengubah rundown dan pustaka event yang sudah memakai nama lama.' : null },
      { k: 'description', label: 'Keterangan role', type: 'textarea', rows: 4 }],
    onSave: async out => {
      if (!out.name) return { message: 'Nama role wajib diisi.' };
      const res = row ? await sb.from('job_roles').update(out).eq('id', row.id).select().single()
        : await sb.from('job_roles').insert(Object.assign(out, { org_id: org.id })).select().single();
      if (res.error) return res.error;
      roleSelId = res.data.id;
      await loadAll();
    }
  });
  const sel = el('select', { 'aria-label': 'Pilih role', style: 'max-width:340px', onchange: e => { roleSelId = e.target.value; render(); } }, db.roles.map(x => el('option', { value: x.id }, x.name)));
  if (r) sel.value = r.id;
  const staff = r ? db.employees.filter(e => e.job_role_id === r.id) : [];
  const used = r ? db.activities.filter(a => (a.roles || []).includes(r.name)).length : 0;
  $('#view').replaceChildren(
    head('Roles', 'Peran kerja di WO Anda. Dipakai di HRIS, pustaka event, dan rundown acara.', edit && btn('+ Tambah role custom', () => openRole())),
    r ? el('div', { class: 'panel' },
      el('div', { class: 'head' }, sel, edit && el('div', { class: 'actions' }, btn('Edit', () => openRole(r), 'ghost small'), btn('Hapus', async () => {
        if (!confirm('Hapus role "' + r.name + '"? Pegawai dengan role ini menjadi tanpa role.')) return;
        const { error } = await sb.from('job_roles').delete().eq('id', r.id);
        if (error) return fail(error);
        roleSelId = null; loadAll();
      }, 'danger small'))),
      el('h3', {}, r.name),
      el('p', {}, r.description || 'Belum ada keterangan.'),
      el('dl', { class: 'kv', style: 'margin-top:.7rem' },
        el('dt', {}, 'Pegawai dengan role ini'), el('dd', {}, staff.length ? staff.map(e => e.full_name).join(', ') : 'Belum ada'),
        el('dt', {}, 'Dipakai di pustaka event'), el('dd', {}, used + ' kegiatan')))
      : el('div', { class: 'empty' }, 'Belum ada role.'),
    el('div', { class: 'panel' }, el('h3', {}, 'Semua role (' + db.roles.length + ')'),
      el('div', { class: 'actions' }, db.roles.map(x => el('button', { class: 'badge ' + (r && x.id === r.id ? 'on' : ''), type: 'button', onclick: () => { roleSelId = x.id; render(); } }, x.name))))
  );
};

// ---------- Event (pustaka kegiatan rundown per agama dan adat) ----------
let tradSel = null;
function openActivityForm(row, tradition) {
  const trads = [...new Set(db.activities.map(a => a.tradition))];
  openForm({
    title: row ? 'Edit kegiatan' : 'Tambah event custom', values: row || { tradition },
    fields: [
      { k: 'tradition', label: 'Agama / adat', type: 'select', options: opts(trads) },
      { k: '_new', label: 'Atau buat kelompok baru', virtual: true, placeholder: 'Contoh: Adat Palembang' },
      { k: 'name', label: 'Nama kegiatan', required: true, wide: true, placeholder: 'Contoh: Sungkem kepada orang tua' },
      { k: 'description', label: 'Keterangan kegiatan', type: 'textarea' },
      { k: 'equipment', label: 'Peralatan', type: 'textarea' },
      { k: 'roles', label: 'Roles yang bekerja', type: 'multi', options: opts(db.roles.map(r => r.name)) }],
    onSave: async (out, shown) => {
      if (shown._new) out.tradition = shown._new;
      if (!out.name || !out.tradition) return { message: 'Nama kegiatan dan agama/adat wajib diisi.' };
      const { error } = row ? await sb.from('activity_library').update(out).eq('id', row.id)
        : await sb.from('activity_library').insert(Object.assign(out, { org_id: org.id, sort: 999 }));
      if (error) return error;
      tradSel = out.tradition;
      await loadAll();
    }
  });
}
PAGES.eventlib = function () {
  const edit = can('eventlib', true);
  const trads = [...new Set(db.activities.map(a => a.tradition))];
  const cur = trads.includes(tradSel) ? tradSel : trads[0];
  const sel = el('select', { 'aria-label': 'Agama atau adat', onchange: e => { tradSel = e.target.value; render(); } }, trads.map(t => el('option', { value: t }, t)));
  if (cur) sel.value = cur;
  const rows = db.activities.filter(a => a.tradition === cur);
  $('#view').replaceChildren(
    head('Event', 'Pustaka kegiatan rundown per agama dan adat. Semua bisa diedit; nama dan urutan prosesi adat bisa berbeda antar daerah.',
      edit && btn('+ Tambah event custom', () => openActivityForm(null, cur))),
    el('div', { class: 'toolbar' }, sel, el('span', { class: 'note' }, rows.length + ' kegiatan')),
    table([
      { label: 'Kegiatan', cell: a => [el('b', {}, a.name), a.description && el('small', {}, a.description)] },
      { label: 'Peralatan', cell: a => a.equipment || '—' },
      { label: 'Roles yang bekerja', cell: a => (a.roles || []).length ? el('div', { class: 'actions' }, a.roles.map(r => el('span', { class: 'badge' }, r))) : '—' },
      { label: '', ops: true, cell: a => edit && [link('Edit', () => openActivityForm(a)), link('Hapus', async () => {
        if (!confirm('Hapus kegiatan "' + a.name + '" dari pustaka?')) return;
        const { error } = await sb.from('activity_library').delete().eq('id', a.id);
        if (error) return fail(error);
        loadAll();
      }, 'red')] }
    ], rows, 'Belum ada kegiatan di kelompok ini.')
  );
};

// ---------- Checklist (pipeline dan pustaka isian) ----------
PAGES.checklistlib = function () {
  const edit = can('checklistlib', true);
  const stages = db.stages;
  const swap = async (a, b) => {
    const r = await Promise.all([sb.from('checklist_stages').update({ position: b.position }).eq('id', a.id), sb.from('checklist_stages').update({ position: a.position }).eq('id', b.id)]);
    const bad = r.find(x => x.error);
    if (bad) return fail(bad.error);
    loadAll();
  };
  const openStage = row => openForm({
    title: row ? 'Edit tahap pipeline' : 'Tambah tahap pipeline', values: row || {},
    fields: [{ k: 'name', label: 'Nama tahap', required: true, placeholder: 'Contoh: Menunggu vendor' },
      { k: 'is_done', label: 'Kartu di tahap ini dihitung selesai', type: 'checkbox' }],
    onSave: async out => {
      if (!out.name) return { message: 'Nama tahap wajib diisi.' };
      const { error } = row ? await sb.from('checklist_stages').update(out).eq('id', row.id)
        : await sb.from('checklist_stages').insert(Object.assign(out, { org_id: org.id, position: stages.length ? Math.max(...stages.map(s => s.position)) + 1 : 0 }));
      if (error) return error;
      await loadAll();
    }
  });
  const cats = [...new Set(db.templates.map(t => t.category))];
  const openTpl = row => openForm({
    title: row ? 'Edit isian checklist' : 'Tambah isian checklist', values: row || { audience: 'klien' },
    fields: [
      { k: 'category', label: 'Kategori', type: 'select', options: opts(cats) },
      { k: '_new', label: 'Atau kategori baru', virtual: true },
      { k: 'title', label: 'Isian', required: true, wide: true, placeholder: 'Contoh: Telepon vendor tenda' },
      { k: 'audience', label: 'Untuk', type: 'select', options: [{ value: 'klien', label: 'Mempelai (tampil di tautan klien)' }, { value: 'internal', label: 'Internal tim' }] }],
    onSave: async (out, shown) => {
      if (shown._new) out.category = shown._new;
      if (!out.title || !out.category) return { message: 'Kategori dan isian wajib diisi.' };
      const { error } = row ? await sb.from('checklist_templates').update(out).eq('id', row.id)
        : await sb.from('checklist_templates').insert(Object.assign(out, { org_id: org.id }));
      if (error) return error;
      await loadAll();
    }
  });
  const catSel = el('select', { 'aria-label': 'Filter kategori' }, el('option', { value: '' }, 'Semua kategori'), cats.map(c => el('option', { value: c }, c)));
  const audSel = el('select', { 'aria-label': 'Filter tujuan' }, el('option', { value: '' }, 'Mempelai dan internal'), el('option', { value: 'klien' }, 'Untuk mempelai'), el('option', { value: 'internal' }, 'Internal'));
  const search = el('input', { type: 'search', class: 'search', placeholder: 'Cari isian…', 'aria-label': 'Cari isian' });
  const holder = el('div');
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    holder.replaceChildren(table([
      { label: 'Kategori', cell: t => t.category },
      { label: 'Isian', cell: t => t.title },
      { label: 'Untuk', cell: t => el('span', { class: 'badge ' + (t.audience === 'klien' ? 'warn' : '') }, t.audience === 'klien' ? 'Mempelai' : 'Internal') },
      { label: '', ops: true, cell: t => edit && [link('Edit', () => openTpl(t)), link('Hapus', async () => {
        const { error } = await sb.from('checklist_templates').delete().eq('id', t.id);
        if (error) return fail(error);
        loadAll();
      }, 'red')] }
    ], db.templates.filter(t => (!catSel.value || t.category === catSel.value) && (!audSel.value || t.audience === audSel.value) && (!q || t.title.toLowerCase().includes(q))),
    'Belum ada isian.'));
  };
  for (const n of [catSel, audSel]) n.addEventListener('change', draw);
  search.addEventListener('input', draw);

  $('#view').replaceChildren(
    head('Checklist', 'Tahap pipeline dan pustaka isian persiapan. Dipakai di tab Checklist tiap acara.', edit && btn('+ Tambah isian', () => openTpl())),
    el('div', { class: 'panel' },
      el('div', { class: 'head' }, el('h3', {}, 'Tahap pipeline'), edit && btn('+ Tahap', () => openStage(), 'ghost small')),
      el('div', { class: 'actions' }, stages.map((s, i) => el('div', { class: 'card', style: 'min-width:170px' },
        el('b', {}, (i + 1) + '. ' + s.name), el('small', {}, s.is_done ? 'Dihitung selesai' : 'Belum selesai'),
        edit && el('div', { class: 'actions' },
          i > 0 && link('←', () => swap(s, stages[i - 1])), i < stages.length - 1 && link('→', () => swap(s, stages[i + 1])),
          link('Edit', () => openStage(s)),
          link('Hapus', async () => {
            if (!confirm('Hapus tahap "' + s.name + '"? Kartu di tahap ini pindah ke tahap pertama.')) return;
            const { error } = await sb.from('checklist_stages').delete().eq('id', s.id);
            if (error) return fail(error);
            loadAll();
          }, 'red'))))),
      note('Urutan tahap di sini adalah urutan kolom pipeline di tiap acara. Geser dengan tombol panah.', 'margin-top:.5rem')),
    el('div', { class: 'toolbar' }, search, catSel, audSel),
    holder
  );
  draw();
};
