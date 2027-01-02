// Melda Hub — inti: sambungan, login, kerangka halaman, form, profil, permintaan klien.

// ====== Sambungan ke Supabase (publishable key aman tampil di sini; JANGAN pernah menaruh secret key) ======
const SUPABASE_URL = 'https://hfdouilkoeyzomuzjwaa.supabase.co';
const SUPABASE_KEY = 'sb_publishable_37uVSbnxfi077ChhjttbpA_z9RVXZeQ';
const UPGRADE_WA = 'https://wa.me/6285755755424?text=' + encodeURIComponent('Halo, saya ingin berlangganan Melda Hub.');
// ==========================================================================

const $ = s => document.querySelector(s);
const STATUS = { persiapan: 'Persiapan', berjalan: 'Berjalan', selesai: 'Selesai' };
const VENDOR_STATUS = { dihubungi: 'Dihubungi', deal: 'Deal', selesai: 'Selesai' };
const REQ_STATUS = { menunggu: 'Menunggu konfirmasi', dikonfirmasi: 'Dikonfirmasi', ditolak: 'Ditolak' };
const VENDOR_CATEGORIES = ['Venue', 'Katering', 'Dekorasi', 'Rias & busana', 'Dokumentasi', 'Hiburan & MC', 'Undangan & suvenir', 'Transportasi', 'Lainnya'];
const INCOME_CATS = ['Pembayaran klien', 'Pendapatan lain'];
const EXPENSE_CATS = ['Venue', 'Katering', 'Dekorasi', 'Rias & busana', 'Dokumentasi', 'Hiburan & MC', 'Undangan & suvenir', 'Transportasi',
  'Mahar & seserahan', 'Administrasi & penghulu', 'Gaji & honor kru', 'Sewa & utilitas', 'Pemasaran', 'Peralatan', 'Pajak & administrasi', 'Lainnya'];
const TERMS = ['Tanda jadi', 'DP 1', 'DP 2', 'Termin', 'Pelunasan'];
const PAYERS = ['Pengantin pria', 'Pengantin wanita', 'Keluarga pria', 'Keluarga wanita', 'Bersama'];
const FEATURES = [['acara', 'Acara'], ['finance', 'Finance'], ['hris', 'HRIS'], ['vendor', 'Vendor'], ['klien', 'Klien'], ['roles', 'Roles'], ['eventlib', 'Pustaka event'], ['checklistlib', 'Pustaka checklist']];
const DB_SUBS = [['ringkasan', 'Ringkasan', null], ['finance', 'Finance', 'finance'], ['hris', 'HRIS', 'hris'], ['vendor', 'Vendor', 'vendor'], ['klien', 'Klien', 'klien'],
  ['roles', 'Roles', 'roles'], ['eventlib', 'Event', 'eventlib'], ['checklistlib', 'Checklist', 'checklistlib']];
const REQ_KINDS = {
  data: { label: 'Data keluarga dan petugas', fields: [
    { k: 'peran', label: 'Peran', options: ['Orang tua', 'Wali nikah', 'Saksi', 'Panitia keluarga', 'Petugas buku tamu / suvenir', 'Lainnya'] },
    { k: 'nama', label: 'Nama lengkap', required: true }, { k: 'hp', label: 'Nomor HP' }, { k: 'keterangan', label: 'Keterangan' }] },
  tamu: { label: 'Tambah tamu', fields: [
    { k: 'nama', label: 'Nama tamu', required: true }, { k: 'jumlah', label: 'Jumlah orang', type: 'number' },
    { k: 'pihak', label: 'Tamu dari pihak', options: ['Pengantin pria', 'Pengantin wanita', 'Orang tua pria', 'Orang tua wanita'] },
    { k: 'undangan', label: 'Jenis undangan', options: ['Digital', 'Fisik'] }, { k: 'keterangan', label: 'Keterangan' }] },
  seserahan: { label: 'Barang seserahan', fields: [
    { k: 'barang', label: 'Nama barang', required: true }, { k: 'anggaran', label: 'Anggaran (Rp)', type: 'number' },
    { k: 'tautan', label: 'Tautan produk' }, { k: 'keterangan', label: 'Keterangan (warna, ukuran)' }] },
  catatan: { label: 'Catatan atau permintaan lain', fields: [{ k: 'isi', label: 'Isi permintaan', type: 'textarea', required: true }] }
};
const PALETTE = ['#12233f', '#b08d4c', '#5f6675', '#dcc48e', '#2f6b4a', '#a3392f', '#7d8aa3', '#c9b38a', '#3d5a80', '#8c6d3a', '#9fb3a5', '#d9a79f', '#465472', '#e6d9bd'];

const pathParts = location.pathname.split('/').filter(Boolean);
const PUBLIC = pathParts.length === 2 && !pathParts[1].includes('.')
  ? { org: decodeURIComponent(pathParts[0]).toLowerCase(), event: decodeURIComponent(pathParts[1]).toLowerCase() } : null;

let sb, user = null, org = null, role = null, me = null, mode = 'login', recovering = false, formHandler = null, charts = [], seeded = false;
let db = { events: [], clients: [], vendors: [], requests: [], employees: [], roles: [], activities: [], stages: [], templates: [], transactions: [], invoices: [] };
let route = { top: 'db', sub: 'ringkasan', id: null, tab: null };
let fin = { month: '', type: '', q: '' };
const PAGES = {};

// Membuat elemen tanpa innerHTML, supaya data pengguna tidak bisa menyisipkan kode.
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v === true) n.setAttribute(k, '');
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  for (const c of kids.flat(2)) if (c != null && c !== false) n.append(c);
  return n;
}
const note = (text, style) => el('p', { class: 'note', style }, text);

// ---------- Kerangka saat memuat (skeleton sweep) ----------
// Bentuknya meniru halaman yang akan tampil: 'dash' dashboard, 'tab' isi tab acara, 'table' tabel, 'client' dashboard klien, 'card' isi kartu.
const sk = style => el('i', { class: 'sk', style });
const skPanel = n => el('div', { class: 'panel' }, sk('width:38%;height:1.15rem;margin-bottom:.8rem'),
  Array.from({ length: n }, (_, i) => el('div', { class: 'skrow' }, sk('width:' + (34 + (i * 17) % 30) + '%'), sk('width:' + (12 + (i * 7) % 10) + '%'))));
const skStats = n => el('div', { class: 'stats' }, Array.from({ length: n }, () => el('div', { class: 'stat' }, sk('width:70%;height:1.1rem;margin:.15rem 0 .45rem'), sk('width:45%;height:.6rem'))));
const skHead = () => el('div', { class: 'head' }, el('div', { style: 'flex:1' }, sk('width:min(240px,60%);height:1.6rem;margin-bottom:.45rem'), sk('width:min(320px,80%);height:.65rem')), sk('width:118px;height:2.1rem'));
const skTable = n => el('div', { class: 'tablewrap', style: 'padding:.7rem .8rem' }, Array.from({ length: n }, (_, i) =>
  el('div', { class: 'skrow' }, sk('width:' + (22 + (i * 13) % 18) + '%'), sk('width:18%'), sk('width:12%'))));
function skel(kind) {
  const kids = kind === 'card' ? [sk('width:55%;height:1.1rem;margin-bottom:.7rem'), sk('width:90%;margin-bottom:.5rem'), sk('width:72%;margin-bottom:.5rem'), sk('width:40%;height:2rem;margin-top:.8rem')]
    : kind === 'tab' ? [skStats(4), skPanel(4), skPanel(3)]
    : kind === 'table' ? [el('div', { class: 'toolbar' }, sk('width:min(260px,55%);height:2.1rem'), sk('width:110px;height:2.1rem')), skTable(7)]
    : kind === 'client' ? [sk('height:7.5rem;border-radius:24px;margin-bottom:.9rem'), skStats(4), el('div', { class: 'grid2' }, skPanel(4), skPanel(4))]
    : [skHead(), skStats(4), el('div', { class: 'grid2' }, skPanel(4), skPanel(4)), skTable(5)];
  return el('div', { class: 'skel' + (kind === 'client' ? ' cl' : ''), role: 'status', 'aria-busy': 'true', 'aria-label': 'Memuat' }, kids);
}
const btn = (label, onclick, cls = '') => el('button', { class: 'btn ' + cls, type: 'button', onclick }, label);
const link = (label, onclick, cls = '') => el('button', { class: 'link ' + cls, type: 'button', onclick }, label);
const fmtDate = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Tanggal belum ditentukan';
const shortDate = d => d ? new Date(d.length > 10 ? d : d + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const todayStr = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const daysTo = d => d ? Math.round((new Date(d + 'T00:00:00') - new Date(todayStr() + 'T00:00:00')) / 86400000) : null;
const countdown = d => { const n = daysTo(d); return n == null ? 'Tanggal belum ditentukan' : n > 0 ? n + ' hari lagi' : n === 0 ? 'Hari ini' : 'Sudah berlangsung'; };
const monthLabel = m => new Date(m + '-01T00:00:00').toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
const monthLong = m => new Date(m + '-01T00:00:00').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
function monthsFrom(offset, count) {
  const out = [], d = new Date();
  d.setDate(1); d.setMonth(d.getMonth() + offset);
  for (let i = 0; i < count; i++) { out.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')); d.setMonth(d.getMonth() + 1); }
  return out;
}
const money = n => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n || 0);
const compact = n => new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
const sum = (rows, f = r => Number(r.amount)) => rows.reduce((a, r) => a + f(r), 0);
const paid = t => t.status === 'lunas';
const slugify = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const normPhone = p => {
  let d = (p || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return d || null;
};
const waLink = p => p ? el('a', { href: 'https://wa.me/' + p, target: '_blank', rel: 'noopener' }, '+' + p) : '—';
const clientName = id => db.clients.find(c => c.id === id)?.name;
const vendorName = id => db.vendors.find(v => v.id === id)?.name;
const eventName = id => db.events.find(e => e.id === id)?.couple_name;
const empName = id => db.employees.find(e => e.id === id)?.full_name;
const roleName = id => db.roles.find(r => r.id === id)?.name;
const stat = (value, label, cls) => el('div', { class: 'stat' + (cls ? ' ' + cls : '') }, el('b', { title: value }, value), el('span', {}, label));
const bar = pct => el('div', { class: 'bar', role: 'img', 'aria-label': pct + ' persen' }, el('i', { style: 'width:' + pct + '%' }));
const opts = (list, empty) => [empty != null && { value: '', label: empty }, ...list.map(c => ({ value: c, label: c }))].filter(Boolean);
const byId = (list, labelKey, empty) => [empty != null && { value: '', label: empty }, ...list.map(x => ({ value: x.id, label: x[labelKey] }))].filter(Boolean);

// Paket dan izin
const pro = () => new Date(org.trial_ends_at) > new Date() || (org.plan === 'pro' && (!org.paid_until || org.paid_until >= todayStr()));
function can(feature, write) {
  if (role === 'owner') return true;
  const p = me?.perms?.[feature];
  return p === 'edit' || (!write && p === 'view');
}
function upgrade() {
  if (confirm('Fitur ini termasuk paket berlangganan Melda Hub. Data Anda tetap aman dan bisa dilihat.\n\nBuka WhatsApp untuk berlangganan?')) window.open(UPGRADE_WA, '_blank', 'noopener');
}
const need = fn => (...a) => pro() ? fn(...a) : upgrade();

let toastTimer;
function toast(text) {
  const t = $('#toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 4500);
}
function fail(error) {
  console.error(error);
  const m = error.message || String(error);
  toast('Gagal: ' + (/row-level security/i.test(m) ? 'tidak diizinkan oleh paket atau izin akses Anda.'
    : /duplicate key/i.test(m) ? 'data dengan nama atau alamat itu sudah ada.' : m));
}

// ---------- Masuk, daftar, lupa password ----------
const AUTH_TEXT = {
  login:    { title: 'Masuk', sub: 'Melda Hub untuk wedding organizer.', btn: 'Masuk' },
  register: { title: 'Daftar', sub: 'Coba semua fitur gratis selama 30 hari.', btn: 'Buat akun' },
  forgot:   { title: 'Lupa password', sub: 'Kami kirim tautan untuk membuat password baru.', btn: 'Kirim tautan' },
  newpass:  { title: 'Password baru', sub: 'Masukkan password baru untuk akun Anda.', btn: 'Simpan password' }
};
function authMsg(text, kind) {
  const m = $('#authMsg');
  m.hidden = !text; m.textContent = text || ''; m.className = 'msg' + (kind ? ' ' + kind : '');
}
function showOnly(id) { document.getElementById('boot')?.remove(); for (const s of ['auth', 'onboard', 'app', 'public']) $('#' + s).hidden = s !== id; }
function showAuth(next) {
  mode = next;
  showOnly('auth');
  document.querySelectorAll('#authForm [data-for]').forEach(n => { n.hidden = !n.dataset.for.split(' ').includes(mode); });
  $('#authTitle').textContent = AUTH_TEXT[mode].title;
  $('#authSub').textContent = AUTH_TEXT[mode].sub;
  $('#authBtn').textContent = AUTH_TEXT[mode].btn;
  $('#passLabel').textContent = mode === 'login' ? 'Password' : 'Password (minimal 8 karakter)';
  $('#fPass').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  $('#fPass').value = '';
  authMsg('');
}
function authError(error) {
  const known = {
    'Invalid login credentials': 'Email atau password salah.',
    'Email not confirmed': 'Email belum dikonfirmasi. Buka tautan di email pendaftaran Anda.',
    'User already registered': 'Email ini sudah terdaftar. Silakan masuk.'
  };
  authMsg(known[error.message] || error.message, 'err');
}
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => showAuth(b.dataset.go)));

$('#authForm').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('#fEmail').value.trim().toLowerCase();
  const password = $('#fPass').value;
  const name = $('#fName').value.trim();
  if (mode !== 'newpass' && !email) return authMsg('Email wajib diisi.', 'err');
  if (mode !== 'forgot' && mode !== 'login' && password.length < 8) return authMsg('Password minimal 8 karakter.', 'err');
  if (mode === 'login' && !password) return authMsg('Password wajib diisi.', 'err');
  if (mode === 'register' && !name) return authMsg('Nama wajib diisi.', 'err');
  const b = $('#authBtn');
  b.disabled = true;
  try {
    if (mode === 'login') {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) authError(error);
    } else if (mode === 'register') {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: location.origin } });
      if (error) authError(error);
      else if (!data.session) authMsg('Akun dibuat. Buka email Anda dan klik tautan konfirmasi, lalu masuk.', 'ok');
    } else if (mode === 'forgot') {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
      if (error) authError(error);
      else authMsg('Jika email terdaftar, tautan untuk membuat password baru sudah dikirim.', 'ok');
    } else if (mode === 'newpass') {
      const { error } = await sb.auth.updateUser({ password });
      if (error) authError(error);
      else { recovering = false; enter(); toast('Password berhasil diganti.'); }
    }
  } finally {
    b.disabled = false;
  }
});

// ---------- Setelah login: cari WO milik akun ini ----------
async function enter() {
  const { data, error } = await sb.from('org_members').select('role, organizations(*)').eq('user_id', user.id);
  if (error) { showOnly('auth'); return authMsg('Gagal memuat data: ' + error.message, 'err'); }
  if (!data.length || !data[0].organizations) return showOnboarding();
  org = data[0].organizations; role = data[0].role;
  showOnly('app');
  // Kerangka dashboard selama data dimuat
  $('#side').replaceChildren(); $('#layout').className = 'wrap layout noside'; $('#view').replaceChildren(skel('dash'));
  route = { top: 'db', sub: 'ringkasan', id: null, tab: null };
  fin = { month: todayStr().slice(0, 7), type: '', q: '' };
  loadAll();
}

async function showOnboarding() {
  showOnly('onboard');
  const { data: invites } = await sb.from('org_invites').select('*');
  const name = el('input', { type: 'text', required: true, placeholder: 'Arista Wedding Organizer' });
  const slug = el('input', { type: 'text', required: true, placeholder: 'arista' });
  const preview = el('small', {}, '');
  const msg = el('div', { class: 'msg err', hidden: true, role: 'status' });
  let touched = false;
  const sync = () => { preview.textContent = 'Tautan klien Anda: ' + location.host + '/' + (slugify(slug.value) || 'alamat-wo') + '/nama-pasangan'; };
  name.addEventListener('input', () => { if (!touched) slug.value = slugify(name.value).slice(0, 30); sync(); });
  slug.addEventListener('input', () => { touched = true; sync(); });
  sync();
  const go1 = el('button', { class: 'btn', type: 'submit' }, 'Mulai masa coba 30 hari');
  $('#onboard').replaceChildren(el('div', { class: 'authcard' },
    el('img', { src: 'https://meldasolutions.com/assets/logo-mark.png', alt: 'Melda Solutions' }),
    el('h1', {}, 'Siapkan WO Anda'),
    el('p', { class: 'sub' }, 'Satu langkah lagi sebelum masuk.'),
    (invites || []).length > 0 && el('div', { class: 'msg' }, 'Anda diundang bergabung ke tim:',
      el('ul', { class: 'rows' }, invites.map(i => el('li', {},
        el('b', {}, i.org_name),
        btn('Gabung', async () => {
          const { error } = await sb.rpc('accept_invite', { p_invite: i.id });
          if (error) { msg.hidden = false; msg.textContent = error.message; return; }
          enter();
        }, 'small'))))),
    el('form', { onsubmit: async e => {
      e.preventDefault();
      go1.disabled = true;
      const { error } = await sb.rpc('create_org', { p_name: name.value, p_slug: slugify(slug.value) });
      go1.disabled = false;
      if (error) { msg.hidden = false; msg.textContent = /duplicate key/i.test(error.message) ? 'Alamat itu sudah dipakai WO lain. Coba alamat lain.' : error.message; return; }
      enter();
    } },
      el('label', {}, 'Nama wedding organizer', name),
      el('label', {}, 'Alamat pendek WO', slug, preview),
      msg, go1),
    el('div', { class: 'alt' }, link('Keluar', () => sb.auth.signOut()))
  ));
}

// ---------- Muat data ----------
async function loadAll() {
  const Q = {
    events: sb.from('events').select('*').order('event_date', { ascending: true, nullsFirst: false }),
    clients: sb.from('clients').select('*').order('name'),
    vendors: sb.from('vendors').select('*').order('name'),
    requests: sb.from('client_requests').select('*').order('created_at', { ascending: false }),
    employees: sb.from('employees').select('*').order('full_name'),
    roles: sb.from('job_roles').select('*').order('name'),
    activities: sb.from('activity_library').select('*').order('tradition').order('sort'),
    stages: sb.from('checklist_stages').select('*').order('position'),
    templates: sb.from('checklist_templates').select('*').order('category').order('title'),
    org: sb.from('organizations').select('*').eq('id', org.id).single()
  };
  const keys = Object.keys(Q), res = await Promise.all(Object.values(Q));
  const bad = res.find(r => r.error);
  if (bad) {
    if (/does not exist|schema cache|could not find/i.test(bad.error.message)) {
      $('#side').replaceChildren(); $('#layout').className = 'wrap layout noside';
      $('#view').replaceChildren(el('div', { class: 'empty' }, 'Database belum diperbarui ke versi 4. Jalankan schema_v4.sql di Supabase (SQL Editor), lalu muat ulang halaman ini.'));
      return;
    }
    return fail(bad.error);
  }
  keys.forEach((k, i) => { if (k === 'org') org = res[i].data; else db[k] = res[i].data; });
  me = db.employees.find(e => e.hub_access && (e.email || '').toLowerCase() === (user.email || '').toLowerCase()) || null;
  const [tx, inv] = await Promise.all([
    can('finance', false) ? sb.from('transactions').select('*').order('txn_date', { ascending: false }).order('created_at', { ascending: false }) : { data: [] },
    role === 'owner' ? sb.from('invoices').select('*').order('created_at', { ascending: false }) : { data: [] }
  ]);
  if (tx.error) return fail(tx.error);
  if (inv.error) return fail(inv.error);
  db.transactions = tx.data; db.invoices = inv.data;
  if (role === 'owner' && !seeded && !db.roles.length && !db.activities.length && !db.stages.length && !db.templates.length) { seeded = true; return seedDefaults(); }
  render();
}

// Menyalin pustaka bawaan (roles, pipeline, checklist, kegiatan rundown) ke database WO, sekali saja.
async function seedDefaults() {
  toast('Menyiapkan pustaka bawaan…');
  const o = { org_id: org.id };
  const res = await Promise.all([
    sb.from('job_roles').insert(ROLE_SEED.map(([name, description]) => ({ ...o, name, description }))),
    sb.from('checklist_stages').insert(STAGE_SEED.map(([name, is_done], i) => ({ ...o, name, is_done, position: i }))),
    sb.from('checklist_templates').insert(CHECK_SEED.map(([category, title, audience]) => ({ ...o, category, title, audience }))),
    sb.from('activity_library').insert(Object.entries(ACTIVITY_SEED).flatMap(([tradition, list]) =>
      list.map(([name, description, equipment, roles], i) => ({ ...o, tradition, name, description, equipment: equipment || null, roles, sort: i }))))
  ]);
  const bad = res.find(r => r.error);
  if (bad) fail(bad.error);
  loadAll();
}

// ---------- Kerangka dan navigasi ----------
function go(next) { route = Object.assign({ top: 'db', sub: 'ringkasan', id: null, tab: null }, next); render(); window.scrollTo(0, 0); }
$('#homeBtn').addEventListener('click', () => go({ top: 'db', sub: 'ringkasan' }));
$('#bell').addEventListener('click', () => go({ top: 'requests' }));
$('#profileBtn').addEventListener('click', () => go({ top: 'profile' }));

function render() {
  charts.forEach(c => c.destroy()); charts = [];
  $('#orgName').textContent = org.name;
  const display = user.user_metadata?.full_name || user.email;
  $('#whoName').textContent = display.split(' ')[0];
  $('#avatarLetter').textContent = display.slice(0, 1).toUpperCase();
  // Masa coba: pil kecil di baris atas, bukan spanduk
  const left = Math.ceil((new Date(org.trial_ends_at) - Date.now()) / 86400000);
  const subscribed = org.plan === 'pro' && (!org.paid_until || org.paid_until >= todayStr());
  const pill = $('#trialPill');
  pill.hidden = subscribed;
  pill.className = 'pill' + (left > 0 ? '' : ' off');
  pill.textContent = left > 0 ? 'Masa coba ' + left + ' hari' : 'Paket gratis';
  pill.href = UPGRADE_WA; pill.target = '_blank'; pill.rel = 'noopener';
  pill.title = left > 0 ? 'Semua fitur terbuka. Klik untuk berlangganan.' : 'Fitur berbayar terkunci. Klik untuk berlangganan.';
  // Lonceng permintaan
  const pending = db.requests.filter(r => r.status === 'menunggu').length;
  $('#bellCount').hidden = !pending; $('#bellCount').textContent = pending;

  const tops = [['db', 'Database'], ['acara', 'Acara']];
  $('#tabs').replaceChildren(...tops.map(([t, label]) => el('button', { type: 'button', 'aria-current': t === route.top ? 'page' : null,
    onclick: () => go(t === 'db' ? { top: 'db', sub: 'ringkasan' } : { top: 'acara' }) }, label)));

  // Menu samping: subtab Database, atau bagian-bagian sebuah acara
  let side = [];
  const lock = pro() ? '' : ' 🔒';
  if (route.top === 'db') {
    side = [el('h4', {}, 'Database'), ...DB_SUBS.filter(([, , f]) => !f || can(f, false)).map(([k, label]) =>
      el('button', { type: 'button', 'aria-current': k === route.sub ? 'page' : null, onclick: () => go({ top: 'db', sub: k }) }, label + (k === 'finance' ? lock : '')))];
  } else if (route.top === 'acara' && route.id) {
    const n = db.requests.filter(r => r.event_id === route.id && r.status === 'menunggu').length;
    const tab = route.tab || 'ringkasan';
    side = [el('h4', {}, 'Acara'), ...[['ringkasan', 'Ringkasan'], ['rundown', 'Rundown'], ['checklist', 'Checklist'], ['vendor', 'Vendor'], ['anggaran', 'Anggaran'],
      can('finance', false) && ['pembayaran', 'Pembayaran' + lock], ['permintaan', 'Permintaan' + (n ? ' (' + n + ')' : '')]].filter(Boolean).map(([k, label]) =>
      el('button', { type: 'button', 'aria-current': k === tab ? 'page' : null, onclick: () => { route.tab = k; render(); } }, label))];
  }
  $('#side').replaceChildren(...side);
  $('#layout').className = 'wrap layout' + (side.length ? '' : ' noside');

  const page = route.top === 'db' ? route.sub : route.top === 'acara' ? (route.id ? 'event' : 'events') : route.top;
  (PAGES[page] || PAGES.events)();
}

// ---------- Form dan panel serbaguna ----------
function setOpts(select, options, value) {
  select.replaceChildren(...options.map(o => el('option', { value: o.value }, o.label)));
  if (value != null) select.value = value;
  if (select.selectedIndex < 0) select.selectedIndex = 0;
}
function setMulti(box, options, checked = []) {
  box.replaceChildren(...(options.length ? options.map(o => el('label', { class: 'check' },
    el('input', { type: 'checkbox', value: o.value, checked: checked.includes(o.value) }), o.label)) : [note('Belum ada pilihan.')]));
}
// Jenis field: text (bawaan), number, date, time, email, tel, select, textarea, checkbox, multi (banyak centang).
// f.on(inputs, nilai) dipanggil saat field berubah; f.show(nilai) menyembunyikan field; f.virtual tidak ikut disimpan.
function openForm({ title, fields, values = {}, onSave, saveLabel = 'Simpan' }) {
  fields = fields.filter(Boolean);
  $('#formTitle').textContent = title;
  $('#formSave').textContent = saveLabel;
  const inputs = {}, labels = {};
  const read = f => {
    const v = inputs[f.k];
    if (f.type === 'checkbox') return v.checked;
    if (f.type === 'multi') return [...v.querySelectorAll('input:checked')].map(i => i.value);
    if (f.type === 'number') return v.value === '' ? null : Number(v.value);
    return v.value.trim() || null;
  };
  const vals = () => Object.fromEntries(fields.map(f => [f.k, read(f)]));
  const refresh = () => { const v = vals(); for (const f of fields) if (f.show) labels[f.k].hidden = !f.show(v); };
  const body = $('#formBody');
  body.className = fields.length > 5 ? 'cols2' : '';
  body.replaceChildren(...fields.map(f => {
    let input;
    if (f.type === 'select') { input = el('select'); setOpts(input, f.options, values[f.k] ?? f.initial ?? ''); }
    else if (f.type === 'multi') { input = el('div', { class: 'multi' }); setMulti(input, f.options, values[f.k] || []); }
    else if (f.type === 'textarea') { input = el('textarea', { rows: f.rows || 2 }); input.value = values[f.k] ?? ''; }
    else if (f.type === 'checkbox') { input = el('input', { type: 'checkbox', class: 'switch', role: 'switch' }); input.checked = !!values[f.k]; }
    else {
      input = el('input', f.type === 'number' ? { type: 'number', min: '0', step: 'any', inputmode: 'numeric', required: !!f.required, placeholder: f.placeholder }
        : { type: f.type || 'text', required: !!f.required, placeholder: f.placeholder });
      input.value = (f.type === 'time' ? (values[f.k] || '').slice(0, 5) : values[f.k]) ?? f.initial ?? '';
    }
    inputs[f.k] = input;
    const wide = f.wide || ['textarea', 'multi', 'checkbox'].includes(f.type);
    const lab = f.type === 'checkbox'
      ? el('label', { class: 'check', style: 'grid-column:1/-1' }, input, f.label)
      : el('label', { style: wide ? 'grid-column:1/-1' : null }, f.label, input, f.hint && el('small', {}, f.hint));
    labels[f.k] = lab;
    return lab;
  }));
  body.onchange = e => {
    const f = fields.find(x => inputs[x.k] === e.target || inputs[x.k].contains(e.target));
    if (f && f.on) f.on(inputs, vals());
    refresh();
  };
  refresh();
  formHandler = () => {
    const out = vals();
    for (const f of fields) {
      if (f.show && !f.show(out)) out[f.k] = f.type === 'multi' ? [] : f.type === 'checkbox' ? false : null;
    }
    const shown = Object.assign({}, out);
    for (const f of fields) if (f.virtual) delete out[f.k];
    return onSave(out, shown);
  };
  $('#formDlg').showModal();
}
$('#formCancel').addEventListener('click', () => $('#formDlg').close());

// ---------- Pop-up tumbuh dari tombol yang ditekan, bukan dari tengah layar ----------
let tapAt = null;
addEventListener('pointerdown', e => { tapAt = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const r = document.activeElement?.getBoundingClientRect?.();
  if (r) tapAt = { x: r.left + r.width / 2, y: r.top + r.height / 2, t: Date.now() };
}, true);
addEventListener('touchstart', () => {}, { passive: true });   // supaya :active langsung terasa di iOS
const baseShowModal = HTMLDialogElement.prototype.showModal;
HTMLDialogElement.prototype.showModal = function () {
  baseShowModal.call(this);
  this.style.animation = 'none';
  const r = this.getBoundingClientRect();
  const fresh = tapAt && Date.now() - tapAt.t < 5000;   // pop-up yang menunggu jaringan masih dianggap berasal dari ketukan tadi
  this.style.transformOrigin = fresh ? (tapAt.x - r.left) + 'px ' + (tapAt.y - r.top) + 'px' : '50% 50%';
  void this.offsetWidth;
  this.style.animation = '';
};

// ---------- Tab atas: pil aktif meluncur ke tab yang dipilih ----------
{
  const tabs = $('#tabs');
  const place = () => {
    const cur = tabs.querySelector('button[aria-current=page]');
    tabs.classList.toggle('pill-on', !!cur && cur.offsetWidth > 0);
    if (!cur || !cur.offsetWidth) return;
    for (const [k, v] of [['--px', cur.offsetLeft], ['--py', cur.offsetTop], ['--pw', cur.offsetWidth], ['--ph', cur.offsetHeight]]) tabs.style.setProperty(k, v + 'px');
    setTimeout(() => tabs.classList.add('pill-move'), 60);   // penempatan pertama tanpa gerak, berikutnya meluncur
  };
  new MutationObserver(place).observe(tabs, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  addEventListener('resize', place);
  document.fonts?.ready.then(place);
}
$('#formEl').addEventListener('submit', async e => {
  e.preventDefault();
  const b = $('#formSave');
  b.disabled = true;
  const error = await formHandler();
  b.disabled = false;
  if (error) return fail(error);
  $('#formDlg').close();
});
function openPanel(title, ...nodes) {
  $('#panelTitle').textContent = title;
  $('#panelBody').replaceChildren(...nodes.flat().filter(Boolean));
  if (!$('#panelDlg').open) $('#panelDlg').showModal();
}
$('#panelClose').addEventListener('click', () => $('#panelDlg').close());

// Tabel sederhana: cols = [{ label, num, cell(row) }]
function table(cols, rows, emptyText) {
  return el('div', { class: 'tablewrap' }, el('table', {},
    el('thead', {}, el('tr', {}, cols.map(c => el('th', { class: c.num ? 'num' : '' }, c.label)))),
    el('tbody', {}, rows.length
      ? rows.map(r => el('tr', {}, cols.map(c => el('td', { class: c.num ? 'num' : c.ops ? 'ops' : '' }, c.cell(r)))))
      : el('tr', {}, el('td', { colspan: String(cols.length), style: 'color:var(--muted);text-align:center;padding:1.2rem' }, emptyText)))));
}

// ---------- Profil: perusahaan, paket, tagihan, akun ----------
PAGES.profile = function () {
  const left = Math.ceil((new Date(org.trial_ends_at) - Date.now()) / 86400000);
  const subscribed = org.plan === 'pro' && (!org.paid_until || org.paid_until >= todayStr());
  const owner = role === 'owner';
  const unpaid = db.invoices.filter(i => i.status === 'belum');
  $('#view').replaceChildren(
    el('div', { class: 'head' }, el('div', {}, el('h2', {}, 'Profil'), el('p', {}, 'Data perusahaan, paket langganan, dan akun Anda.'))),
    el('div', { class: 'grid2' },
      el('div', { class: 'panel' },
        el('div', { class: 'head' }, el('h3', {}, 'Perusahaan'),
          owner && btn('Edit', () => openForm({
            title: 'Edit profil perusahaan', values: org,
            fields: [
              { k: 'name', label: 'Nama perusahaan', required: true },
              { k: 'owner_name', label: 'Nama owner' },
              { k: 'office_phone', label: 'No. telepon kantor', type: 'tel' },
              { k: 'address', label: 'Alamat kantor', type: 'textarea' }],
            onSave: async out => {
              if (!out.name) return { message: 'Nama perusahaan wajib diisi.' };
              const { error } = await sb.from('organizations').update(out).eq('id', org.id);
              if (error) return error;
              await loadAll();
            }
          }), 'ghost small')),
        el('dl', { class: 'kv' },
          el('dt', {}, 'Nama perusahaan'), el('dd', {}, org.name),
          el('dt', {}, 'Nama owner'), el('dd', {}, org.owner_name || '—'),
          el('dt', {}, 'Telepon kantor'), el('dd', {}, org.office_phone || '—'),
          el('dt', {}, 'Alamat'), el('dd', {}, org.address || '—'),
          el('dt', {}, 'Tautan klien'), el('dd', {}, el('code', {}, location.host + '/' + org.slug + '/nama-pasangan')))),
      el('div', { class: 'panel' }, el('h3', {}, 'Akun Anda'),
        el('dl', { class: 'kv' },
          el('dt', {}, 'Nama'), el('dd', {}, user.user_metadata?.full_name || '—'),
          el('dt', {}, 'Email'), el('dd', {}, user.email),
          el('dt', {}, 'Akses'), el('dd', {}, owner ? 'Pemilik (semua fitur)' : me ? 'Pegawai, sesuai izin di HRIS' : 'Anggota tanpa izin khusus')),
        el('div', { class: 'actions', style: 'margin-top:.7rem' }, btn('Keluar', () => sb.auth.signOut(), 'ghost small')))),
    el('div', { class: 'panel' },
      el('div', { class: 'head' }, el('h3', {}, 'Paket dan tagihan Melda Hub'),
        el('a', { class: 'btn small', href: UPGRADE_WA, target: '_blank', rel: 'noopener' }, subscribed ? 'Hubungi Melda' : 'Berlangganan lewat WhatsApp')),
      el('div', { class: 'stats' },
        stat(subscribed ? 'Berlangganan' : left > 0 ? 'Masa coba' : 'Gratis', 'Paket saat ini'),
        stat(subscribed ? (org.paid_until ? shortDate(org.paid_until) : 'Tanpa batas') : left > 0 ? left + ' hari lagi' : 'Berakhir', subscribed ? 'Aktif sampai' : 'Masa coba'),
        stat(money(sum(unpaid)), 'Tagihan belum dibayar', unpaid.length ? 'neg' : '')),
      owner
        ? table([
            { label: 'Periode', cell: i => i.period },
            { label: 'Keterangan', cell: i => i.description || '—' },
            { label: 'Jumlah', num: true, cell: i => money(i.amount) },
            { label: 'Jatuh tempo', cell: i => shortDate(i.due_date) },
            { label: 'Status', cell: i => el('span', { class: 'badge ' + (i.status === 'lunas' ? 'selesai' : 'late') }, i.status === 'lunas' ? 'Lunas' : 'Belum dibayar') }
          ], db.invoices, 'Belum ada tagihan dari Melda.')
        : note('Tagihan hanya terlihat oleh pemilik.'))
  );
};

// ---------- Permintaan klien (dibuka dari ikon lonceng) ----------
function requestList(rows, showEvent) {
  if (!rows.length) return note('Belum ada permintaan dari klien.');
  const mayDecide = can('acara', true);
  const decide = (r, status) => need(async () => {
    const reply = prompt((status === 'dikonfirmasi' ? 'Konfirmasi' : 'Tolak') + ' permintaan ini.\nCatatan untuk klien (opsional, akan terlihat di tautan klien):', '');
    if (reply === null) return;
    const { error } = await sb.from('client_requests').update({ status, reply_note: reply.trim() || null, decided_at: new Date().toISOString() }).eq('id', r.id);
    if (error) return fail(error);
    loadAll();
  });
  return el('ul', { class: 'rows' }, rows.map(r => {
    const kind = REQ_KINDS[r.kind];
    return el('li', { style: 'align-items:flex-start' },
      el('div', { style: 'flex:1' },
        el('b', {}, kind.label), el('small', {}, [showEvent && eventName(r.event_id), 'dari ' + r.sender, shortDate(r.created_at)].filter(Boolean).join(' · ')),
        el('dl', { class: 'kv', style: 'margin-top:.3rem' }, kind.fields.flatMap(f => r.payload[f.k] != null && r.payload[f.k] !== ''
          ? [el('dt', {}, f.label), el('dd', {}, f.k === 'anggaran' ? money(r.payload[f.k]) : String(r.payload[f.k]))] : [])),
        r.reply_note && el('small', {}, 'Catatan WO: ' + r.reply_note)),
      el('div', { class: 'actions', style: 'justify-content:flex-end' },
        el('span', { class: 'badge ' + r.status }, REQ_STATUS[r.status]),
        r.status === 'menunggu' && mayDecide && btn('Konfirmasi', decide(r, 'dikonfirmasi'), 'small'),
        r.status === 'menunggu' && mayDecide && btn('Tolak', decide(r, 'ditolak'), 'ghost small'),
        mayDecide && link('Hapus', async () => {
          if (!confirm('Hapus permintaan ini?')) return;
          const { error } = await sb.from('client_requests').delete().eq('id', r.id);
          if (error) return fail(error);
          loadAll();
        }, 'red')));
  }));
}
PAGES.requests = function () {
  const pending = db.requests.filter(r => r.status === 'menunggu'), others = db.requests.filter(r => r.status !== 'menunggu');
  $('#view').replaceChildren(
    el('div', { class: 'head' }, el('div', {}, el('h2', {}, 'Permintaan klien'), el('p', {}, 'Kiriman pengantin dari tautan klien. Hanya tim Anda yang bisa melihat isinya.'))),
    !pro() && el('div', { class: 'empty', style: 'margin-bottom:.7rem' }, '🔒 Mengonfirmasi dan menolak permintaan termasuk paket berlangganan. Isi permintaan tetap bisa dibaca.'),
    el('div', { class: 'panel' }, el('h3', {}, 'Menunggu konfirmasi (' + pending.length + ')'), requestList(pending, true)),
    others.length > 0 && el('div', { class: 'panel' }, el('h3', {}, 'Sudah diproses'), requestList(others.slice(0, 50), true))
  );
};
