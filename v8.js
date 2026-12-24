// Melda Hub — versi 8. Dimuat paling akhir.
// Isi: dua jenis akun (WO dan perorangan), halaman daftar yang menjelaskan bedanya, fitur terkunci untuk akun perorangan,
// harga dan cara berlangganan di Profil, jatah acara per klien, Direktur utama di HRIS, dan catatan terakhir online.

const V8_DEFAULT = {
  personal_free: ['ringkasan', 'checklist', 'tamu'],
  prices: { personal_item: 10000, personal_all: 50000, wo_event: 150000, wo_month: 850000, wo_year: 8000000, wo_custom: 30000000 },
  wa: '6285755755424'
};
const V8 = { settings: V8_DEFAULT, unlocks: [], pinged: 0 };
const v8Price = k => money((V8.settings.prices || {})[k] ?? V8_DEFAULT.prices[k]);
const v8Wa = text => 'https://wa.me/' + (V8.settings.wa || V8_DEFAULT.wa) + '?text=' + encodeURIComponent(text);
const v8WaBtn = (label, text, cls = 'small') => el('a', { class: 'btn ' + cls, href: v8Wa(text), target: '_blank', rel: 'noopener' }, label);
async function v8LoadSettings() {
  try {
    const s = await sb.from('platform_settings').select('data').eq('id', 1).maybeSingle();
    if (!s.error && s.data && s.data.data) {
      V8.settings = Object.assign({}, V8_DEFAULT, s.data.data, { prices: Object.assign({}, V8_DEFAULT.prices, s.data.data.prices) });
    }
  } catch (e) { /* pakai harga bawaan */ }
}
// Nama fitur acara, sesuai kunci tab
const V8_TABS = { ringkasan: 'Ringkasan', rundown: 'Rundown', checklist: 'Checklist', vendor: 'Vendor', anggaran: 'Anggaran', tamu: 'Tamu', seserahan: 'Seserahan & mahar',
  pilihan: 'Pilihan klien', denah: 'Denah', legality: 'Legality', isian: 'Data isian', daftar: 'Rias & lagu', kit: 'Essentials kit' };
const v8Personal = () => !!org && org.kind === 'personal';
const v8Open = (eventId, k) => !v8Personal() || !V8_TABS[k] || (V8.settings.personal_free || []).includes(k)
  || V8.unlocks.some(u => u.event_id === eventId && (u.feature === k || u.feature === 'all'));
const v8FreeNames = () => (V8.settings.personal_free || []).map(k => V8_TABS[k]).filter(Boolean).join(', ');

if (!PUBLIC) {
  // ---------- Teks layar masuk ----------
  AUTH_TEXT.login.sub = 'Melda Hub untuk wedding organizer dan calon pengantin.';
  AUTH_TEXT.register.sub = 'Setelah membuat akun, pilih: daftar sebagai wedding organizer atau sebagai perorangan.';

  // ---------- Izin: pemilik dan Direktur utama boleh semua ----------
  can = function (feature, write) {
    if (role === 'owner' || (me && me.is_director)) return true;
    const p = me?.perms?.[feature];
    return p === 'edit' || (!write && p === 'view');
  };

  // ---------- Muat pengaturan harga, fitur yang sudah dibuka, dan catat terakhir online ----------
  const ping = () => { if (user && org) { V8.pinged = Date.now(); sb.rpc('ping').then(() => {}, () => {}); } };
  setInterval(() => { if (!document.hidden) ping(); }, 5 * 60 * 1000);
  const baseLoadAll8 = loadAll;
  loadAll = async function () {
    await v8LoadSettings();
    if (v8Personal()) {
      const u = await sb.from('event_unlocks').select('event_id, feature');
      V8.unlocks = u.error ? [] : u.data;
    } else V8.unlocks = [];
    if (Date.now() - V8.pinged > 4 * 60 * 1000) ping();
    return baseLoadAll8();
  };

  // ---------- Daftar: pilih jenis akun, dengan penjelasan bedanya ----------
  showOnboarding = async function () {
    showOnly('onboard');
    await v8LoadSettings();
    const { data: invites } = await sb.from('org_invites').select('*');
    const root = $('#onboard');
    const msg = el('div', { class: 'msg err', hidden: true, role: 'status' });
    const showErr = t => { msg.hidden = false; msg.textContent = t; };
    const logo = () => el('img', { src: 'https://meldasolutions.com/assets/logo-mark.png', alt: 'Melda Solutions' });
    const out = () => el('div', { class: 'alt' }, link('Keluar', () => sb.auth.signOut()));
    const back = () => link('← Pilih jenis akun lain', choose);

    function choose() {
      msg.hidden = true;
      const card = (title, tag, points, label, onclick) => el('div', { class: 'panel choice' },
        el('small', {}, tag), el('h3', {}, title), el('ul', {}, points.map(p => el('li', {}, p))),
        el('button', { class: 'btn', type: 'button', onclick }, label));
      root.replaceChildren(el('div', { class: 'authcard wide' }, logo(),
        el('h1', {}, 'Daftar sebagai apa?'),
        el('p', { class: 'sub' }, 'Pilih sesuai kebutuhan Anda. Jenis akun tidak bisa ditukar sendiri setelah dibuat.'),
        (invites || []).length > 0 && el('div', { class: 'msg' }, 'Anda diundang bergabung ke tim:',
          el('ul', { class: 'rows' }, invites.map(i => el('li', {}, el('b', {}, i.org_name),
            btn('Gabung', async () => {
              const { error } = await sb.rpc('accept_invite', { p_invite: i.id });
              if (error) return showErr(error.message);
              enter();
            }, 'small'))))),
        el('div', { class: 'grid2', style: 'margin-top:1rem;text-align:left' },
          card('Wedding organizer', 'Untuk usaha WO', [
            'Mengelola banyak acara dan banyak klien sekaligus.',
            'Ada tab Database: Finance, HRIS, Vendor, Klien, Roles, pustaka Event, Checklist, Services, Legality.',
            'Tautan klien ber-PIN: pengantin ikut mengisi tamu, seserahan, dan data lainnya.',
            'Tim dengan hak akses per pegawai.',
            'Coba semua fitur gratis 30 hari. Setelah itu ' + v8Price('wo_event') + ' per klien, ' + v8Price('wo_month') + ' per bulan, atau ' + v8Price('wo_year') + ' per tahun.'
          ], 'Daftar sebagai WO', formWo),
          card('Perorangan', 'Untuk calon pengantin', [
            'Satu acara saja: pernikahan Anda sendiri.',
            'Tanpa tab Database. Langsung masuk ke rencana pernikahan Anda.',
            'Gratis selamanya: ' + v8FreeNames() + '.',
            'Fitur lain terlihat tetapi terkunci. Buka ' + v8Price('personal_item') + ' per fitur, atau ' + v8Price('personal_all') + ' untuk semua fitur. Sekali bayar untuk acara Anda.',
            'Tanpa tautan klien: Anda mengisi langsung dari akun ini.'
          ], 'Daftar sebagai perorangan', formPersonal)),
        msg, out()));
    }

    function formWo() {
      msg.hidden = true;
      const name = el('input', { type: 'text', required: true, placeholder: 'Arista Wedding Organizer' });
      const slug = el('input', { type: 'text', required: true, placeholder: 'arista' });
      const preview = el('small', {}, '');
      let touched = false;
      const sync = () => { preview.textContent = 'Tautan klien Anda: ' + location.host + '/' + (slugify(slug.value) || 'alamat-wo') + '/nama-pasangan'; };
      name.addEventListener('input', () => { if (!touched) slug.value = slugify(name.value).slice(0, 30); sync(); });
      slug.addEventListener('input', () => { touched = true; sync(); });
      sync();
      const go1 = el('button', { class: 'btn', type: 'submit' }, 'Mulai masa coba 30 hari');
      root.replaceChildren(el('div', { class: 'authcard' }, logo(),
        el('h1', {}, 'Siapkan WO Anda'), el('p', { class: 'sub' }, 'Satu langkah lagi sebelum masuk.'),
        el('form', { onsubmit: async e => {
          e.preventDefault();
          go1.disabled = true;
          const { error } = await sb.rpc('create_org', { p_name: name.value, p_slug: slugify(slug.value) });
          go1.disabled = false;
          if (error) return showErr(/duplicate key/i.test(error.message) ? 'Alamat itu sudah dipakai WO lain. Coba alamat lain.' : error.message);
          enter();
        } },
          el('label', {}, 'Nama wedding organizer', el('span', { class: 'req' }, ' *wajib isi'), name),
          el('label', {}, 'Alamat pendek WO', el('span', { class: 'req' }, ' *wajib isi'), slug, preview),
          msg, go1),
        el('div', { class: 'alt' }, back()), out()));
    }

    function formPersonal() {
      msg.hidden = true;
      const couple = el('input', { type: 'text', required: true, placeholder: 'Dany & Melina' });
      const date = el('input', { type: 'date' });
      const go1 = el('button', { class: 'btn', type: 'submit' }, 'Buat rencana pernikahan');
      root.replaceChildren(el('div', { class: 'authcard' }, logo(),
        el('h1', {}, 'Rencana pernikahan Anda'), el('p', { class: 'sub' }, 'Gratis. Fitur tambahan bisa dibuka kapan saja.'),
        el('form', { onsubmit: async e => {
          e.preventDefault();
          go1.disabled = true;
          const { error } = await sb.rpc('create_personal', { p_couple: couple.value, p_date: date.value || null });
          go1.disabled = false;
          if (error) return showErr(/create_personal|schema cache/i.test(error.message) ? 'Pendaftaran perorangan belum aktif. Hubungi Melda.' : error.message);
          enter();
        } },
          el('label', {}, 'Nama pasangan', el('span', { class: 'req' }, ' *wajib isi'), couple),
          el('label', {}, 'Tanggal pernikahan (boleh dikosongkan dulu)', date),
          msg, go1),
        el('div', { class: 'alt' }, back()), out()));
    }

    choose();
  };

  // ---------- Akun perorangan: fitur terkunci ----------
  const lockPage = (ev, box, k) => {
    const name = V8_TABS[k];
    box.replaceChildren(el('div', { class: 'panel lockbox' },
      el('h3', {}, '🔒 ' + name + ' masih terkunci'),
      el('p', {}, 'Akun perorangan gratis untuk: ' + v8FreeNames() + '. Fitur lain bisa dibuka sekali bayar untuk acara Anda, tanpa biaya bulanan.'),
      el('div', { class: 'grid2', style: 'margin-top:.8rem' },
        el('div', { class: 'card' }, el('small', {}, 'Buka fitur ini saja'), el('h3', {}, v8Price('personal_item')), el('small', {}, name + ', untuk acara ' + ev.couple_name),
          v8WaBtn('Buka lewat WhatsApp', 'Halo Melda, saya ingin membuka fitur ' + name + ' (' + v8Price('personal_item') + ') untuk acara ' + ev.couple_name + '. Akun: ' + user.email)),
        el('div', { class: 'card' }, el('small', {}, 'Buka semua fitur'), el('h3', {}, v8Price('personal_all')), el('small', {}, 'Semua fitur terkunci, untuk acara ' + ev.couple_name),
          v8WaBtn('Buka semua lewat WhatsApp', 'Halo Melda, saya ingin membuka SEMUA fitur (' + v8Price('personal_all') + ') untuk acara ' + ev.couple_name + '. Akun: ' + user.email))),
      note('Caranya: klik salah satu tombol, transfer sesuai petunjuk di WhatsApp, lalu kirim bukti transfer. Fitur dibuka oleh tim Melda setelah pembayaran dicek; muat ulang halaman ini sesudahnya. Data yang sudah Anda isi tidak pernah dihapus.', 'margin-top:.8rem')));
  };
  for (const k of Object.keys(EVENT_TABS)) {
    const base = EVENT_TABS[k];
    EVENT_TABS[k] = function (ev, box) { return v8Open(ev.id, k) ? base(ev, box) : lockPage(ev, box, k); };
  }

  // ---------- Kerangka: akun perorangan tanpa tab Database ----------
  const baseRender8 = render;
  render = function () {
    const personal = v8Personal();
    if (personal && (route.top === 'db' || (route.top === 'acara' && !route.id && db.events.length))) {
      route = { top: 'acara', sub: null, id: db.events.length ? db.events[0].id : null, tab: null };
    }
    baseRender8();
    $('#bell').hidden = personal;
    if (!personal) return;
    $('#tabs').replaceChildren(el('span', { class: 'pill' }, 'Rencana pernikahan'));
    const pill = $('#trialPill');
    pill.hidden = false; pill.className = 'pill'; pill.textContent = 'Akun perorangan';
    pill.removeAttribute('target'); pill.href = '#'; pill.title = 'Lihat fitur yang terbuka dan harga';
    pill.onclick = e => { e.preventDefault(); go({ top: 'profile' }); };
    if (route.top !== 'acara' || !route.id) return;
    const byLabel = Object.fromEntries(Object.entries(V8_TABS).map(([k, v]) => [v, k]));
    for (const b of [...$('#side').querySelectorAll('button')]) {
      const node = b.childNodes[0], label = ((node && node.textContent) || '').replace('🔒', '').trim();
      if (/^(Pembayaran|Permintaan)/.test(label)) { b.remove(); continue; }
      const k = byLabel[label];
      if (k && !v8Open(route.id, k) && node) node.textContent = label + ' 🔒';
    }
  };

  // ---------- Jatah acara aktif (paket per klien menambah jatah) ----------
  const baseEventForm8 = openEventForm;
  openEventForm = function (ev) {
    const quota = org.event_quota ?? 2, active = db.events.filter(e => e.status !== 'selesai').length;
    if (!ev && !pro() && active >= quota) return upgrade();
    if (!ev && !pro() && active >= 2) {
      // Form lama memeriksa batas 2 acara; lewati pemeriksaan itu karena jatah akun ini lebih besar.
      const keep = db.events; db.events = [];
      try { baseEventForm8(ev); } finally { db.events = keep; }
      return;
    }
    baseEventForm8(ev);
  };

  // ---------- Profil: paket, harga, dan cara berlangganan ----------
  const baseProfile8 = PAGES.profile;
  PAGES.profile = function () {
    baseProfile8();
    const who = org.name + ' (' + user.email + ')';
    const plan = (title, price, desc, text) => el('div', { class: 'card' }, el('small', {}, title), el('h3', {}, price), el('small', {}, desc),
      v8WaBtn('Pilih lewat WhatsApp', text));
    const how = note('Pembayaran lewat transfer bank, lalu konfirmasi di WhatsApp. Paket diaktifkan tim Melda setelah pembayaran dicek. Data Anda tetap bisa dilihat dan diunduh walau paket berakhir.', 'margin-top:.6rem');
    if (v8Personal()) {
      const ev = db.events[0];
      const open = ev ? Object.keys(V8_TABS).filter(k => v8Open(ev.id, k)) : [];
      const locked = ev ? Object.keys(V8_TABS).filter(k => !v8Open(ev.id, k)) : [];
      $('#view').append(el('div', { class: 'panel' }, el('h3', {}, 'Akun perorangan: fitur dan harga'),
        el('dl', { class: 'kv' },
          el('dt', {}, 'Terbuka'), el('dd', {}, el('div', { class: 'actions' }, open.map(k => el('span', { class: 'badge on' }, V8_TABS[k])))),
          el('dt', {}, 'Terkunci'), el('dd', {}, locked.length ? el('div', { class: 'actions' }, locked.map(k => el('span', { class: 'badge' }, '🔒 ' + V8_TABS[k]))) : 'Tidak ada. Semua fitur sudah terbuka.')),
        locked.length > 0 && el('div', { class: 'grid2', style: 'margin-top:.7rem' },
          plan('Buka satu fitur', v8Price('personal_item'), 'Per fitur, sekali bayar untuk acara Anda.', 'Halo Melda, saya ingin membuka satu fitur (' + v8Price('personal_item') + '). Akun: ' + who + '. Fitur yang saya pilih: '),
          plan('Buka semua fitur', v8Price('personal_all'), 'Semua fitur terkunci, sekali bayar untuk acara Anda.', 'Halo Melda, saya ingin membuka SEMUA fitur (' + v8Price('personal_all') + '). Akun: ' + who)),
        how));
      return;
    }
    if (role !== 'owner') return;
    const quota = org.event_quota ?? 2, active = db.events.filter(e => e.status !== 'selesai').length;
    $('#view').append(el('div', { class: 'panel' }, el('h3', {}, 'Pilihan paket Melda Hub'),
      el('p', { class: 'note', style: 'margin-bottom:.6rem' }, 'Tanpa langganan: ' + active + ' dari ' + quota + ' jatah acara aktif terpakai. Finance, undangan tim, skenario anggaran tambahan, dan konfirmasi permintaan klien termasuk paket bulanan, tahunan, atau custom.'),
      el('div', { class: 'grid4' },
        plan('Per klien', v8Price('wo_event'), 'Menambah satu jatah acara aktif, tanpa biaya bulanan.', 'Halo Melda, saya ingin paket per klien (' + v8Price('wo_event') + ') untuk ' + who),
        plan('Bulanan', v8Price('wo_month'), 'Semua fitur, acara tanpa batas, selama 30 hari.', 'Halo Melda, saya ingin paket bulanan (' + v8Price('wo_month') + ') untuk ' + who),
        plan('Tahunan', v8Price('wo_year'), 'Semua fitur, acara tanpa batas, selama 1 tahun.', 'Halo Melda, saya ingin paket tahunan (' + v8Price('wo_year') + ') untuk ' + who),
        plan('Custom', v8Price('wo_custom'), 'Web dan logo sendiri, semua fitur, selama 5 tahun.', 'Halo Melda, saya ingin paket custom (' + v8Price('wo_custom') + ') untuk ' + who)),
      how));
  };

  // ---------- HRIS: Direktur utama ----------
  PAGES.hris = async function () {
    const edit = can('hris', true), owner = role === 'owner', boss = owner || !!(me && me.is_director);
    const [pv, mem, inv] = await Promise.all([
      can('hris', false) ? sb.from('employee_private').select('*').eq('org_id', org.id) : { data: [] },
      sb.from('org_members').select('*').eq('org_id', org.id),
      boss ? sb.from('org_invites').select('*').eq('org_id', org.id) : { data: [] }
    ]);
    for (const r of [pv, mem, inv]) if (r.error) return fail(r.error);
    if (!here('hris')) return;
    const priv = Object.fromEntries(pv.data.map(p => [p.employee_id, p]));
    const lower = s => (s || '').toLowerCase();
    const memberOf = e => mem.data.find(m => lower(m.email) === lower(e.email) && e.email);
    const inviteOf = e => inv.data.find(i => lower(i.email) === lower(e.email) && e.email);
    const access = e => !e.hub_access ? ['Tanpa akses', ''] : memberOf(e) ? ['Aktif', 'on'] : inviteOf(e) ? ['Diundang', 'warn'] : ['Belum diundang', 'late'];
    // Direktur utama boleh mengatur akses pegawai lain, tetapi bukan dirinya sendiri dan bukan direktur lain.
    const mayAccess = e => owner || (boss && !e.is_director && !(me && e.id === me.id));
    const dropAccess = async e => {
      const m = memberOf(e), i = inviteOf(e);
      if (m && m.user_id !== user.id && m.role !== 'owner') await sb.from('org_members').delete().eq('org_id', org.id).eq('user_id', m.user_id);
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
      values: Object.assign({ hub_access: e.hub_access, is_director: e.is_director }, Object.fromEntries(FEATURES.map(([k]) => ['p_' + k, e.perms?.[k] || '']))),
      fields: [
        { k: 'hub_access', label: 'Boleh masuk ke Melda Hub', type: 'checkbox' },
        owner && { k: 'is_director', label: 'Direktur utama: boleh membuka semua fitur dan mengatur akses pegawai lain', type: 'checkbox', show: v => v.hub_access },
        ...FEATURES.map(([k, label]) => ({ k: 'p_' + k, label, type: 'select', show: v => v.hub_access && !v.is_director,
          options: [{ value: '', label: 'Tidak ada akses' }, { value: 'view', label: 'Lihat saja' }, { value: 'edit', label: 'Lihat dan edit' }] }))
      ],
      onSave: async out => {
        if (out.hub_access && !e.email) return { message: 'Isi email pegawai ini dulu lewat tombol Edit.' };
        if (out.hub_access && !pro()) { upgrade(); return { message: 'memberi akses tim termasuk paket berlangganan.' }; }
        const perms = {};
        for (const [k] of FEATURES) if (out['p_' + k]) perms[k] = out['p_' + k];
        const patch = { hub_access: out.hub_access, perms: out.hub_access ? perms : {} };
        if (owner) patch.is_director = !!(out.hub_access && out.is_director);
        const { error } = await sb.from('employees').update(patch).eq('id', e.id);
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
        { label: 'Nama', cell: e => [el('b', {}, e.full_name), e.is_director && el('span', { class: 'badge deal' }, 'Direktur utama'), e.employee_no && el('small', {}, 'No. ' + e.employee_no)] },
        { label: 'Role', cell: e => roleName(e.job_role_id) || '—' },
        { label: 'Telepon', cell: e => waLink(e.phone) },
        { label: 'Email', cell: e => e.email || '—' },
        can('hris', false) && { label: 'KTP / alamat', cell: e => [priv[e.id]?.nik || '—', priv[e.id]?.address && el('small', {}, priv[e.id].address)] },
        { label: 'Akses hub', cell: e => { const [t, c] = access(e); return [el('span', { class: 'badge ' + c }, t),
          e.hub_access && el('small', {}, e.is_director ? 'Semua fitur' : Object.keys(e.perms || {}).length + ' fitur diizinkan')]; } },
        { label: '', ops: true, cell: e => [edit && link('Edit', () => openEmp(e)), mayAccess(e) && link('Akses', () => openAccess(e)),
          edit && mayAccess(e) && link('Hapus', async () => {
            if (!confirm('Hapus ' + e.full_name + ' dari HRIS? Namanya akan hilang dari PIC rundown dan anggaran.')) return;
            if (e.hub_access) await dropAccess(e);
            const { error } = await sb.from('employees').delete().eq('id', e.id);
            if (error) return fail(error);
            loadAll();
          }, 'red')] }
      ].filter(Boolean), rows, db.employees.length ? 'Tidak ada yang cocok.' : 'Belum ada pegawai. Klik "Tambah tim".'));
    };
    search.addEventListener('input', draw); roleSel.addEventListener('change', draw);

    $('#view').replaceChildren(
      head('HRIS', 'Data tim. Pegawai di sini muncul sebagai pilihan PIC di rundown dan anggaran. Akses ke hub diatur lewat tombol Akses oleh pemilik akun atau Direktur utama: centang fitur mana yang boleh dilihat atau diedit tiap pegawai.',
        edit && btn('+ Tambah tim', () => openEmp())),
      el('div', { class: 'toolbar' }, search, roleSel),
      holder
    );
    draw();
  };

  // Gambar ulang sekali supaya perubahan versi 8 langsung tampil.
  if (org && $('#view').childElementCount) loadAll();
}
