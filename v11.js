// Melda Hub — versi 11. Dimuat lewat muat.js, setelah v10.js.
// Isi: akun perorangan tidak lagi menampilkan bagian yang hanya berlaku untuk WO
// (tautan klien, PIN, handover, nilai kontrak, tagihan klien, laba, progres internal, tombol Hapus acara).

if (!PUBLIC) {
  const personal11 = () => typeof v8Personal === 'function' && v8Personal();
  const hide = n => { if (n && !n.hidden) n.hidden = true; };
  const text = n => (n.textContent || '').trim();

  function tidy11() {
    if (!personal11() || !route || route.top !== 'acara') return;
    const view = document.querySelector('#view');
    if (!view) return;

    // Kepala acara: tanpa "← Acara" (hanya ada satu acara) dan tanpa tombol Hapus (fitur yang sudah dibayar ikut hilang bila acara dihapus).
    for (const b of view.querySelectorAll('.head button, .head a, .crumb button, .crumb a')) {
      const t = text(b);
      if (t === 'Hapus' || /^←\s*Acara/.test(t)) hide(b);
    }

    // Angka ringkasan yang hanya bermakna untuk WO.
    for (const s of view.querySelectorAll('.stat')) {
      const label = s.querySelector('span');
      if (label && /^(Nilai kontrak|Sudah diterima|Sisa tagihan klien|Laba sementara|Checklist internal)/i.test(text(label))) hide(s);
    }

    // Panel "Tautan klien": akun perorangan mengisi langsung dari akunnya, tautannya tidak dipakai.
    for (const p of view.querySelectorAll('.panel')) {
      const h = p.querySelector('h3');
      if (h && /^Tautan klien/i.test(text(h))) hide(p);
    }

    // Baris keterangan khusus WO.
    for (const dt of view.querySelectorAll('dl.kv dt')) {
      if (/^(Handover ke WO|PIN tautan klien)/i.test(text(dt))) { hide(dt); hide(dt.nextElementSibling); }
    }

    // Progres "Internal tim" beserta batangnya.
    for (const n of view.querySelectorAll('.panel p, .panel div, .panel span, .panel li')) {
      if (!/^Internal tim\s*:/i.test(text(n))) continue;
      if ([...n.children].some(c => /^Internal tim\s*:/i.test(text(c)))) continue;   // ambil elemen terdalam saja
      hide(n);
      if (n.nextElementSibling && n.nextElementSibling.classList.contains('bar')) hide(n.nextElementSibling);
    }
  }

  let queued11 = false;
  new MutationObserver(() => {
    if (queued11) return;
    queued11 = true;
    requestAnimationFrame(() => { queued11 = false; try { tidy11(); } catch (e) { /* abaikan */ } });
  }).observe(document.body, { childList: true, subtree: true });
  tidy11();
}
