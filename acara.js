// Melda Hub — tab Acara, halaman tautan klien, dan pemicu awal aplikasi.

// ---------- Daftar acara ----------
let evFilter = { q: '', status: '' };
function openEventForm(ev) {
  if (!ev && !pro() && db.events.filter(e => e.status !== 'selesai').length >= 2) return upgrade();
  openForm({
    title: ev ? 'Edit acara' : 'Acara baru',
    values: ev || {},
    fields: [
      { k: 'couple_name', label: 'Nama pasangan', required: true, placeholder: 'Budi & Rania' },
      { k: 'slug', label: 'Alamat tautan klien', placeholder: 'budi-rania', hint: 'Kosongkan untuk dibuat otomatis.' },
      { k: 'event_date', label: 'Tanggal acara', type: 'date' },
      { k: 'venue', label: 'Lokasi' },
      { k: 'status', label: 'Status', type: 'select', initial: 'persiapan', options: Object.entries(STATUS).map(([value, label]) => ({ value, label })) },
      { k: 'client_id', label: 'Klien', type: 'select', options: byId(db.clients, 'name', '— Belum dipilih —') },
      can('finance', false) && { k: 'contract_value', label: 'Nilai kontrak dengan klien (Rp)', type: 'number', placeholder: '85000000' },
      { k: 'budget_target', label: 'Target anggaran pernikahan (Rp)', type: 'number', placeholder: '60000000' }
    ],
    onSave: async out => {
      if (!out.couple_name) return { message: 'Nama pasangan wajib diisi.' };
      out.slug = slugify(out.slug || out.couple_name);
      if (!out.slug) return { message: 'Alamat tautan tidak valid.' };
      const { error } = ev ? await sb.from('events').update(out).eq('id', ev.id) : await sb.from('events').insert(Object.assign(out, { org_id: org.id }));
      if (error) return /duplicate key/i.test(error.message) ? { message: 'alamat tautan itu sudah dipakai acara lain. Ubah kolom alamat tautan.' } : error;
      await loadAll();
    }
  });
}
PAGES.events = function () {
  const edit = can('acara', true);
  const search = el('input', { type: 'search', class: 'search', placeholder: 'Cari acara…', 'aria-label': 'Cari acara' });
  search.value = evFilter.q;
  const statusSel = el('select', { 'aria-label': 'Filter status' }, el('option', { value: '' }, 'Semua status'), Object.entries(STATUS).map(([v, l]) => el('option', { value: v }, l)));
  statusSel.value = evFilter.status;
  const holder = el('div');
  const draw = () => {
    const q = evFilter.q.toLowerCase();
    const rows = db.events.filter(e => (!evFilter.status || e.status === evFilter.status) && (!q || [e.couple_name, e.venue, clientName(e.client_id)].some(v => (v || '').toLowerCase().includes(q))));
    holder.replaceChildren(rows.length
      ? el('div', { class: 'grid4' }, rows.map(ev => {
          const n = db.requests.filter(r => r.event_id === ev.id && r.status === 'menunggu').length;
          return el('button', { class: 'card', type: 'button', onclick: () => go({ top: 'acara', id: ev.id }) },
            el('div', { class: 'actions' }, el('span', { class: 'badge ' + ev.status }, STATUS[ev.status]), ev.share_enabled && el('span', { class: 'badge warn' }, 'Tautan aktif'),
              n > 0 && el('span', { class: 'badge late' }, n + ' permintaan')),
            el('h3', {}, ev.couple_name),
            el('small', {}, shortDate(ev.event_date) + ' · ' + countdown(ev.event_date)),
            el('small', {}, [ev.venue, clientName(ev.client_id)].filter(Boolean).join(' · ') || 'Lokasi belum diisi'));
        }))
      : el('div', { class: 'empty' }, db.events.length ? 'Tidak ada acara yang cocok.' : 'Belum ada acara. Klik "Acara baru" untuk menambahkan pernikahan pertama Anda.'));
  };
  search.addEventListener('input', () => { evFilter.q = search.value.trim(); draw(); });
  statusSel.addEventListener('change', () => { evFilter.status = statusSel.value; draw(); });
  $('#view').replaceChildren(
    el('div', { class: 'head' }, el('div', {}, el('h2', {}, 'Acara'), el('p', {}, pro() ? db.events.length + ' acara' : 'Paket gratis: maksimal 2 acara aktif.')),
      el('div', { class: 'actions' }, search, statusSel, edit && btn('+ Acara baru', () => openEventForm()))),
    holder);
  draw();
};

// ---------- Halaman satu acara ----------
PAGES.event = function () {
  const ev = db.events.find(e => e.id === route.id);
  if (!ev) return go({ top: 'acara' });
  const tab = route.tab || 'ringkasan', edit = can('acara', true);
  const box = el('div', {}, note('Memuat…'));
  $('#view').replaceChildren(
    el('div', { class: 'head' },
      el('div', { class: 'crumb' }, link('← Acara', () => go({ top: 'acara' })), el('h2', {}, ev.couple_name),
        el('span', { class: 'badge ' + ev.status }, STATUS[ev.status]),
        el('small', {}, [shortDate(ev.event_date), ev.venue, clientName(ev.client_id) && 'Klien: ' + clientName(ev.client_id)].filter(Boolean).join(' · '))),
      edit && el('div', { class: 'actions' }, btn('Edit', () => openEventForm(ev), 'ghost small'),
        btn('Hapus', async () => {
          if (!confirm('Hapus acara "' + ev.couple_name + '" beserta rundown, checklist, anggaran, permintaan, dan penugasan vendornya? Transaksi terkait tetap tersimpan. Tindakan ini tidak bisa dibatalkan.')) return;
          const { error } = await sb.from('events').delete().eq('id', ev.id);
          if (error) return fail(error);
          route = { top: 'acara', id: null, tab: null }; loadAll();
        }, 'danger small'))),
    box);
  (EVENT_TABS[tab] || tabOverview)(ev, box);
};

function ckProgress(items) {
  const done = items.filter(c => { const s = db.stages.find(x => x.id === c.stage_id); return s ? s.is_done : c.done; }).length;
  return { total: items.length, done, pct: items.length ? Math.round(done / items.length * 100) : 0 };
}

async function tabOverview(ev, box) {
  const [cl, vd] = await Promise.all([
    sb.from('checklist_items').select('stage_id, done, audience').eq('event_id', ev.id),
    sb.from('event_vendors').select('status').eq('event_id', ev.id)
  ]);
  if (cl.error) return fail(cl.error);
  if (vd.error) return fail(vd.error);
  if (!box.isConnected) return;
  const pk = ckProgress(cl.data.filter(c => c.audience === 'klien')), pi = ckProgress(cl.data.filter(c => c.audience === 'internal'));
  const url = location.origin + '/' + org.slug + '/' + ev.slug;
  const tx = db.transactions.filter(t => t.event_id === ev.id), showFin = can('finance', false);
  const contract = Number(ev.contract_value) || 0, received = sum(tx.filter(t => t.type === 'masuk' && paid(t))), cost = sum(tx.filter(t => t.type === 'keluar'));
  const share = el('input', { type: 'checkbox', checked: ev.share_enabled, disabled: !can('acara', true), onchange: async e => {
    const { error } = await sb.from('events').update({ share_enabled: e.target.checked }).eq('id', ev.id);
    if (error) return fail(error);
    toast(e.target.checked ? 'Tautan klien diaktifkan.' : 'Tautan klien dimatikan.');
    loadAll();
  } });
  box.replaceChildren(
    el('div', { class: 'stats' },
      stat(countdown(ev.event_date), 'Menuju hari-H'),
      stat(pk.pct + '%', 'Checklist mempelai (' + pk.done + '/' + pk.total + ')'),
      stat(pi.pct + '%', 'Checklist internal (' + pi.done + '/' + pi.total + ')'),
      stat(vd.data.filter(v => v.status !== 'dihubungi').length + '/' + vd.data.length, 'Vendor sudah deal'),
      showFin && [stat(contract ? money(contract) : '—', 'Nilai kontrak'), stat(money(received), 'Sudah diterima'),
        stat(contract ? money(contract - received) : '—', 'Sisa tagihan klien'), stat(money(cost), 'Total biaya'),
        stat(money((contract || received) - cost), contract ? 'Proyeksi laba' : 'Laba sementara', (contract || received) - cost < 0 ? 'neg' : 'pos')]),
    el('div', { class: 'grid2' },
      el('div', { class: 'panel' }, el('h3', {}, 'Tautan klien'),
        el('label', { class: 'check', style: 'margin-top:0' }, share, 'Aktifkan tautan untuk pengantin'),
        el('p', { style: 'margin-top:.5rem' }, el('code', {}, url)),
        el('div', { class: 'actions', style: 'margin-top:.5rem' },
          btn('Salin tautan', async () => { try { await navigator.clipboard.writeText(url); toast('Tautan disalin.'); } catch (e) { toast('Salin manual: ' + url); } }, 'small'),
          ev.share_enabled && el('a', { class: 'btn ghost small', href: url, target: '_blank', rel: 'noopener' }, 'Buka')),
        note('Pemegang tautan bisa melihat progres checklist mempelai, status vendor, dan rundown, serta mengirim permintaan. Angka uang, nomor HP, dan alamat tidak ditampilkan.', 'margin-top:.5rem')),
      el('div', { class: 'panel' }, el('h3', {}, 'Progres persiapan'),
        el('p', {}, 'Untuk mempelai: ', el('b', {}, pk.pct + '%')), bar(pk.pct),
        el('p', { style: 'margin-top:.6rem' }, 'Internal tim: ', el('b', {}, pi.pct + '%')), bar(pi.pct),
        note(cl.data.length ? 'Geser kartu di tab Checklist untuk memperbarui progres.' : 'Checklist masih kosong. Tambahkan kartu di tab Checklist.', 'margin-top:.6rem')))
  );
}

// ---------- Rundown: kegiatan, peralatan, roles, dan PIC dari HRIS ----------
async function tabRundown(ev, box) {
  const { data, error } = await sb.from('rundown_items').select('*').eq('event_id', ev.id).order('start_time');
  if (error) return fail(error);
  if (!box.isConnected) return;
  const edit = can('acara', true), redraw = () => tabRundown(ev, box);
  const empOpts = db.employees.map(e => ({ value: e.id, label: e.full_name + (roleName(e.job_role_id) ? ' · ' + roleName(e.job_role_id) : '') }));
  const openItem = (row, fromLib) => {
    const roleOpts = opts([...new Set([...db.roles.map(r => r.name), ...((row && row.roles) || [])])]);
    const trads = [...new Set(db.activities.map(a => a.tradition))];
    openForm({
      title: row ? 'Edit kegiatan rundown' : fromLib ? 'Tambah dari pustaka event' : 'Tambah kegiatan manual',
      values: row || {},
      fields: [
        fromLib && { k: '_trad', label: 'Agama / adat', type: 'select', virtual: true, options: opts(trads, '— Pilih —'),
          on: (inp, v) => setOpts(inp._act, [{ value: '', label: '— Pilih kegiatan —' }, ...db.activities.filter(a => a.tradition === v._trad).map(a => ({ value: a.id, label: a.name }))]) },
        fromLib && { k: '_act', label: 'Kegiatan dari pustaka', type: 'select', virtual: true, options: [{ value: '', label: '— Pilih agama/adat dulu —' }],
          on: (inp, v) => {
            const a = db.activities.find(x => x.id === v._act);
            if (!a) return;
            inp.title.value = a.name; inp.description.value = a.description || ''; inp.equipment.value = a.equipment || '';
            setMulti(inp.roles, opts([...new Set([...db.roles.map(r => r.name), ...(a.roles || [])])]), a.roles || []);
          } },
        { k: 'start_time', label: 'Jam mulai', type: 'time', required: true },
        { k: 'end_time', label: 'Jam selesai', type: 'time' },
        { k: 'title', label: 'Kegiatan', required: true, wide: true, placeholder: 'Contoh: Sungkem kepada orang tua' },
        { k: 'description', label: 'Keterangan', type: 'textarea' },
        { k: 'equipment', label: 'Peralatan', type: 'textarea' },
        { k: 'roles', label: 'Roles yang bekerja', type: 'multi', options: roleOpts },
        { k: 'pic_ids', label: 'PIC (dari HRIS)', type: 'multi', options: empOpts }
      ],
      onSave: async out => {
        if (!out.start_time || !out.title) return { message: 'Jam mulai dan nama kegiatan wajib diisi.' };
        const { error } = row ? await sb.from('rundown_items').update(out).eq('id', row.id) : await sb.from('rundown_items').insert(Object.assign(out, { event_id: ev.id }));
        if (error) return error;
        redraw();
      }
    });
  };
  box.replaceChildren(
    el('div', { class: 'head' }, el('p', { class: 'note' }, data.length + ' kegiatan. Roles dan PIC diambil dari Database (Roles dan HRIS).'),
      edit && el('div', { class: 'actions' }, btn('+ Dari pustaka event', () => openItem(null, true), 'small'), btn('+ Manual', () => openItem(null, false), 'ghost small'))),
    table([
      { label: 'Jam', cell: it => el('b', {}, it.start_time.slice(0, 5) + (it.end_time ? '–' + it.end_time.slice(0, 5) : '')) },
      { label: 'Kegiatan', cell: it => [el('b', { class: it.done ? 'done-text' : '' }, it.title), it.description && el('small', {}, it.description)] },
      { label: 'Peralatan', cell: it => it.equipment || '—' },
      { label: 'Roles', cell: it => (it.roles || []).length ? el('div', { class: 'actions' }, it.roles.map(r => el('span', { class: 'badge' }, r))) : '—' },
      { label: 'PIC', cell: it => (it.pic_ids || []).map(empName).filter(Boolean).join(', ') || it.pic || '—' },
      { label: 'Selesai', cell: it => el('input', { type: 'checkbox', checked: it.done, disabled: !edit, 'aria-label': 'Tandai selesai: ' + it.title, onchange: async e => {
        const { error } = await sb.from('rundown_items').update({ done: e.target.checked }).eq('id', it.id);
        if (error) return fail(error);
        redraw();
      } }) },
      { label: '', ops: true, cell: it => edit && [link('Edit', () => openItem(it, false)), link('Hapus', async () => {
        if (!confirm('Hapus "' + it.title + '" dari rundown?')) return;
        const { error } = await sb.from('rundown_items').delete().eq('id', it.id);
        if (error) return fail(error);
        redraw();
      }, 'red')] }
    ], data, 'Belum ada rundown. Tambahkan dari pustaka event atau isi manual.')
  );
}

// ---------- Checklist: pipeline yang bisa digeser, untuk mempelai dan internal ----------
let ckAud = 'klien';
async function tabChecklist(ev, box) {
  const { data, error } = await sb.from('checklist_items').select('*').eq('event_id', ev.id).order('position').order('created_at');
  if (error) return fail(error);
  if (!box.isConnected) return;
  const edit = can('acara', true), stages = db.stages, redraw = () => tabChecklist(ev, box);
  if (!stages.length) { box.replaceChildren(el('div', { class: 'empty' }, 'Tahap pipeline belum ada. Atur di Database → Checklist.')); return; }
  const doneStage = stages.find(s => s.is_done);
  const stageOf = it => stages.some(s => s.id === it.stage_id) ? it.stage_id : (it.done && doneStage ? doneStage.id : stages[0].id);
  const items = data.filter(i => i.audience === ckAud), prog = ckProgress(items);
  const move = async (it, s) => {
    const { error } = await sb.from('checklist_items').update({ stage_id: s.id, done: s.is_done }).eq('id', it.id);
    if (error) return fail(error);
    redraw();
  };
  const add = s => {
    const have = new Set(items.map(i => i.title));
    const pool = db.templates.filter(t => t.audience === ckAud && !have.has(t.title));
    const tplOpts = cat => pool.filter(t => !cat || t.category === cat).map(t => ({ value: t.id, label: t.title + (cat ? '' : ' · ' + t.category) }));
    openForm({
      title: 'Tambah ke "' + s.name + '"', saveLabel: 'Tambah',
      fields: [
        { k: '_cat', label: 'Kategori', type: 'select', virtual: true, options: opts([...new Set(pool.map(t => t.category))], 'Semua kategori'), on: (inp, v) => setMulti(inp._tpl, tplOpts(v._cat)) },
        { k: '_tpl', label: 'Pilih isian (boleh lebih dari satu)', type: 'multi', virtual: true, options: tplOpts('') },
        { k: '_custom', label: 'Atau tulis isian sendiri', virtual: true, placeholder: 'Contoh: telepon vendor tenda' }
      ],
      onSave: async (out, shown) => {
        const base = { event_id: ev.id, stage_id: s.id, done: s.is_done, audience: ckAud };
        const rows = (shown._tpl || []).map(id => db.templates.find(t => t.id === id)).filter(Boolean).map(t => Object.assign({ title: t.title, category: t.category }, base));
        if (shown._custom) rows.push(Object.assign({ title: shown._custom, category: 'Custom' }, base));
        if (!rows.length) return { message: 'pilih minimal satu isian atau tulis sendiri.' };
        const { error } = await sb.from('checklist_items').insert(rows);
        if (error) return error;
        redraw();
      }
    });
  };
  const seg = (aud, label) => el('button', { type: 'button', 'aria-pressed': String(ckAud === aud), onclick: () => { ckAud = aud; redraw(); } }, label);
  box.replaceChildren(
    el('div', { class: 'head' },
      el('div', { class: 'actions' }, el('div', { class: 'seg' }, seg('klien', 'Untuk mempelai'), seg('internal', 'Internal tim')),
        el('span', { class: 'note' }, prog.done + ' dari ' + prog.total + ' selesai (' + prog.pct + '%)' + (ckAud === 'klien' ? ' · tampil di tautan klien' : ' · hanya tim'))),
      el('span', { class: 'note' }, edit ? 'Seret kartu antar kolom, atau pakai tombol panah.' : '')),
    el('div', { class: 'board' }, stages.map((s, si) => {
      const cards = items.filter(it => stageOf(it) === s.id);
      const col = el('div', { class: 'col' },
        el('header', {}, el('span', {}, s.name), el('span', { class: 'badge ' + (s.is_done ? 'on' : '') }, String(cards.length))),
        cards.map(it => {
          const card = el('div', { class: 'kcard', draggable: edit ? 'true' : null },
            el('span', {}, it.title), it.category && el('small', {}, it.category),
            edit && el('div', { class: 'actions' },
              el('span', {}, si > 0 && el('button', { class: 'mv', type: 'button', 'aria-label': 'Pindah ke ' + stages[si - 1].name, onclick: () => move(it, stages[si - 1]) }, '‹'),
                si < stages.length - 1 && el('button', { class: 'mv', type: 'button', 'aria-label': 'Pindah ke ' + stages[si + 1].name, onclick: () => move(it, stages[si + 1]) }, '›')),
              link('Hapus', async () => {
                const { error } = await sb.from('checklist_items').delete().eq('id', it.id);
                if (error) return fail(error);
                redraw();
              }, 'red')));
          card.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', it.id); card.classList.add('drag'); });
          card.addEventListener('dragend', () => card.classList.remove('drag'));
          return card;
        }),
        edit && el('button', { class: 'add', type: 'button', 'aria-label': 'Tambah kartu ke ' + s.name, onclick: () => add(s) }, '+'));
      if (edit) {
        col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('over'); });
        col.addEventListener('dragleave', () => col.classList.remove('over'));
        col.addEventListener('drop', e => {
          e.preventDefault(); col.classList.remove('over');
          const it = items.find(x => x.id === e.dataTransfer.getData('text/plain'));
          if (it && stageOf(it) !== s.id) move(it, s);
        });
      }
      return col;
    }))
  );
}

// ---------- Vendor acara: kotak-kotak, bisa menugaskan banyak sekaligus ----------
async function tabVendors(ev, box) {
  const { data, error } = await sb.from('event_vendors').select('*').eq('event_id', ev.id).order('created_at');
  if (error) return fail(error);
  if (!box.isConnected) return;
  const edit = can('acara', true), redraw = () => tabVendors(ev, box);
  const taken = new Set(data.map(a => a.vendor_id));
  const free = db.vendors.filter(v => !taken.has(v.id));
  const vOpts = cat => free.filter(v => !cat || v.category === cat).map(v => ({ value: v.id, label: v.name + (v.category ? ' · ' + v.category : '') }));
  const assign = () => openForm({
    title: 'Tugaskan vendor', saveLabel: 'Tugaskan',
    fields: [
      { k: '_cat', label: 'Filter kategori', type: 'select', virtual: true, options: opts(VENDOR_CATEGORIES, 'Semua kategori'), on: (inp, v) => setMulti(inp.ids, vOpts(v._cat)) },
      { k: 'ids', label: 'Pilih vendor (boleh lebih dari satu)', type: 'multi', options: vOpts('') },
      { k: 'role', label: 'Tugas (opsional, berlaku untuk semua yang dipilih)', placeholder: 'Contoh: katering 500 porsi' }
    ],
    onSave: async out => {
      if (!out.ids.length) return { message: 'pilih minimal satu vendor.' };
      const { error } = await sb.from('event_vendors').insert(out.ids.map(id => ({ event_id: ev.id, vendor_id: id, role: out.role })));
      if (error) return error;
      redraw();
    }
  });
  box.replaceChildren(
    el('div', { class: 'head' }, el('p', { class: 'note' }, data.length + ' vendor ditugaskan. Status per kategori tampil di tautan klien, tanpa nama vendor dan harga.'),
      edit && (db.vendors.length ? free.length > 0 && btn('+ Tugaskan vendor', assign, 'small') : btn('Tambah vendor di Database', () => go({ top: 'db', sub: 'vendor' }), 'ghost small'))),
    data.length
      ? el('div', { class: 'grid4' }, data.map(a => {
          const v = db.vendors.find(x => x.id === a.vendor_id) || { name: 'Vendor terhapus' };
          const status = el('select', { class: 'mini', disabled: !edit, 'aria-label': 'Status ' + v.name, onchange: async e => {
            const { error } = await sb.from('event_vendors').update({ status: e.target.value }).eq('id', a.id);
            if (error) return fail(error);
            toast('Status ' + v.name + ' diperbarui.');
          } }, Object.entries(VENDOR_STATUS).map(([value, label]) => el('option', { value }, label)));
          status.value = a.status;
          return el('div', { class: 'card' },
            el('small', {}, v.category || 'Tanpa kategori'),
            el('b', {}, v.name),
            el('small', {}, a.role || 'Tugas belum diisi'),
            el('small', {}, waLink(v.phone)),
            el('div', { class: 'actions', style: 'justify-content:space-between;margin-top:.2rem' }, status,
              el('span', {}, (v.files || []).length > 0 && link('Katalog', () => openCatalog(v)), ' ',
                edit && link('Lepas', async () => {
                  if (!confirm('Lepas ' + v.name + ' dari acara ini?')) return;
                  const { error } = await sb.from('event_vendors').delete().eq('id', a.id);
                  if (error) return fail(error);
                  redraw();
                }, 'red'))));
        }))
      : el('div', { class: 'empty' }, 'Belum ada vendor yang ditugaskan ke acara ini.')
  );
}

// ---------- Anggaran: Handover WO (PIC dari HRIS) atau Self research (pengantin cari sendiri) ----------
let budgetScenario = 'Utama';
async function tabBudget(ev, box) {
  const { data, error } = await sb.from('budget_items').select('*').eq('event_id', ev.id).order('category').order('created_at');
  if (error) return fail(error);
  if (!box.isConnected) return;
  const edit = can('acara', true), showFin = can('finance', false), redraw = () => tabBudget(ev, box);
  const scenarios = [...new Set(['Utama', ...data.map(b => b.scenario), budgetScenario])];
  const rows = data.filter(b => b.scenario === budgetScenario);
  const target = Number(ev.budget_target) || 0, total = sum(rows, b => Number(b.estimate));
  const spend = db.transactions.filter(t => t.event_id === ev.id && t.type === 'keluar');
  const actualOf = cat => sum(spend.filter(t => t.category === cat));
  const cats = [...new Set(rows.map(b => b.category))];
  const diff = n => el('td', { class: 'num', style: n < 0 ? 'color:var(--red)' : '' }, money(n));
  const openItem = (mode, row) => openForm({
    title: (row ? 'Edit' : 'Tambah') + ' item: ' + (mode === 'handover' ? 'Handover WO' : 'Self research'),
    values: row || {},
    fields: [
      { k: 'category', label: 'Kategori', type: 'select', options: opts(EXPENSE_CATS) },
      { k: 'estimate', label: 'Estimasi (Rp)', type: 'number', required: true, placeholder: '6000000' },
      { k: 'item', label: 'Item', required: true, wide: true, placeholder: 'Contoh: dekorasi pelaminan 8 meter' },
      mode === 'handover'
        ? { k: 'pic_id', label: 'PIC dari tim WO (HRIS)', type: 'select', options: byId(db.employees, 'full_name', '— Pilih PIC —') }
        : { k: 'payer', label: 'Penanggung', type: 'select', options: opts(PAYERS, '— Pilih penanggung —') }
    ],
    onSave: async out => {
      if (!out.item || out.estimate == null) return { message: 'Item dan estimasi wajib diisi.' };
      if (budgetScenario !== 'Utama' && !pro()) { upgrade(); return { message: 'skenario tambahan termasuk paket berlangganan.' }; }
      Object.assign(out, { mode }, mode === 'handover' ? { payer: null } : { pic_id: null });
      const { error } = row ? await sb.from('budget_items').update(out).eq('id', row.id)
        : await sb.from('budget_items').insert(Object.assign(out, { event_id: ev.id, scenario: budgetScenario }));
      if (error) return error;
      redraw();
    }
  });
  const scenSel = el('select', { class: 'mini', 'aria-label': 'Skenario anggaran', onchange: e => { budgetScenario = e.target.value; redraw(); } },
    scenarios.map(s => el('option', { value: s }, 'Skenario: ' + s)));
  scenSel.value = budgetScenario;
  const body = cats.flatMap(cat => {
    const items = rows.filter(b => b.category === cat), est = sum(items, b => Number(b.estimate)), act = actualOf(cat);
    return [
      el('tr', { class: 'group' }, el('td', {}, cat), el('td', {}), el('td', {}), el('td', { class: 'num' }, money(est)),
        el('td', { class: 'num' }, showFin ? money(act) : '—'), showFin ? diff(est - act) : el('td', {}), el('td', {})),
      ...items.map(b => el('tr', {}, el('td', {}, b.item),
        el('td', {}, el('span', { class: 'badge ' + (b.mode === 'handover' ? 'on' : 'warn') }, b.mode === 'handover' ? 'Handover WO' : 'Self research')),
        el('td', {}, b.mode === 'handover' ? (empName(b.pic_id) || '—') : (b.payer || '—')),
        el('td', { class: 'num' }, money(b.estimate)), el('td', {}), el('td', {}),
        el('td', { class: 'ops' }, edit && [link('Edit', () => openItem(b.mode, b)), link('Hapus', async () => {
          if (!confirm('Hapus "' + b.item + '" dari anggaran?')) return;
          const { error } = await sb.from('budget_items').delete().eq('id', b.id);
          if (error) return fail(error);
          redraw();
        }, 'red')])))
    ];
  });
  const handover = sum(rows.filter(b => b.mode === 'handover'), b => Number(b.estimate));
  box.replaceChildren(
    el('div', { class: 'stats' },
      stat(target ? money(target) : '—', 'Target anggaran'),
      stat(money(total), 'Total estimasi (' + budgetScenario + ')'),
      target ? stat(money(target - total), target - total < 0 ? 'Melebihi target' : 'Sisa dari target', target - total < 0 ? 'neg' : 'pos') : null,
      stat(money(handover), 'Handover WO'), stat(money(total - handover), 'Self research'),
      showFin && stat(money(sum(spend)), 'Realisasi biaya')),
    el('div', { class: 'head' },
      el('div', { class: 'actions' }, scenSel,
        edit && btn('+ Skenario' + (pro() ? '' : ' 🔒'), need(() => {
          const name = (prompt('Nama skenario baru (contoh: Hemat, Impian):') || '').trim().slice(0, 30);
          if (name) { budgetScenario = name; redraw(); }
        }), 'ghost small'),
        scenarios.length > 1 && el('span', { class: 'note' }, scenarios.map(s => s + ' ' + money(sum(data.filter(b => b.scenario === s), b => Number(b.estimate)))).join(' · '))),
      edit && el('div', { class: 'actions' }, btn('+ Handover WO', () => openItem('handover'), 'small'), btn('+ Self research', () => openItem('self'), 'ghost small'))),
    el('div', { class: 'tablewrap' }, el('table', {},
      el('thead', {}, el('tr', {}, el('th', {}, 'Kategori / item'), el('th', {}, 'Jalur'), el('th', {}, 'PIC / penanggung'), el('th', { class: 'num' }, 'Estimasi'),
        el('th', { class: 'num' }, 'Realisasi'), el('th', { class: 'num' }, 'Sisa'), el('th', {}, ''))),
      el('tbody', {}, rows.length ? body : el('tr', {}, el('td', { colspan: '7', style: 'color:var(--muted);text-align:center;padding:1.2rem' },
        'Belum ada item di skenario "' + budgetScenario + '". Handover WO: dikerjakan tim WO. Self research: pengantin mencari sendiri.'))),
      rows.length ? el('tfoot', {}, el('tr', {}, el('td', {}, 'Total'), el('td', {}), el('td', {}), el('td', { class: 'num' }, money(total)),
        el('td', { class: 'num' }, showFin ? money(sum(spend)) : '—'), showFin ? diff(total - sum(spend)) : el('td', {}), el('td', {}))) : null)),
    note('Realisasi diambil dari pengeluaran acara ini di tab Pembayaran, per kategori. Target anggaran diubah lewat tombol Edit acara.')
  );
}

// ---------- Pembayaran: klien di kiri, vendor di kanan ----------
function tabPayments(ev, box) {
  const tx = db.transactions.filter(t => t.event_id === ev.id), edit = can('finance', true);
  const side = (type, title, addLabel, preset) => {
    const rows = tx.filter(t => t.type === type);
    return el('div', { class: 'panel' },
      el('div', { class: 'head' }, el('div', {}, el('h3', {}, title), el('p', {}, money(sum(rows.filter(paid))) + ' lunas · ' + money(sum(rows.filter(t => !paid(t)))) + ' belum')),
        edit && btn(addLabel + (pro() ? '' : ' 🔒'), need(() => openTxForm(type, null, preset)), 'small')),
      rows.length
        ? el('ul', { class: 'rows' }, rows.map(t => el('li', {},
            el('div', {}, el('b', {}, [t.term, t.category].filter(Boolean).join(' · ')),
              el('small', {}, [shortDate(t.txn_date), type === 'keluar' ? vendorName(t.vendor_id) : clientName(t.client_id), t.description,
                !paid(t) && (t.due_date ? 'jatuh tempo ' + shortDate(t.due_date) : 'belum dibayar')].filter(Boolean).join(' · '))),
            el('div', { class: 'actions' },
              el('span', { class: 'amt ' + (type === 'masuk' ? 'in' : 'out') }, money(t.amount)),
              el('span', { class: 'badge ' + (paid(t) ? 'selesai' : 'warn') }, paid(t) ? 'Lunas' : 'Belum'),
              edit && link('Edit', need(() => openTxForm(type, t)))))))
        : note('Belum ada catatan.'));
  };
  box.replaceChildren(
    el('div', { class: 'grid2' },
      side('masuk', 'Dari klien', '+ Termin klien', { event_id: ev.id, client_id: ev.client_id, category: 'Pembayaran klien' }),
      side('keluar', 'Ke vendor', '+ Pembayaran vendor', { event_id: ev.id })),
    note('Catat tiap termin (tanda jadi, DP, pelunasan) sebagai baris tersendiri. Yang belum dibayar muncul di Ringkasan sebagai tagihan.')
  );
}

function tabRequests(ev, box) {
  box.replaceChildren(el('div', { class: 'panel' }, el('h3', {}, 'Permintaan dari klien'),
    !pro() && note('Mengonfirmasi permintaan termasuk paket berlangganan. Isi permintaan tetap bisa dibaca.', 'margin-bottom:.5rem'),
    requestList(db.requests.filter(r => r.event_id === ev.id), false)));
}
const EVENT_TABS = { ringkasan: tabOverview, rundown: tabRundown, checklist: tabChecklist, vendor: tabVendors, anggaran: tabBudget, pembayaran: tabPayments, permintaan: tabRequests };

// ---------- Halaman tautan klien (tanpa login) ----------
async function renderPublic() {
  showOnly('public');
  const root = $('#public');
  root.replaceChildren(el('div', { class: 'pub' }, note('Memuat…')));
  const { data, error } = await sb.rpc('public_event', { p_org: PUBLIC.org, p_event: PUBLIC.event });
  if (error || !data) {
    root.replaceChildren(el('div', { class: 'center' }, el('div', { class: 'authcard' },
      el('h1', {}, 'Halaman belum tersedia'),
      el('p', { class: 'sub' }, 'Tautan ini belum diaktifkan oleh wedding organizer, atau alamatnya salah.'))));
    return;
  }
  document.title = data.couple + ' · ' + data.org;
  const ck = data.checklist || { total: 0, done: 0 };
  const pct = ck.total ? Math.round(ck.done / ck.total * 100) : 0;
  const storeKey = 'melda-req:' + PUBLIC.org + '/' + PUBLIC.event;
  let mine = [];
  try { mine = JSON.parse(localStorage.getItem(storeKey) || '[]'); } catch (e) { mine = []; }

  const kindSel = el('select', {}, Object.entries(REQ_KINDS).map(([value, k]) => el('option', { value }, k.label)));
  const sender = el('input', { type: 'text', required: true, placeholder: 'Nama Anda' });
  const fieldBox = el('div');
  const msg = el('div', { class: 'msg', hidden: true, role: 'status' });
  let inputs = {};
  const drawFields = () => {
    inputs = {};
    fieldBox.replaceChildren(...REQ_KINDS[kindSel.value].fields.map(f => {
      const input = f.options ? el('select', {}, f.options.map(o => el('option', { value: o }, o)))
        : f.type === 'textarea' ? el('textarea', { rows: 4, required: !!f.required, maxlength: '1500' })
        : el('input', { type: f.type === 'number' ? 'number' : 'text', min: f.type === 'number' ? '0' : null, required: !!f.required, maxlength: '300' });
      inputs[f.k] = input;
      return el('label', {}, f.label, input);
    }));
  };
  kindSel.addEventListener('change', drawFields);
  drawFields();
  const sendBtn = el('button', { class: 'btn', type: 'submit', style: 'margin-top:1rem' }, 'Kirim permintaan');
  const form = el('form', { onsubmit: async e => {
    e.preventDefault();
    const payload = {};
    for (const f of REQ_KINDS[kindSel.value].fields) {
      const v = inputs[f.k].value.trim();
      if (v) payload[f.k] = f.type === 'number' ? Number(v) : v;
    }
    sendBtn.disabled = true;
    const { data: res, error } = await sb.rpc('submit_request', { p_org: PUBLIC.org, p_event: PUBLIC.event, p_kind: kindSel.value, p_sender: sender.value.trim(), p_payload: payload });
    sendBtn.disabled = false;
    if (error || res !== 'ok') {
      msg.hidden = false; msg.className = 'msg err';
      msg.textContent = res === 'limit' ? 'Batas kiriman hari ini sudah tercapai. Coba lagi besok atau hubungi WO Anda.'
        : res === 'invalid' ? 'Isian belum lengkap atau terlalu panjang.' : 'Permintaan gagal dikirim. Coba lagi.';
      return;
    }
    try { mine.unshift({ kind: kindSel.value, at: new Date().toISOString(), payload }); localStorage.setItem(storeKey, JSON.stringify(mine.slice(0, 30))); } catch (e) { /* penyimpanan lokal tidak tersedia */ }
    renderPublic();
    toast('Permintaan terkirim. Menunggu konfirmasi ' + data.org + '.');
  } },
    el('label', { style: 'margin-top:0' }, 'Jenis permintaan', kindSel), fieldBox, el('label', {}, 'Nama pengirim', sender), msg, sendBtn);

  root.replaceChildren(el('div', { class: 'pub' },
    el('header', {},
      el('small', {}, data.org),
      el('h1', {}, data.couple),
      el('p', {}, [fmtDate(data.date), data.venue].filter(Boolean).join(' · ')),
      el('span', { class: 'count' }, countdown(data.date))),
    el('div', { class: 'panel' }, el('h3', {}, 'Progres persiapan'),
      el('p', {}, el('b', {}, pct + '%'), ' selesai (' + ck.done + ' dari ' + ck.total + ' tugas)'), bar(pct),
      (data.stages || []).length > 0 && el('ul', { class: 'rows', style: 'margin-top:.8rem' }, data.stages.map(s => el('li', {}, el('span', {}, s.name), el('span', { class: 'badge' }, s.count + ' tugas'))))),
    el('div', { class: 'panel' }, el('h3', {}, 'Status vendor'),
      data.vendors.length
        ? el('ul', { class: 'rows' }, data.vendors.map(v => el('li', {}, el('b', {}, v.category), el('span', { class: 'badge ' + v.status }, VENDOR_STATUS[v.status]))))
        : note('Belum ada vendor yang ditetapkan.')),
    el('div', { class: 'panel' }, el('h3', {}, 'Rundown acara'),
      data.rundown.length
        ? el('ul', { class: 'rows' }, data.rundown.map(r => el('li', { style: 'justify-content:flex-start' }, el('b', {}, r.time), el('span', { class: r.done ? 'done-text' : '' }, r.title))))
        : note('Rundown belum disusun.')),
    el('div', { class: 'panel' }, el('h3', {}, 'Kirim permintaan ke ' + data.org),
      note('Isi data keluarga, tambahan tamu, barang seserahan, atau catatan lain. Permintaan baru berlaku setelah dikonfirmasi WO. Demi privasi, isi kiriman tidak ditampilkan lagi di halaman ini.', 'margin-bottom:.8rem'),
      form),
    el('div', { class: 'panel' }, el('h3', {}, 'Status permintaan'),
      data.requests.length
        ? el('ul', { class: 'rows' }, data.requests.map(r => el('li', {},
            el('div', {}, el('b', {}, REQ_KINDS[r.kind].label), el('small', {}, shortDate(r.at) + (r.note ? ' · Catatan WO: ' + r.note : ''))),
            el('span', { class: 'badge ' + r.status }, REQ_STATUS[r.status]))))
        : note('Belum ada permintaan.'),
      mine.length > 0 && el('div', { style: 'margin-top:.8rem' }, el('b', {}, 'Kiriman dari perangkat ini'),
        el('ul', { class: 'rows' }, mine.map(x => el('li', {}, el('div', {}, el('b', {}, (REQ_KINDS[x.kind] || {}).label || 'Permintaan'),
          el('small', {}, shortDate(x.at) + ' · ' + Object.values(x.payload).join(', ').slice(0, 120)))))),
        note('Salinan ini hanya tersimpan di perangkat Anda.'))),
    el('footer', {}, 'Dikelola oleh ' + data.org + ' dengan Melda Hub')
  ));
}

// ---------- Mulai ----------
sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
if (PUBLIC) {
  renderPublic();
} else {
  if (pathParts.length && location.pathname !== '/index.html') history.replaceState(null, '', '/');
  sb.auth.onAuthStateChange((event, session) => {
    // setTimeout: jangan memanggil Supabase langsung dari dalam callback ini.
    setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY') { recovering = true; user = session?.user ?? null; showAuth('newpass'); return; }
      if (recovering) return;
      const next = session?.user ?? null;
      if (event !== 'INITIAL_SESSION' && next?.id === user?.id) return;
      user = next;
      user ? enter() : showAuth('login');
    }, 0);
  });
}
