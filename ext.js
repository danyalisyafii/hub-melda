// Melda Hub — tambahan versi 5 untuk tim WO: Services, PIN tautan, tab Tamu, Seserahan & mahar, Pilihan klien, Denah, katalog vendor 10 MB + tautan.

// ---------- Kolom tabel bersama (dipakai tim WO dan halaman klien) ----------
const GUEST_CATS = ['Keluarga', 'Sahabat', 'Rekan kerja', 'Tetangga', 'VIP', 'Umum'];
const PROB_OPTS = [{ value: 100, label: 'Pasti datang' }, { value: 75, label: 'Kemungkinan besar' }, { value: 50, label: 'Mungkin' }, { value: 25, label: 'Kecil kemungkinan' }, { value: 0, label: 'Tidak datang' }];
const GUEST_COLS = [
  { k: 'name', label: 'Nama tamu', placeholder: 'Nama tamu' },
  { k: 'category', label: 'Kategori tamu', type: 'select', options: GUEST_CATS.map(c => ({ value: c, label: c })), width: '150px' },
  { k: 'pax', label: 'Jumlah orang', type: 'number', width: '110px' },
  { k: 'probability', label: 'Kemungkinan datang', type: 'select', options: PROB_OPTS, width: '180px' },
  { k: 'note', label: 'Catatan' }
];
const GIFT_COLS = [
  { k: 'name', label: 'Barang', placeholder: 'Contoh: mukena' },
  { k: 'detail', label: 'Keterangan', placeholder: 'Warna, ukuran, merek' },
  { k: 'budget', label: 'Anggaran (Rp)', type: 'number', width: '140px' },
  { k: 'link', label: 'Tautan produk', placeholder: 'https://…' },
  { k: 'done', label: 'Sudah dibeli', type: 'checkbox', width: '90px' }
];
const blankGuest = () => ({ name: '', category: 'Keluarga', pax: 1, probability: 100, note: '' });
const blankGift = kind => () => ({ kind, name: '', detail: '', budget: null, link: '', done: false });
function guestStats(rows) {
  const named = rows.filter(r => (r.name || '').trim());
  const pax = sum(named, r => Number(r.pax) || 0), expect = Math.round(sum(named, r => (Number(r.pax) || 0) * (Number(r.probability) || 0) / 100));
  return el('div', { class: 'stats' }, stat(String(named.length), 'Undangan'), stat(String(pax), 'Total orang diundang'), stat(String(expect), 'Perkiraan hadir'),
    stat(String(named.filter(r => r.category === 'VIP').length), 'Tamu VIP'));
}
function giftStats(rows) {
  const named = rows.filter(r => (r.name || '').trim());
  return el('div', { class: 'stats' }, stat(String(named.length), 'Barang'), stat(money(sum(named, r => Number(r.budget) || 0)), 'Total anggaran'),
    stat(named.filter(r => r.done).length + '/' + named.length, 'Sudah dibeli'));
}
const guestSheet = rows => ({ name: 'Daftar tamu', header: ['No', 'Nama tamu', 'Kategori', 'Jumlah orang', 'Kemungkinan datang', 'Catatan'],
  rows: rows.filter(r => (r.name || '').trim()).map((r, i) => [i + 1, r.name, r.category || '', Number(r.pax) || 0, (PROB_OPTS.find(p => p.value === Number(r.probability)) || {}).label || '', r.note || '']) });
const giftSheet = (rows, kind, title) => ({ name: title, header: ['No', 'Barang', 'Keterangan', 'Anggaran', 'Tautan', 'Sudah dibeli'],
  rows: rows.filter(r => r.kind === kind && (r.name || '').trim()).map((r, i) => [i + 1, r.name, r.detail || '', Number(r.budget) || 0, r.link || '', r.done ? 'Ya' : 'Belum']) });
function choiceGrid(choices, ops) {
  if (!choices.length) return el('div', { class: 'empty' }, 'Belum ada pilihan yang dicatat.');
  return el('div', { class: 'grid4' }, choices.map(c => el('div', { class: 'card' },
    c.image_url && el('img', { src: c.image_url, alt: c.title, loading: 'lazy', class: 'thumb' }),
    el('small', {}, c.category), el('b', {}, c.title), c.detail && el('span', { style: 'white-space:pre-wrap' }, c.detail),
    ops && ops(c))));
}

// ---------- Services (daftar layanan WO) ----------
const SERVICE_SEED = [
  ['MUA & hairdo', 'Rias dan tata rambut atau hijab pengantin.'], ['Busana pengantin', 'Gaun, kebaya, jas, atau busana adat pengantin.'],
  ['Busana keluarga', 'Seragam orang tua, pagar ayu, dan pagar bagus.'], ['Dekorasi pelaminan', 'Pelaminan, backdrop, dan bunga.'],
  ['Dekorasi akad', 'Meja akad, kursi, dan hiasan area akad.'], ['Tenda & kursi', 'Tenda, kursi tamu, meja, dan karpet.'],
  ['Sound system', 'Pengeras suara, mikrofon, dan operator.'], ['Lighting', 'Pencahayaan panggung dan area tamu.'],
  ['Katering', 'Makanan dan minuman tamu, termasuk test food.'], ['Kue pengantin', 'Wedding cake atau tumpeng.'],
  ['Dokumentasi foto', 'Fotografer acara dan prewedding.'], ['Dokumentasi video', 'Videografer dan video sinematik.'],
  ['MC', 'Pembawa acara akad dan resepsi.'], ['Hiburan', 'Band, penyanyi, penari, atau musik tradisional.'],
  ['Undangan cetak', 'Desain dan cetak undangan fisik.'], ['Undangan online', 'Undangan digital dengan tautan yang bisa dibagikan.'],
  ['Suvenir', 'Cendera mata untuk tamu.'], ['Seserahan', 'Belanja dan hias seserahan.'], ['Mahar', 'Hias mahar.'],
  ['Transportasi', 'Mobil pengantin dan kendaraan keluarga.'], ['Venue', 'Pencarian dan pengurusan tempat acara.'],
  ['Photobooth', 'Area foto untuk tamu.'], ['Administrasi KUA', 'Pendampingan berkas nikah.'], ['Kru hari-H', 'Tim WO yang bertugas di hari acara.']
];
FEATURES.push(['services', 'Services']);
DB_SUBS.push(['services', 'Services', 'services']);
db.services = [];
let servicesSeeded = false;
const baseLoadAll = loadAll;
loadAll = async function () {
  const r = await sb.from('services').select('*').order('name');
  if (!r.error) {
    db.services = r.data;
    if (!r.data.length && role === 'owner' && !servicesSeeded) {
      servicesSeeded = true;
      const ins = await sb.from('services').insert(SERVICE_SEED.map(([name, description]) => ({ org_id: org.id, name, description }))).select();
      if (!ins.error) db.services = ins.data.sort((a, b) => a.name.localeCompare(b.name));
    }
  }
  return baseLoadAll();
};
PAGES.services = function () {
  const edit = can('services', true);
  const openService = row => openForm({
    title: row ? 'Edit layanan' : 'Tambah layanan', values: row || {},
    fields: [{ k: 'name', label: 'Nama layanan', required: true, placeholder: 'Contoh: Kids corner' }, { k: 'description', label: 'Keterangan', type: 'textarea' }],
    onSave: async out => {
      if (!out.name) return { message: 'Nama layanan wajib diisi.' };
      const { error } = row ? await sb.from('services').update(out).eq('id', row.id) : await sb.from('services').insert(Object.assign(out, { org_id: org.id }));
      if (error) return error;
      await loadAll();
    }
  });
  $('#view').replaceChildren(
    head('Services', 'Daftar layanan yang bisa di-handover ke WO. Pilihannya muncul saat membuat acara baru dan tampil di tautan klien.', edit && btn('+ Tambah layanan', () => openService())),
    table([
      { label: 'Layanan', cell: s => el('b', {}, s.name) },
      { label: 'Keterangan', cell: s => s.description || '—' },
      { label: 'Dipakai', cell: s => db.events.filter(e => (e.services || []).includes(s.name)).length + ' acara' },
      { label: '', ops: true, cell: s => edit && [link('Edit', () => openService(s)), link('Hapus', async () => {
        if (!confirm('Hapus layanan "' + s.name + '"? Acara yang sudah memakainya tidak berubah.')) return;
        const { error } = await sb.from('services').delete().eq('id', s.id);
        if (error) return fail(error);
        loadAll();
      }, 'red')] }
    ], db.services, 'Belum ada layanan.'));
};

// ---------- Form acara: tambah layanan handover, undangan online, PIN, dan peta ----------
openEventForm = function (ev) {
  if (!ev && !pro() && db.events.filter(e => e.status !== 'selesai').length >= 2) return upgrade();
  const names = [...new Set([...db.services.map(s => s.name), ...((ev && ev.services) || [])])];
  openForm({
    title: ev ? 'Edit acara' : 'Acara baru',
    values: ev || {},
    fields: [
      { k: 'couple_name', label: 'Nama pasangan', required: true, placeholder: 'Budi & Rania' },
      { k: 'slug', label: 'Alamat tautan klien', placeholder: 'budi-rania', hint: 'Kosongkan untuk dibuat otomatis.' },
      { k: 'event_date', label: 'Tanggal acara', type: 'date' },
      { k: 'status', label: 'Status', type: 'select', initial: 'persiapan', options: Object.entries(STATUS).map(([value, label]) => ({ value, label })) },
      { k: 'venue', label: 'Lokasi pernikahan' },
      { k: 'venue_map_url', label: 'Tautan peta lokasi', placeholder: 'https://maps.app.goo.gl/…' },
      { k: 'client_id', label: 'Klien', type: 'select', options: byId(db.clients, 'name', '— Belum dipilih —') },
      { k: 'share_pin', label: 'PIN tautan klien', placeholder: '4–8 angka', hint: 'Dengan PIN, klien bisa mengisi tamu dan seserahan sendiri.' },
      can('finance', false) && { k: 'contract_value', label: 'Nilai kontrak dengan klien (Rp)', type: 'number', placeholder: '85000000' },
      { k: 'budget_target', label: 'Target anggaran pernikahan (Rp)', type: 'number', placeholder: '60000000' },
      { k: 'services', label: 'Layanan yang di-handover ke WO', type: 'multi', options: opts(names) },
      { k: 'invitation_url', label: 'Tautan undangan online', wide: true, placeholder: 'https://undangan.meldasolutions.com/…', show: v => v.services.includes('Undangan online') },
      { k: 'venue_notes', label: 'Catatan lokasi (alamat lengkap, patokan, jam buka venue)', type: 'textarea' }
    ],
    onSave: async out => {
      if (!out.couple_name) return { message: 'Nama pasangan wajib diisi.' };
      out.slug = slugify(out.slug || out.couple_name);
      if (!out.slug) return { message: 'Alamat tautan tidak valid.' };
      if (out.share_pin && !/^\d{4,8}$/.test(out.share_pin)) return { message: 'PIN harus 4 sampai 8 angka.' };
      for (const k of ['venue_map_url', 'invitation_url']) if (out[k] && !/^https?:\/\//i.test(out[k])) return { message: 'tautan harus diawali https://' };
      const { error } = ev ? await sb.from('events').update(out).eq('id', ev.id) : await sb.from('events').insert(Object.assign(out, { org_id: org.id }));
      if (error) return /duplicate key/i.test(error.message) ? { message: 'alamat tautan itu sudah dipakai acara lain. Ubah kolom alamat tautan.' } : error;
      await loadAll();
    }
  });
};

// ---------- Menu samping acara: tambah empat bagian baru ----------
const EXTRA_TABS = [['tamu', 'Tamu'], ['seserahan', 'Seserahan & mahar'], ['pilihan', 'Pilihan klien'], ['denah', 'Denah']];
const baseRender = render;
render = function () {
  baseRender();
  if (route.top !== 'acara' || !route.id) return;
  const side = $('#side'), tab = route.tab || 'ringkasan', last = side.lastElementChild;
  for (const [k, label] of EXTRA_TABS) {
    side.insertBefore(el('button', { type: 'button', 'aria-current': k === tab ? 'page' : null, onclick: () => { route.tab = k; render(); } }, label), last);
  }
};

// Ringkasan acara: tambah panel layanan, PIN, dan undangan online
const baseOverview = EVENT_TABS.ringkasan;
EVENT_TABS.ringkasan = async function (ev, box) {
  await baseOverview(ev, box);
  if (!box.isConnected) return;
  box.append(el('div', { class: 'panel' }, el('h3', {}, 'Layanan, PIN, dan undangan'),
    el('dl', { class: 'kv' },
      el('dt', {}, 'Handover ke WO'), el('dd', {}, (ev.services || []).length ? el('div', { class: 'actions' }, ev.services.map(s => el('span', { class: 'badge' }, s))) : 'Belum dipilih (atur lewat Edit acara)'),
      el('dt', {}, 'PIN tautan klien'), el('dd', {}, ev.share_pin ? el('code', {}, ev.share_pin) : 'Belum dipasang. Tanpa PIN, klien hanya melihat progres dan tidak bisa mengisi tamu atau seserahan.'),
      el('dt', {}, 'Undangan online'), el('dd', {}, ev.invitation_url ? el('a', { href: ev.invitation_url, target: '_blank', rel: 'noopener' }, ev.invitation_url) : '—'),
      el('dt', {}, 'Peta lokasi'), el('dd', {}, ev.venue_map_url ? el('a', { href: ev.venue_map_url, target: '_blank', rel: 'noopener' }, 'Buka peta') : '—'))));
};

// ---------- Tab Tamu dan Seserahan & mahar (tabel isian; data yang sama dengan halaman klien) ----------
const rowSaver = (tbl, ev) => async row => {
  const { id, _saving, _again, created_at, event_id, ...f } = row;
  const res = id ? await sb.from(tbl).update(f).eq('id', id).select().single() : await sb.from(tbl).insert(Object.assign(f, { event_id: ev.id })).select().single();
  return { row: res.data, error: res.error };
};
const rowRemover = tbl => async row => (await sb.from(tbl).delete().eq('id', row.id)).error;

EVENT_TABS.tamu = async function (ev, box) {
  const { data, error } = await sb.from('guests').select('*').eq('event_id', ev.id).order('position').order('created_at');
  if (error) return fail(error);
  if (!box.isConnected) return;
  const edit = can('acara', true), statsBox = el('div');
  const refresh = () => statsBox.replaceChildren(guestStats(data));
  const grid = gridTable({ cols: GUEST_COLS, rows: data, blank: blankGuest, readonly: !edit, save: rowSaver('guests', ev), remove: rowRemover('guests'), onChange: refresh, addLabel: '+ Tambah tamu' });
  refresh();
  box.replaceChildren(
    el('div', { class: 'head' }, el('p', { class: 'note' }, 'Daftar tamu acara ini. Klien mengisi tabel yang sama lewat tautan klien (perlu PIN). Bisa tempel langsung dari Excel.'),
      btn('Unduh Excel', () => downloadXlsx('tamu-' + ev.slug, [guestSheet(data)]), 'ghost small')),
    statsBox, grid.node);
};

EVENT_TABS.seserahan = async function (ev, box) {
  const { data, error } = await sb.from('gift_items').select('*').eq('event_id', ev.id).order('position').order('created_at');
  if (error) return fail(error);
  if (!box.isConnected) return;
  const edit = can('acara', true);
  const part = (kind, title) => {
    const rows = data.filter(g => g.kind === kind), statsBox = el('div');
    const refresh = () => statsBox.replaceChildren(giftStats(rows));
    const grid = gridTable({ cols: GIFT_COLS, rows, blank: blankGift(kind), readonly: !edit, save: rowSaver('gift_items', ev), remove: rowRemover('gift_items'), onChange: refresh, addLabel: '+ Tambah barang' });
    refresh();
    return { rows, node: el('div', { class: 'panel' }, el('h3', {}, title), statsBox, grid.node) };
  };
  const s = part('seserahan', 'Seserahan'), m = part('mahar', 'Mahar');
  box.replaceChildren(
    el('div', { class: 'head' }, el('p', { class: 'note' }, 'Klien mengisi daftar yang sama lewat tautan klien (perlu PIN).'),
      btn('Unduh Excel', () => downloadXlsx('seserahan-mahar-' + ev.slug, [giftSheet(s.rows, 'seserahan', 'Seserahan'), giftSheet(m.rows, 'mahar', 'Mahar')]), 'ghost small')),
    s.node, m.node);
};

// ---------- Tab Pilihan klien: kesepakatan gaun, menu, pelaminan, rias, dan lainnya ----------
EVENT_TABS.pilihan = async function (ev, box) {
  const { data, error } = await sb.from('event_choices').select('*').eq('event_id', ev.id).order('category').order('created_at');
  if (error) return fail(error);
  if (!box.isConnected) return;
  const edit = can('acara', true), redraw = () => EVENT_TABS.pilihan(ev, box);
  const openChoice = row => {
    const cats = [...new Set([...db.services.map(s => s.name), ...VENDOR_CATEGORIES, row && row.category].filter(Boolean))];
    const cat = el('select'); setOpts(cat, opts(cats), row ? row.category : cats[0]);
    const title = el('input', { type: 'text', placeholder: 'Contoh: Gaun akad warna sage' }); title.value = row ? row.title : '';
    const detail = el('textarea', { rows: 3, placeholder: 'Kode barang, warna, ukuran, atau isi menu yang disetujui' }); detail.value = (row && row.detail) || '';
    const vendor = el('select'); setOpts(vendor, byId(db.vendors, 'name', '— Tanpa vendor —'), (row && row.vendor_id) || '');
    const file = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
    const url = el('input', { type: 'url', placeholder: 'https://…' }); url.value = (row && row.image_url) || '';
    const save = btn(row ? 'Simpan' : 'Tambah', async () => {
      if (!title.value.trim()) return toast('Judul pilihan wajib diisi.');
      let image_url = url.value.trim() || null;
      if (image_url && !/^https?:\/\//i.test(image_url)) return toast('Tautan gambar harus diawali https://');
      const f = file.files[0];
      save.disabled = true;
      if (f) {
        if (f.size > 5 * 1024 * 1024) { save.disabled = false; return toast('Ukuran gambar maksimal 5 MB.'); }
        const path = org.id + '/' + ev.id + '/' + Date.now() + '-' + f.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-50);
        const up = await sb.storage.from('event-media').upload(path, f, { contentType: f.type });
        if (up.error) { save.disabled = false; return fail(up.error); }
        image_url = sb.storage.from('event-media').getPublicUrl(path).data.publicUrl;
      }
      const out = { category: cat.value, title: title.value.trim(), detail: detail.value.trim() || null, vendor_id: vendor.value || null, image_url };
      const res = row ? await sb.from('event_choices').update(out).eq('id', row.id) : await sb.from('event_choices').insert(Object.assign(out, { event_id: ev.id }));
      save.disabled = false;
      if (res.error) return fail(res.error);
      $('#panelDlg').close(); redraw();
    });
    openPanel(row ? 'Edit pilihan' : 'Tambah pilihan',
      el('label', {}, 'Kategori', cat), el('label', {}, 'Judul', title), el('label', {}, 'Rincian yang disetujui', detail),
      el('label', {}, 'Vendor', vendor), el('label', {}, 'Unggah gambar (maks. 5 MB)', file), el('label', {}, 'Atau tautan gambar', url),
      el('div', { class: 'actions', style: 'margin-top:.8rem;justify-content:flex-end' }, save));
  };
  const grid = choiceGrid(data, c => el('div', { class: 'actions', style: 'justify-content:space-between' },
    el('small', {}, vendorName(c.vendor_id) || ''),
    edit && el('span', {}, link('Edit', () => openChoice(c)), ' ', link('Hapus', async () => {
      if (!confirm('Hapus pilihan "' + c.title + '"?')) return;
      const { error } = await sb.from('event_choices').delete().eq('id', c.id);
      if (error) return fail(error);
      redraw();
    }, 'red'))));
  box.replaceChildren(
    el('div', { class: 'head' }, el('p', { class: 'note' }, 'Catat apa yang disepakati dengan klien, lengkap dengan gambar. Tampil di tautan klien (perlu PIN).'),
      el('div', { class: 'actions' }, data.length > 0 && btn('Ekspor PDF', () => printNode(choiceGrid(data), 'Pilihan ' + ev.couple_name), 'ghost small'),
        edit && btn('+ Tambah pilihan', () => openChoice(), 'small'))),
    grid);
};

// ---------- Tab Denah ----------
EVENT_TABS.denah = function (ev, box) {
  const edit = can('acara', true);
  box.replaceChildren(
    el('p', { class: 'note', style: 'margin-bottom:.4rem' }, 'Denah sederhana untuk diskusi dengan klien. Tersimpan otomatis dan tampil di tautan klien (perlu PIN).'),
    floorEditor({ data: ev.floorplan, readonly: !edit, title: 'Denah ' + ev.couple_name, onSave: async d => {
      const { error } = await sb.from('events').update({ floorplan: d }).eq('id', ev.id);
      if (!error) ev.floorplan = d;
      return error;
    } }));
};

// ---------- Katalog vendor: PDF atau foto sampai 10 MB, atau tautan ----------
openCatalog = function (v) {
  const edit = can('vendor', true);
  const files = v.files || [];
  const save = async next => {
    const { error } = await sb.from('vendors').update({ files: next }).eq('id', v.id);
    if (error) return fail(error);
    v.files = next; openCatalog(v);
  };
  const input = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,application/pdf', onchange: async e => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return toast('Ukuran file maksimal 10 MB.');
    const path = org.id + '/' + v.id + '/' + Date.now() + '-' + file.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-60);
    toast('Mengunggah…');
    const { error } = await sb.storage.from('vendor-files').upload(path, file, { contentType: file.type });
    if (error) return fail(error);
    save([...files, { path, name: file.name, type: file.type }]);
  } });
  const linkName = el('input', { type: 'text', placeholder: 'Nama, contoh: Katalog gaun 2027' });
  const linkUrl = el('input', { type: 'url', placeholder: 'https://drive.google.com/…' });
  openPanel('Katalog ' + v.name,
    files.length
      ? el('ul', { class: 'rows' }, files.map(f => el('li', {},
          el('div', {}, el('b', {}, f.name), el('small', {}, f.url ? 'Tautan' : f.type === 'application/pdf' ? 'PDF' : 'Foto')),
          el('div', { class: 'actions' },
            link('Buka', async () => {
              if (f.url) return window.open(f.url, '_blank', 'noopener');
              const { data, error } = await sb.storage.from('vendor-files').createSignedUrl(f.path, 3600);
              if (error) return fail(error);
              window.open(data.signedUrl, '_blank', 'noopener');
            }),
            edit && link('Hapus', async () => {
              if (!confirm('Hapus "' + f.name + '" dari katalog?')) return;
              if (f.path) { const { error } = await sb.storage.from('vendor-files').remove([f.path]); if (error) return fail(error); }
              save(files.filter(x => x !== f));
            }, 'red')))))
      : note('Belum ada katalog untuk vendor ini.'),
    edit && el('label', {}, 'Unggah PDF atau foto katalog (maksimal 10 MB)', input),
    edit && el('div', {}, el('label', {}, 'Atau simpan tautan katalog', linkName), linkUrl,
      el('div', { class: 'actions', style: 'margin-top:.5rem' }, btn('Simpan tautan', () => {
        const u = linkUrl.value.trim();
        if (!/^https?:\/\//i.test(u)) return toast('Tautan harus diawali https://');
        save([...files, { url: u, name: linkName.value.trim() || u.replace(/^https?:\/\//, '').slice(0, 40), type: 'link' }]);
      }, 'ghost small'))));
};
