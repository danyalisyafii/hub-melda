// Melda Hub — versi 10. Dimuat paling akhir, setelah v9.js. Butuh schema_v10.sql.
// Isi: uji coba gratis satu kali untuk akun perorangan (semua fitur terbuka selama waktu tertentu, lalu terkunci lagi),
// dan checklist akun perorangan tanpa pilihan "Untuk mempelai / Internal tim".

if (!PUBLIC) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: `
.v10try{border:1.5px dashed var(--gold);border-radius:16px;padding:.8rem .95rem;margin-top:.8rem;display:flex;gap:.8rem;align-items:center;justify-content:space-between;flex-wrap:wrap;background:rgba(255,255,255,.2)}
.v10try p{font-size:.86rem;flex:1;min-width:220px}
.v10try b{display:block;font-family:var(--serif);font-size:1.2rem}
#v10chip{position:fixed;right:16px;bottom:16px;z-index:20;background:linear-gradient(160deg,rgba(52,80,128,.6),rgba(11,23,41,.7));border:1px solid rgba(255,255,255,.28);-webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);color:#fff;border-radius:999px;padding:.5rem .6rem .5rem 1rem;display:flex;align-items:center;gap:.7rem;font-size:.84rem;box-shadow:var(--hl-dark),0 12px 30px rgba(11,23,41,.3)}
#v10chip b{font-variant-numeric:tabular-nums;color:var(--gold-soft)}
#v10chip.low b{color:#ffb4a8}
#v10chip .btn{background:var(--gold);border-color:var(--gold)}
` }));

  const V10 = { used: false, until: 0, minutes: 60, ready: false };
  const fmtDur10 = min => {
    const m = Math.max(1, Math.round(Number(min) || 60));
    const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), r = m % 60;
    return [d && d + ' hari', h && h + ' jam', r && r + ' menit'].filter(Boolean).join(' ');
  };
  const fmtLeft10 = sec => {
    const s = Math.max(0, Math.round(sec));
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    const p2 = n => String(n).padStart(2, '0');
    if (d > 0) return d + ' hari ' + p2(h) + ':' + p2(m) + ':' + p2(r);
    if (h > 0) return p2(h) + ':' + p2(m) + ':' + p2(r);
    return p2(m) + ':' + p2(r);
  };
  const personal10 = () => typeof v8Personal === 'function' && v8Personal();
  const active10 = () => V10.until > Date.now();
  const apply10 = s => {
    if (!s) return;
    V10.ready = true;
    V10.used = !!s.used;
    V10.minutes = s.minutes || 60;
    V10.until = s.seconds_left > 0 ? Date.now() + s.seconds_left * 1000 : 0;
  };
  // Selama uji coba berjalan, semua fitur dianggap terbuka (database memeriksa hal yang sama lewat feature_open).
  const sync10 = () => {
    for (let i = V8.unlocks.length - 1; i >= 0; i--) if (V8.unlocks[i].trial) V8.unlocks.splice(i, 1);
    if (personal10() && active10()) for (const e of db.events || []) V8.unlocks.push({ event_id: e.id, feature: 'all', trial: true });
  };

  const baseLoadAll10 = loadAll;
  loadAll = async function () {
    if (org && org.kind === 'personal') {
      try { const r = await sb.rpc('feature_trial_state'); if (!r.error) apply10(r.data); } catch (e) { /* uji coba belum dipasang */ }
    } else { V10.used = false; V10.until = 0; V10.ready = false; }
    return baseLoadAll10.apply(this, arguments);
  };

  // ---------- Penunjuk sisa waktu ----------
  const chip = el('div', { id: 'v10chip', hidden: true, role: 'status' },
    el('span', {}, 'Uji coba gratis · sisa ', el('b', {}, '')),
    el('button', { class: 'btn small', type: 'button', onclick: () => go({ top: 'profile' }) }, 'Buka seterusnya'));
  document.body.append(chip);
  const paintChip = () => {
    const on = personal10() && active10();
    chip.hidden = !on;
    if (!on) return;
    const s = Math.max(0, Math.round((V10.until - Date.now()) / 1000));
    chip.querySelector('b').textContent = fmtLeft10(s);
    chip.classList.toggle('low', s <= 300);
  };
  setInterval(() => {
    if (V10.until && !active10()) {          // waktu habis: kunci lagi
      V10.until = 0; V10.used = true;
      try { render(); } catch (e) { /* abaikan */ }
      alert('Masa uji coba gratis sudah selesai.\n\nApa pun yang sudah Anda isi tetap tersimpan dan muncul lagi begitu fiturnya dibuka.');
    }
    paintChip();
  }, 1000);

  const baseRender10 = render;
  render = function () {
    sync10();
    baseRender10();
    paintChip();
    tidy10();
  };

  // ---------- Tombol uji coba di popup kunci ----------
  function decorate10(card) {
    if (card.dataset.v10 || !personal10() || !V10.ready) return;
    card.dataset.v10 = '1';
    let section;
    if (!V10.used) {
      const dur = fmtDur10(V10.minutes);
      const b = el('button', { class: 'btn ghost', type: 'button' }, 'Coba gratis ' + dur);
      b.addEventListener('click', async () => {
        if (!confirm('Mulai uji coba gratis ' + dur + ' sekarang?\n\n• Semua fitur terkunci langsung terbuka.\n• Waktu berjalan terus sejak Anda menekan OK, walau halaman ditutup.\n• Hanya bisa SATU kali. Setelah waktunya habis, fitur terkunci lagi dan uji coba tidak bisa diulang.')) return;
        b.disabled = true;
        const r = await sb.rpc('start_feature_trial');
        if (r.error) { b.disabled = false; return alert('Uji coba belum bisa dimulai: ' + r.error.message); }
        apply10(r.data);
        render();
      });
      section = el('div', { class: 'v10try' },
        el('p', {}, el('b', {}, 'Belum yakin? Coba dulu, gratis.'),
          'Semua fitur terbuka selama ' + dur + ' supaya Anda bisa merasakan sendiri manfaatnya. Uji coba hanya satu kali; setelah waktunya habis, fitur terkunci lagi.'),
        b);
    } else {
      section = el('div', { class: 'v10try' }, el('p', {}, el('b', {}, 'Uji coba gratis sudah terpakai.'),
        'Isian Anda selama uji coba tetap tersimpan dan muncul lagi begitu fiturnya dibuka.'));
    }
    const last = card.lastElementChild;
    if (last) last.before(section); else card.append(section);
    const box = card.parentNode && card.parentNode.nextElementSibling;
    if (box && box.classList.contains('v9blur')) box.style.minHeight = (card.offsetHeight + 70) + 'px';
  }

  // ---------- Rapikan tampilan akun perorangan ----------
  function tidy10() {
    for (const card of document.querySelectorAll('#view .v9card')) decorate10(card);
    if (!personal10()) return;
    // Checklist perorangan hanya satu papan (milik mempelai): sembunyikan pilihan "Untuk mempelai / Internal tim".
    for (const seg of document.querySelectorAll('#view .seg')) {
      const buttons = [...seg.querySelectorAll('button')];
      const mine = buttons.find(b => /mempelai/i.test(b.textContent));
      if (!mine || !buttons.some(b => /internal/i.test(b.textContent))) continue;
      seg.hidden = true;
      if (mine.getAttribute('aria-pressed') !== 'true' && !seg.dataset.v10) { seg.dataset.v10 = '1'; mine.click(); }
    }
    // Ringkasan perorangan: angka "Checklist internal" tidak relevan.
    for (const s of document.querySelectorAll('#view .stat')) {
      const label = s.querySelector('span');
      if (label && /^Checklist internal/i.test(label.textContent)) s.hidden = true;
    }
  }
  let tidyQueued = false;
  new MutationObserver(() => {
    if (tidyQueued) return;
    tidyQueued = true;
    requestAnimationFrame(() => { tidyQueued = false; try { tidy10(); } catch (e) { /* abaikan */ } });
  }).observe(document.body, { childList: true, subtree: true });

  // Gambar ulang sekali supaya perubahan versi 10 langsung tampil.
  if (org && $('#view').childElementCount) loadAll();
}
