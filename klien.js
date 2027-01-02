// Melda Hub — versi 6. File ini dimuat di aplikasi WO dan di tautan klien.
// Bagian A: data bawaan dan alat bersama. Bagian B: tambahan aplikasi WO (Legality, Data isian, Rias & lagu, Essentials kit, kolom tamu).
// Bagian C: dashboard klien.

// ===================== A. Data bawaan dan alat bersama =====================
const v6o = arr => arr.map(v => ({ value: v, label: v }));
const V6_SIDE = [{ value: '', label: '—' }, { value: 'groom', label: 'Groom' }, { value: 'bride', label: 'Bride' }];
const V6_PARTY = [{ value: 'both', label: 'Keduanya' }, { value: 'groom', label: 'Groom' }, { value: 'bride', label: 'Bride' }];
const v6Party = p => (V6_PARTY.find(x => x.value === p) || V6_PARTY[0]).label;

// Daftar tamu: kolom bawaan "Pihak" (Groom / Bride)
if (!GUEST_COLS.some(c => c.k === 'side')) GUEST_COLS.splice(1, 0, { k: 'side', label: 'Pihak', type: 'select', options: V6_SIDE, width: '110px' });
const v6BlankGuest = () => ({ name: '', side: '', category: 'Keluarga', pax: 1, probability: 100, note: '' });
// Kolom tambahan disimpan di guests.extra; di tabel ditampilkan sebagai kolom x_<kunci>
const v6GuestCols = extra => [...GUEST_COLS, ...(extra || []).map(c => ({ k: 'x_' + c.k, label: c.label }))];
const v6Flat = r => { for (const [k, v] of Object.entries(r.extra || {})) r['x_' + k] = v; return r; };
const v6Pack = row => {
  const out = {}, extra = {};
  for (const [k, v] of Object.entries(row)) {
    if (k.startsWith('_') || k === 'extra' || k === 'created_at' || k === 'event_id') continue;
    if (k.startsWith('x_')) { if (v != null && v !== '') extra[k.slice(2)] = String(v).slice(0, 200); }
    else out[k] = v;
  }
  out.extra = extra;
  return out;
};
const v6SideStat = rows => {
  const named = rows.filter(r => (r.name || '').trim()), n = s => named.filter(r => r.side === s).length;
  return el('p', { class: 'note', style: 'margin-bottom:.5rem' }, 'Pihak Groom: ' + n('groom') + ' undangan · Pihak Bride: ' + n('bride') + ' undangan · Belum ditentukan: ' + (named.length - n('groom') - n('bride')));
};
const v6GuestSheet = (rows, extra) => ({ name: 'Daftar tamu',
  header: ['No', 'Nama tamu', 'Pihak', 'Kategori', 'Jumlah orang', 'Kemungkinan datang', 'Catatan', ...(extra || []).map(c => c.label)],
  rows: rows.filter(r => (r.name || '').trim()).map((r, i) => [i + 1, r.name, r.side === 'groom' ? 'Groom' : r.side === 'bride' ? 'Bride' : '', r.category || '', Number(r.pax) || 0,
    (PROB_OPTS.find(p => p.value === Number(r.probability)) || {}).label || '', r.note || '', ...(extra || []).map(c => r['x_' + c.k] || '')]) });
// Baris tombol untuk menambah dan menghapus kolom tambahan. save(daftarBaru) menyimpan lalu menggambar ulang.
function v6ColBar(cols, save) {
  return el('div', { class: 'actions', style: 'margin-bottom:.5rem' },
    btn('+ Tambah kolom', () => {
      if (cols.length >= 8) return toast('Maksimal 8 kolom tambahan.');
      const t = prompt('Nama kolom baru (contoh: Nomor meja, Kota asal, Jenis undangan):');
      if (!t || !t.trim()) return;
      save([...cols, { k: 'c' + Date.now().toString(36), label: t.trim().slice(0, 30) }]);
    }, 'ghost small'),
    cols.map(c => el('span', { class: 'badge' }, c.label + ' ',
      el('button', { class: 'mv', type: 'button', title: 'Hapus kolom', 'aria-label': 'Hapus kolom ' + c.label,
        onclick: () => { if (confirm('Hapus kolom "' + c.label + '"? Isinya tidak ditampilkan lagi.')) save(cols.filter(x => x !== c)); } }, '×'))));
}

// Data isian pengantin
const V6_INTAKE = [['name', 'Nama lengkap (dengan gelar)'], ['birth', 'Tempat, tanggal lahir'], ['father', 'Nama ayah'], ['mother', 'Nama ibu'], ['address', 'Alamat lengkap', 'textarea'], ['phone', 'No. HP']];
const v6IntakeCount = intake => ['cpw', 'cpp'].reduce((n, p) => n + V6_INTAKE.filter(([k]) => ((intake && intake[p] && intake[p][k]) || '').trim()).length, 0);
// save(data) -> error atau null
function v6Intake(intake, save, readonly) {
  const data = { cpw: Object.assign({}, intake && intake.cpw), cpp: Object.assign({}, intake && intake.cpp) };
  const status = el('span', { class: 'note', role: 'status' }, readonly ? '' : 'Perubahan tersimpan otomatis.');
  let timer;
  const commit = () => {
    clearTimeout(timer); status.textContent = 'Menyimpan…';
    timer = setTimeout(async () => { const error = await save(data); status.textContent = error ? 'Gagal menyimpan: ' + (error.message || error) : 'Tersimpan otomatis ✓'; }, 700);
  };
  const part = (key, title) => el('div', { class: 'panel' }, el('h3', {}, title), V6_INTAKE.map(([k, label, type]) => {
    const inp = type === 'textarea' ? el('textarea', { rows: 2, maxlength: '300' }) : el('input', { type: 'text', maxlength: '150' });
    inp.value = data[key][k] || ''; inp.disabled = !!readonly;
    inp.addEventListener('input', () => { data[key][k] = inp.value; commit(); });
    return el('label', {}, label, inp);
  }));
  return { data, node: el('div', {}, el('div', { class: 'grid2' }, part('cpw', 'Calon pengantin wanita (Bride)'), part('cpp', 'Calon pengantin pria (Groom)')), status) };
}
const v6IntakeSheet = intake => ({ name: 'Pengantin', header: ['Data', 'Bride', 'Groom'],
  rows: V6_INTAKE.map(([k, label]) => [label, (intake && intake.cpw && intake.cpw[k]) || '', (intake && intake.cpp && intake.cpp[k]) || '']) });

// Daftar serbaguna (tabel event_lists). Arti kolom a-d berbeda untuk tiap jenis.
const V6_GROUPS = ['Pemangku hajat', 'Akad nikah', 'Panitia keluarga', 'Buku tamu', 'Souvenir', 'Among tamu', 'Kembar mayang', 'Prosesi panggih', 'Lainnya'];
const V6_BG = { k: 'a', label: 'Pihak', type: 'select', options: v6o(['Bride', 'Groom']), width: '110px' };
const V6_LISTS = {
  petugas: { title: 'Keluarga dan petugas acara', sheet: 'Petugas', add: '+ Tambah petugas', a: 'Lainnya',
    cols: [{ k: 'a', label: 'Bagian', type: 'select', options: v6o(V6_GROUPS), width: '160px' }, { k: 'b', label: 'Peran', placeholder: 'Contoh: Saksi pihak CPW' }, { k: 'c', label: 'Nama (dengan gelar)' }, { k: 'd', label: 'No. HP', width: '150px' }] },
  saudara: { title: 'Saudara kandung', sheet: 'Saudara', add: '+ Tambah saudara', a: 'Bride',
    cols: [V6_BG, { k: 'b', label: 'Nama' }, { k: 'c', label: 'Status', placeholder: 'Kakak / adik kandung' }, { k: 'd', label: 'No. HP', width: '150px' }] },
  rias: { title: 'Keluarga yang dirias', sheet: 'Dirias', add: '+ Tambah orang', a: 'Bride',
    cols: [V6_BG, { k: 'b', label: 'Nama' }, { k: 'c', label: 'Sebagai', placeholder: 'Ibu, kakak, pagar ayu' }, { k: 'd', label: 'Catatan', placeholder: 'Hijab / non-hijab, jam rias' }] },
  lagu: { title: 'Daftar lagu', sheet: 'Lagu', add: '+ Tambah lagu', a: '',
    cols: [{ k: 'b', label: 'Judul lagu' }, { k: 'c', label: 'Penyanyi' }, { k: 'a', label: 'Momen', placeholder: 'Kirab, makan, foto bersama' }, { k: 'd', label: 'Catatan', placeholder: 'Wajib / jangan diputar' }] },
  kit: { title: 'Essentials kit', sheet: 'Essentials kit', add: '+ Tambah barang', a: 'Bride',
    cols: [{ k: 'b', label: 'Barang' }, { k: 'c', label: 'Kategori', width: '150px' }, { k: 'd', label: 'Catatan' }, { k: 'done', label: 'Siap', type: 'checkbox', width: '70px' }] }
};
const V6_KIT_GROUPS = ['Bride', 'Groom', 'Bersama'];
const v6Blank = (kind, a) => () => ({ kind, a: a != null ? a : V6_LISTS[kind].a, b: '', c: '', d: '', done: false });
const v6ListSheet = (kind, rows, name) => ({ name: name || V6_LISTS[kind].sheet, header: ['No', ...V6_LISTS[kind].cols.map(c => c.label)],
  rows: rows.filter(r => ((r.b || '') + (r.c || '')).trim()).map((r, i) => [i + 1, ...V6_LISTS[kind].cols.map(c => c.type === 'checkbox' ? (r[c.k] ? 'Ya' : 'Belum') : (r[c.k] || ''))]) });
const V6_PETUGAS_NOTES = [
  'Sertakan nomor HP semua nama, untuk koordinasi tim WO.',
  'Tulis gelar (haji, pendidikan) bila ada. Beri keterangan (Alm.) / (Almh.) bila sudah wafat.',
  'Nama penghulu yang belum diketahui boleh diisi nama kecamatannya dulu.',
  'Jubir pasrah adalah wakil keluarga (biasanya pakdhe atau om) saat serah terima pengantin.',
  'Kembar mayang dan prosesi panggih hanya diisi bila ada upacara panggih/temu. Baris yang tidak dipakai boleh dihapus.',
  'Penjaga buku tamu minimal sejumlah kotak pundi; penjaga souvenir dari keluarga atau teman.'
];

// Daftar bawaan: keluarga dan petugas acara [bagian, peran]
const V6_PETUGAS_SEED = [
  ['Pemangku hajat', 'Pemangku hajat (ayah)'], ['Pemangku hajat', 'Pemangku hajat (ibu)'], ['Pemangku hajat', 'Besan (ayah)'], ['Pemangku hajat', 'Besan (ibu)'],
  ['Akad nikah', 'Wali nikah'], ['Akad nikah', 'Penghulu'], ['Akad nikah', 'Khutbah nikah'], ['Akad nikah', 'Saksi pihak CPW'], ['Akad nikah', 'Saksi pihak CPP'],
  ['Akad nikah', 'Qori (pembaca Al-Qur\'an)'], ['Akad nikah', 'Doa'], ['Akad nikah', 'Jubir pasrah CPP'], ['Akad nikah', 'Jubir pasrah CPW'], ['Akad nikah', 'Pembawa baki'],
  ['Panitia keluarga', 'Ketua panitia'], ['Panitia keluarga', 'Koor. keluarga pria'], ['Panitia keluarga', 'Koor. keluarga wanita'], ['Panitia keluarga', 'Koor. busana keluarga'],
  ['Panitia keluarga', 'Koor. pundi & kado'], ['Panitia keluarga', 'Koor. konsumsi'], ['Panitia keluarga', 'Koor. souvenir'], ['Panitia keluarga', 'Koor. buku tamu'],
  ['Panitia keluarga', 'Koor. among tamu'], ['Panitia keluarga', 'Koor. transportasi'], ['Panitia keluarga', 'Koor. perlengkapan'], ['Panitia keluarga', 'Koor. bridesmaid'], ['Panitia keluarga', 'Koor. groomsmen'],
  ['Buku tamu', 'Petugas 1'], ['Buku tamu', 'Petugas 2'], ['Souvenir', 'Petugas 1'], ['Souvenir', 'Petugas 2'],
  ['Among tamu', 'Pasangan 1'], ['Among tamu', 'Pasangan 2'], ['Among tamu', 'Pasangan 3'],
  ['Kembar mayang', 'Petugas 1'], ['Kembar mayang', 'Petugas 2'], ['Kembar mayang', 'Petugas 3'], ['Kembar mayang', 'Petugas 4'],
  ['Prosesi panggih', 'Pembawa pisang'], ['Prosesi panggih', 'Pembawa bubak kawah'], ['Prosesi panggih', 'Pengapit CPW'], ['Prosesi panggih', 'Pengapit CPP']
];

// Daftar bawaan: essentials kit [untuk, kategori, barang]
const V6_KIT_SEED = [
  ['Bride', 'Kecantikan', 'Lipstik dan lip balm'], ['Bride', 'Kecantikan', 'Bedak atau cushion untuk touch-up'], ['Bride', 'Kecantikan', 'Concealer'],
  ['Bride', 'Kecantikan', 'Maskara dan lem bulu mata'], ['Bride', 'Kecantikan', 'Kertas minyak dan tisu'], ['Bride', 'Kecantikan', 'Cotton bud dan makeup remover'],
  ['Bride', 'Kecantikan', 'Setting spray'], ['Bride', 'Kecantikan', 'Jepit rambut, bobby pin, ikat rambut'], ['Bride', 'Kecantikan', 'Hairspray dan sisir'],
  ['Bride', 'Kecantikan', 'Cermin kecil'], ['Bride', 'Kecantikan', 'Parfum dan deodoran'], ['Bride', 'Kecantikan', 'Kikir kuku dan pinset'],
  ['Bride', 'Kecantikan', 'Cairan softlens dan tetes mata'],
  ['Bride', 'Busana', 'Peniti dan jarum pentul (banyak)'], ['Bride', 'Busana', 'Set jahit mini, benang senada gaun'], ['Bride', 'Busana', 'Double tape busana'],
  ['Bride', 'Busana', 'Ciput dan hijab instan cadangan'], ['Bride', 'Busana', 'Baju ganti dan pakaian dalam cadangan'], ['Bride', 'Busana', 'Sandal datar'],
  ['Bride', 'Busana', 'Penutup anting cadangan'], ['Bride', 'Busana', 'Penghilang noda atau tisu basah'],
  ['Bride', 'Kesehatan', 'Obat pereda nyeri'], ['Bride', 'Kesehatan', 'Obat maag'], ['Bride', 'Kesehatan', 'Obat alergi'], ['Bride', 'Kesehatan', 'Plester luka dan plester lecet'],
  ['Bride', 'Kesehatan', 'Pembalut'], ['Bride', 'Kesehatan', 'Minyak kayu putih atau minyak angin'], ['Bride', 'Kesehatan', 'Hand sanitizer'], ['Bride', 'Kesehatan', 'Sikat gigi, pasta gigi, permen mint'],
  ['Groom', 'Busana', 'Kaus dalam dan kaus kaki cadangan'], ['Groom', 'Busana', 'Kancing cadangan dan set jahit (benang hitam)'], ['Groom', 'Busana', 'Peniti'],
  ['Groom', 'Busana', 'Kancing manset cadangan'], ['Groom', 'Busana', 'Semir dan lap sepatu'], ['Groom', 'Busana', 'Lint roller'], ['Groom', 'Busana', 'Peci, blangkon, atau aksesori adat'],
  ['Groom', 'Grooming', 'Pisau cukur'], ['Groom', 'Grooming', 'Pomade atau gel dan sisir'], ['Groom', 'Grooming', 'Deodoran dan parfum'], ['Groom', 'Grooming', 'Tisu dan kertas minyak'],
  ['Groom', 'Grooming', 'Sikat gigi dan permen mint'],
  ['Groom', 'Penting', 'Cincin dan mahar'], ['Groom', 'Penting', 'KTP dan berkas nikah'], ['Groom', 'Penting', 'Teks ijab kabul'], ['Groom', 'Penting', 'Uang tunai dan amplop'], ['Groom', 'Penting', 'Obat pribadi'],
  ['Bersama', 'Konsumsi', 'Air minum dan sedotan'], ['Bersama', 'Konsumsi', 'Camilan'],
  ['Bersama', 'Elektronik', 'Charger dan power bank'], ['Bersama', 'Elektronik', 'Kabel roll'],
  ['Bersama', 'Jaga-jaga', 'Kotak P3K'], ['Bersama', 'Jaga-jaga', 'Payung'], ['Bersama', 'Jaga-jaga', 'Kipas tangan'], ['Bersama', 'Jaga-jaga', 'Sunscreen'],
  ['Bersama', 'Jaga-jaga', 'Losion antinyamuk'], ['Bersama', 'Jaga-jaga', 'Tisu basah dan kering'], ['Bersama', 'Jaga-jaga', 'Kantong plastik'],
  ['Bersama', 'Koordinasi', 'Rundown cetak dan pulpen'], ['Bersama', 'Koordinasi', 'Daftar kontak vendor dan keluarga']
];

// Daftar bawaan: kebutuhan legal [kategori, dokumen, pihak, keterangan]. Aturan bisa berbeda tiap daerah: selalu cek ke kantor setempat.
const V6_LEGAL_SEED = [
  ['KUA (Islam)', 'Surat pengantar nikah dari desa/kelurahan (formulir N)', 'both', 'Nomor formulir (N1, N2, N4, dst.) mengikuti KUA setempat.'],
  ['KUA (Islam)', 'Surat pengantar RT dan RW', 'both', 'Masih diminta di sebagian daerah untuk mengurus formulir N.'],
  ['KUA (Islam)', 'Surat persetujuan kedua calon pengantin', 'both', ''],
  ['KUA (Islam)', 'Fotokopi KTP', 'bride', ''], ['KUA (Islam)', 'Fotokopi KTP', 'groom', ''],
  ['KUA (Islam)', 'Fotokopi Kartu Keluarga', 'bride', ''], ['KUA (Islam)', 'Fotokopi Kartu Keluarga', 'groom', ''],
  ['KUA (Islam)', 'Fotokopi akta kelahiran', 'both', ''],
  ['KUA (Islam)', 'Fotokopi ijazah terakhir', 'both', ''],
  ['KUA (Islam)', 'Fotokopi KTP orang tua atau wali nikah', 'both', ''],
  ['KUA (Islam)', 'Fotokopi KTP dua orang saksi', 'both', ''],
  ['KUA (Islam)', 'Pas foto 2x3 latar biru', 'both', 'Jumlah lembar mengikuti KUA setempat (umumnya 3 sampai 5).'],
  ['KUA (Islam)', 'Pas foto 4x6 latar biru', 'both', 'Jumlah lembar mengikuti KUA setempat.'],
  ['KUA (Islam)', 'Surat keterangan sehat dan imunisasi TT dari puskesmas', 'both', ''],
  ['KUA (Islam)', 'Sertifikat ELSIMIL', 'both', 'Aplikasi Elektronik Siap Nikah dan Siap Hamil.'],
  ['KUA (Islam)', 'Meterai Rp10.000', 'both', ''],
  ['KUA (Islam)', 'Surat rekomendasi nikah dari KUA asal (numpang nikah)', 'both', 'Bila akad di luar kecamatan domisili.'],
  ['KUA (Islam)', 'Bukti bayar biaya nikah', 'both', 'Akad di kantor KUA gratis; di luar kantor atau jam kerja dikenai biaya. Cek nominal ke KUA.'],
  ['KUA (Islam)', 'Bimbingan perkawinan (bila diminta KUA)', 'both', ''],
  ['KUA: kondisi khusus', 'Izin tertulis orang tua atau wali', 'both', 'Bila calon pengantin belum berusia 21 tahun.'],
  ['KUA: kondisi khusus', 'Penetapan dispensasi kawin dari pengadilan', 'both', 'Bila calon pengantin belum berusia 19 tahun.'],
  ['KUA: kondisi khusus', 'Surat izin atasan atau kesatuan', 'both', 'Bila calon pengantin anggota TNI atau Polri.'],
  ['KUA: kondisi khusus', 'Akta cerai', 'both', 'Bila berstatus cerai hidup.'],
  ['KUA: kondisi khusus', 'Akta kematian pasangan', 'both', 'Bila berstatus duda atau janda karena pasangan wafat.'],
  ['KUA: kondisi khusus', 'Surat keterangan wali nikah', 'bride', 'Bila ayah sudah wafat atau wali tidak bisa hadir (wali nasab lain atau wali hakim).'],
  ['KUA: kondisi khusus', 'Penetapan izin poligami dari pengadilan', 'groom', 'Bila calon suami akan beristri lebih dari satu.'],
  ['KUA: kondisi khusus', 'Paspor, izin tinggal, dan surat izin menikah dari kedutaan', 'both', 'Bila salah satu calon pengantin WNA.'],
  ['Catatan Sipil (non-Muslim)', 'Formulir F-2.01', 'both', 'Diisi di Dukcapil; memuat data saksi.'],
  ['Catatan Sipil (non-Muslim)', 'Surat keterangan telah terjadinya perkawinan dari pemuka agama', 'both', 'Fotokopi diserahkan, asli ditunjukkan. Untuk penghayat: dari pemuka penghayat kepercayaan.'],
  ['Catatan Sipil (non-Muslim)', 'Pas foto berwarna 4x6 suami dan istri', 'both', ''],
  ['Catatan Sipil (non-Muslim)', 'KTP-el asli', 'both', ''],
  ['Catatan Sipil (non-Muslim)', 'Kartu Keluarga asli', 'both', ''],
  ['Catatan Sipil (non-Muslim)', 'Akta perceraian atau akta kematian pasangan', 'both', 'Bila berstatus janda atau duda.'],
  ['Catatan Sipil (non-Muslim)', 'Penetapan dispensasi perkawinan dari pengadilan', 'both', 'Bila menikah sebelum usia 19 tahun.'],
  ['Catatan Sipil (non-Muslim)', 'Dokumen perjalanan, izin tinggal, dan izin perkawinan dari perwakilan negara', 'both', 'Bila salah satu pihak WNA.'],
  ['Catatan Sipil (non-Muslim)', 'Jadwalkan pencatatan setelah pemberkatan', 'both', 'Catat sesegera mungkin; tanyakan batas waktunya ke Dukcapil setempat.'],
  ['Tempat ibadah (gereja, pura, vihara, kelenteng)', 'Surat baptis, sidi, atau bukti keanggotaan umat', 'both', 'Syarat berbeda tiap tempat ibadah: tanyakan langsung.'],
  ['Tempat ibadah (gereja, pura, vihara, kelenteng)', 'Sertifikat bimbingan atau kursus pranikah', 'both', ''],
  ['Tempat ibadah (gereja, pura, vihara, kelenteng)', 'Surat pengantar dari tempat ibadah atau lingkungan asal', 'both', ''],
  ['Tempat ibadah (gereja, pura, vihara, kelenteng)', 'Fotokopi KTP, KK, dan akta kelahiran', 'both', ''],
  ['Tempat ibadah (gereja, pura, vihara, kelenteng)', 'Pas foto berdampingan', 'both', ''],
  ['Perizinan acara', 'Pemberitahuan ke RT/RW dan tetangga', 'both', 'Untuk acara di rumah.'],
  ['Perizinan acara', 'Surat izin keramaian dari kepolisian', 'both', 'Bila ada hiburan, tenda di jalan, atau tamu banyak. Ikuti aturan setempat.'],
  ['Perizinan acara', 'Izin penutupan atau pemakaian jalan', 'both', 'Bila tenda memakai badan jalan.'],
  ['Opsional', 'Perjanjian perkawinan (akta notaris)', 'both', 'Dibuat di hadapan notaris lalu dicatatkan di KUA atau Dukcapil.'],
  ['Opsional', 'Pembaruan KTP dan Kartu Keluarga setelah menikah', 'both', '']
];

// ===================== B. Tambahan aplikasi WO =====================
if (!PUBLIC) {
  // ---------- Database > Legality ----------
  FEATURES.push(['legality', 'Legality']);
  DB_SUBS.push(['legality', 'Legality', 'legality']);
  db.legal = [];
  let legalSeeded = false, legalFilter = '';
  const baseLoadAll6 = loadAll;
  loadAll = async function () {
    const r = await sb.from('legal_templates').select('*').order('position').order('created_at');
    if (!r.error) {
      db.legal = r.data;
      if (!r.data.length && role === 'owner' && !legalSeeded) {
        legalSeeded = true;
        const ins = await sb.from('legal_templates').insert(V6_LEGAL_SEED.map(([category, name, party, note], i) => ({ org_id: org.id, category, name, party, note: note || null, position: i }))).select();
        if (!ins.error) db.legal = ins.data.sort((a, b) => a.position - b.position);
      }
    }
    return baseLoadAll6();
  };
  PAGES.legality = function () {
    const edit = can('legality', true);
    const cats = [...new Set(db.legal.map(l => l.category))];
    if (legalFilter && !cats.includes(legalFilter)) legalFilter = '';
    const openLegal = row => openForm({
      title: row ? 'Edit kebutuhan legal' : 'Tambah kebutuhan legal',
      values: row || { category: legalFilter || cats[0] || '', party: 'both' },
      fields: [
        { k: 'category', label: 'Kategori', required: true, placeholder: 'Contoh: KUA (Islam)', hint: 'Tulis nama kategori yang sama agar terkumpul; nama baru membuat kategori baru.' },
        { k: 'name', label: 'Dokumen atau kebutuhan', required: true, placeholder: 'Contoh: Fotokopi KTP' },
        { k: 'party', label: 'Disiapkan oleh', type: 'select', initial: 'both', options: V6_PARTY },
        { k: 'note', label: 'Keterangan', type: 'textarea' }
      ],
      onSave: async out => {
        if (!out.category || !out.name) return { message: 'Kategori dan nama dokumen wajib diisi.' };
        const { error } = row ? await sb.from('legal_templates').update(out).eq('id', row.id)
          : await sb.from('legal_templates').insert(Object.assign(out, { org_id: org.id, position: db.legal.length }));
        if (error) return error;
        await loadAll();
      }
    });
    const pick = el('select', { 'aria-label': 'Saring kategori', onchange: e => { legalFilter = e.target.value; PAGES.legality(); } },
      el('option', { value: '' }, 'Semua kategori (' + db.legal.length + ')'), cats.map(c => el('option', { value: c }, c + ' (' + db.legal.filter(l => l.category === c).length + ')')));
    pick.value = legalFilter;
    $('#view').replaceChildren(
      head('Legality', 'Daftar kebutuhan legal dan administrasi pernikahan. Di tiap acara, tab Legality mengambil daftarnya dari sini. Aturan bisa berbeda tiap daerah: cek ke kantor setempat.', edit && btn('+ Tambah kebutuhan', () => openLegal())),
      el('div', { class: 'toolbar' }, pick),
      table([
        { label: 'Kategori', cell: l => l.category },
        { label: 'Dokumen atau kebutuhan', cell: l => el('b', {}, l.name) },
        { label: 'Disiapkan oleh', cell: l => v6Party(l.party) },
        { label: 'Keterangan', cell: l => l.note || '—' },
        { label: '', ops: true, cell: l => edit && [link('Edit', () => openLegal(l)), link('Hapus', async () => {
          if (!confirm('Hapus "' + l.name + '" dari daftar? Acara yang sudah memakainya tidak berubah.')) return;
          const { error } = await sb.from('legal_templates').delete().eq('id', l.id);
          if (error) return fail(error);
          loadAll();
        }, 'red')] }
      ], db.legal.filter(l => !legalFilter || l.category === legalFilter), 'Belum ada kebutuhan legal.'));
  };

  // ---------- Menu samping acara: empat bagian baru ----------
  EXTRA_TABS.push(['legality', 'Legality'], ['isian', 'Data isian'], ['daftar', 'Rias & lagu'], ['kit', 'Essentials kit']);

  const fetchLists = async (ev, kinds) => {
    const { data, error } = await sb.from('event_lists').select('*').eq('event_id', ev.id).in('kind', kinds).order('position').order('created_at');
    if (error) { fail(error); return null; }
    return data;
  };
  // Mengisikan daftar bawaan satu kali per acara
  const seedOnce = async (ev, key, rows) => {
    if ((ev.seeded || []).includes(key) || !can('acara', true)) return;
    const seeded = [...(ev.seeded || []), key];
    const up = await sb.from('events').update({ seeded }).eq('id', ev.id);
    if (up.error) return;
    ev.seeded = seeded;
    await sb.from('event_lists').insert(rows.map((r, i) => Object.assign({ event_id: ev.id, position: i }, r)));
  };
  const listGrid = (ev, kind, rows, edit, onChange, a) => gridTable({ cols: V6_LISTS[kind].cols, rows, blank: v6Blank(kind, a), readonly: !edit,
    save: rowSaver('event_lists', ev), remove: rowRemover('event_lists'), onChange, addLabel: V6_LISTS[kind].add });

  // ---------- Tab Tamu: kolom Pihak dan kolom tambahan ----------
  EVENT_TABS.tamu = async function (ev, box) {
    const { data, error } = await sb.from('guests').select('*').eq('event_id', ev.id).order('position').order('created_at');
    if (error) return fail(error);
    if (!box.isConnected) return;
    data.forEach(v6Flat);
    const edit = can('acara', true), extra = ev.guest_cols || [], statsBox = el('div');
    const refresh = () => statsBox.replaceChildren(guestStats(data), v6SideStat(data));
    const grid = gridTable({ cols: v6GuestCols(extra), rows: data, blank: v6BlankGuest, readonly: !edit, onChange: refresh, addLabel: '+ Tambah tamu', remove: rowRemover('guests'),
      save: async row => {
        const { id, ...f } = v6Pack(row);
        const res = id ? await sb.from('guests').update(f).eq('id', id).select().single() : await sb.from('guests').insert(Object.assign(f, { event_id: ev.id })).select().single();
        return { row: res.data, error: res.error };
      } });
    refresh();
    box.replaceChildren(
      el('div', { class: 'head' }, el('p', { class: 'note' }, 'Daftar tamu acara ini. Klien mengisi tabel yang sama lewat tautan klien (perlu PIN). Bisa tempel langsung dari Excel.'),
        btn('Unduh Excel', () => downloadXlsx('tamu-' + ev.slug, [v6GuestSheet(data, extra)]), 'ghost small')),
      statsBox,
      edit && v6ColBar(extra, async next => {
        const { error } = await sb.from('events').update({ guest_cols: next }).eq('id', ev.id);
        if (error) return fail(error);
        ev.guest_cols = next; EVENT_TABS.tamu(ev, box);
      }),
      grid.node);
  };

  // ---------- Tab Legality ----------
  EVENT_TABS.legality = async function (ev, box) {
    const { data, error } = await sb.from('legal_items').select('*').eq('event_id', ev.id).order('position').order('created_at');
    if (error) return fail(error);
    if (!box.isConnected) return;
    const edit = can('acara', true), statsBox = el('div');
    const cats = [...new Set(db.legal.map(l => l.category))];
    const refresh = () => {
      const named = data.filter(r => (r.name || '').trim()), done = named.filter(r => r.done).length;
      statsBox.replaceChildren(el('div', { class: 'stats' }, stat(String(named.length), 'Kebutuhan legal'), stat(done + '/' + named.length, 'Sudah siap'),
        stat(named.length ? Math.round(done / named.length * 100) + '%' : '0%', 'Kelengkapan')));
    };
    const pull = () => openForm({
      title: 'Ambil dari database Legality', values: {}, saveLabel: 'Tambahkan',
      fields: [{ k: 'cats', label: 'Kategori yang berlaku untuk acara ini', type: 'multi', wide: true, options: v6o(cats) }],
      onSave: async out => {
        const chosen = db.legal.filter(l => (out.cats || []).includes(l.category) && !data.some(x => x.category === l.category && x.name === l.name && x.party === l.party));
        if (!chosen.length) return { message: 'pilih minimal satu kategori yang belum ditambahkan.' };
        const { error } = await sb.from('legal_items').insert(chosen.map((l, i) => ({ event_id: ev.id, category: l.category, name: l.name, party: l.party, note: l.note, position: data.length + i })));
        if (error) return error;
        EVENT_TABS.legality(ev, box);
      }
    });
    const cols = [{ k: 'category', label: 'Kategori', width: '170px' }, { k: 'name', label: 'Dokumen atau kebutuhan' },
      { k: 'party', label: 'Disiapkan oleh', type: 'select', options: V6_PARTY, width: '120px' }, { k: 'qty', label: 'Jumlah', width: '90px', placeholder: '2 lembar' },
      { k: 'note', label: 'Catatan' }, { k: 'done', label: 'Siap', type: 'checkbox', width: '70px' }];
    const grid = gridTable({ cols, rows: data, readonly: !edit, onChange: refresh, addLabel: '+ Tambah manual',
      blank: () => ({ category: '', name: '', party: 'both', qty: '', note: '', done: false }), save: rowSaver('legal_items', ev), remove: rowRemover('legal_items') });
    refresh();
    box.replaceChildren(
      el('div', { class: 'head' }, el('p', { class: 'note' }, 'Berkas dan izin yang harus disiapkan untuk acara ini. Tampil di tautan klien (perlu PIN); klien bisa mencentang yang sudah siap.'),
        el('div', { class: 'actions' },
          data.length > 0 && btn('Unduh Excel', () => downloadXlsx('legality-' + ev.slug, [{ name: 'Legality', header: ['No', 'Kategori', 'Dokumen', 'Disiapkan oleh', 'Jumlah', 'Catatan', 'Siap'],
            rows: data.map((r, i) => [i + 1, r.category || '', r.name, v6Party(r.party), r.qty || '', r.note || '', r.done ? 'Ya' : 'Belum']) }]), 'ghost small'),
          edit && btn('Ambil dari database', pull, 'small'))),
      statsBox,
      !data.length && el('div', { class: 'empty', style: 'margin-bottom:.7rem' }, 'Belum ada daftar. Klik "Ambil dari database" lalu pilih kategori yang sesuai, misalnya KUA (Islam) atau Catatan Sipil.'),
      grid.node);
  };

  // ---------- Tab Data isian ----------
  EVENT_TABS.isian = async function (ev, box) {
    await seedOnce(ev, 'petugas', V6_PETUGAS_SEED.map(([a, b]) => ({ kind: 'petugas', a, b })));
    const data = await fetchLists(ev, ['petugas', 'saudara']);
    if (!data || !box.isConnected) return;
    const edit = can('acara', true);
    const form = v6Intake(ev.intake, async d => {
      const { error } = await sb.from('events').update({ intake: d }).eq('id', ev.id);
      if (!error) ev.intake = d;
      return error;
    }, !edit);
    const petugas = data.filter(r => r.kind === 'petugas'), saudara = data.filter(r => r.kind === 'saudara');
    box.replaceChildren(
      el('div', { class: 'head' }, el('p', { class: 'note' }, 'Data pengantin, keluarga, dan petugas acara. Klien mengisi data yang sama lewat tautan klien (perlu PIN).'),
        btn('Unduh Excel', () => downloadXlsx('data-isian-' + ev.slug, [v6IntakeSheet(form.data), v6ListSheet('saudara', saudara), v6ListSheet('petugas', petugas)]), 'ghost small')),
      form.node,
      el('div', { class: 'panel', style: 'margin-top:.7rem' }, el('h3', {}, V6_LISTS.saudara.title), listGrid(ev, 'saudara', saudara, edit).node),
      el('div', { class: 'panel' }, el('h3', {}, V6_LISTS.petugas.title),
        el('ul', { class: 'note', style: 'margin:0 0 .6rem 1.1rem' }, V6_PETUGAS_NOTES.map(t => el('li', {}, t))),
        listGrid(ev, 'petugas', petugas, edit).node));
  };

  // ---------- Tab Rias & lagu ----------
  EVENT_TABS.daftar = async function (ev, box) {
    const data = await fetchLists(ev, ['rias', 'lagu']);
    if (!data || !box.isConnected) return;
    const edit = can('acara', true);
    const rias = data.filter(r => r.kind === 'rias'), lagu = data.filter(r => r.kind === 'lagu');
    box.replaceChildren(
      el('div', { class: 'head' }, el('p', { class: 'note' }, 'Daftar untuk vendor MUA dan vendor entertainment. Klien mengisi daftar yang sama lewat tautan klien (perlu PIN).'),
        btn('Unduh Excel', () => downloadXlsx('rias-lagu-' + ev.slug, [v6ListSheet('rias', rias), v6ListSheet('lagu', lagu)]), 'ghost small')),
      el('div', { class: 'panel' }, el('h3', {}, 'Keluarga yang dirias (untuk vendor MUA)'), listGrid(ev, 'rias', rias, edit).node),
      el('div', { class: 'panel' }, el('h3', {}, 'Daftar lagu (untuk vendor entertainment / musik)'), listGrid(ev, 'lagu', lagu, edit).node));
  };

  // ---------- Tab Essentials kit ----------
  EVENT_TABS.kit = async function (ev, box) {
    await seedOnce(ev, 'kit', V6_KIT_SEED.map(([a, c, b]) => ({ kind: 'kit', a, b, c })));
    const data = await fetchLists(ev, ['kit']);
    if (!data || !box.isConnected) return;
    const edit = can('acara', true);
    const parts = V6_KIT_GROUPS.map(g => {
      const rows = data.filter(r => (r.a || 'Bersama') === g), count = el('span', { class: 'badge' });
      const refresh = () => { const named = rows.filter(r => (r.b || '').trim()); count.textContent = named.filter(r => r.done).length + '/' + named.length + ' siap'; };
      const grid = listGrid(ev, 'kit', rows, edit, refresh, g);
      refresh();
      return { g, rows, node: el('div', { class: 'panel' }, el('div', { class: 'head' }, el('h3', {}, g === 'Bersama' ? 'Untuk berdua' : 'Untuk ' + g), count), grid.node) };
    });
    box.replaceChildren(
      el('div', { class: 'head' }, el('p', { class: 'note' }, 'Barang yang dibawa di hari-H. Daftar bawaan bisa dihapus (tombol ×) dan ditambah manual. Tampil di tautan klien (perlu PIN).'),
        btn('Unduh Excel', () => downloadXlsx('essentials-kit-' + ev.slug, parts.map(p => v6ListSheet('kit', p.rows, 'Kit ' + p.g))), 'ghost small')),
      parts.map(p => p.node));
  };
}

// ===================== C. Dashboard klien =====================
const cl = { pin: null, data: null, tab: 'ringkasan', view: null, tried: false };
const clQ = s => document.querySelector(s);
const clVendorLabel = s => (typeof VENDOR_STATUS !== 'undefined' && VENDOR_STATUS[s]) || s || '';
const clReqLabel = s => (typeof REQ_STATUS !== 'undefined' && REQ_STATUS[s]) || s || '';
const clPinKey = PUBLIC ? 'melda-pin:' + PUBLIC.org + '/' + PUBLIC.event : '';
const clientCall = (fn, args) => sb.rpc(fn, Object.assign({ p_org: PUBLIC.org, p_event: PUBLIC.event, p_pin: cl.pin || null }, args));
const clCard = (...kids) => el('div', { class: 'center' }, el('div', { class: 'authcard' }, kids));
const clGo = tab => { cl.tab = tab; drawClient(); window.scrollTo(0, 0); };

async function renderClient() {
  for (const s of ['auth', 'onboard', 'app']) { const n = clQ('#' + s); if (n) n.hidden = true; }
  const root = clQ('#client');
  root.hidden = false;
  if (!cl.pin) { try { cl.pin = localStorage.getItem(clPinKey); } catch (e) { cl.pin = null; } }
  document.getElementById('boot')?.remove();
  if (!cl.data) root.replaceChildren(skel('client'));
  const { data, error } = await clientCall('client_event', {});
  if (error || !data || data.error === 'not_found') {
    root.replaceChildren(clCard(el('h1', {}, 'Halaman belum tersedia'),
      el('p', { class: 'sub' }, error ? 'Halaman sedang diperbarui. Coba lagi sebentar lagi.' : 'Tautan ini belum diaktifkan oleh wedding organizer, atau alamatnya salah.')));
    return;
  }
  if (data.error === 'pin' || data.error === 'locked') return pinScreen(root, data);
  if (cl.pin) { try { localStorage.setItem(clPinKey, cl.pin); } catch (e) { /* tidak apa-apa */ } }
  for (const k of ['guests', 'guest_cols', 'gifts', 'choices', 'vendors', 'rundown', 'requests', 'services', 'stages', 'legal', 'lists']) if (!Array.isArray(data[k])) data[k] = [];
  if (!data.intake || typeof data.intake !== 'object') data.intake = {};
  data.guests.forEach(v6Flat);
  cl.data = data;
  document.title = data.couple + ' · ' + data.org;
  drawClient();
}

function pinScreen(root, info) {
  const input = el('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: '8', placeholder: 'PIN', style: 'text-align:center;font-size:1.4rem;letter-spacing:.4em', 'aria-label': 'PIN' });
  const wrong = cl.tried && info.error === 'pin';
  cl.data = null;
  try { localStorage.removeItem(clPinKey); } catch (e) { /* tidak apa-apa */ }
  root.replaceChildren(clCard(
    el('p', { class: 'sub', style: 'letter-spacing:.2em;text-transform:uppercase;color:var(--gold);font-weight:700;font-size:.72rem' }, info.org || ''),
    el('h1', {}, info.couple || 'Halaman klien'),
    info.error === 'locked'
      ? el('div', { class: 'msg err' }, 'Terlalu banyak percobaan PIN yang salah. Halaman terkunci sementara; coba lagi sekitar 15 menit lagi.')
      : el('form', { onsubmit: e => { e.preventDefault(); const v = input.value.replace(/\D/g, ''); if (!v) return; cl.pin = v; cl.tried = true; renderClient(); } },
          el('p', { class: 'sub' }, 'Masukkan PIN dari wedding organizer Anda.'),
          el('label', {}, input),
          wrong && el('div', { class: 'msg err' }, 'PIN salah. Periksa lagi atau tanyakan ke WO Anda.'),
          el('button', { class: 'btn', type: 'submit' }, 'Buka'))));
  if (info.error !== 'locked') input.focus();
}

function drawClient() {
  const d = cl.data, root = clQ('#client'), p = d.private;
  if (!cl.view) cl.view = window.innerWidth < 800 ? 'phone' : 'pc';
  const tabs = [['ringkasan', 'Ringkasan'], p && ['isian', 'Data isian'], p && ['tamu', 'Tamu'], p && ['seserahan', 'Seserahan & mahar'], p && ['legal', 'Legalitas'],
    p && ['daftar', 'Rias & lagu'], p && ['kit', 'Essentials kit'], p && ['pilihan', 'Pilihan'], p && ['denah', 'Denah'], ['rundown', 'Rundown'], ['permintaan', 'Pesan ke WO']].filter(Boolean);
  if (!tabs.some(t => t[0] === cl.tab)) cl.tab = 'ringkasan';
  const main = el('main', { class: 'clmain' });
  root.replaceChildren(el('div', { class: 'cl ' + cl.view },
    el('header', { class: 'clhead' },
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
}

const clErr = code => ({ message: code === 'denied' ? 'PIN tidak berlaku lagi. Muat ulang halaman.' : code === 'limit' ? 'jumlah baris sudah mencapai batas.' : 'data tidak valid.' });
const clSave = (tbl, pack) => async row => {
  const { _saving, _again, ...f } = pack ? pack(row) : row;
  const { data, error } = await clientCall('client_save', { p_table: tbl, p_row: f });
  if (error) return { error };
  if (data && data.error) return { error: clErr(data.error) };
  return { row: data };
};
const clRemove = tbl => async row => {
  const { data, error } = await clientCall('client_delete', { p_table: tbl, p_id: row.id });
  return error || (data !== 'ok' ? { message: 'tidak bisa menghapus.' } : null);
};
// Tabel isian klien. master = daftar lengkap di memori, rows = bagian yang ditampilkan (boleh daftar yang sama).
function clGrid(master, tbl, rows, cols, blank, addLabel, onChange, pack) {
  const save = clSave(tbl, pack), rm = clRemove(tbl), sync = master !== rows;
  return gridTable({ cols, rows, blank, addLabel, onChange,
    save: async row => { const r = await save(row); if (!r.error && sync && !master.includes(row)) master.push(row); return r; },
    remove: async row => { const e = await rm(row); if (!e && sync) { const i = master.indexOf(row); if (i >= 0) master.splice(i, 1); } return e; } });
}
const clList = (d, kind, a) => {
  const rows = d.lists.filter(r => r.kind === kind && (a == null || (r.a || 'Bersama') === a));
  return { rows, grid: (onChange) => clGrid(d.lists, 'lists', rows, V6_LISTS[kind].cols, v6Blank(kind, a), V6_LISTS[kind].add, onChange) };
};
const clHead = (title, sub, action) => el('div', { class: 'head' }, el('div', {}, el('h2', {}, title), sub && el('p', {}, sub)), action);
const clNamed = (rows, k) => rows.filter(r => (r[k] || '').trim());

const CL_TABS = {
  ringkasan(d, main) {
    const ck = d.checklist || { total: 0, done: 0 }, pct = ck.total ? Math.round(ck.done / ck.total * 100) : 0;
    const copy = async text => { try { await navigator.clipboard.writeText(text); toast('Tautan disalin.'); } catch (e) { toast('Salin manual: ' + text); } };
    const guests = clNamed(d.guests, 'name'), legal = clNamed(d.legal, 'name'), gifts = clNamed(d.gifts, 'name');
    const kit = clNamed(d.lists.filter(r => r.kind === 'kit'), 'b'), petugas = d.lists.filter(r => r.kind === 'petugas');
    const expect = Math.round(sum(guests, r => (Number(r.pax) || 0) * (Number(r.probability) || 0) / 100));
    const filled = v6IntakeCount(d.intake), total = V6_INTAKE.length * 2;
    const todo = d.private ? [
      filled < total && ['Data pengantin: ' + filled + ' dari ' + total + ' kolom terisi', 'isian'],
      petugas.length > 0 && clNamed(petugas, 'c').length < petugas.length && ['Keluarga dan petugas acara: ' + clNamed(petugas, 'c').length + ' dari ' + petugas.length + ' nama terisi', 'isian'],
      !guests.length && ['Daftar tamu masih kosong', 'tamu'],
      !gifts.length && ['Daftar seserahan dan mahar masih kosong', 'seserahan'],
      legal.some(r => !r.done) && ['Berkas legal: ' + legal.filter(r => !r.done).length + ' belum siap', 'legal'],
      kit.some(r => !r.done) && ['Essentials kit: ' + kit.filter(r => !r.done).length + ' barang belum siap', 'kit']
    ].filter(Boolean) : [];
    main.replaceChildren(
      el('div', { class: 'stats' },
        stat(pct + '%', 'Persiapan selesai'),
        d.private && stat(String(guests.length), 'Undangan · ' + expect + ' perkiraan hadir'),
        d.private && stat(legal.filter(r => r.done).length + '/' + legal.length, 'Berkas legal siap'),
        d.private && stat(gifts.filter(r => r.done).length + '/' + gifts.length, 'Seserahan & mahar dibeli'),
        d.private && stat(kit.filter(r => r.done).length + '/' + kit.length, 'Essentials kit siap'),
        stat(String(d.vendors.length), 'Vendor ditetapkan')),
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
      !d.private && el('div', { class: 'empty' }, 'Data isian, daftar tamu, seserahan, legalitas, dan denah akan terbuka di sini setelah wedding organizer memasang PIN untuk tautan ini.'));
  },

  isian(d, main) {
    const form = v6Intake(d.intake, async data => { const r = await clSave('intake')(data); if (!r.error) d.intake = data; return r.error; });
    const s = clList(d, 'saudara'), p = clList(d, 'petugas');
    main.replaceChildren(
      clHead('Data isian', 'Data pengantin, keluarga, dan petugas acara. Tersimpan otomatis dan langsung terlihat oleh WO.',
        btn('Unduh Excel', () => downloadXlsx('data-isian-' + PUBLIC.event, [v6IntakeSheet(form.data), v6ListSheet('saudara', s.rows), v6ListSheet('petugas', p.rows)]), 'ghost small')),
      form.node,
      el('div', { class: 'panel', style: 'margin-top:.7rem' }, el('h3', {}, V6_LISTS.saudara.title), s.grid().node),
      el('div', { class: 'panel' }, el('h3', {}, V6_LISTS.petugas.title),
        el('ul', { class: 'note', style: 'margin:0 0 .6rem 1.1rem' }, V6_PETUGAS_NOTES.map(t => el('li', {}, t))),
        p.grid().node));
  },

  tamu(d, main) {
    const statsBox = el('div'), refresh = () => statsBox.replaceChildren(guestStats(d.guests), v6SideStat(d.guests));
    const grid = clGrid(d.guests, 'guests', d.guests, v6GuestCols(d.guest_cols), v6BlankGuest, '+ Tambah tamu', refresh, v6Pack);
    refresh();
    main.replaceChildren(
      clHead('Daftar tamu', 'Isi seperti di Excel: tekan Enter untuk baris berikutnya, atau tempel langsung dari Excel. Tersimpan otomatis dan langsung terlihat oleh WO.',
        btn('Unduh Excel', () => downloadXlsx('daftar-tamu-' + PUBLIC.event, [v6GuestSheet(d.guests, d.guest_cols)]), 'ghost small')),
      statsBox,
      v6ColBar(d.guest_cols, async next => {
        const r = await clSave('guest_cols')({ cols: next });
        if (r.error) return toast('Gagal menyimpan kolom: ' + (r.error.message || r.error));
        d.guest_cols = next; drawClient();
      }),
      grid.node);
  },

  seserahan(d, main) {
    const part = (kind, title) => {
      const rows = d.gifts.filter(g => g.kind === kind), statsBox = el('div');
      const refresh = () => statsBox.replaceChildren(giftStats(rows));
      const grid = clGrid(d.gifts, 'gifts', rows, GIFT_COLS, blankGift(kind), '+ Tambah barang', refresh);
      refresh();
      return { rows, node: el('div', { class: 'panel' }, el('h3', {}, title), statsBox, grid.node) };
    };
    const s = part('seserahan', 'Seserahan'), m = part('mahar', 'Mahar');
    main.replaceChildren(
      clHead('Seserahan & mahar', 'Tersimpan otomatis dan langsung terlihat oleh WO.',
        btn('Unduh Excel', () => downloadXlsx('seserahan-mahar-' + PUBLIC.event, [giftSheet(s.rows, 'seserahan', 'Seserahan'), giftSheet(m.rows, 'mahar', 'Mahar')]), 'ghost small')),
      s.node, m.node);
  },

  legal(d, main) {
    const items = clNamed(d.legal, 'name'), cats = [...new Set(items.map(l => l.category || 'Lainnya'))], statsBox = el('div');
    const refresh = () => { const done = items.filter(r => r.done).length;
      statsBox.replaceChildren(el('div', { class: 'stats' }, stat(done + '/' + items.length, 'Berkas siap'), stat(items.length ? Math.round(done / items.length * 100) + '%' : '0%', 'Kelengkapan')), bar(items.length ? Math.round(done / items.length * 100) : 0)); };
    refresh();
    main.replaceChildren(
      clHead('Legalitas', 'Berkas dan izin yang perlu disiapkan. Centang yang sudah siap; WO langsung melihatnya. Syarat bisa berbeda tiap daerah, ikuti arahan WO dan kantor setempat.'),
      statsBox,
      !items.length && el('div', { class: 'empty', style: 'margin-top:.7rem' }, 'Daftar berkas belum disusun oleh WO.'),
      el('div', { class: 'grid2', style: 'margin-top:.7rem' }, cats.map(c => el('div', { class: 'panel' }, el('h3', {}, c),
        items.filter(l => (l.category || 'Lainnya') === c).map(l => {
          const cb = el('input', { type: 'checkbox' }); cb.checked = !!l.done;
          cb.addEventListener('change', async () => {
            l.done = cb.checked; refresh();
            const r = await clSave('legal')({ id: l.id, done: l.done });
            if (r.error) { l.done = !l.done; cb.checked = l.done; refresh(); toast('Gagal menyimpan: ' + (r.error.message || r.error)); }
          });
          return el('label', { class: 'check', style: 'align-items:flex-start;padding:.3rem 0;border-top:1px solid var(--line)' }, cb,
            el('span', {}, l.name + (l.qty ? ' (' + l.qty + ')' : '') + ' ', el('span', { class: 'badge' }, v6Party(l.party)), l.note && el('small', {}, l.note)));
        })))));
  },

  daftar(d, main) {
    const r = clList(d, 'rias'), l = clList(d, 'lagu');
    main.replaceChildren(
      clHead('Rias & lagu', 'Daftar untuk MUA dan untuk musik atau entertainment. Tersimpan otomatis dan langsung terlihat oleh WO.',
        btn('Unduh Excel', () => downloadXlsx('rias-lagu-' + PUBLIC.event, [v6ListSheet('rias', r.rows), v6ListSheet('lagu', l.rows)]), 'ghost small')),
      el('div', { class: 'panel' }, el('h3', {}, 'Keluarga yang dirias'), r.grid().node),
      el('div', { class: 'panel' }, el('h3', {}, 'Daftar lagu'), l.grid().node));
  },

  kit(d, main) {
    const parts = V6_KIT_GROUPS.map(g => {
      const x = clList(d, 'kit', g), count = el('span', { class: 'badge' });
      const refresh = () => { const named = clNamed(x.rows, 'b'); count.textContent = named.filter(r => r.done).length + '/' + named.length + ' siap'; };
      const grid = x.grid(refresh);
      refresh();
      return { g, rows: x.rows, node: el('div', { class: 'panel' }, el('div', { class: 'head' }, el('h3', {}, g === 'Bersama' ? 'Untuk berdua' : 'Untuk ' + g), count), grid.node) };
    });
    main.replaceChildren(
      clHead('Essentials kit', 'Barang yang dibawa di hari-H. Centang yang sudah siap; boleh menghapus atau menambah barang sendiri.',
        btn('Unduh Excel', () => downloadXlsx('essentials-kit-' + PUBLIC.event, parts.map(p => v6ListSheet('kit', p.rows, 'Kit ' + p.g))), 'ghost small')),
      parts.map(p => p.node));
  },

  pilihan(d, main) {
    main.replaceChildren(
      clHead('Pilihan yang disepakati', 'Gaun, menu, pelaminan, rias, dan lainnya yang sudah disepakati bersama ' + d.org + '.',
        d.choices.length > 0 && btn('Unduh PDF', () => printNode(choiceGrid(d.choices), 'Pilihan ' + d.couple), 'ghost small')),
      choiceGrid(d.choices));
  },

  denah(d, main) {
    main.replaceChildren(
      clHead('Denah', 'Denah disusun oleh ' + d.org + '.'),
      d.floorplan && (d.floorplan.items || []).length ? floorEditor({ data: d.floorplan, readonly: true, title: 'Denah ' + d.couple })
        : el('div', { class: 'empty' }, 'Denah belum disusun.'));
  },

  rundown(d, main) {
    main.replaceChildren(clHead('Rundown acara'), el('div', { class: 'panel' },
      d.rundown.length ? el('ul', { class: 'rows' }, d.rundown.map(r => el('li', { style: 'justify-content:flex-start' }, el('b', {}, r.time), el('span', { class: r.done ? 'done-text' : '' }, r.title))))
        : note('Rundown belum disusun.')));
  },

  permintaan(d, main) {
    const kinds = ['catatan', 'data'].filter(k => REQ_KINDS[k]);
    const storeKey = 'melda-req:' + PUBLIC.org + '/' + PUBLIC.event;
    let mine = [];
    try { mine = JSON.parse(localStorage.getItem(storeKey) || '[]'); } catch (e) { mine = []; }
    const kindSel = el('select', {}, kinds.map(k => el('option', { value: k }, REQ_KINDS[k].label)));
    const sender = el('input', { type: 'text', required: true, placeholder: 'Nama Anda' });
    const fieldBox = el('div'), msg = el('div', { class: 'msg', hidden: true, role: 'status' });
    let inputs = {};
    const drawFields = () => {
      inputs = {};
      fieldBox.replaceChildren(...REQ_KINDS[kindSel.value].fields.map(f => {
        const input = f.options ? el('select', {}, f.options.map(o => el('option', { value: o }, o)))
          : f.type === 'textarea' ? el('textarea', { rows: 4, required: !!f.required, maxlength: '1500' })
          : el('input', { type: 'text', required: !!f.required, maxlength: '300' });
        inputs[f.k] = input;
        return el('label', {}, f.label, input);
      }));
    };
    kindSel.addEventListener('change', drawFields);
    drawFields();
    const send = el('button', { class: 'btn', type: 'submit', style: 'margin-top:.8rem' }, 'Kirim');
    main.replaceChildren(clHead('Pesan ke WO', 'Untuk catatan atau permintaan lain di luar tabel yang bisa Anda isi sendiri.'), el('div', { class: 'grid2' },
      el('div', { class: 'panel' }, el('h3', {}, 'Kirim pesan ke ' + d.org),
        el('form', { onsubmit: async e => {
          e.preventDefault();
          const payload = {};
          for (const f of REQ_KINDS[kindSel.value].fields) { const v = inputs[f.k].value.trim(); if (v) payload[f.k] = v; }
          send.disabled = true;
          const { data: res, error } = await clientCall('submit_request', { p_kind: kindSel.value, p_sender: sender.value.trim(), p_payload: payload });
          send.disabled = false;
          if (error || res !== 'ok') {
            msg.hidden = false; msg.className = 'msg err';
            msg.textContent = res === 'limit' ? 'Batas kiriman hari ini sudah tercapai. Coba lagi besok.' : res === 'invalid' ? 'Isian belum lengkap atau terlalu panjang.' : 'Pesan gagal dikirim. Coba lagi.';
            return;
          }
          try { mine.unshift({ kind: kindSel.value, at: new Date().toISOString(), payload }); localStorage.setItem(storeKey, JSON.stringify(mine.slice(0, 30))); } catch (e2) { /* tidak apa-apa */ }
          toast('Terkirim. Menunggu konfirmasi ' + d.org + '.');
          renderClient();
        } }, el('label', { style: 'margin-top:0' }, 'Jenis', kindSel), fieldBox, el('label', {}, 'Nama pengirim', sender), msg, send)),
      el('div', { class: 'panel' }, el('h3', {}, 'Status kiriman'),
        d.requests.length
          ? el('ul', { class: 'rows' }, d.requests.map(r => el('li', {},
              el('div', {}, el('b', {}, (REQ_KINDS[r.kind] || {}).label || 'Permintaan'), el('small', {}, shortDate(r.at) + (r.note ? ' · Catatan WO: ' + r.note : ''))),
              el('span', { class: 'badge ' + r.status }, clReqLabel(r.status)))))
          : note('Belum ada kiriman.'),
        mine.length > 0 && el('div', { style: 'margin-top:.6rem' }, el('b', {}, 'Kiriman dari perangkat ini'),
          el('ul', { class: 'rows' }, mine.map(x => el('li', {}, el('div', {}, el('b', {}, (REQ_KINDS[x.kind] || {}).label || 'Permintaan'),
            el('small', {}, shortDate(x.at) + ' · ' + Object.values(x.payload).join(', ').slice(0, 120))))))))));
  }
};

// ===================== Pemicu =====================
if (PUBLIC) {
  renderClient();
} else {
  // Bila aplikasi WO sudah telanjur mulai sebelum file ini siap, muat ulang datanya sekali setelah tampilan pertama selesai,
  // supaya tambahan versi 5 dan 6 ikut tampil.
  let tries = 0;
  const kick = () => {
    if (!org) return;
    if (clQ('#view').childElementCount || ++tries > 30) loadAll();
    else setTimeout(kick, 300);
  };
  kick();
}
