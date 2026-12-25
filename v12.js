// Melda Hub — versi 12. Dimuat lewat muat.js, setelah v11.js. Butuh schema_v12.sql dan ketentuan.html.
// Isi: centang Syarat Layanan dan Kebijakan Privasi saat mendaftar, PIN tautan klien minimal 7 karakter,
// dan tombol "Hapus akun" di Profil.

if (!PUBLIC) {
  const TERMS_URL = '/ketentuan.html', TERMS_VERSION = '2026-12-25', TERMS_KEY = 'melda_terms';

  // ---------- Daftar: wajib menyetujui syarat dan kebijakan privasi ----------
  const form12 = document.querySelector('#authForm');
  const nameInput = document.querySelector('#fName');
  if (form12 && nameInput) {
    const nameLabel = nameInput.closest('label');
    const registerMode = () => nameLabel.offsetParent !== null;   // kolom "Nama lengkap" hanya tampil saat mendaftar
    const agree = el('input', { type: 'checkbox', id: 'fAgree' });
    const agreeLabel = el('label', { class: 'check', style: 'margin-top:.8rem;align-items:flex-start' }, agree,
      el('span', {}, 'Saya sudah membaca dan menyetujui ',
        el('a', { href: TERMS_URL, target: '_blank', rel: 'noopener' }, 'Syarat Layanan dan Kebijakan Privasi'), ' Melda Solutions.'));
    const msgBox = document.querySelector('#authMsg');
    (msgBox || form12.lastElementChild).before(agreeLabel);
    form12.append(el('p', { class: 'note', style: 'text-align:center;margin-top:.9rem' },
      el('a', { href: TERMS_URL, target: '_blank', rel: 'noopener' }, 'Syarat Layanan dan Kebijakan Privasi')));
    const sync = () => { const want = !registerMode(); if (agreeLabel.hidden !== want) agreeLabel.hidden = want; };
    new MutationObserver(sync).observe(form12, { attributes: true, subtree: true, attributeFilter: ['hidden', 'style', 'class'] });
    const authMain = document.querySelector('#auth');
    if (authMain) new MutationObserver(sync).observe(authMain, { attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
    sync();
    // Ditangkap di tingkat dokumen supaya berjalan sebelum penanganan formulir yang asli.
    document.addEventListener('submit', e => {
      if (e.target !== form12 || !registerMode()) return;
      if (!agree.checked) {
        e.preventDefault(); e.stopPropagation();
        if (msgBox) { msgBox.hidden = false; msgBox.className = 'msg err'; msgBox.textContent = 'Centang persetujuan Syarat Layanan dan Kebijakan Privasi untuk mendaftar.'; }
        return;
      }
      try { localStorage.setItem(TERMS_KEY, new Date().toISOString()); } catch (x) { /* abaikan */ }
    }, true);
  }

  // Catat waktu persetujuan ke data akun begitu pengguna berhasil masuk.
  const baseLoadAll12 = loadAll;
  loadAll = async function () {
    try {
      const at = localStorage.getItem(TERMS_KEY);
      if (at && user && !(user.user_metadata && user.user_metadata.terms_at)) {
        localStorage.removeItem(TERMS_KEY);
        sb.auth.updateUser({ data: { terms_at: at, terms_version: TERMS_VERSION } }).then(() => {}, () => {});
      }
    } catch (x) { /* abaikan */ }
    return baseLoadAll12.apply(this, arguments);
  };

  // ---------- PIN tautan klien minimal 7 karakter (database juga menolak yang lebih pendek) ----------
  const baseOpenForm12 = openForm;
  openForm = function (cfg) {
    const f = cfg && Array.isArray(cfg.fields) && cfg.fields.find(x => x && x.k === 'share_pin');
    if (f && typeof cfg.onSave === 'function') {
      f.hint = 'Minimal 7 karakter. ' + (f.hint || '');
      const save = cfg.onSave, before = (cfg.values || {}).share_pin || '';
      cfg.onSave = function (out) {
        const pin = out && out.share_pin ? String(out.share_pin) : '';
        if (pin && pin !== before && pin.length < 7) return { message: 'PIN tautan klien minimal 7 karakter.' };
        return save.apply(this, arguments);
      };
    }
    return baseOpenForm12.apply(this, arguments);
  };

  // ---------- Profil: hapus akun ----------
  const baseProfile12 = PAGES.profile;
  PAGES.profile = function () {
    const r = baseProfile12.apply(this, arguments);
    Promise.resolve(r).then(() => {
      const view = document.querySelector('#view');
      if (!route || route.top !== 'profile' || !view || view.querySelector('.v12del')) return;
      const owner = role === 'owner';
      const b = el('button', { class: 'btn danger small', type: 'button' }, 'Hapus akun saya');
      b.addEventListener('click', async () => {
        const typed = prompt((owner
          ? 'Menghapus akun akan menghapus PERMANEN seluruh data "' + org.name + '": acara, tamu, vendor, anggaran, keuangan, dan akses semua anggota tim. Paket atau fitur yang sudah dibayar ikut hangus.'
          : 'Menghapus akun akan mencabut akses Anda ke "' + org.name + '". Data milik WO tidak ikut terhapus.')
          + '\n\nTindakan ini tidak bisa dibatalkan. Ketik HAPUS untuk melanjutkan.');
        if (typed === null) return;
        if (typed.trim() !== 'HAPUS') return alert('Dibatalkan: yang diketik bukan HAPUS.');
        b.disabled = true;
        const res = await sb.rpc('delete_my_account');
        if (res.error) { b.disabled = false; return alert('Akun belum bisa dihapus: ' + res.error.message); }
        alert('Akun Anda sudah dihapus. Terima kasih sudah memakai Melda.');
        try { await sb.auth.signOut(); } catch (x) { /* sesi sudah tidak ada */ }
        location.href = '/';
      });
      view.append(el('div', { class: 'panel v12del' }, el('h3', {}, 'Hapus akun'),
        el('p', { class: 'note' }, owner
          ? 'Menghapus akun ini beserta seluruh datanya secara permanen. Unduh dulu data yang ingin Anda simpan (Excel atau PDF di tiap fitur).'
          : 'Menghapus akun masuk Anda dan mencabut akses Anda ke WO ini. Data milik WO tetap ada.'),
        el('div', { class: 'actions', style: 'margin-top:.6rem' }, b,
          el('a', { class: 'link', href: TERMS_URL, target: '_blank', rel: 'noopener' }, 'Syarat Layanan dan Kebijakan Privasi'))));
    }, () => {});
    return r;
  };
}
