// Melda Hub — versi 7. Dimuat setelah klien.js, di aplikasi WO dan di tautan klien.
// Isi: perbaikan tampilan daftar, kategori vendor, tanda "*wajib isi", catatan multi-baris, sosmed vendor,
// edit tugas vendor di acara, blok adat di rundown, tautan undangan ringkas, tombol "?" penjelasan,
// dashboard klien baru + tab Anggaran (self research).

// ===================== 0. Perbaikan =====================
// replaceChildren bawaan browser tidak menerima daftar bersarang dan menulis "false"/"null" sebagai teks.
// Ini penyebab tab Essentials kit menampilkan "[object HTMLDivElement]". Sekarang daftar diratakan dan nilai kosong dibuang.
(() => {
  const rc = Element.prototype.replaceChildren;
  Element.prototype.replaceChildren = function (...nodes) {
    return rc.apply(this, nodes.flat(Infinity).filter(n => n != null && n !== false && n !== true));
  };
})();

// ===================== 1. Kategori vendor tambahan =====================
// Rujukan: daftar vendor The Knot (venue, katering, dekor, rental, lighting, DJ/band, kue, transportasi, dst.) dan kategori Bridestory.
const V7_VENDOR_CATS = ['Sound system', 'Lighting', 'Tenda & kursi', 'Genset & listrik', 'MUA & hairdo', 'Busana pengantin', 'Busana keluarga', 'MC',
  'Entertainment / musik', 'Fotografi', 'Videografi', 'Wedding content creator', 'Photobooth', 'Florist', 'Undangan', 'Suvenir', 'Kue pengantin',
  'Seserahan & mahar', 'Perhiasan & cincin', 'Henna & nail art', 'Transportasi', 'Akomodasi / hotel', 'Pemandu adat & upacara', 'Penghulu / pemuka agama',
  'Keamanan & parkir', 'Kru & wedding organizer'];
if (typeof VENDOR_CATEGORIES !== 'undefined' && Array.isArray(VENDOR_CATEGORIES)) {
  const has = new Set(VENDOR_CATEGORIES.map(c => String(c).toLowerCase()));
  const at = VENDOR_CATEGORIES.findIndex(c => /lainnya/i.test(c));
  VENDOR_CATEGORIES.splice(at < 0 ? VENDOR_CATEGORIES.length : at, 0, ...V7_VENDOR_CATS.filter(c => !has.has(c.toLowerCase())));
}

// ===================== 2. Alat bersama =====================
const V7_INV = 'https://undangan.meldasolutions.com/';
const v7Opts = x => Array.isArray(x) ? x.map(v => typeof v === 'string' ? { value: v, label: v } : Array.isArray(v) ? { value: v[0], label: v[1] } : v)
  : Object.entries(x || {}).map(([value, label]) => ({ value, label }));
// Tombol bulat "?" yang membuka penjelasan
const v7Q = fn => el('span', { class: 'q', role: 'button', tabindex: '0', title: 'Apa ini?', 'aria-label': 'Penjelasan',
  onclick: e => { e.stopPropagation(); e.preventDefault(); fn(); },
  onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); e.preventDefault(); fn(); } } }, '?');
function v7ShowHelp(title, h) {
  const nodes = [el('p', {}, h.what)];
  if (h.how) nodes.push(el('p', { style: 'margin-top:.6rem' }, el('b', {}, 'Cara pakai: '), h.how));
  if (h.links) nodes.push(el('p', { style: 'margin-top:.6rem' }, el('b', {}, 'Tersambung ke: '), h.links));
  openPanel('Tentang ' + title, ...nodes);
}
// Tautan sosmed vendor
const v7Url = (kind, raw) => {
  const v = String(raw || '').trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return v;
  if (kind === 'website') return 'https://' + v.replace(/\s/g, '');
  const h = v.replace(/^@/, '').replace(/[^\w.\-]/g, '');
  if (!h) return null;
  return kind === 'instagram' ? 'https://www.instagram.com/' + h : 'https://www.tiktok.com/@' + h;
};
function v7Socials(v) {
  const items = [['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['website', 'Web']].map(([k, label]) => {
    const u = v7Url(k, v[k]);
    return u && el('a', { href: u, target: '_blank', rel: 'noopener', class: 'badge' }, label);
  }).filter(Boolean);
  return items.length ? el('span', { class: 'actions' }, items) : null;
}

// Penjelasan tiap fitur. what = fungsi, how = cara pakai, links = data ini tersambung ke mana (khusus tim WO).
const V7_HELP = {
  db: {
    'Ringkasan': { what: 'Gambaran bisnis WO Anda: pemasukan, pengeluaran, laba, tagihan yang belum lunas, dan acara terdekat.', links: 'Semua angka dihitung dari Finance dan dari tab Pembayaran di tiap acara. Tidak ada yang diisi di sini.' },
    'Finance': { what: 'Buku kas perusahaan: catat pemasukan dan pengeluaran, tandai lunas, dan ekspor.', how: 'Pilih acara saat mencatat supaya transaksinya ikut tercatat di acara itu.', links: 'Transaksi yang diberi acara muncul di Acara > Pembayaran dan menjadi kolom Realisasi di Acara > Anggaran. Total per vendor muncul di daftar Vendor.' },
    'HRIS': { what: 'Data pegawai dan kru: identitas, jabatan, kontak, serta hak akses ke Melda Hub.', how: 'Klik Akses pada seorang pegawai untuk mengizinkannya masuk dan memilih fitur mana yang boleh dilihat atau diedit. Akses diatur pemilik akun atau Direktur utama.', links: 'Pegawai menjadi pilihan PIC di Rundown dan penanggung jawab di Anggaran (Handover WO). Jabatannya diambil dari Roles. KTP dan alamat disimpan terpisah dan hanya terlihat oleh yang punya izin HRIS.' },
    'Vendor': { what: 'Daftar semua vendor rekanan beserta kategori, kontak, sosmed, dan katalognya (PDF, foto, atau tautan).', how: 'Pakai kotak cari dan saringan kategori. Klik kolom Katalog untuk membuka atau mengunggah katalog.', links: 'Vendor di sini dipilih di Acara > Vendor. Katalognya dipakai saat mencatat Pilihan klien. Pembayaran ke vendor dicatat di Finance.' },
    'Klien': { what: 'Daftar klien (pengantin atau keluarga) beserta kontaknya.', links: 'Klien dipilih saat membuat acara dan saat mencatat pembayaran klien di Finance.' },
    'Roles': { what: 'Daftar peran kerja di WO Anda beserta penjelasan tugasnya. Bisa menambah peran sendiri.', links: 'Dipakai sebagai jabatan di HRIS, sebagai "roles yang bekerja" di pustaka Event, dan di Rundown tiap acara.' },
    'Event': { what: 'Pustaka kegiatan acara per agama dan adat: keterangan, peralatan, dan peran yang bekerja. Semua bisa diubah dan ditambah.', links: 'Dipakai di Acara > Rundown lewat tombol "Dari pustaka event" atau "Satu blok adat / agama".' },
    'Checklist': { what: 'Tahapan pipeline dan pustaka tugas persiapan, untuk klien maupun untuk tim internal.', links: 'Dipakai di Acara > Checklist. Tugas untuk klien menentukan angka progres di tautan klien.' },
    'Services': { what: 'Daftar layanan yang bisa di-handover ke WO, misalnya MUA, sound system, atau undangan online.', links: 'Dicentang saat membuat atau mengedit acara, lalu tampil di tautan klien sebagai "Ditangani WO". Juga menjadi kategori di Pilihan klien.' },
    'Legality': { what: 'Daftar induk berkas dan izin pernikahan: KUA, Catatan Sipil, tempat ibadah, dan perizinan acara.', how: 'Aturan berbeda tiap daerah. Sesuaikan daftar ini dengan kantor di wilayah kerja Anda.', links: 'Disalin ke Acara > Legality lewat tombol "Ambil dari database", lalu tampil di tautan klien untuk dicentang.' }
  },
  acara: {
    'Ringkasan': { what: 'Rangkuman satu acara: hitung mundur, progres, tautan klien, PIN, layanan, dan undangan online.', links: 'Tautan klien dan PIN-nya diatur lewat tombol Edit. Tanpa PIN, klien hanya melihat progres.' },
    'Rundown': { what: 'Susunan acara per jam, lengkap dengan peralatan, peran yang bekerja, dan PIC.', how: 'Tambah satu per satu dari pustaka, isi manual, atau masukkan satu adat sekaligus sebagai satu blok waktu.', links: 'Kegiatan dari Database > Event, peran dari Roles, PIC dari HRIS. Jam dan nama kegiatan tampil di tautan klien.' },
    'Checklist': { what: 'Papan tugas persiapan berbentuk pipeline. Kartu bisa digeser antar tahap. Ada papan untuk klien dan papan internal.', links: 'Tahap dan pustaka tugas dari Database > Checklist. Papan klien menentukan persentase progres di tautan klien; papan internal tidak pernah tampil ke klien.' },
    'Vendor': { what: 'Vendor yang ditugaskan untuk acara ini, beserta tugas, kebutuhan, dan statusnya.', how: 'Klik Edit pada kartu vendor untuk mencatat kebutuhannya: listrik, jam loading, makan kru, dan lainnya.', links: 'Vendor dari Database > Vendor. Tautan klien hanya menampilkan status per kategori, tanpa nama vendor, kontak, catatan, dan harga.' },
    'Anggaran': { what: 'Rencana biaya pernikahan per kategori, dibagi dua jalur: Handover WO dan Self research (pengantin mencari sendiri).', links: 'Baris Self research tampil dan bisa diisi klien di tautan klien. Baris Handover WO tidak pernah tampil ke klien. Total seserahan dan mahar masuk otomatis dari tab Seserahan & mahar. Realisasi diambil dari Pembayaran.' },
    'Pembayaran': { what: 'Pembayaran dari klien dan pembayaran ke vendor untuk acara ini, berdampingan.', links: 'Data yang sama dengan Database > Finance. Tidak tampil di tautan klien.' },
    'Tamu': { what: 'Daftar tamu berbentuk tabel seperti Excel: nama, pihak, kategori, jumlah orang, dan kemungkinan datang. Bisa menambah kolom sendiri.', links: 'Tabel yang sama diisi klien lewat tautan klien (perlu PIN). Perubahan di satu sisi langsung terlihat di sisi lain.' },
    'Seserahan & mahar': { what: 'Daftar barang seserahan dan mahar beserta anggaran, tautan produk, dan status beli.', links: 'Diisi bersama klien lewat tautan klien. Jumlah anggarannya otomatis menjadi baris di tab Anggaran.' },
    'Pilihan klien': { what: 'Catatan kesepakatan dengan klien: gaun, menu, pelaminan, rias, lengkap dengan kode dan gambar.', links: 'Kategori dari Services dan kategori vendor. Tampil di tautan klien (perlu PIN) dan bisa diekspor PDF.' },
    'Denah': { what: 'Denah 2D sederhana: lahan, pelaminan, meja, kursi, dapur, pintu masuk. Ada pena permanen atau hilang 5 detik.', links: 'Tersimpan otomatis dan tampil di tautan klien (perlu PIN). Klien hanya bisa melihat dan mencoret sementara.' },
    'Legality': { what: 'Berkas dan izin yang harus disiapkan untuk acara ini, dengan kolom siap atau belum.', links: 'Disalin dari Database > Legality. Klien bisa mencentang dari tautan klien.' },
    'Data isian': { what: 'Data kedua pengantin, saudara kandung, keluarga, dan petugas acara (wali, saksi, panitia keluarga, among tamu).', links: 'Diisi bersama klien lewat tautan klien (perlu PIN).' },
    'Rias & lagu': { what: 'Daftar keluarga yang dirias untuk vendor MUA, dan daftar lagu untuk vendor musik atau entertainment.', links: 'Diisi bersama klien lewat tautan klien. Unduh Excel untuk dikirim ke vendornya.' },
    'Essentials kit': { what: 'Barang yang dibawa di hari-H untuk Bride, Groom, dan berdua. Daftar bawaan bisa dihapus dan ditambah.', links: 'Klien melihat dan mencentang daftar yang sama di tautan klien.' },
    'Permintaan': { what: 'Pesan dan permintaan yang dikirim klien dari tautan klien, menunggu Anda konfirmasi atau tolak.', links: 'Sama dengan ikon lonceng di kanan atas, tetapi hanya untuk acara ini.' }
  },
  klien: {
    isian: 'Data Anda berdua, saudara kandung, keluarga, dan petugas acara. Dipakai WO untuk menyusun acara dan menghubungi orang yang bertugas. Tersimpan otomatis.',
    tamu: 'Daftar tamu Anda. Isi seperti Excel, bisa menempel dari Excel, dan bisa menambah kolom sendiri. "Kemungkinan datang" membantu menghitung perkiraan jumlah tamu untuk katering.',
    seserahan: 'Daftar barang seserahan dan mahar beserta anggarannya. Jumlah anggaran di sini otomatis masuk ke halaman Anggaran.',
    anggaran: 'Rencana biaya untuk hal-hal yang Anda cari dan urus sendiri. Biaya yang ditangani WO tidak ditampilkan di sini.',
    legal: 'Berkas dan izin yang perlu disiapkan. Centang yang sudah siap supaya WO tahu.',
    daftar: 'Daftar keluarga yang ikut dirias dan daftar lagu yang Anda inginkan. WO meneruskannya ke perias dan pengisi musik.',
    kit: 'Barang yang sebaiknya dibawa di hari pernikahan. Hapus yang tidak perlu, tambah yang kurang, centang yang sudah siap.',
    pilihan: 'Hal-hal yang sudah Anda sepakati dengan WO, misalnya gaun, menu, dan pelaminan.',
    denah: 'Denah lokasi acara yang disusun WO. Pakai pena sementara untuk menunjuk saat berdiskusi.',
    rundown: 'Susunan acara di hari pernikahan.',
    permintaan: 'Kirim catatan atau permintaan lain ke WO. Statusnya terlihat setelah WO membalas.'
  }
};
const v7FindHelp = (map, label) => { const k = Object.keys(map).find(x => label.toLowerCase().startsWith(x.toLowerCase())); return k ? [k, map[k]] : null; };

// ===================== 3. Tambahan aplikasi WO =====================
if (!PUBLIC) {
  // ---------- Semua pop-up isian: tanda "*wajib isi", catatan multi-baris, sosmed di form vendor ----------
  try {
    const baseOpenForm7 = openForm;
    openForm = function (cfg) {
      const fields = (cfg.fields || []).filter(Boolean).map(f => Object.assign({}, f));
      const keys = fields.map(f => f.k);
      if (keys.includes('contact_person') && keys.includes('category') && !keys.includes('instagram')) {
        const at = keys.indexOf('notes');
        fields.splice(at < 0 ? fields.length : at, 0,
          { k: 'instagram', label: 'Instagram', placeholder: '@namavendor' },
          { k: 'tiktok', label: 'TikTok', placeholder: '@namavendor' },
          { k: 'website', label: 'Website atau tautan lain', placeholder: 'namavendor.com' });
      }
      // Kolom catatan, keterangan, tugas, kebutuhan: jadi kotak multi-baris, Enter menambah baris
      for (const f of fields) if (!f.type && /catatan|keterangan|tugas|kebutuhan/i.test(f.label || '')) { f.type = 'textarea'; f.rows = 3; }
      baseOpenForm7(Object.assign({}, cfg, { fields }));
      const body = document.querySelector('#formBody');
      if (!body) return;
      for (const inp of body.querySelectorAll('[required]')) {
        const lab = inp.closest('label');
        if (lab && !lab.querySelector('.req')) lab.insertBefore(el('span', { class: 'req' }, ' *wajib isi'), inp);
      }
      for (const t of body.querySelectorAll('textarea')) {
        const fit = () => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 320) + 'px'; };
        t.addEventListener('input', fit);
        requestAnimationFrame(fit);
      }
    };
  } catch (e) { /* openForm tidak bisa diganti: lewati */ }

  // ---------- Database > Vendor: kolom Sosmed ----------
  try {
    const baseTable7 = table;
    table = function (cols, rows, emptyText) {
      if (cols.some(c => c.label === 'Katalog') && cols.some(c => c.label === 'Kategori') && !cols.some(c => c.label === 'Sosmed')) {
        cols = cols.slice();
        cols.splice(cols.findIndex(c => c.label === 'Katalog'), 0, { label: 'Sosmed', cell: r => v7Socials(r) || '—' });
      }
      return baseTable7(cols, rows, emptyText);
    };
  } catch (e) { /* lewati */ }

  // ---------- Form acara: tautan undangan cukup bagian setelah garis miring ----------
  openEventForm = function (ev) {
    if (!ev && !pro() && db.events.filter(e => e.status !== 'selesai').length >= 2) return upgrade();
    const names = [...new Set([...db.services.map(s => s.name), ...((ev && ev.services) || [])])];
    const values = Object.assign({}, ev || {});
    if (values.invitation_url && values.invitation_url.startsWith(V7_INV)) values.invitation_url = values.invitation_url.slice(V7_INV.length);
    openForm({
      title: ev ? 'Edit acara' : 'Acara baru',
      values,
      fields: [
        { k: 'couple_name', label: 'Nama pasangan', required: true, placeholder: 'Budi & Rania' },
        { k: 'slug', label: 'Alamat tautan klien', placeholder: 'budi-rania', hint: 'Kosongkan untuk dibuat otomatis.' },
        { k: 'event_date', label: 'Tanggal acara', type: 'date' },
        { k: 'status', label: 'Status', type: 'select', initial: 'persiapan', options: Object.entries(STATUS).map(([value, label]) => ({ value, label })) },
        { k: 'venue', label: 'Lokasi pernikahan' },
        { k: 'venue_map_url', label: 'Tautan peta lokasi', placeholder: 'https://maps.app.goo.gl/…' },
        { k: 'client_id', label: 'Klien', type: 'select', options: byId(db.clients, 'name', '— Belum dipilih —') },
        { k: 'share_pin', label: 'PIN tautan klien', placeholder: '4–8 angka', hint: 'Dengan PIN, klien bisa mengisi tamu, seserahan, dan data lainnya sendiri.' },
        can('finance', false) && { k: 'contract_value', label: 'Nilai kontrak dengan klien (Rp)', type: 'number', placeholder: '85000000' },
        { k: 'budget_target', label: 'Target anggaran pernikahan (Rp)', type: 'number', placeholder: '60000000' },
        { k: 'services', label: 'Layanan yang di-handover ke WO', type: 'multi', options: opts(names) },
        { k: 'invitation_url', label: 'Undangan online: undangan.meldasolutions.com/', wide: true, placeholder: 'budi-rania',
          hint: 'Cukup isi bagian setelah garis miring. Alamat lengkap dari situs lain juga boleh.', show: v => v.services.includes('Undangan online') },
        { k: 'venue_notes', label: 'Catatan lokasi (alamat lengkap, patokan, jam buka venue)', type: 'textarea' }
      ],
      onSave: async out => {
        if (!out.couple_name) return { message: 'Nama pasangan wajib diisi.' };
        out.slug = slugify(out.slug || out.couple_name);
        if (!out.slug) return { message: 'Alamat tautan tidak valid.' };
        if (out.share_pin && !/^\d{4,8}$/.test(out.share_pin)) return { message: 'PIN harus 4 sampai 8 angka.' };
        if (out.venue_map_url && !/^https?:\/\//i.test(out.venue_map_url)) return { message: 'tautan peta harus diawali https://' };
        const inv = String(out.invitation_url || '').trim();
        if (!inv) out.invitation_url = null;
        else if (/^https?:\/\//i.test(inv)) out.invitation_url = inv;
        else {
          const tail = inv.replace(/^undangan\.meldasolutions\.com/i, '').replace(/^\/+/, '');
          if (!tail || !/^[\w\-./?=&%#~]+$/.test(tail)) return { message: 'isian undangan online hanya boleh huruf, angka, dan tanda hubung. Contoh: budi-rania' };
          out.invitation_url = V7_INV + tail;
        }
        const { error } = ev ? await sb.from('events').update(out).eq('id', ev.id) : await sb.from('events').insert(Object.assign(out, { org_id: org.id }));
        if (error) return /duplicate key/i.test(error.message) ? { message: 'alamat tautan itu sudah dipakai acara lain. Ubah kolom alamat tautan.' } : error;
        await loadAll();
      }
    });
  };

  // ---------- Tab Vendor di acara: tugas dan kebutuhan tiap vendor bisa diedit ----------
  EVENT_TABS.vendor = async function (ev, box) {
    const { data, error } = await sb.from('event_vendors').select('*').eq('event_id', ev.id).order('created_at');
    if (error) return fail(error);
    if (!box.isConnected) return;
    const edit = can('acara', true), redraw = () => EVENT_TABS.vendor(ev, box);
    const statusOpts = Object.entries(VENDOR_STATUS).map(([value, label]) => ({ value, label }));
    const free = db.vendors.filter(v => !data.some(a => a.vendor_id === v.id))
      .sort((a, b) => (a.category || '').localeCompare(b.category || '') || a.name.localeCompare(b.name));
    const assign = () => {
      if (!db.vendors.length) return toast('Belum ada vendor. Tambahkan dulu di Database > Vendor.');
      if (!free.length) return toast('Semua vendor sudah ditugaskan di acara ini.');
      openForm({
        title: 'Tugaskan vendor', values: {}, saveLabel: 'Tugaskan',
        fields: [
          { k: 'ids', label: 'Pilih vendor (boleh lebih dari satu)', type: 'multi', wide: true, options: free.map(v => ({ value: v.id, label: (v.category ? v.category + ' · ' : '') + v.name })) },
          { k: 'role', label: 'Tugas (berlaku untuk semua yang dipilih)', type: 'textarea', placeholder: 'Contoh: katering 500 porsi' },
          { k: 'notes', label: 'Kebutuhan dan catatan', type: 'textarea', placeholder: 'Bisa diisi nanti per vendor lewat tombol Edit' }
        ],
        onSave: async out => {
          if (!(out.ids || []).length) return { message: 'pilih minimal satu vendor.' };
          const { error } = await sb.from('event_vendors').insert(out.ids.map(id => ({ event_id: ev.id, vendor_id: id, role: out.role || null, notes: out.notes || null })));
          if (error) return error;
          redraw();
        }
      });
    };
    const editOne = (a, v) => openForm({
      title: 'Edit ' + v.name, values: a,
      fields: [
        { k: 'role', label: 'Tugas di acara ini', type: 'textarea', placeholder: 'Contoh: dekor pelaminan 8 meter, gebyok merah' },
        { k: 'notes', label: 'Kebutuhan dan catatan untuk vendor ini', type: 'textarea', rows: 5, wide: true,
          placeholder: 'Contoh:\nListrik 5.000 watt\nLoading H-1 pukul 15.00\nMakan kru 6 orang' },
        { k: 'status', label: 'Status', type: 'select', options: statusOpts }
      ],
      onSave: async out => {
        const { error } = await sb.from('event_vendors').update({ role: out.role || null, notes: out.notes || null, status: out.status }).eq('id', a.id);
        if (error) return error;
        redraw();
      }
    });
    box.replaceChildren(
      el('div', { class: 'head' },
        el('p', { class: 'note' }, data.length + ' vendor ditugaskan. Tautan klien hanya menampilkan status per kategori, tanpa nama vendor, catatan, dan harga.'),
        edit && btn('+ Tugaskan vendor', assign)),
      data.length ? el('div', { class: 'grid4' }, data.map(a => {
        const v = db.vendors.find(x => x.id === a.vendor_id) || { name: 'Vendor sudah dihapus' };
        const sel = el('select', { class: 'mini', 'aria-label': 'Status ' + v.name, onchange: async e => {
          const { error } = await sb.from('event_vendors').update({ status: e.target.value }).eq('id', a.id);
          if (error) return fail(error);
          a.status = e.target.value; toast('Status diperbarui.');
        } }, statusOpts.map(o => el('option', { value: o.value }, o.label)));
        sel.value = a.status; sel.disabled = !edit;
        return el('div', { class: 'card' },
          el('small', {}, v.category || 'Tanpa kategori'), el('b', {}, v.name),
          a.role ? el('span', { style: 'white-space:pre-wrap' }, a.role) : el('small', {}, 'Tugas belum diisi'),
          a.notes && el('div', { class: 'vnote' }, el('small', {}, 'Kebutuhan & catatan'), el('span', { style: 'white-space:pre-wrap' }, a.notes)),
          v.phone && el('small', {}, waLink(v.phone)),
          v7Socials(v),
          el('div', { class: 'actions', style: 'justify-content:space-between;margin-top:.3rem' }, sel,
            el('span', { class: 'actions' },
              (v.files || []).length > 0 && link('Katalog', () => openCatalog(v)),
              edit && link('Edit', () => editOne(a, v)),
              edit && link('Lepas', async () => {
                if (!confirm('Lepas ' + v.name + ' dari acara ini? Tugas dan catatannya ikut terhapus.')) return;
                const { error } = await sb.from('event_vendors').delete().eq('id', a.id);
                if (error) return fail(error);
                redraw();
              }, 'red'))));
      })) : el('div', { class: 'empty' }, 'Belum ada vendor yang ditugaskan.'));
  };

  // ---------- Rundown: satu adat atau agama langsung sebagai satu blok waktu ----------
  const openBlock = ev => {
    const trads = [...new Set((db.activities || []).map(a => a.tradition).filter(Boolean))];
    if (!trads.length) return toast('Pustaka event masih kosong. Isi dulu di Database > Event.');
    openForm({
      title: 'Tambah satu blok adat / agama', values: { detail: true }, saveLabel: 'Tambahkan',
      fields: [
        { k: 'trad', label: 'Agama / adat', type: 'select', options: trads.map(t => ({ value: t, label: t })) },
        { k: 'title', label: 'Judul di rundown', placeholder: 'Kosongkan: "Rangkaian" + nama adat' },
        { k: 'start_time', label: 'Jam mulai', type: 'time', required: true },
        { k: 'end_time', label: 'Jam selesai', type: 'time' },
        { k: 'detail', label: 'Tulis urutan kegiatannya di keterangan, gabungkan peralatan dan roles dari pustaka', type: 'checkbox' }
      ],
      onSave: async out => {
        if (!out.start_time) return { message: 'Jam mulai wajib diisi.' };
        const acts = db.activities.filter(a => a.tradition === out.trad);
        const uniq = list => [...new Set(list.filter(Boolean))];
        const row = { event_id: ev.id, start_time: out.start_time, end_time: out.end_time || null, title: (out.title || '').trim() || 'Rangkaian ' + out.trad, pic_ids: [],
          description: out.detail ? acts.map((a, i) => (i + 1) + '. ' + a.name).join('\n') : null,
          equipment: out.detail ? uniq(acts.flatMap(a => String(a.equipment || '').split(/\n|,\s*/).map(s => s.trim()))).join(', ') || null : null,
          roles: out.detail ? uniq(acts.flatMap(a => a.roles || [])) : [] };
        const { error } = await sb.from('rundown_items').insert(row);
        if (error) return error;
        render();
      }
    });
  };
  const baseRundown7 = EVENT_TABS.rundown;
  EVENT_TABS.rundown = async function (ev, box) {
    const bar7 = () => el('div', { class: 'actions v7block', style: 'justify-content:flex-end;margin-bottom:.5rem' },
      el('span', { class: 'note' }, 'Tidak perlu satu per satu:'), btn('+ Satu blok adat / agama', () => openBlock(ev), 'ghost small'));
    const edit = can('acara', true);
    if (edit && box.parentNode && !box.parentNode.querySelector('.v7block')) box.parentNode.insertBefore(bar7(), box);
    await baseRundown7(ev, box);
    if (edit && box.isConnected && !box.parentNode.querySelector('.v7block')) box.parentNode.insertBefore(bar7(), box);
  };

  // ---------- Tombol "?" di tiap menu samping ----------
  const baseRender7 = render;
  render = function () {
    baseRender7();
    const side = document.querySelector('#side');
    const map = route.top === 'acara' ? (route.id ? V7_HELP.acara : null) : V7_HELP.db;
    if (!side || !map) return;
    for (const b of side.querySelectorAll('button')) {
      if (b.querySelector('.q')) continue;
      const label = ((b.childNodes[0] && b.childNodes[0].textContent) || b.textContent || '').trim();
      const hit = v7FindHelp(map, label);
      if (hit) b.append(v7Q(() => v7ShowHelp(hit[0], hit[1])));
    }
  };
}

// ===================== 4. Dashboard klien =====================
const v7Stat = (value, label, tab) => el('button', { class: 'stat click', type: 'button', title: 'Buka ' + label, onclick: () => clGo(tab) }, el('b', {}, value), el('span', {}, label));
const v7GiftSum = (d, kind) => sum(d.gifts.filter(g => (!kind || g.kind === kind) && (g.name || '').trim()), g => Number(g.budget) || 0);
const v7BudgetRows = d => d.budget.filter(b => !b.auto_key);

drawClient = function () {
  const d = cl.data, root = clQ('#client'), p = d.private;
  if (!Array.isArray(d.budget)) d.budget = [];
  if (!cl.view) cl.view = window.innerWidth < 800 ? 'phone' : 'pc';
  const tabs = [['ringkasan', 'Ringkasan'], p && ['isian', 'Data isian'], p && ['tamu', 'Tamu'], p && ['seserahan', 'Seserahan & mahar'], p && ['anggaran', 'Anggaran'],
    p && ['legal', 'Legalitas'], p && ['daftar', 'Rias & lagu'], p && ['kit', 'Essentials kit'], p && ['pilihan', 'Pilihan'], p && ['denah', 'Denah'],
    ['rundown', 'Rundown'], ['permintaan', 'Pesan ke WO']].filter(Boolean);
  if (!tabs.some(t => t[0] === cl.tab)) cl.tab = 'ringkasan';
  const main = el('main', { class: 'clmain' });
  root.replaceChildren(el('div', { class: 'cl ' + cl.view },
    el('header', { class: 'clhead hero' },
      el('div', {}, el('small', {}, d.org), el('h1', {}, d.couple), el('p', {}, [fmtDate(d.date), d.venue].filter(Boolean).join(' · '))),
      el('div', { class: 'actions' }, el('span', { class: 'count' }, countdown(d.date)),
        el('div', { class: 'seg' },
          el('button', { type: 'button', 'aria-pressed': String(cl.view === 'phone'), onclick: () => { cl.view = 'phone'; drawClient(); } }, 'Mode HP'),
          el('button', { type: 'button', 'aria-pressed': String(cl.view === 'pc'), onclick: () => { cl.view = 'pc'; drawClient(); } }, 'Mode PC')))),
    el('nav', { class: 'clnav', 'aria-label': 'Bagian halaman' }, tabs.map(([k, label]) =>
      el('button', { type: 'button', 'aria-current': k === cl.tab ? 'page' : null, onclick: () => clGo(k) }, label))),
    main,
    el('footer', { class: 'clfoot' }, 'Dikelola oleh ' + d.org + ' dengan Melda Hub')));
  CL_TABS[cl.tab](d, main);
  const h = main.querySelector('.head h2'), help = V7_HELP.klien[cl.tab];
  if (h && help) h.append(' ', v7Q(() => v7ShowHelp(h.childNodes[0].textContent, { what: help })));
};

CL_TABS.ringkasan = function (d, main) {
  const ck = d.checklist || { total: 0, done: 0 }, pct = ck.total ? Math.round(ck.done / ck.total * 100) : 0;
  const copy = async text => { try { await navigator.clipboard.writeText(text); toast('Tautan disalin.'); } catch (e) { toast('Salin manual: ' + text); } };
  const guests = clNamed(d.guests, 'name'), legal = clNamed(d.legal, 'name'), gifts = clNamed(d.gifts, 'name');
  const kit = clNamed(d.lists.filter(r => r.kind === 'kit'), 'b'), petugas = d.lists.filter(r => r.kind === 'petugas');
  const expect = Math.round(sum(guests, r => (Number(r.pax) || 0) * (Number(r.probability) || 0) / 100));
  const filled = v6IntakeCount(d.intake), total = V6_INTAKE.length * 2;
  const plan = sum(v7BudgetRows(d), r => Number(r.estimate) || 0) + v7GiftSum(d);
  const todo = d.private ? [
    filled < total && ['Data pengantin: ' + filled + ' dari ' + total + ' kolom terisi', 'isian'],
    petugas.length > 0 && clNamed(petugas, 'c').length < petugas.length && ['Keluarga dan petugas acara: ' + clNamed(petugas, 'c').length + ' dari ' + petugas.length + ' nama terisi', 'isian'],
    !guests.length && ['Daftar tamu masih kosong', 'tamu'],
    !gifts.length && ['Daftar seserahan dan mahar masih kosong', 'seserahan'],
    !plan && ['Anggaran untuk hal yang Anda urus sendiri belum diisi', 'anggaran'],
    legal.some(r => !r.done) && ['Berkas legal: ' + legal.filter(r => !r.done).length + ' belum siap', 'legal'],
    kit.some(r => !r.done) && ['Essentials kit: ' + kit.filter(r => !r.done).length + ' barang belum siap', 'kit']
  ].filter(Boolean) : [];
  main.replaceChildren(
    el('div', { class: 'stats' },
      stat(pct + '%', 'Persiapan selesai'),
      d.private && v7Stat(String(guests.length), 'Undangan · ' + expect + ' perkiraan hadir', 'tamu'),
      d.private && v7Stat(money(plan), 'Anggaran yang Anda urus sendiri', 'anggaran'),
      d.private && v7Stat(gifts.filter(r => r.done).length + '/' + gifts.length, 'Seserahan & mahar dibeli', 'seserahan'),
      d.private && v7Stat(legal.filter(r => r.done).length + '/' + legal.length, 'Berkas legal siap', 'legal'),
      d.private && v7Stat(kit.filter(r => r.done).length + '/' + kit.length, 'Essentials kit siap', 'kit')),
    d.private && el('div', { class: 'panel' }, el('h3', {}, 'Yang perlu Anda lengkapi'),
      todo.length ? el('ul', { class: 'rows' }, todo.map(([text, tab]) => el('li', {}, el('span', {}, text), btn('Buka', () => clGo(tab), 'ghost small'))))
        : note('Semua bagian sudah terisi. Terima kasih!')),
    el('div', { class: 'grid2' },
      el('div', { class: 'panel' }, el('h3', {}, 'Progres persiapan'),
        el('p', {}, el('b', {}, pct + '%'), ' selesai (' + ck.done + ' dari ' + ck.total + ' tugas)'), bar(pct),
        d.stages.length > 0 && el('ul', { class: 'rows', style: 'margin-top:.6rem' }, d.stages.map(s => el('li', {}, el('span', {}, s.name), el('span', { class: 'badge' }, s.count + ' tugas'))))),
      el('div', { class: 'panel' }, el('h3', {}, 'Lokasi pernikahan'),
        el('p', {}, el('b', {}, d.venue || 'Belum ditentukan')),
        d.venue_notes && el('p', { class: 'note', style: 'white-space:pre-wrap;margin-top:.3rem' }, d.venue_notes),
        d.venue_map_url && el('a', { class: 'btn ghost small', style: 'margin-top:.6rem', href: d.venue_map_url, target: '_blank', rel: 'noopener' }, 'Buka peta'),
        d.invitation_url && el('div', { style: 'margin-top:.9rem;padding-top:.7rem;border-top:1px solid var(--line)' }, el('b', {}, 'Undangan online'),
          el('p', {}, el('code', {}, d.invitation_url)),
          el('div', { class: 'actions', style: 'margin-top:.5rem' },
            el('a', { class: 'btn small', href: d.invitation_url, target: '_blank', rel: 'noopener' }, 'Buka undangan'),
            btn('Salin tautan', () => copy(d.invitation_url), 'ghost small'))))),
    el('div', { class: 'grid2' },
      el('div', { class: 'panel' }, el('h3', {}, 'Ditangani ' + d.org),
        d.services.length ? el('div', { class: 'actions' }, d.services.map(s => el('span', { class: 'badge' }, s))) : note('Daftar layanan belum diisi.')),
      el('div', { class: 'panel' }, el('h3', {}, 'Status vendor'),
        d.vendors.length ? el('ul', { class: 'rows' }, d.vendors.map(v => el('li', {}, el('span', {}, v.category), el('span', { class: 'badge ' + v.status }, clVendorLabel(v.status)))))
          : note('Belum ada vendor yang ditetapkan.'))),
    !d.private && el('div', { class: 'empty' }, 'Data isian, daftar tamu, seserahan, anggaran, legalitas, dan denah akan terbuka di sini setelah wedding organizer memasang PIN untuk tautan ini.'));
};

// Anggaran self research: hanya hal yang dicari dan diurus sendiri oleh klien. Anggaran Handover WO tidak pernah dikirim ke halaman ini.
CL_TABS.anggaran = function (d, main) {
  const cats = typeof EXPENSE_CATS !== 'undefined' ? v7Opts(EXPENSE_CATS) : v7Opts(['Venue', 'Katering', 'Dekorasi', 'Busana & rias', 'Dokumentasi', 'Hiburan', 'Undangan & suvenir', 'Mahar & seserahan', 'Transportasi', 'Lainnya']);
  const payers = [{ value: '', label: '—' }, ...(typeof PAYERS !== 'undefined' ? v7Opts(PAYERS) : v7Opts(['Pengantin pria', 'Pengantin wanita', 'Keluarga pria', 'Keluarga wanita', 'Bersama']))];
  const rows = v7BudgetRows(d), statsBox = el('div');
  const cols = [{ k: 'category', label: 'Kategori', type: 'select', options: cats, width: '190px' }, { k: 'item', label: 'Item', placeholder: 'Contoh: cincin kawin' },
    { k: 'estimate', label: 'Estimasi (Rp)', type: 'number', width: '160px' }, { k: 'payer', label: 'Penanggung', type: 'select', options: payers, width: '170px' }];
  const refresh = () => {
    const mine = sum(rows, r => Number(r.estimate) || 0), ses = v7GiftSum(d, 'seserahan'), mah = v7GiftSum(d, 'mahar');
    statsBox.replaceChildren(el('div', { class: 'stats' }, stat(money(mine + ses + mah), 'Total rencana Anda'), stat(money(mine), 'Dari tabel di bawah'),
      v7Stat(money(ses), 'Dari daftar seserahan', 'seserahan'), v7Stat(money(mah), 'Dari daftar mahar', 'seserahan')));
  };
  const grid = clGrid(d.budget, 'budget', rows, cols, () => ({ category: cats[0].value, item: '', estimate: null, payer: '' }), '+ Tambah anggaran', refresh);
  refresh();
  main.replaceChildren(
    el('div', { class: 'head' }, el('div', {}, el('h2', {}, 'Anggaran'), el('p', {}, 'Rencana biaya untuk hal yang Anda cari dan urus sendiri. Tersimpan otomatis dan langsung terlihat oleh WO.')),
      btn('Unduh Excel', () => downloadXlsx('anggaran-' + PUBLIC.event, [{ name: 'Anggaran', header: ['No', 'Kategori', 'Item', 'Estimasi', 'Penanggung'],
        rows: [...rows.filter(r => (r.item || '').trim() || Number(r.estimate)).map(r => [r.category || '', r.item || '', Number(r.estimate) || 0, r.payer || '']),
          ['Mahar & seserahan', 'Seserahan (dari daftar)', v7GiftSum(d, 'seserahan'), ''], ['Mahar & seserahan', 'Mahar (dari daftar)', v7GiftSum(d, 'mahar'), '']].map((r, i) => [i + 1, ...r]) }]), 'ghost small')),
    statsBox,
    el('div', { class: 'panel' }, el('h3', {}, 'Rencana biaya Anda'), grid.node),
    el('p', { class: 'note' }, 'Seserahan dan mahar tidak perlu ditulis lagi di sini: jumlahnya diambil otomatis dari halaman Seserahan & mahar. Biaya yang ditangani ' + d.org + ' tidak ditampilkan di halaman ini.'));
};

// ===================== Pemicu =====================
// Gambar ulang sekali supaya tombol "?" dan tab versi 7 langsung tampil.
if (!PUBLIC && org && document.querySelector('#view') && document.querySelector('#view').childElementCount) render();
