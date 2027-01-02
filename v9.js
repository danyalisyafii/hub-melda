// Melda Hub — versi 9. Dimuat paling akhir, setelah v8.js.
// Isi: hitung mundur hidup (bulan, minggu, hari, jam, menit, detik) untuk WO, perorangan, dan tautan klien;
// fitur terkunci tampil buram dengan popup (bukan halaman kunci); ikon gembok dan "?" abu-abu;
// "Pilihan klien" dimatikan untuk akun perorangan.

// ---------- Gaya (disisipkan dari sini supaya index.html tidak perlu diubah lagi) ----------
document.head.append(Object.assign(document.createElement('style'), { textContent: `
.q{color:#7d828c;opacity:.4}
.side button[aria-current=page] .q,.clnav button[aria-current=page] .q{color:#fff;opacity:.55}
.v9lk{display:inline-flex;align-items:center;color:#7d828c;opacity:.4;flex:none}
.side button[aria-current=page] .v9lk{color:#fff;opacity:.55}
.v9cd{background:linear-gradient(135deg,rgba(52,80,128,.62),rgba(18,35,63,.72) 50%,rgba(11,23,41,.8));-webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);color:#fff;border:1px solid rgba(255,255,255,.16);border-radius:20px;padding:.8rem 1rem;margin-bottom:.7rem;box-shadow:var(--hl-dark),0 14px 34px rgba(18,35,63,.2)}
.v9cd small{display:block;letter-spacing:.16em;text-transform:uppercase;font-size:.66rem;font-weight:700;color:var(--gold-soft);margin-bottom:.45rem}
.v9cdg{display:grid;grid-template-columns:repeat(6,1fr);gap:.5rem}
.v9cdg div{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.16);border-radius:14px;box-shadow:var(--hl-dark);padding:.45rem .3rem;text-align:center}
.v9cdg b{display:block;font-family:var(--serif);font-size:1.7rem;line-height:1.1;font-variant-numeric:tabular-nums}
.v9cdg span{font-size:.68rem;color:#c7cedb}
.v9cd p{font-family:var(--serif);font-size:1.3rem}
.cl .v9cd{grid-column:1/-1;margin-bottom:.9rem}
.v9blur{filter:blur(5px);opacity:.7;pointer-events:none;user-select:none}
#view.v9lock .v7block{display:none}
.v9pop{position:relative;height:0;z-index:4;animation:none!important}
.v9card{position:absolute;left:50%;top:26px;transform:translateX(-50%);width:min(780px,100%);background:linear-gradient(135deg,rgba(255,255,255,.62),rgba(255,255,255,.4));border:1px solid var(--glass-line);border-radius:24px;padding:1.2rem 1.3rem;box-shadow:var(--hl),0 24px 70px rgba(11,23,41,.26);-webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);animation:pop .22s ease-out}
.v9card h3{font-size:1.5rem;display:flex;align-items:center;gap:.5rem}
.v9card h3 .v9lk{opacity:.5}
.v9card .lead{color:var(--muted);margin-top:.2rem}
.v9card .grid2{margin-top:.9rem;align-items:stretch}
.v9opt{background:rgba(255,255,255,.24);border:1px solid var(--glass-line);border-radius:16px;box-shadow:var(--hl);padding:.85rem .95rem;display:flex;flex-direction:column;gap:.4rem}
.v9opt.best{border-color:var(--gold);box-shadow:var(--hl),0 0 0 3px rgba(176,141,76,.14)}
.v9opt small{font-size:.7rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.v9opt.best small{color:var(--gold-ink)}
.v9opt h4{font-family:var(--serif);font-size:1.6rem;line-height:1.1}
.v9opt p{font-size:.84rem}
.v9opt p.soft{color:var(--muted)}
.v9opt .btn{margin-top:auto;align-self:flex-start}
@media (max-width:760px){.v9cdg{grid-template-columns:repeat(3,1fr)}.v9card{top:10px}}
` }));

const V9_LOCK = '\u{1F512}';
const v9LockIcon = () => {
  const s = document.createElement('span');
  s.className = 'v9lk'; s.title = 'Terkunci'; s.setAttribute('aria-label', 'terkunci');
  s.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  return s;
};
const v9After = (r, fn) => Promise.resolve(r).then(fn, () => {});

// ---------- Hitung mundur hidup ----------
function v9Target(ev) {
  if (!ev || !ev.event_date) return null;
  const t = String(ev.event_time || ev.start_time || '').slice(0, 5);
  const d = new Date(String(ev.event_date).slice(0, 10) + 'T' + (/^\d\d:\d\d$/.test(t) ? t : '00:00') + ':00');
  return isNaN(d) ? null : d;
}
function v9Parts(target, now) {
  const plus = m => { const d = new Date(now); d.setMonth(d.getMonth() + m); return d; };
  let months = (target.getFullYear() - now.getFullYear()) * 12 + target.getMonth() - now.getMonth();
  if (months < 0) months = 0;
  while (months > 0 && plus(months) > target) months--;
  let s = Math.max(0, Math.floor((target - plus(months)) / 1000));
  const days = Math.floor(s / 86400); s -= days * 86400;
  const hours = Math.floor(s / 3600); s -= hours * 3600;
  const minutes = Math.floor(s / 60); s -= minutes * 60;
  return [months, Math.floor(days / 7), days % 7, hours, minutes, s];
}
function v9Paint(node) {
  const target = new Date(Number(node.dataset.t)), now = new Date();
  const grid = node.querySelector('.v9cdg'), done = node.querySelector('p');
  if (target <= now) {
    const today = target.toDateString() === now.toDateString();
    grid.hidden = true; done.hidden = false;
    done.textContent = today ? 'Hari ini hari-H. Semoga acaranya lancar.' : 'Acara sudah berlangsung.';
    return;
  }
  const parts = v9Parts(target, now), cells = grid.querySelectorAll('b');
  parts.forEach((v, i) => { const t = String(v).padStart(i > 2 ? 2 : 1, '0'); if (cells[i].textContent !== t) cells[i].textContent = t; });
}
function v9Countdown(ev) {
  const target = v9Target(ev);
  if (!target) return null;
  // Setelah lewat satu hari dari hari-H, hitung mundur tidak ditampilkan lagi.
  if (Date.now() - target.getTime() > 86400000) return null;
  const node = el('div', { class: 'v9cd', 'data-t': target.getTime() },
    el('small', {}, 'Menuju hari-H · ' + target.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })),
    el('div', { class: 'v9cdg' }, ['Bulan', 'Minggu', 'Hari', 'Jam', 'Menit', 'Detik'].map(l => el('div', {}, el('b', {}, '0'), el('span', {}, l)))),
    el('p', { hidden: true }, ''));
  v9Paint(node);
  return node;
}
setInterval(() => { for (const n of document.querySelectorAll('.v9cd')) v9Paint(n); }, 1000);

function v9AddCountdown(ev, box) {
  if (!box || !box.isConnected || box.querySelector('.v9cd') || box.classList.contains('v9blur')) return;
  const node = v9Countdown(ev);
  if (node) box.prepend(node);
}

if (PUBLIC) {
  // ---------- Tautan klien: hitung mundur di bawah kepala halaman ----------
  const findEvent = (o, depth) => {
    if (!o || typeof o !== 'object' || depth > 3 || o instanceof Node) return null;
    if ('event_date' in o) return o;
    for (const v of Object.values(o)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) { const f = findEvent(v, depth + 1); if (f) return f; }
    }
    return null;
  };
  const clientCountdown = () => {
    const headEl = document.querySelector('#client .clhead');
    if (!headEl || document.querySelector('#client .v9cd')) return;
    const node = v9Countdown(typeof cl !== 'undefined' ? findEvent(cl, 0) : null);
    if (node) headEl.after(node);
  };
  if (typeof drawClient === 'function') {
    const baseDraw9 = drawClient;
    drawClient = function () {
      const r = baseDraw9.apply(this, arguments);
      v9After(r, clientCountdown);
      return r;
    };
  }
  setTimeout(clientCountdown, 800);
}

if (!PUBLIC) {
  // ---------- Akun perorangan tidak memakai "Pilihan klien" ----------
  delete V8_TABS.pilihan;

  // ---------- Penjelasan tiap fitur untuk popup kunci: [apa isinya, kenapa penting] ----------
  const V9_WHY = {
    rundown: ['Susunan acara dari menit ke menit: siapa melakukan apa, jam berapa, dan perlengkapan apa yang harus sudah siap.',
      'Hari-H paling sering kacau karena waktu molor dan tidak ada yang tahu giliran siapa. Dengan rundown, keluarga, MC, dan vendor memegang jadwal yang sama.'],
    vendor: ['Semua vendor di satu tempat: kontak, perannya di acara Anda, status deal, dan catatan kebutuhan tiap vendor.',
      'Satu vendor yang lupa dikabari bisa mengganggu seluruh acara. Di sini terlihat siapa yang sudah deal dan siapa yang masih harus dihubungi.'],
    anggaran: ['Rencana biaya per pos, siapa yang menanggung, dan totalnya dihitung otomatis.',
      'Biaya pernikahan biasanya membengkak dari pos-pos kecil yang tidak tercatat. Dengan anggaran yang rapi, Anda tahu batasnya sebelum uang keluar.'],
    seserahan: ['Daftar seserahan dan mahar lengkap dengan perkiraan harga dan status belinya. Totalnya otomatis masuk ke anggaran.',
      'Seserahan dibeli sedikit demi sedikit dan mudah terlewat. Daftar ini memastikan tidak ada yang tertinggal saat hari lamaran atau akad.'],
    denah: ['Gambar denah venue: pelaminan, meja tamu, katering, panggung, dan jalur masuk. Bisa disimpan sebagai PDF.',
      'Denah yang jelas membuat dekorasi, katering, dan penerima tamu menata ruangan sesuai bayangan Anda, bukan menebak-nebak di lokasi.'],
    legality: ['Daftar berkas nikah yang harus disiapkan, dengan tanda mana yang sudah beres dan mana yang belum.',
      'Berkas yang kurang bisa menunda pencatatan nikah. Dengan daftar ini Anda mencicilnya jauh hari. Syarat tiap daerah bisa berbeda, jadi tetap cocokkan dengan kantor setempat.'],
    isian: ['Data lengkap kedua mempelai dan keluarga, daftar petugas acara, serta urutan saudara.',
      'Data inilah yang dipakai untuk undangan, susunan acara, dan pembagian tugas keluarga. Sekali isi dengan benar, tidak perlu ditanya berulang-ulang.'],
    daftar: ['Daftar siapa saja yang dirias beserta jadwalnya, dan daftar lagu untuk tiap bagian acara.',
      'Rias yang antre tanpa jadwal membuat acara terlambat, dan lagu yang salah bisa merusak momen. Dua daftar ini mencegah keduanya.'],
    kit: ['Daftar barang yang wajib dibawa pengantin pria dan wanita pada hari-H. Sudah terisi contoh, tinggal disesuaikan.',
      'Peniti, obat, baju ganti, sampai cincin: barang kecil seperti ini yang paling sering tertinggal dan paling merepotkan saat hari-H.']
  };
  const v9Raw = k => Number((V8.settings.prices || {})[k] ?? V8_DEFAULT.prices[k]) || 0;

  // ---------- Penanda "sedang di tab terkunci" ----------
  let v9Forcing = false;
  const v9LockedNow = () => v9Forcing || (v8Personal() && !!route && route.top === 'acara' && !!route.id && !!route.tab && !v8Open(route.id, route.tab));

  // Selama tab terkunci tampil (buram), tampilan aslinya tidak boleh menyimpan apa pun,
  // termasuk mengisi contoh bawaan. Database juga menolaknya; ini mencegah pesan galat dan penanda "sudah diisi" yang keliru.
  const V9_GATED = ['rundown_items', 'event_vendors', 'budget_items', 'guests', 'gift_items', 'event_choices', 'legal_items', 'event_lists'];
  const v9Blocked = () => {
    const res = Promise.resolve({ data: null, error: { message: 'Fitur ini masih terkunci.' } });
    const p = new Proxy(function () {}, {
      get: (_, k) => (k === 'then' || k === 'catch' || k === 'finally') ? res[k].bind(res) : () => p
    });
    return p;
  };
  function v9Guard() {
    if (typeof sb === 'undefined' || !sb || sb.__v9) return;
    sb.__v9 = true;
    const baseFrom = sb.from.bind(sb);
    sb.from = function (t) {
      const q = baseFrom(t);
      if (!v9LockedNow()) return q;
      if (V9_GATED.includes(t)) {
        for (const m of ['insert', 'update', 'upsert', 'delete']) q[m] = v9Blocked;
      } else if (t === 'events') {
        const up = q.update.bind(q);
        q.update = function (patch) { return patch && typeof patch === 'object' && 'seeded' in patch ? v9Blocked() : up.apply(null, arguments); };
      }
      return q;
    };
  }
  v9Guard();
  const baseFail9 = fail, baseToast9 = toast;
  fail = function () { if (v9LockedNow()) return false; return baseFail9.apply(this, arguments); };
  toast = function () { if (v9LockedNow()) return; return baseToast9.apply(this, arguments); };
  const baseLoadAll9 = loadAll;
  loadAll = async function () { v9Guard(); return baseLoadAll9.apply(this, arguments); };

  // ---------- Popup kunci di atas tampilan fitur yang diburamkan ----------
  function v9Pop(ev, k) {
    const name = V8_TABS[k] || k, why = V9_WHY[k] || ['', ''];
    const item = v9Raw('personal_item'), all = v9Raw('personal_all');
    const locked = Object.keys(V8_TABS).filter(x => !v8Open(ev.id, x));
    const total = locked.length * item, save = total - all;
    const pct = (item / 50000000 * 100).toLocaleString('id-ID', { maximumFractionDigits: 3 });
    const who = ev.couple_name + '. Akun: ' + user.email;
    return el('div', { class: 'v9pop' }, el('div', { class: 'v9card', role: 'dialog', 'aria-label': name + ' masih terkunci' },
      el('h3', {}, v9LockIcon(), name + ' masih terkunci'),
      el('p', { class: 'lead' }, 'Tampilan di belakang ini adalah fitur aslinya. Begitu dibuka, Anda langsung bisa mengisinya.'),
      el('div', { class: 'grid2' },
        el('div', { class: 'v9opt' },
          el('small', {}, 'Buka fitur ini saja'),
          el('h4', {}, money(item)),
          why[0] && el('p', {}, why[0]),
          why[1] && el('p', {}, why[1]),
          el('p', { class: 'soft' }, 'Pernikahan Anda hanya sekali. ' + money(item) + ' kira-kira seharga segelas es kopi, hanya sekitar ' + pct + '% dari pernikahan berbiaya Rp 50 juta. Sayang bila kelancaran hari-H dipertaruhkan demi selisih sekecil itu.'),
          v8WaBtn('Buka ' + name + ' lewat WhatsApp', 'Halo Melda, saya ingin membuka fitur ' + name + ' (' + money(item) + ') untuk acara ' + who, '')),
        el('div', { class: 'v9opt best' },
          el('small', {}, 'Paling hemat · buka semua fitur'),
          el('h4', {}, money(all)),
          locked.length > 1 && save > 0
            ? el('p', {}, 'Masih ada ' + locked.length + ' fitur yang terkunci. Dibuka satu per satu totalnya ' + money(total) + '. Dengan paket ini semuanya langsung terbuka seharga ' + money(all) + ': Anda hemat ' + money(save) + '.')
            : el('p', {}, 'Sekali bayar, semua fitur terbuka untuk acara Anda.'),
          el('p', {}, 'Persiapan pernikahan saling terkait: rundown butuh vendor, vendor butuh anggaran, anggaran butuh daftar seserahan. Dengan semua fitur terbuka, Anda tidak perlu berhenti di tengah jalan hanya untuk membuka fitur berikutnya.'),
          el('p', { class: 'soft' }, 'Yang ikut terbuka: ' + locked.map(x => V8_TABS[x]).join(', ') + '.'),
          v8WaBtn('Buka semua lewat WhatsApp', 'Halo Melda, saya ingin membuka SEMUA fitur (' + money(all) + ') untuk acara ' + who, ''))),
      note('Caranya: klik salah satu tombol, transfer sesuai petunjuk di WhatsApp, lalu kirim bukti transfer. Fitur dibuka tim Melda setelah pembayaran dicek; muat ulang halaman ini sesudahnya. Sekali bayar, tanpa biaya bulanan, dan data yang sudah Anda isi tidak pernah dihapus.', 'margin-top:.8rem')));
  }
  function v9Clear(box) {
    box.classList.remove('v9blur');
    box.inert = false;
    box.style.minHeight = '';
    $('#view').classList.remove('v9lock');
    for (const p of document.querySelectorAll('#view .v9pop')) p.remove();
  }
  function v9LockUi(ev, box, k) {
    box.classList.add('v9blur');
    box.inert = true;
    $('#view').classList.add('v9lock');
    const pop = v9Pop(ev, k);
    const place = () => {
      if (!box.isConnected || !box.classList.contains('v9blur')) return;
      for (const p of document.querySelectorAll('#view .v9pop')) p.remove();
      box.before(pop);
      box.style.minHeight = (pop.firstChild.offsetHeight + 70) + 'px';
    };
    if (box.isConnected) place(); else setTimeout(place, 0);
  }

  // Bungkus ulang tiap tab acara: terbuka = seperti biasa; terkunci = tampilan asli diburamkan + popup.
  for (const k of Object.keys(EVENT_TABS)) {
    const prev = EVENT_TABS[k];
    EVENT_TABS[k] = function (ev, box) {
      v9Clear(box);
      if (v8Open(ev.id, k)) {
        const r = prev(ev, box);
        if (k === 'ringkasan') { v9After(r, () => v9AddCountdown(ev, box)); setTimeout(() => v9AddCountdown(ev, box), 700); }
        return r;
      }
      // Buka kunci sesaat hanya supaya tampilan aslinya tergambar; penyimpanan tetap ditahan (lihat v9Guard).
      const pass = { event_id: ev.id, feature: 'all' };
      let r;
      V8.unlocks.push(pass); v9Forcing = true;
      try { r = prev(ev, box); } catch (e) { /* tampilan asli gagal digambar; popup tetap muncul */ }
      finally { v9Forcing = false; V8.unlocks.splice(V8.unlocks.indexOf(pass), 1); }
      v9LockUi(ev, box, k);
      return r;
    };
  }

  // Tab Ringkasan acara (dipakai WO dan perorangan): hitung mundur di paling atas.
  if (typeof tabOverview === 'function') {
    const baseOverview9 = tabOverview;
    tabOverview = function (ev, box) {
      const r = baseOverview9.apply(this, arguments);
      v9After(r, () => v9AddCountdown(ev, box));
      setTimeout(() => v9AddCountdown(ev, box), 700);
      return r;
    };
  }

  // ---------- Menu samping: gembok abu-abu, dan tanpa "Pilihan klien" untuk perorangan ----------
  const baseRender9 = render;
  render = function () {
    const personal = v8Personal();
    if (personal && route && route.top === 'acara' && route.tab === 'pilihan') route.tab = null;
    baseRender9();
    for (const b of [...document.querySelectorAll('#side button')]) {
      const node = b.childNodes[0];
      if (!node || node.nodeType !== 3) continue;
      const text = node.textContent;
      if (personal && /^Pilihan klien/.test(text.trim())) { b.remove(); continue; }
      if (text.includes(V9_LOCK)) { node.textContent = text.replace(V9_LOCK, '').trim(); node.after(v9LockIcon()); }
    }
  };

  // Gambar ulang sekali supaya perubahan versi 9 langsung tampil.
  if (org && $('#view').childElementCount) loadAll();
}
