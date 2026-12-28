// Melda Hub — versi 14. Dimuat lewat muat.js, setelah v13.js. Butuh schema_v15_undangan.sql dan schema_v16_undangan_30hari.sql.
// Isi: undangan online per acara. Isinya kosong sampai pengantin mengisi:
// akun WO lewat tautan klien (tab Tamu, perlu PIN), akun perorangan lewat tab Tamu di acaranya,
// setelah membayar (sementara lewat WhatsApp, nanti Midtrans). Undangan terhapus otomatis 30 hari setelah hari H.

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
    note('Sekali bayar untuk satu undangan. Undangan aktif sampai 30 hari setelah hari H, lalu terhapus otomatis beserta ucapan dan fotonya.', 'margin-top:.5rem'),
    !V14_MIDTRANS && note('Caranya: klik tombol di bawah, transfer sesuai petunjuk di WhatsApp, lalu kirim bukti transfer. Undangan dibuka tim Melda setelah pembayaran dicek.', 'margin-top:.5rem'),
    el('p', { class: 'note', style: 'margin-top:.5rem' }, 'Dengan membayar, Anda menyetujui ', el('a', { href: '/ketentuan.html#undangan', target: '_blank', rel: 'noopener' }, 'syarat undangan online'), '. Pembayaran tidak dapat dikembalikan.'),
    waiting && el('p', { style: 'margin-top:.6rem' }, el('b', {}, 'Pembayaran Anda belum selesai atau masih diproses.')),
    el('div', { class: 'actions', style: 'margin-top:.8rem' }, V14_MIDTRANS ? [pay, waiting && check]
      : [v8WaBtn('Bayar ' + money(d.price) + ' lewat WhatsApp', 'Halo Melda, saya ingin mengaktifkan undangan online (' + money(d.price) + ') untuk acara ' + (eventName(eventId) || org.name) + '.', ''),
        btn('Sudah dibuka? Muat ulang', () => v14Panel(box, load, eventId), 'ghost')])));
}

// Isi kartu undangan, sama untuk perorangan dan halaman klien. load() mengembalikan { data, error } dari server.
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
    note((d.expires_at ? 'Terhapus otomatis pada ' + shortDate(d.expires_at) + ' (30 hari setelah hari H)' : 'Terhapus otomatis 30 hari setelah hari H') + ', beserta ucapan dan fotonya.', 'margin-top:.7rem'),
    d.filled && note(d.wishes + ' ucapan masuk · ' + d.coming + ' orang menyatakan hadir', 'margin-top:.7rem'),
    d.filled && note('Untuk menyapa tamu dengan namanya, tambahkan ?to=Nama di akhir tautan. Contoh: ' + url + '?to=Budi', 'margin-top:.3rem')));
}

// Kartu undangan di atas daftar tamu. Isinya baru dimuat setelah tombolnya diklik,
// karena undangan acara WO dibuat saat pertama kali dimuat.
let v14Show = false;
function v14Card(load, eventId, published) {
  const box = el('div', {});
  const open = () => { v14Show = true; v14Panel(box, load, eventId); };
  box.replaceChildren(el('div', { class: 'panel' }, el('div', { class: 'head', style: 'margin:0' },
    el('div', {}, el('h3', {}, 'Undangan online'), note(published ? 'Sudah terbit. Ambil tautannya untuk dibagikan ke tamu, atau ubah isinya.' : 'Buat undangan digital untuk dibagikan ke tamu di daftar ini.')),
    btn(published ? 'Kelola undangan' : 'Buat undangan online', open))));
  if (v14Show) setTimeout(open, 0);
  return box;
}

if (PUBLIC) {
  // ---------- Tautan klien WO: tab Tamu ----------
  const baseClTamu14 = CL_TABS.tamu;
  CL_TABS.tamu = function (d, main) {
    baseClTamu14.apply(this, arguments);
    const card = v14Card(() => clientCall('inv_open_client', {}), null, !!d.invitation_url), h = main.querySelector('.head');
    h ? h.after(card) : main.prepend(card);
  };
  if (cl.data) drawClient();
} else {
  const v14Row = (...k) => el('div', { class: 'actions', style: 'margin-top:.4rem' }, k);
  const v14Go = () => { v14Show = true; route.tab = 'tamu'; render(); };
  // Untuk WO: pengantin yang mengisi, lewat tautan klien.
  const v14Wo = ev => {
    const url = ev.invitation_url, client = location.origin + '/' + org.slug + '/' + ev.slug;
    return url ? [el('code', {}, url), v14Row(v14Link('Buka undangan', url, 'small'), btn('Salin tautan', () => v14Copy(url), 'ghost small'))]
      : ev.share_pin ? ['Belum diisi. Pengantin mengisinya di tautan klien, tab Tamu.',
          v14Row(v14Link('Buka tautan klien', client, 'small'), btn('Salin tautan klien', () => v14Copy(client), 'ghost small'))]
      : ['Belum diisi. Pasang PIN tautan klien dulu lewat Edit acara, supaya pengantin bisa mengisinya.'];
  };

  // ---------- Tab Tamu: kartu undangan di atas daftar tamu ----------
  const baseTamu14 = EVENT_TABS.tamu;
  EVENT_TABS.tamu = async function (ev, box) {
    await baseTamu14.apply(this, arguments);
    if (!box.isConnected || (route.tab || '') !== 'tamu') return;
    for (const old of box.querySelectorAll(':scope > .v14card')) old.remove();
    const card = v8Personal() ? v14Card(() => sb.rpc('inv_open', { p_event_id: ev.id }), ev.id, !!ev.invitation_url)
      : el('div', { class: 'panel' }, el('h3', {}, 'Undangan online'), v14Wo(ev));
    card.classList.add('v14card');
    box.prepend(card);
  };

  // Kembali dari halaman Midtrans (?order_id=UND-…): langsung buka undangan di tab Tamu.
  let back14 = /[?&]order_id=UND-/.test(location.search);
  const baseRender14 = render;
  render = function () {
    if (back14 && v8Personal() && db.events.length) {
      back14 = false;
      v14Show = true;
      history.replaceState(null, '', '/');
      route = { top: 'acara', sub: null, id: db.events[0].id, tab: 'tamu' };
    }
    if (route.tab !== 'tamu') v14Show = false;
    return baseRender14.apply(this, arguments);
  };

  // ---------- Ringkasan acara: tombol di baris Undangan online ----------
  const baseOverview14 = EVENT_TABS.ringkasan;
  EVENT_TABS.ringkasan = async function (ev, box) {
    await baseOverview14(ev, box);
    if (!box.isConnected) return;
    const dt = [...box.querySelectorAll('dl.kv dt')].find(n => n.textContent.trim() === 'Undangan online');
    if (!dt || !dt.nextElementSibling) return;
    dt.nextElementSibling.replaceChildren(...(!v8Personal() ? v14Wo(ev)
      : ev.invitation_url ? [el('code', {}, ev.invitation_url), v14Row(v14Link('Buka undangan', ev.invitation_url, 'small'), btn('Kelola undangan', v14Go, 'ghost small'))]
      : [btn('Buat undangan online', v14Go, 'small')]));
  };
  if (user && org && route.top === 'acara') render();
}
