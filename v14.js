// Melda Hub — versi 14. Dimuat lewat muat.js, setelah v13.js. Butuh schema_v15_undangan.sql.
// Isi: undangan online per acara. Isinya kosong sampai pengantin mengisi:
// akun WO lewat tautan klien (tab Undangan, perlu PIN), akun perorangan lewat tab Undangan di acaranya,
// setelah membayar (sementara lewat WhatsApp, nanti Midtrans). Undangan terhapus otomatis 360 hari sejak dibuat.

// false = bayar lewat WhatsApp, lalu admin Melda membukanya di meldasolutions.com/admin.
// Ubah ke true setelah akun Midtrans disetujui dan Edge Function undangan-bayar terpasang.
const V14_MIDTRANS = false;
const v14Copy = async t => { try { await navigator.clipboard.writeText(t); toast('Tautan disalin.'); } catch (e) { toast('Salin manual: ' + t); } };
const v14Link = (label, href, cls = '') => el('a', { class: 'btn ' + cls, href, target: '_blank', rel: 'noopener' }, label);

// Bayar undangan (akun perorangan). Harga, pesanan, dan status lunas ditentukan server.
async function v14Pay(action, eventId) {
  const { data, error } = await sb.functions.invoke('undangan-bayar', { body: { action, event_id: eventId } });
  if (error || !data || data.error) throw new Error((data && data.error) || 'Pembayaran belum bisa dibuka. Coba lagi sebentar lagi.');
  return data;
}
function v14Locked(box, d, load, eventId) {
  if (!eventId) return box.replaceChildren(el('div', { class: 'panel' }, el('h3', {}, 'Undangan belum aktif'), note('Aktifkan undangan dari akun Melda Hub Anda.')));
  const waiting = V14_MIDTRANS && !!d.pay_url;
  const pay = btn(waiting ? 'Lanjutkan pembayaran' : 'Bayar ' + money(d.price), async () => {
    pay.disabled = true;
    try {
      const r = await v14Pay('bayar', eventId);
      if (r.paid) return v14Panel(box, load, eventId);
      location.href = r.pay_url;
    } catch (e) { fail(e); }
    pay.disabled = false;
  });
  const check = btn('Cek status pembayaran', async () => {
    check.disabled = true;
    try { await v14Pay('cek', eventId); } catch (e) { fail(e); check.disabled = false; return; }
    v14Panel(box, load, eventId, true);
  }, 'ghost');
  box.replaceChildren(el('div', { class: 'panel' },
    el('h3', {}, 'Undangan online · ' + money(d.price)),
    el('p', {}, 'Undangan digital dengan alamat sendiri: taman interaktif, jadwal dan peta, galeri foto, lagu, RSVP dan ucapan, serta photobooth tamu.'),
    note('Sekali bayar untuk satu undangan. Undangan aktif 360 hari sejak dibuat, lalu terhapus otomatis beserta ucapan dan fotonya.', 'margin-top:.5rem'),
    !V14_MIDTRANS && note('Caranya: klik tombol di bawah, transfer sesuai petunjuk di WhatsApp, lalu kirim bukti transfer. Undangan dibuka tim Melda setelah pembayaran dicek.', 'margin-top:.5rem'),
    waiting && el('p', { style: 'margin-top:.6rem' }, el('b', {}, 'Pembayaran Anda belum selesai atau masih diproses.')),
    el('div', { class: 'actions', style: 'margin-top:.8rem' }, V14_MIDTRANS ? [pay, waiting && check]
      : [v8WaBtn('Bayar ' + money(d.price) + ' lewat WhatsApp', 'Halo Melda, saya ingin mengaktifkan undangan online (' + money(d.price) + ') untuk acara ' + (eventName(eventId) || org.name) + '.', ''),
        btn('Sudah dibuka? Muat ulang', () => v14Panel(box, load, eventId), 'ghost')])));
}

// Isi tab Undangan, sama untuk perorangan dan halaman klien. load() mengembalikan { data, error } dari server.
async function v14Panel(box, load, eventId, checked) {
  box.replaceChildren(note('Memuat undangan…'));
  let r;
  try { r = await load(); } catch (e) { r = { error: e }; }
  if (!box.isConnected) return;
  const d = r.data;
  if (r.error || !d || d.error) {
    box.replaceChildren(el('div', { class: 'panel' }, el('p', {}, d && d.error === 'denied' ? 'PIN tidak berlaku lagi. Muat ulang halaman, lalu masukkan PIN terbaru.' : 'Undangan belum bisa dimuat. Coba lagi sebentar lagi.'),
      btn('Coba lagi', () => v14Panel(box, load, eventId), 'ghost small')));
    return;
  }
  if (d.locked) {
    // Ada pesanan yang belum selesai: tanyakan statusnya ke Midtrans sekali, siapa tahu baru saja lunas.
    if (V14_MIDTRANS && eventId && d.pay_url && !checked) {
      try { await v14Pay('cek', eventId); } catch (e) { /* tetap tampilkan pilihan bayar */ }
      return box.isConnected ? v14Panel(box, load, eventId, true) : undefined;
    }
    return v14Locked(box, d, load, eventId);
  }
  const url = V7_INV + d.slug, edit = url + '#kunci=' + d.key;
  box.replaceChildren(el('div', { class: 'panel' },
    el('h3', {}, d.filled ? 'Undangan sudah terbit' : 'Undangan masih kosong'),
    el('p', {}, d.filled ? 'Bagikan tautan ini ke tamu. Isinya bisa diubah kapan saja.'
      : 'Isi nama mempelai, jadwal, lokasi, foto, dan lagu, lalu tekan Publikasikan. Tamu baru bisa membukanya setelah diterbitkan.'),
    el('p', { style: 'margin-top:.6rem' }, el('code', {}, url)),
    el('div', { class: 'actions', style: 'margin-top:.7rem' },
      v14Link(d.filled ? 'Ubah isi undangan' : 'Isi undangan', edit, 'small'),
      d.filled && v14Link('Lihat undangan', url, 'ghost small'),
      d.filled && btn('Salin tautan', () => v14Copy(url), 'ghost small'),
      btn('Muat ulang', () => v14Panel(box, load, eventId), 'ghost small')),
    note('Terhapus otomatis pada ' + shortDate(d.expires_at) + ' (360 hari sejak dibuat), beserta ucapan dan fotonya.', 'margin-top:.7rem'),
    d.filled && note(d.wishes + ' ucapan masuk · ' + d.coming + ' orang menyatakan hadir', 'margin-top:.7rem'),
    d.filled && note('Untuk menyapa tamu dengan namanya, tambahkan ?to=Nama di akhir tautan. Contoh: ' + url + '?to=Budi', 'margin-top:.3rem')));
}

if (PUBLIC) {
  // ---------- Tautan klien WO ----------
  V7_HELP.klien.undangan = 'Undangan online untuk acara Anda. Isi sendiri di sini, terbitkan, lalu bagikan tautannya ke tamu.';
  CL_TABS.undangan = function (d, main) {
    const box = el('div', {});
    main.replaceChildren(clHead('Undangan', 'Undangan online acara Anda. Isinya Anda tentukan sendiri.'), box);
    v14Panel(box, () => clientCall('inv_open_client', {}));
  };
  const baseDraw14 = drawClient;
  drawClient = function () {
    const show = !!cl.data.private, want = show && cl.tab === 'undangan';
    if (cl.tab === 'undangan') cl.tab = 'ringkasan';
    baseDraw14.apply(this, arguments);
    if (!show) return;
    const nav = clQ('#client .clnav'), main = clQ('#client .clmain');
    const b = el('button', { type: 'button', onclick: () => clGo('undangan') }, 'Undangan');
    nav.insertBefore(b, nav.children[1] || null);
    if (!want) return;
    cl.tab = 'undangan';
    for (const x of nav.querySelectorAll('[aria-current]')) x.removeAttribute('aria-current');
    b.setAttribute('aria-current', 'page');
    CL_TABS.undangan(cl.data, main);
  };
  if (cl.data) drawClient();
} else {
  // ---------- Akun perorangan: tab Undangan di acaranya ----------
  EVENT_TABS.undangan = async function (ev, box) {
    const inner = el('div', {});
    box.replaceChildren(inner);
    await v14Panel(inner, () => sb.rpc('inv_open', { p_event_id: ev.id }), ev.id);
  };
  // Kembali dari halaman Midtrans (?order_id=UND-…): langsung buka tab Undangan.
  let back14 = /[?&]order_id=UND-/.test(location.search);
  const baseRender14 = render;
  render = function () {
    const i = EXTRA_TABS.findIndex(t => t[0] === 'undangan'), personal = v8Personal();
    if (personal && i < 0) EXTRA_TABS.unshift(['undangan', 'Undangan']);
    if (!personal && i >= 0) EXTRA_TABS.splice(i, 1);
    if (back14 && personal && db.events.length) {
      back14 = false;
      history.replaceState(null, '', '/');
      route = { top: 'acara', sub: null, id: db.events[0].id, tab: 'undangan' };
    }
    if (!personal && route.top === 'acara' && route.tab === 'undangan') route.tab = 'ringkasan';
    return baseRender14.apply(this, arguments);
  };

  // ---------- Ringkasan acara: tombol di baris Undangan online ----------
  const baseOverview14 = EVENT_TABS.ringkasan;
  EVENT_TABS.ringkasan = async function (ev, box) {
    await baseOverview14(ev, box);
    if (!box.isConnected) return;
    const dt = [...box.querySelectorAll('dl.kv dt')].find(n => n.textContent.trim() === 'Undangan online');
    if (!dt || !dt.nextElementSibling) return;
    const url = ev.invitation_url, client = location.origin + '/' + org.slug + '/' + ev.slug;
    const go = () => { route.tab = 'undangan'; render(); };
    const row = (...k) => el('div', { class: 'actions', style: 'margin-top:.4rem' }, k);
    dt.nextElementSibling.replaceChildren(...(url
      ? [el('code', {}, url), row(v14Link('Buka undangan', url, 'small'), btn('Salin tautan', () => v14Copy(url), 'ghost small'), v8Personal() && btn('Ubah isi', go, 'ghost small'))]
      : v8Personal() ? [btn('Buat undangan online', go, 'small')]
      : ev.share_pin ? ['Belum diisi. Pengantin mengisinya di tautan klien, tab Undangan.',
          row(v14Link('Buka tautan klien', client, 'small'), btn('Salin tautan klien', () => v14Copy(client), 'ghost small'))]
      : ['Belum diisi. Pasang PIN tautan klien dulu lewat Edit acara, supaya pengantin bisa mengisinya.']));
  };
  if (user && org && route.top === 'acara') render();
}
