// Melda Hub — versi 13. Dimuat lewat muat.js, setelah v12.js. Butuh schema_v13_aruskas.sql dan schema_v14_finance_pro.sql.
// Isi: Fondasi Double-Entry (Master 124 Akun CoA), Kas & Bank, Quick Actions, Daftar Nominatif Entertainment,
// Jurnal Umum (dengan VOID/Reversal), dan Laporan Arus Kas (Metode Langsung & Tidak Langsung, SAK EP / PSAK 118).
// Khusus akun Wedding Organizer (tidak ditampilkan untuk akun perorangan).

if (!PUBLIC) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: `
.v13tabs{display:flex;gap:.35rem;flex-wrap:wrap;margin-bottom:.9rem;border-bottom:1px solid var(--line);padding-bottom:.55rem}
.v13tabs button{background:none;border:1.5px solid transparent;border-radius:999px;padding:.38rem .9rem;font:inherit;font-size:.84rem;font-weight:600;color:var(--muted);cursor:pointer;transition:.15s}
.v13tabs button:hover{background:rgba(255,255,255,.38);box-shadow:var(--neu-up);color:var(--navy)}
.v13tabs button[aria-current=page]{background:var(--navy-glass);color:#fff;box-shadow:var(--hl-dark),var(--neu-up-dark)}
.v13quick{display:flex;gap:.4rem;flex-wrap:wrap;margin:.6rem 0 .9rem}
.v13recon{padding:.65rem .9rem;border-radius:14px;font-size:.86rem;font-weight:600;margin-bottom:.8rem;display:flex;align-items:center;justify-content:space-between;gap:.8rem;flex-wrap:wrap}
.v13recon.ok{background:var(--tint-green);color:#1f5a38;border:1px solid rgba(47,107,74,.3)}
.v13recon.bad{background:var(--tint-red);color:var(--red);border:1px solid rgba(163,57,47,.3)}
.v13sec{font-weight:700;background:var(--mist);color:var(--navy)}
.v13sub{font-weight:700;background:rgba(255,255,255,.2)}
.v13tot{font-weight:700;background:var(--navy);color:#fff}
.v13tot td{border-top:0}
.v13lines{width:100%;border-collapse:collapse;margin:.4rem 0;font-size:.82rem}
.v13lines th,.v13lines td{padding:.3rem .4rem;border-bottom:1px solid var(--line);text-align:left}
.v13lines input,.v13lines select{margin:0;padding:.32rem .45rem;font-size:.82rem}
.v13bal{font-size:.82rem;font-weight:700;margin:.4rem 0;padding:.4rem .6rem;border-radius:8px;background:var(--mist)}
.v13bal.ok{background:var(--tint-green);color:#1f5a38}
.v13bal.bad{background:var(--tint-red);color:var(--red)}
.v13amt-in{color:var(--green,#2f6b4a);font-weight:700}
.v13amt-out{color:var(--red);font-weight:700}
.v13badge-void{background:transparent;border:1px solid var(--red);color:var(--red)}
.v13badge-post{background:var(--tint-green);color:#1f5a38}
.v13seg{display:inline-flex;border:1px solid var(--glass-line);border-radius:999px;overflow:hidden;background:rgba(255,255,255,.2);padding:3px;gap:2px;box-shadow:var(--neu-in)}
.v13seg button{border:0;border-radius:999px;background:none;padding:.32rem .8rem;font:inherit;font-size:.8rem;font-weight:600;color:var(--muted);cursor:pointer}
.v13seg button[aria-pressed=true]{background:var(--navy-glass);color:#fff;box-shadow:var(--hl-dark),2px 2px 6px rgba(11,23,41,.4)}
.v13bar{height:10px;border-radius:999px;background:rgba(18,35,63,.1);box-shadow:inset 1px 1px 3px rgba(18,35,63,.28),inset -1px -1px 2px rgba(255,255,255,.7);overflow:hidden;margin:.45rem 0}
.v13bar i{display:block;height:100%;background:var(--green,#2f6b4a);border-radius:999px;transition:width .25s}
.v13bar.neg i{background:var(--red)}
.v13proj-head{display:flex;align-items:center;justify-content:space-between;gap:.8rem;flex-wrap:wrap;margin-bottom:.7rem}
.v13proj-head h2{font-size:1.6rem}
` }));

  const V13 = {
    tab: 'proyek',          // 'proyek' | 'lama' | 'pro' (Enterprise Mode, dibuka per WO oleh admin Melda)
    proSub: 'kas',          // 'kas' | 'aruskas' | 'jurnal'
    proOpen: false,         // Enterprise Mode terbuka untuk WO ini?
    proFor: null,           // pengguna|WO yang sudah dicek
    cfMode: 'direct',       // 'direct' | 'indirect'
    cfStd: 'sak_ep',        // 'sak_ep' | 'psak_118'
    jrnSub: 'jurnal',       // 'jurnal' | 'coa' | 'nominatif'
    projId: null,           // event UUID when viewing project detail
    projSub: 'ringkasan',   // 'ringkasan' | 'klien' | 'vendor' | 'lr'
    start: '',
    end: '',
    coaQ: '',
    coaClass: '',
    accounts: [],
    entries: [],
    nominative: [],
    report: null,
    ready: false,
    loadedFor: null,
    err: ''
  };

  const CF_CLASS_LABEL = {
    CASH_BANK: 'Kas & Setara Kas',
    OPERATING: 'Operasi',
    INVESTING: 'Investasi',
    FINANCING: 'Pendanaan',
    NON_CASH: 'Non-Kas'
  };
  const VENDOR_CAT_OPTS = [
    ['5110', 'Venue & Gedung (5110)'],
    ['5120', 'Dekorasi & Lighting (5120)'],
    ['5130', 'Katering & F&B (5130)'],
    ['5140', 'Foto & Videografi (5140)'],
    ['5150', 'MUA & Attire / Busana (5150)'],
    ['5160', 'Entertainment / Band / MC (5160)'],
    ['5170', 'Sound System & Multimedia (5170)'],
    ['5180', 'Vendor Produksi Lainnya (5180)']
  ];
  const SPJ_CAT_OPTS = [
    ['5220', 'Konsumsi Kru Hari H (5220)'],
    ['5225', 'Transport / GoCar / Tol Hari H (5225)'],
    ['5230', 'Perlengkapan Kecil Event (5230)']
  ];
  const OFFICE_EXP_OPTS = [
    ['6310', 'Sewa Kantor (6310)'],
    ['6315', 'IPL / Keamanan Kantor (6315)'],
    ['6320', 'Listrik PLN (6320)'],
    ['6322', 'Air PDAM (6322)'],
    ['6325', 'WiFi / Internet (6325)'],
    ['6330', 'Software / SaaS / Langganan (6330)'],
    ['6332', 'Website / Domain / Hosting (6332)'],
    ['6340', 'ATK & Perlengkapan Kantor (6340)'],
    ['6345', 'Pantry / Galon / Kopi (6345)'],
    ['6350', 'Kurir / GoSend (6350)'],
    ['6355', 'Perawatan AC / Gedung (6355)'],
    ['6360', 'Servis Laptop / HT (6360)'],
    ['6365', 'Asuransi (6365)'],
    ['6370', 'Legalitas / Notaris (6370)'],
    ['6520', 'Materai & Perizinan (6520)'],
    ['6210', 'Iklan / Ads / Promosi (6210)'],
    ['6220', 'Pameran / Wedding Expo (6220)'],
    ['6240', 'Hadiah / Hampers Relasi (6240)']
  ];
  const TRANSPORT_OPTS = [
    ['6410', 'Sewa Mobil Kantor (6410)'],
    ['6420', 'GoCar / Grab / Taksi (6420)'],
    ['6430', 'BBM / Tol / Parkir (6430)'],
    ['6435', 'Servis Kendaraan (6435)'],
    ['6440', 'Perjalanan Dinas (6440)']
  ];

  const isWo13 = () => !!org && org.kind !== 'personal';
  const curMonthRange = () => {
    const t = todayStr(), ym = t.slice(0, 7);
    const [y, m] = ym.split('-').map(Number);
    const last = new Date(y, m, 0).getDate();
    return [ym + '-01', ym + '-' + String(last).padStart(2, '0')];
  };
  const initRange = () => {
    if (!V13.start || !V13.end) [V13.start, V13.end] = curMonthRange();
  };
  const accName13 = code => {
    const a = V13.accounts.find(x => x.code === code);
    return a ? a.name : code;
  };
  const isCash13 = code => {
    const a = V13.accounts.find(x => x.code === code);
    return !!a && a.system_tag === 'cash_bank';
  };
  const cashOpts13 = () => V13.accounts
    .filter(a => a.system_tag === 'cash_bank' && !a.is_header)
    .map(a => [a.code, a.code + ' — ' + a.name]);
  const eventOpts13 = () => [['', '— Pilih acara —'], ...(db.events || []).map(e => [e.id, e.couple_name + (e.event_date ? ' (' + shortDate(e.event_date) + ')' : '')])];
  const detailAccOpts13 = () => V13.accounts.filter(a => !a.is_header).map(a => [a.code, a.code + ' · ' + a.name]);
  const csv13 = (name, header, rows) => {
    const cell = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const text = '\ufeff' + [header, ...rows].map(r => r.map(cell).join(',')).join('\r\n');
    const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/csv' })), download: name });
    document.body.append(a); a.click(); a.remove();
  };

  async function load13(force = false) {
    if (!isWo13() || !can('finance', false)) return false;
    initRange();
    if (!force && V13.ready && V13.loadedFor === org.id + '|' + V13.start + '|' + V13.end + '|' + V13.cfStd) return true;
    V13.err = '';
    const [aRes, eRes, nRes, rRes] = await Promise.all([
      V13.accounts.length ? Promise.resolve({ data: V13.accounts }) : sb.from('accounts').select('*').order('code'),
      sb.from('journal_entries').select('*, journal_lines(*)').eq('org_id', org.id).order('entry_date', { ascending: false }).order('created_at', { ascending: false }).limit(1000),
      sb.from('entertainment_nominative').select('*').eq('org_id', org.id).order('event_date', { ascending: false }).limit(200),
      sb.rpc('cash_flow_report', { p_org: org.id, p_start_date: V13.start, p_end_date: V13.end, p_standard: V13.cfStd })
    ]);
    for (const r of [aRes, eRes, nRes, rRes]) {
      if (r.error) {
        V13.err = r.error.message;
        V13.ready = false;
        return false;
      }
    }
    V13.accounts = aRes.data || [];
    V13.entries = eRes.data || [];
    V13.nominative = nRes.data || [];
    V13.report = rRes.data || null;
    V13.loadedFor = org.id + '|' + V13.start + '|' + V13.end + '|' + V13.cfStd;
    V13.ready = true;
    return true;
  }

  async function post13(payload) {
    const r = await sb.rpc('post_journal_entry', {
      p_org: org.id,
      p_entry_date: payload.entry_date,
      p_action_type: payload.action_type,
      p_description: payload.description,
      p_lines: payload.lines,
      p_attachment_url: payload.attachment_url || null,
      p_nominative: payload.nominative || null
    });
    if (r.error) return r.error;
    toast('Jurnal tersimpan: ' + r.data.ref_no);
    await load13(true);
    render();
    return null;
  }

  async function void13(entry) {
    const reason = prompt('Batalkan (VOID) jurnal ' + entry.ref_no + '?\n\nData tidak dihapus — sistem membuat jurnal pembalik otomatis agar jejak audit tetap utuh.\n\nAlasan pembatalan (opsional):');
    if (reason === null) return;
    const r = await sb.rpc('void_journal_entry', { p_entry_id: entry.id, p_reason: reason });
    if (r.error) return fail(r.error);
    toast('Jurnal ' + entry.ref_no + ' di-VOID. Pembalik: ' + r.data.reversal_ref);
    await load13(true);
    render();
  }

  // ---------- Modal Quick Actions ----------
  function openSimpleCashAction(cfg) {
    const cashOpts = cashOpts13();
    const fields = [
      { k: 'entry_date', label: 'Tanggal transaksi', type: 'date', required: true },
      { k: 'cash_account', label: cfg.cashLabel || 'Akun Kas / Bank', type: 'select', options: cashOpts, required: true },
      cfg.needEvent && { k: 'event_id', label: 'Proyek / Acara', type: 'select', options: eventOpts13(), required: !!cfg.requireEvent },
      cfg.extraSelect,
      cfg.extraCheck,
      { k: 'amount', label: 'Nominal (Rp)', type: 'number', required: true, placeholder: '1000000' },
      { k: 'description', label: 'Keterangan', type: 'text', required: true, placeholder: cfg.descHint || '' }
    ].filter(Boolean);
    openForm({
      title: cfg.title,
      values: { entry_date: todayStr(), cash_account: cfg.defaultCash || '1120', ...(cfg.defaults || {}) },
      fields,
      onSave: async out => {
        if (!(out.amount > 0)) return { message: 'Nominal harus lebih dari 0.' };
        const built = cfg.buildLines(out);
        if (built.error) return { message: built.error };
        return post13({
          entry_date: out.entry_date,
          action_type: cfg.actionType,
          description: out.description,
          lines: built.lines
        });
      }
    });
  }

  function openDpKlien(evId) {
    openSimpleCashAction({
      title: '+ Terima DP / Cicilan Termin Klien',
      cashLabel: 'Masuk ke Kas / Bank',
      needEvent: true, requireEvent: true,
      defaults: { event_id: evId || '' },
      extraSelect: { k: 'term', label: 'Jenis pembayaran', type: 'select', options: [['DP', 'DP Awal'], ['Termin 2', 'Cicilan / Termin 2'], ['Termin 3', 'Cicilan / Termin 3'], ['Tambahan', 'Tambahan / Lainnya']], required: true },
      actionType: 'TERIMA_DP_KLIEN',
      descHint: 'DP 50% klien',
      buildLines: o => ({
        lines: [
          { account_code: o.cash_account, event_id: o.event_id, debit: o.amount, credit: 0, memo: (o.term || 'DP') + ' — ' + o.description },
          { account_code: '2130', event_id: o.event_id, debit: 0, credit: o.amount, memo: 'Uang Muka Pelanggan (' + (o.term || 'DP') + ')' }
        ]
      })
    });
  }

  function openPelunasanKlien(evId) {
    openSimpleCashAction({
      title: '+ Terima Pelunasan Klien',
      cashLabel: 'Masuk ke Kas / Bank',
      needEvent: true, requireEvent: true,
      defaults: { event_id: evId || '' },
      actionType: 'PELUNASAN_KLIEN',
      descHint: 'Pelunasan sisa tagihan klien',
      buildLines: o => ({
        lines: [
          { account_code: o.cash_account, event_id: o.event_id, debit: o.amount, credit: 0, memo: o.description },
          { account_code: '1130', event_id: o.event_id, debit: 0, credit: o.amount, memo: 'Pelunasan Piutang Usaha Klien' }
        ]
      })
    });
  }

  function openDanaTitipan(evId) {
    openSimpleCashAction({
      title: '+ Terima Dana Titipan Klien',
      cashLabel: 'Masuk ke Bank (disarankan 1125 Bank Titipan)',
      defaultCash: '1125',
      needEvent: true, requireEvent: true,
      defaults: { event_id: evId || '' },
      actionType: 'TERIMA_DANA_TITIPAN',
      descHint: 'Titipan bayar venue/katering atas nama klien',
      buildLines: o => ({
        lines: [
          { account_code: o.cash_account, event_id: o.event_id, debit: o.amount, credit: 0, memo: o.description },
          { account_code: '2140', event_id: o.event_id, debit: 0, credit: o.amount, memo: 'Utang Titipan Dana Klien' }
        ]
      })
    });
  }

  function openDpVendor(evId) {
    openSimpleCashAction({
      title: '+ Bayar DP Vendor',
      cashLabel: 'Keluar dari Kas / Bank',
      needEvent: true, requireEvent: true,
      defaults: { event_id: evId || '' },
      extraSelect: { k: 'vcat', label: 'Kategori vendor', type: 'select', options: VENDOR_CAT_OPTS, required: true },
      actionType: 'BAYAR_DP_VENDOR',
      descHint: 'DP dekor / katering / foto',
      buildLines: o => ({
        lines: [
          { account_code: '1150', event_id: o.event_id, debit: o.amount, credit: 0, memo: 'DP Vendor (' + o.vcat + ') — ' + o.description },
          { account_code: o.cash_account, event_id: o.event_id, debit: 0, credit: o.amount, memo: o.description }
        ]
      })
    });
  }

  function openTalangan(evId) {
    openSimpleCashAction({
      title: '+ Bayar Dana Talangan Klien',
      cashLabel: 'Keluar dari Kas / Bank (bila bukan dari dana titipan)',
      needEvent: true, requireEvent: true,
      defaults: { event_id: evId || '' },
      extraCheck: { k: 'use_trust', label: 'Pakai Dana Titipan Klien (2140) — bukan uang operasional WO', type: 'checkbox' },
      actionType: 'BAYAR_TALANGAN_KLIEN',
      descHint: 'Pembayaran atas nama klien (tanpa markup)',
      buildLines: o => ({
        lines: o.use_trust
          ? [
              { account_code: '2140', event_id: o.event_id, debit: o.amount, credit: 0, memo: 'Realisasi Dana Titipan — ' + o.description },
              { account_code: o.cash_account, event_id: o.event_id, debit: 0, credit: o.amount, memo: o.description }
            ]
          : [
              { account_code: '1140', event_id: o.event_id, debit: o.amount, credit: 0, memo: 'Piutang Reimbursement — ' + o.description },
              { account_code: o.cash_account, event_id: o.event_id, debit: 0, credit: o.amount, memo: o.description }
            ]
      })
    });
  }

  function openGantiTalangan(evId) {
    openSimpleCashAction({
      title: '+ Terima Ganti Talangan Klien',
      cashLabel: 'Masuk ke Kas / Bank',
      needEvent: true, requireEvent: true,
      defaults: { event_id: evId || '' },
      actionType: 'TERIMA_GANTI_TALANGAN',
      descHint: 'Reimbursement dari klien',
      buildLines: o => ({
        lines: [
          { account_code: o.cash_account, event_id: o.event_id, debit: o.amount, credit: 0, memo: o.description },
          { account_code: '1140', event_id: o.event_id, debit: 0, credit: o.amount, memo: 'Pelunasan Piutang Reimbursement' }
        ]
      })
    });
  }

  function openTagihanVendor(evId) {
    openForm({
      title: '+ Catat Tagihan Vendor (Belum Bayar)',
      intro: note('Akrual utang vendor: masuk HPP Proyek (5xxx) dan Utang Vendor (2110). Tidak langsung mengurangi kas sampai dilunasi.'),
      values: { entry_date: todayStr(), event_id: evId || '', vcat: '5120', pph23: 0 },
      fields: [
        { k: 'entry_date', label: 'Tanggal tagihan / invoice', type: 'date', required: true },
        { k: 'event_id', label: 'Proyek / Acara', type: 'select', options: eventOpts13(), required: true },
        { k: 'vcat', label: 'Kategori HPP vendor', type: 'select', options: VENDOR_CAT_OPTS, required: true },
        { k: 'amount', label: 'Nilai tagihan bruto (Rp)', type: 'number', required: true },
        { k: 'pph23', label: 'Potongan PPh 23 (Rp, opsional)', type: 'number', hint: 'Umumnya 2% jika vendor badan usaha.' },
        { k: 'description', label: 'Nama vendor & no. invoice', type: 'text', required: true }
      ],
      onSave: async out => {
        if (!(out.amount > 0)) return { message: 'Nominal tagihan harus lebih dari 0.' };
        const pph = Number(out.pph23) || 0;
        if (pph < 0 || pph >= out.amount) return { message: 'Potongan PPh 23 tidak valid.' };
        const lines = [
          { account_code: out.vcat, event_id: out.event_id, debit: out.amount, credit: 0, memo: out.description },
          { account_code: '2110', event_id: out.event_id, debit: 0, credit: out.amount - pph, memo: 'Utang Vendor — ' + out.description }
        ];
        if (pph > 0) lines.push({ account_code: '2165', event_id: out.event_id, debit: 0, credit: pph, memo: 'Utang PPh 23' });
        return post13({ entry_date: out.entry_date, action_type: 'TAGIHAN_VENDOR', description: out.description, lines });
      }
    });
  }

  function openLunasiVendor(evId) {
    openForm({
      title: '+ Lunasi Utang Vendor',
      values: { entry_date: todayStr(), event_id: evId || '', cash_account: '1120', pph23: 0 },
      fields: [
        { k: 'entry_date', label: 'Tanggal pembayaran', type: 'date', required: true },
        { k: 'event_id', label: 'Proyek / Acara', type: 'select', options: eventOpts13(), required: true },
        { k: 'cash_account', label: 'Keluar dari Kas / Bank', type: 'select', options: cashOpts13(), required: true },
        { k: 'amount', label: 'Total utang dilunasi (Rp)', type: 'number', required: true },
        { k: 'pph23', label: 'Potongan PPh 23 saat bayar (Rp, opsional)', type: 'number' },
        { k: 'description', label: 'Nama vendor & keterangan', type: 'text', required: true }
      ],
      onSave: async out => {
        if (!(out.amount > 0)) return { message: 'Nominal harus lebih dari 0.' };
        const pph = Number(out.pph23) || 0;
        if (pph < 0 || pph >= out.amount) return { message: 'Potongan PPh 23 tidak valid.' };
        const lines = [
          { account_code: '2110', event_id: out.event_id, debit: out.amount, credit: 0, memo: 'Pelunasan Utang Vendor' },
          { account_code: out.cash_account, event_id: out.event_id, debit: 0, credit: out.amount - pph, memo: out.description }
        ];
        if (pph > 0) lines.push({ account_code: '2165', event_id: out.event_id, debit: 0, credit: pph, memo: 'Utang PPh 23' });
        return post13({ entry_date: out.entry_date, action_type: 'LUNASI_VENDOR', description: out.description, lines });
      }
    });
  }

  function openKasLapangan(evId) {
    openSimpleCashAction({
      title: '+ Cairkan Kas Lapangan (Uang Muka Event)',
      cashLabel: 'Dari Rekening Bank',
      defaultCash: '1120',
      needEvent: true, requireEvent: true,
      defaults: { event_id: evId || '' },
      actionType: 'CAIRKAN_KAS_LAPANGAN',
      descHint: 'Uang pegangan koordinator lapangan hari H',
      buildLines: o => ({
        lines: [
          { account_code: '1115', event_id: o.event_id, debit: o.amount, credit: 0, memo: 'Kas Operasional Lapangan — ' + o.description },
          { account_code: o.cash_account, event_id: o.event_id, debit: 0, credit: o.amount, memo: 'Pencairan kas lapangan' }
        ]
      })
    });
  }

  function openSpjLapangan(evId) {
    openForm({
      title: '+ Input SPJ Kas Lapangan',
      intro: note('Pertanggungjawaban uang muka kas lapangan (1115). Jika ada sisa uang yang dikembalikan ke rekening, isi kolom "Sisa Dikembalikan".'),
      values: { entry_date: todayStr(), event_id: evId || '', spj_cat: '5220', cash_return: 0, cash_account: '1120' },
      fields: [
        { k: 'entry_date', label: 'Tanggal SPJ', type: 'date', required: true },
        { k: 'event_id', label: 'Proyek / Acara', type: 'select', options: eventOpts13(), required: true },
        { k: 'spj_cat', label: 'Kategori nota SPJ', type: 'select', options: SPJ_CAT_OPTS, required: true },
        { k: 'amount', label: 'Total biaya sesuai nota (Rp)', type: 'number', required: true },
        { k: 'cash_return', label: 'Sisa dikembalikan ke bank/kas (Rp, opsional)', type: 'number' },
        { k: 'cash_account', label: 'Rekening/kas penerima sisa', type: 'select', options: cashOpts13() },
        { k: 'description', label: 'Rincian nota / nama koordinator', type: 'text', required: true }
      ],
      onSave: async out => {
        const exp = Number(out.amount) || 0, ret = Number(out.cash_return) || 0;
        if (exp <= 0 && ret <= 0) return { message: 'Isi biaya nota atau sisa dikembalikan.' };
        const lines = [];
        if (exp > 0) lines.push({ account_code: out.spj_cat, event_id: out.event_id, debit: exp, credit: 0, memo: 'SPJ — ' + out.description });
        if (ret > 0) lines.push({ account_code: out.cash_account || '1120', event_id: out.event_id, debit: ret, credit: 0, memo: 'Kembalian sisa kas lapangan' });
        lines.push({ account_code: '1115', event_id: out.event_id, debit: 0, credit: exp + ret, memo: 'Pertanggungjawaban Kas Lapangan' });
        return post13({ entry_date: out.entry_date, action_type: 'SPJ_KAS_LAPANGAN', description: out.description, lines });
      }
    });
  }

  function openHonorKru(evId) {
    openForm({
      title: '+ Bayar Honor Kru Freelance',
      values: { entry_date: todayStr(), event_id: evId || '', cash_account: '1120', pph21: 0 },
      fields: [
        { k: 'entry_date', label: 'Tanggal bayar', type: 'date', required: true },
        { k: 'event_id', label: 'Proyek / Acara', type: 'select', options: eventOpts13(), required: true },
        { k: 'cash_account', label: 'Keluar dari Kas / Bank', type: 'select', options: cashOpts13(), required: true },
        { k: 'amount', label: 'Nominal bruto honor (Rp)', type: 'number', required: true },
        { k: 'pph21', label: 'Potongan PPh 21 (Rp, opsional)', type: 'number' },
        { k: 'description', label: 'Nama kru & posisi hari H', type: 'text', required: true }
      ],
      onSave: async out => {
        if (!(out.amount > 0)) return { message: 'Nominal honor harus lebih dari 0.' };
        const pph = Number(out.pph21) || 0;
        if (pph < 0 || pph >= out.amount) return { message: 'Potongan PPh 21 tidak valid.' };
        const lines = [
          { account_code: '5210', event_id: out.event_id, debit: out.amount, credit: 0, memo: 'Honor Kru — ' + out.description },
          { account_code: out.cash_account, event_id: out.event_id, debit: 0, credit: out.amount - pph, memo: out.description }
        ];
        if (pph > 0) lines.push({ account_code: '2160', event_id: out.event_id, debit: 0, credit: pph, memo: 'Utang PPh 21' });
        return post13({ entry_date: out.entry_date, action_type: 'HONOR_KRU', description: out.description, lines });
      }
    });
  }

  function openCloseEvent(ev) {
    const sum = calcProjectSummary(ev.id);
    const defaultTotal = Number(ev.contract_value || 0) || sum.dpKlien;
    const defaultDp = sum.dpKlien;
    openForm({
      title: 'Selesaikan Acara (Close Event) · ' + ev.couple_name,
      intro: note('Mengakui Pendapatan Jasa (4110 WO / 4120 EO) dari DP yang sudah diterima (2130) + sisa piutang klien (1130), dan opsional mengakui HPP vendor (5xxx) dari DP Vendor (1150) + sisa utang vendor (2110).'),
      values: {
        entry_date: todayStr(),
        rev_acc: '4110',
        total_rev: defaultTotal,
        dp_used: defaultDp,
        hpp_acc: '5180',
        total_hpp: sum.dpVendor,
        dp_vendor_used: sum.dpVendor
      },
      fields: [
        { k: 'entry_date', label: 'Tanggal penyelesaian acara', type: 'date', required: true },
        { k: 'rev_acc', label: 'Akun Pendapatan', type: 'select', options: [['4110', 'Pendapatan Jasa WO (4110)'], ['4120', 'Pendapatan Jasa EO (4120)']], required: true },
        { k: 'total_rev', label: 'Total Nilai Kontrak / Pendapatan (Rp)', type: 'number', required: true },
        { k: 'dp_used', label: 'DP Klien diakui dari 2130 (Rp)', type: 'number', hint: 'Saldo DP saat ini: ' + money(defaultDp) },
        { k: 'hpp_acc', label: 'Akun HPP Vendor Aktual (opsional)', type: 'select', options: VENDOR_CAT_OPTS },
        { k: 'total_hpp', label: 'Total HPP Vendor Aktual (Rp, opsional)', type: 'number' },
        { k: 'dp_vendor_used', label: 'DP Vendor diakui dari 1150 (Rp)', type: 'number', hint: 'Saldo DP Vendor saat ini: ' + money(sum.dpVendor) }
      ],
      onSave: async out => {
        const rev = Number(out.total_rev) || 0, dp = Number(out.dp_used) || 0;
        if (rev <= 0) return { message: 'Total pendapatan harus lebih dari 0.' };
        if (dp < 0 || dp > rev) return { message: 'DP klien diakui tidak boleh melebihi total pendapatan.' };
        const sisaPiutang = rev - dp;
        const lines = [];
        if (dp > 0) lines.push({ account_code: '2130', event_id: ev.id, debit: dp, credit: 0, memo: 'Pengakuan DP Klien' });
        if (sisaPiutang > 0) lines.push({ account_code: '1130', event_id: ev.id, debit: sisaPiutang, credit: 0, memo: 'Sisa Piutang Klien' });
        lines.push({ account_code: out.rev_acc, event_id: ev.id, debit: 0, credit: rev, memo: 'Pendapatan Acara ' + ev.couple_name });

        const hpp = Number(out.total_hpp) || 0, dpv = Number(out.dp_vendor_used) || 0;
        if (hpp > 0) {
          if (dpv < 0 || dpv > hpp) return { message: 'DP vendor diakui tidak boleh melebihi total HPP.' };
          lines.push({ account_code: out.hpp_acc || '5180', event_id: ev.id, debit: hpp, credit: 0, memo: 'HPP Aktual ' + ev.couple_name });
          if (dpv > 0) lines.push({ account_code: '1150', event_id: ev.id, debit: 0, credit: dpv, memo: 'Pengakuan DP Vendor' });
          if (hpp - dpv > 0) lines.push({ account_code: '2110', event_id: ev.id, debit: 0, credit: hpp - dpv, memo: 'Sisa Utang Vendor' });
        }
        return post13({ entry_date: out.entry_date, action_type: 'CLOSE_EVENT', description: 'Selesai acara: ' + ev.couple_name, lines });
      }
    });
  }

  function openCancelEvent(ev) {
    const sum = calcProjectSummary(ev.id);
    openForm({
      title: 'Batalkan Event (Cancel) · ' + ev.couple_name,
      intro: note('Saldo saat ini — DP Klien (2130): ' + money(sum.dpKlien) + ', DP Vendor (1150): ' + money(sum.dpVendor) + '. Isi hanya komponen yang terjadi.'),
      values: { entry_date: todayStr(), cash_account: '1120', refund_client: 0, forfeit_client: 0, forfeit_vendor: 0 },
      fields: [
        { k: 'entry_date', label: 'Tanggal pembatalan', type: 'date', required: true },
        { k: 'cash_account', label: 'Rekening untuk refund klien', type: 'select', options: cashOpts13() },
        { k: 'refund_client', label: 'Refund DP ke klien (Rp)', type: 'number' },
        { k: 'forfeit_client', label: 'DP klien hangus → Pendapatan 4160 (Rp)', type: 'number' },
        { k: 'forfeit_vendor', label: 'DP vendor hangus → Beban 5290 (Rp)', type: 'number' },
        { k: 'description', label: 'Catatan pembatalan', type: 'text', required: true }
      ],
      onSave: async out => {
        const ref = Number(out.refund_client) || 0, fc = Number(out.forfeit_client) || 0, fv = Number(out.forfeit_vendor) || 0;
        if (ref + fc + fv <= 0) return { message: 'Isi minimal satu nominal pembatalan.' };
        const lines = [];
        if (ref > 0) {
          lines.push({ account_code: '2130', event_id: ev.id, debit: ref, credit: 0, memo: 'Refund DP klien' });
          lines.push({ account_code: out.cash_account || '1120', event_id: ev.id, debit: 0, credit: ref, memo: 'Refund DP klien' });
        }
        if (fc > 0) {
          lines.push({ account_code: '2130', event_id: ev.id, debit: fc, credit: 0, memo: 'DP klien hangus' });
          lines.push({ account_code: '4160', event_id: ev.id, debit: 0, credit: fc, memo: 'Pendapatan pembatalan' });
        }
        if (fv > 0) {
          lines.push({ account_code: '5290', event_id: ev.id, debit: fv, credit: 0, memo: 'DP vendor hangus' });
          lines.push({ account_code: '1150', event_id: ev.id, debit: 0, credit: fv, memo: 'DP vendor hangus' });
        }
        return post13({ entry_date: out.entry_date, action_type: 'CANCEL_EVENT', description: 'Batal event: ' + ev.couple_name + ' — ' + out.description, lines });
      }
    });
  }

  function openBiayaKantor() {
    openSimpleCashAction({
      title: '+ Catat Biaya Kantor Rutin',
      cashLabel: 'Sumber Dana (Kas / Bank)',
      defaultCash: '1110',
      extraSelect: { k: 'exp_code', label: 'Kategori Biaya', type: 'select', options: OFFICE_EXP_OPTS, required: true },
      actionType: 'BIAYA_KANTOR',
      descHint: 'Contoh: Listrik bulan ini',
      buildLines: o => ({
        lines: [
          { account_code: o.exp_code, debit: o.amount, credit: 0, memo: o.description },
          { account_code: o.cash_account, debit: 0, credit: o.amount, memo: o.description }
        ]
      })
    });
  }

  function openTransport() {
    openSimpleCashAction({
      title: '+ Catat Transport / GoCar',
      cashLabel: 'Sumber Dana (Kas / Bank)',
      defaultCash: '1110',
      needEvent: true, requireEvent: false,
      extraSelect: { k: 'tr_code', label: 'Jenis Transport', type: 'select', options: TRANSPORT_OPTS, required: true },
      extraCheck: { k: 'is_event', label: 'Untuk Event Hari H (masuk HPP Proyek 5225)', type: 'checkbox' },
      actionType: 'TRANSPORT',
      descHint: 'GoCar / tol / bensin',
      buildLines: o => {
        if (o.is_event && !o.event_id) return { error: 'Pilih proyek/acara karena dicentang "Untuk Event Hari H".' };
        const code = o.is_event ? '5225' : o.tr_code;
        return {
          lines: [
            { account_code: code, event_id: o.is_event ? o.event_id : null, debit: o.amount, credit: 0, memo: o.description },
            { account_code: o.cash_account, event_id: o.is_event ? o.event_id : null, debit: 0, credit: o.amount, memo: o.description }
          ]
        };
      }
    });
  }

  function openTransfer() {
    const cashOpts = cashOpts13();
    openForm({
      title: '+ Transfer Antar Kas / Bank',
      intro: note('Transfer sesama akun kas/bank (1110, 1115, 1120, 1125) otomatis dikecualikan dari Arus Kas agar tidak dobel hitung.'),
      values: { entry_date: todayStr(), from_acc: '1120', to_acc: '1110', fee: 0 },
      fields: [
        { k: 'entry_date', label: 'Tanggal transfer', type: 'date', required: true },
        { k: 'from_acc', label: 'Dari akun kas/bank', type: 'select', options: cashOpts, required: true },
        { k: 'to_acc', label: 'Ke akun kas/bank', type: 'select', options: cashOpts, required: true },
        { k: 'amount', label: 'Nominal transfer (Rp)', type: 'number', required: true },
        { k: 'fee', label: 'Biaya admin transfer (Rp, opsional)', type: 'number' },
        { k: 'description', label: 'Keterangan', type: 'text', placeholder: 'Tarik tunai / top up kas kecil' }
      ],
      onSave: async out => {
        if (out.from_acc === out.to_acc) return { message: 'Akun asal dan tujuan tidak boleh sama.' };
        if (!(out.amount > 0)) return { message: 'Nominal harus lebih dari 0.' };
        const fee = Number(out.fee) || 0;
        const lines = [
          { account_code: out.to_acc, debit: out.amount, credit: 0, memo: 'Transfer masuk' },
          { account_code: out.from_acc, debit: 0, credit: out.amount + fee, memo: 'Transfer keluar' }
        ];
        if (fee > 0) lines.push({ account_code: '7215', debit: fee, credit: 0, memo: 'Biaya admin transfer' });
        return post13({
          entry_date: out.entry_date,
          action_type: 'TRANSFER_INTERNAL',
          description: out.description || ('Transfer ' + out.from_acc + ' → ' + out.to_acc),
          lines
        });
      }
    });
  }

  function openEntertainment() {
    openForm({
      title: '+ Catat Makan / Jamuan Klien (Entertainment)',
      intro: note('Otomatis masuk akun 6230 dan menyimpan Daftar Nominatif Biaya Entertainment sesuai aturan pajak (SE-27/PJ.22/1986 & Coretax).'),
      values: { entry_date: todayStr(), cash_account: '1110', entertainment_type: 'Jamuan makan/kopi klien' },
      fields: [
        { k: 'entry_date', label: 'Tanggal jamuan', type: 'date', required: true },
        { k: 'cash_account', label: 'Sumber Dana (Kas / Bank)', type: 'select', options: cashOpts13(), required: true },
        { k: 'amount', label: 'Nominal (Rp)', type: 'number', required: true },
        { k: 'venue_name', label: 'Nama tempat / resto / kafe', type: 'text', required: true },
        { k: 'venue_address', label: 'Alamat tempat', type: 'text', required: true },
        { k: 'entertainment_type', label: 'Jenis jamuan', type: 'text', required: true },
        { k: 'relation_name', label: 'Nama relasi / klien', type: 'text', required: true },
        { k: 'relation_title', label: 'Jabatan / posisi relasi', type: 'text', required: true },
        { k: 'relation_company', label: 'Perusahaan / keluarga klien', type: 'text', required: true },
        { k: 'relation_business_type', label: 'Jenis usaha / keperluan', type: 'text', required: true },
        { k: 'purpose', label: 'Tujuan jamuan', type: 'text', required: true }
      ],
      onSave: async out => {
        if (!(out.amount > 0)) return { message: 'Nominal harus lebih dari 0.' };
        return post13({
          entry_date: out.entry_date,
          action_type: 'ENTERTAINMENT',
          description: 'Jamuan klien: ' + out.relation_name + ' di ' + out.venue_name,
          lines: [
            { account_code: '6230', debit: out.amount, credit: 0, memo: out.venue_name },
            { account_code: out.cash_account, debit: 0, credit: out.amount, memo: out.venue_name }
          ],
          nominative: {
            event_date: out.entry_date,
            venue_name: out.venue_name,
            venue_address: out.venue_address,
            entertainment_type: out.entertainment_type,
            amount: out.amount,
            relation_name: out.relation_name,
            relation_title: out.relation_title,
            relation_company: out.relation_company,
            relation_business_type: out.relation_business_type,
            purpose: out.purpose
          }
        });
      }
    });
  }

  function openModalPrive() {
    openForm({
      title: '+ Setor Modal / Prive / Pinjaman',
      values: { entry_date: todayStr(), cash_account: '1120', kind: 'modal' },
      fields: [
        { k: 'entry_date', label: 'Tanggal', type: 'date', required: true },
        { k: 'kind', label: 'Jenis transaksi pendanaan', type: 'select', options: [
          ['modal', 'Setoran Modal Pemilik (3110)'],
          ['prive', 'Prive / Tarik Pribadi Pemilik (3120)'],
          ['pinjaman_in', 'Terima Pinjaman Bank / KUR (2210)'],
          ['pinjaman_out', 'Bayar Cicilan Pokok Pinjaman (2210)']
        ], required: true },
        { k: 'cash_account', label: 'Akun Kas / Bank', type: 'select', options: cashOpts13(), required: true },
        { k: 'amount', label: 'Nominal (Rp)', type: 'number', required: true },
        { k: 'description', label: 'Keterangan', type: 'text', required: true }
      ],
      onSave: async out => {
        if (!(out.amount > 0)) return { message: 'Nominal harus lebih dari 0.' };
        let lines;
        if (out.kind === 'modal') lines = [
          { account_code: out.cash_account, debit: out.amount, credit: 0, memo: out.description },
          { account_code: '3110', debit: 0, credit: out.amount, memo: 'Setoran modal' }
        ];
        else if (out.kind === 'prive') lines = [
          { account_code: '3120', debit: out.amount, credit: 0, memo: 'Prive pemilik' },
          { account_code: out.cash_account, debit: 0, credit: out.amount, memo: out.description }
        ];
        else if (out.kind === 'pinjaman_in') lines = [
          { account_code: out.cash_account, debit: out.amount, credit: 0, memo: out.description },
          { account_code: '2210', debit: 0, credit: out.amount, memo: 'Pencairan pinjaman' }
        ];
        else lines = [
          { account_code: '2210', debit: out.amount, credit: 0, memo: 'Angsuran pokok pinjaman' },
          { account_code: out.cash_account, debit: 0, credit: out.amount, memo: out.description }
        ];
        return post13({ entry_date: out.entry_date, action_type: 'PENDANAAN_' + out.kind.toUpperCase(), description: out.description, lines });
      }
    });
  }

  function openManualJournal() {
    const dlg = $('#dlg');
    const accOpts = detailAccOpts13();
    const evOpts = eventOpts13();
    const rows = [
      { account_code: '1120', event_id: '', debit: '', credit: '', memo: '' },
      { account_code: '2130', event_id: '', debit: '', credit: '', memo: '' }
    ];
    const dateInp = el('input', { type: 'date', required: true }); dateInp.value = todayStr();
    const descInp = el('input', { type: 'text', required: true, placeholder: 'Deskripsi transaksi jurnal…' });
    const tbody = el('tbody');
    const balBox = el('div', { class: 'v13bal' });
    const msg = el('div', { class: 'msg err', hidden: true });
    const calcBal = () => {
      let d = 0, c = 0;
      rows.forEach(r => { d += Number(r.debit) || 0; c += Number(r.credit) || 0; });
      const ok = d > 0 && d === c;
      balBox.className = 'v13bal ' + (ok ? 'ok' : 'bad');
      balBox.textContent = 'Total Debit: ' + money(d) + '  |  Total Kredit: ' + money(c) + (ok ? '  ✓ Seimbang' : '  ✗ Belum seimbang (selisih ' + money(Math.abs(d - c)) + ')');
      return { d, c, ok };
    };
    const drawRows = () => {
      tbody.replaceChildren(...rows.map((r, i) => {
        const aSel = el('select', {}, accOpts.map(([v, t]) => el('option', { value: v }, t))); aSel.value = r.account_code;
        aSel.onchange = () => { r.account_code = aSel.value; };
        const eSel = el('select', {}, evOpts.map(([v, t]) => el('option', { value: v }, t))); eSel.value = r.event_id;
        eSel.onchange = () => { r.event_id = eSel.value; };
        const dInp = el('input', { type: 'number', min: 0, placeholder: '0' }); dInp.value = r.debit;
        dInp.oninput = () => { r.debit = dInp.value; if (Number(dInp.value) > 0) { r.credit = ''; cInp.value = ''; } calcBal(); };
        const cInp = el('input', { type: 'number', min: 0, placeholder: '0' }); cInp.value = r.credit;
        cInp.oninput = () => { r.credit = cInp.value; if (Number(cInp.value) > 0) { r.debit = ''; dInp.value = ''; } calcBal(); };
        const rm = el('button', { type: 'button', class: 'link red', onclick: () => { if (rows.length > 2) { rows.splice(i, 1); drawRows(); } } }, 'Hapus');
        return el('tr', {}, el('td', {}, aSel), el('td', {}, eSel), el('td', {}, dInp), el('td', {}, cInp), el('td', {}, rm));
      }));
      calcBal();
    };
    const save = el('button', { class: 'btn', type: 'submit' }, 'Simpan Jurnal');
    const form = el('form', { onsubmit: async e => {
      e.preventDefault();
      const { ok } = calcBal();
      if (!ok) { msg.hidden = false; msg.textContent = 'Total Debit dan Kredit harus sama dan lebih dari 0.'; return; }
      const lines = rows.map(r => ({
        account_code: r.account_code,
        event_id: r.event_id || null,
        debit: Number(r.debit) || 0,
        credit: Number(r.credit) || 0,
        memo: descInp.value.trim()
      })).filter(l => l.debit > 0 || l.credit > 0);
      save.disabled = true;
      const err = await post13({ entry_date: dateInp.value, action_type: 'MANUAL', description: descInp.value.trim(), lines });
      save.disabled = false;
      if (err) { msg.hidden = false; msg.textContent = err.message || String(err); return; }
      dlg.close();
    } },
      el('h3', {}, '+ Jurnal Manual (Double-Entry)'),
      el('div', { class: 'cols2' }, el('label', {}, 'Tanggal', dateInp), el('label', {}, 'Deskripsi', descInp)),
      el('table', { class: 'v13lines' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Akun (CoA)'), el('th', {}, 'Proyek/Acara'), el('th', {}, 'Debit (Rp)'), el('th', {}, 'Kredit (Rp)'), el('th', {}, ''))),
        tbody),
      btn('+ Tambah baris', () => { rows.push({ account_code: '6310', event_id: '', debit: '', credit: '', memo: '' }); drawRows(); }, 'ghost small'),
      balBox, msg,
      el('div', { class: 'row' }, btn('Batal', () => dlg.close(), 'ghost'), save));
    dlg.replaceChildren(form);
    drawRows();
    if (!dlg.open) dlg.showModal();
  }

  function showEntryDetail(e) {
    const dlg = $('#dlg');
    const lines = e.journal_lines || [];
    dlg.replaceChildren(
      el('h3', {}, e.ref_no + ' · ' + e.status),
      el('p', { class: 'note', style: 'margin-top:.3rem' }, shortDate(e.entry_date) + ' · ' + e.action_type + ' — ' + e.description),
      table([
        { label: 'Akun', cell: l => l.account_code + ' · ' + accName13(l.account_code) },
        { label: 'Proyek', cell: l => l.project_code || '—' },
        { label: 'Debit', num: true, cell: l => Number(l.debit) > 0 ? money(l.debit) : '—' },
        { label: 'Kredit', num: true, cell: l => Number(l.credit) > 0 ? money(l.credit) : '—' }
      ], lines),
      el('div', { class: 'row' },
        e.status === 'POSTED' && !e.reversal_of_id && can('finance', true) && btn('VOID / Balik Jurnal', () => { dlg.close(); void13(e); }, 'danger small'),
        btn('Tutup', () => dlg.close(), 'ghost')));
    if (!dlg.open) dlg.showModal();
  }

  // ---------- Kalkulasi Ringkasan Proyek / Event ----------
  function calcProjectSummary(evId) {
    const res = { dpKlien: 0, piutang: 0, titipan: 0, talangan: 0, dpVendor: 0, utangVendor: 0, kasLapangan: 0, pendapatan: 0, hpp: 0 };
    const entries = [];
    for (const e of V13.entries) {
      const lines = (e.journal_lines || []).filter(l => l.event_id === evId);
      if (!lines.length) continue;
      entries.push(e);
      for (const l of lines) {
        const d = Number(l.debit || 0), c = Number(l.credit || 0), code = l.account_code;
        if (code === '2130') res.dpKlien += (c - d);
        else if (code === '1130') res.piutang += (d - c);
        else if (code === '2140') res.titipan += (c - d);
        else if (code === '1140') res.talangan += (d - c);
        else if (code === '1150') res.dpVendor += (d - c);
        else if (code === '2110') res.utangVendor += (c - d);
        else if (code === '1115') res.kasLapangan += (d - c);
        else if (code.startsWith('4')) res.pendapatan += (c - d);
        else if (code.startsWith('5')) res.hpp += (d - c);
      }
    }
    res.labaKotor = res.pendapatan - res.hpp;
    res.entries = entries;
    return res;
  }

  // ---------- Views ----------
  function tabsBar() {
    const items = [
      ['proyek', 'Proyek / Event'],
      ['lama', 'Transaksi'],
      ['pro', 'Enterprise Mode']
    ];
    return el('div', { class: 'v13tabs', role: 'tablist' }, items.map(([k, label]) => {
      const locked = k === 'pro' && !V13.proOpen;
      return el('button', {
        type: 'button', title: locked ? 'Terkunci. Klik untuk info selengkapnya' : null,
        'aria-current': V13.tab === k ? 'page' : null,
        onclick: () => { if (locked) return openEnterprise13(); V13.tab = k; if (k === 'proyek') V13.projId = null; render(); }
      }, (locked ? '🔒 ' : '') + label);
    }));
  }

  // Tab terkunci diklik: cek ulang dulu (mungkin baru dibuka admin), lalu tampilkan popup kontak bila masih terkunci.
  async function openEnterprise13() {
    const key = proKey13();
    await checkPro13();
    if (!user || !org || proKey13() !== key || route.top !== 'db' || route.sub !== 'finance') return;
    if (V13.proOpen) { V13.tab = 'pro'; render(); return; }
    openPanel('🔒 Enterprise Mode',
      el('p', {}, 'Hubungi layanan Melda Solutions untuk selengkapnya.'),
      note('Enterprise Mode berisi Kas & Bank, Laporan Arus Kas, serta Jurnal & CoA.', 'margin:.5rem 0 1rem'),
      v8WaBtn('Hubungi via WhatsApp', 'Halo Melda Solutions, saya ingin info selengkapnya tentang Enterprise Mode di Melda Hub untuk akun ' + org.name + '.', ''));
  }

  // Sub-menu di dalam Enterprise Mode
  function proBar() {
    return el('div', { class: 'toolbar' }, el('div', { class: 'v13seg' },
      [['kas', 'Kas & Bank'], ['aruskas', 'Laporan Arus Kas'], ['jurnal', 'Jurnal & CoA']].map(([k, label]) =>
        el('button', { type: 'button', 'aria-pressed': V13.proSub === k ? 'true' : 'false', onclick: () => { V13.proSub = k; render(); } }, label))));
  }

  // Enterprise Mode dibuka per WO dari meldasolutions.com/admin (admin Melda selalu bisa). Bila pengecekan gagal, tetap terkunci.
  const proKey13 = () => user.id + '|' + org.id;
  async function checkPro13() {
    const key = proKey13();
    let ok = false;
    try { const r = await sb.rpc('finance_pro_open', { p_org: org.id }); ok = !r.error && r.data === true; } catch (e) { /* tetap terkunci */ }
    if (!user || !org || proKey13() !== key) return;
    V13.proOpen = ok;
    V13.proFor = key;
  }

  function viewError() {
    return el('div', { class: 'panel' },
      el('h3', {}, 'Modul Kas & Arus Kas belum aktif'),
      el('p', { class: 'note' }, V13.err || 'Pastikan schema_v13_aruskas.sql sudah dijalankan di Supabase.'));
  }

  function viewKas() {
    const edit = can('finance', true);
    const r = V13.report;
    const cashAccs = (r && r.cash_accounts) || [];
    const totalCash = cashAccs.reduce((a, x) => a + Number(x.balance || 0), 0);
    const cashEntries = V13.entries.filter(e => (e.journal_lines || []).some(l => isCash13(l.account_code)));

    return [
      head('Kas & Bank', 'Posisi saldo kas & rekening operasional WO beserta pencatatan double-entry otomatis.',
        edit && btn('+ Jurnal Manual', openManualJournal, 'ghost')),
      el('div', { class: 'stats' },
        cashAccs.map(a => stat(money(a.balance), a.code + ' ' + a.name.replace(/\s*\(.*\)/, ''))),
        stat(money(totalCash), 'Total Kas & Setara Kas', totalCash < 0 ? 'neg' : 'pos')),
      edit && el('div', { class: 'v13quick' },
        btn('+ Terima DP / Termin', () => openDpKlien(), 'small'),
        btn('+ Pelunasan Klien', () => openPelunasanKlien(), 'small ghost'),
        btn('+ Dana Titipan', () => openDanaTitipan(), 'small ghost'),
        btn('+ Talangan Klien', () => openTalangan(), 'small ghost'),
        btn('+ Ganti Talangan', () => openGantiTalangan(), 'small ghost'),
        btn('+ Bayar DP Vendor', () => openDpVendor(), 'small ghost'),
        btn('+ Tagihan Vendor', () => openTagihanVendor(), 'small ghost'),
        btn('+ Lunasi Vendor', () => openLunasiVendor(), 'small ghost'),
        btn('+ Cairkan Kas Lapangan', () => openKasLapangan(), 'small ghost'),
        btn('+ SPJ Lapangan', () => openSpjLapangan(), 'small ghost'),
        btn('+ Honor Kru', () => openHonorKru(), 'small ghost'),
        btn('+ Biaya Kantor', openBiayaKantor, 'small ghost'),
        btn('+ Transport / GoCar', openTransport, 'small ghost'),
        btn('+ Jamuan Klien', openEntertainment, 'small ghost'),
        btn('+ Transfer Kas/Bank', openTransfer, 'small ghost'),
        btn('+ Modal / Prive / Pinjaman', openModalPrive, 'small ghost')),
      table([
        { label: 'Tanggal', cell: e => shortDate(e.entry_date) },
        { label: 'No. Ref', cell: e => el('b', {}, e.ref_no) },
        { label: 'Proyek', cell: e => [...new Set((e.journal_lines || []).map(l => l.project_code).filter(Boolean))].join(', ') || '—' },
        { label: 'Keterangan', cell: e => [e.description, el('small', {}, e.action_type)] },
        { label: 'Akun Kas', cell: e => [...new Set((e.journal_lines || []).filter(l => isCash13(l.account_code)).map(l => l.account_code))].join(', ') },
        { label: 'Masuk (+)', num: true, cell: e => {
          const v = (e.journal_lines || []).filter(l => isCash13(l.account_code)).reduce((a, l) => a + Number(l.debit || 0), 0);
          return v > 0 ? el('span', { class: 'v13amt-in' }, money(v)) : '—';
        } },
        { label: 'Keluar (−)', num: true, cell: e => {
          const v = (e.journal_lines || []).filter(l => isCash13(l.account_code)).reduce((a, l) => a + Number(l.credit || 0), 0);
          return v > 0 ? el('span', { class: 'v13amt-out' }, money(v)) : '—';
        } },
        { label: 'Status', cell: e => el('span', { class: 'badge ' + (e.status === 'VOID' ? 'v13badge-void' : 'v13badge-post') }, e.status) },
        { label: '', ops: true, cell: e => [
          link('Detail', () => showEntryDetail(e)),
          edit && e.status === 'POSTED' && !e.reversal_of_id && link('VOID', () => void13(e), 'red')
        ] }
      ], cashEntries, 'Belum ada mutasi kas & bank. Gunakan tombol cepat di atas untuk mencatat transaksi pertama.')
    ];
  }

  function viewArusKas() {
    const r = V13.report;
    const fromInp = el('input', { type: 'date', 'aria-label': 'Dari tanggal', onchange: async () => { V13.start = fromInp.value; await load13(true); render(); } });
    fromInp.value = V13.start;
    const toInp = el('input', { type: 'date', 'aria-label': 'Sampai tanggal', onchange: async () => { V13.end = toInp.value; await load13(true); render(); } });
    toInp.value = V13.end;

    const modeSeg = el('div', { class: 'v13seg' },
      el('button', { type: 'button', 'aria-pressed': V13.cfMode === 'direct' ? 'true' : 'false', onclick: () => { V13.cfMode = 'direct'; render(); } }, 'Metode Langsung'),
      el('button', { type: 'button', 'aria-pressed': V13.cfMode === 'indirect' ? 'true' : 'false', onclick: () => { V13.cfMode = 'indirect'; render(); } }, 'Metode Tidak Langsung'));

    const stdSeg = el('div', { class: 'v13seg' },
      el('button', { type: 'button', 'aria-pressed': V13.cfStd === 'sak_ep' ? 'true' : 'false', onclick: async () => { V13.cfStd = 'sak_ep'; await load13(true); render(); } }, 'SAK EP'),
      el('button', { type: 'button', 'aria-pressed': V13.cfStd === 'psak_118' ? 'true' : 'false', onclick: async () => { V13.cfStd = 'psak_118'; await load13(true); render(); } }, 'PSAK 118'));

    const exportReport = () => {
      if (!r) return;
      const out = [];
      for (const it of r.direct_items || []) out.push([CF_CLASS_LABEL[it.class] || it.class, it.line_item, it.amount]);
      out.push(['TOTAL', 'Kas Bersih Operasi (A)', r.totals.operating]);
      out.push(['TOTAL', 'Kas Bersih Investasi (B)', r.totals.investing]);
      out.push(['TOTAL', 'Kas Bersih Pendanaan (C)', r.totals.financing]);
      out.push(['REKONSILIASI', 'Kenaikan / (Penurunan) Bersih Kas (D)', r.totals.net_change]);
      out.push(['REKONSILIASI', 'Saldo Kas Awal Periode (E)', r.beginning_cash]);
      out.push(['REKONSILIASI', 'Saldo Kas Akhir Arus Kas (F)', r.ending_cash_flow]);
      out.push(['REKONSILIASI', 'Saldo Kas Neraca (1110-1125)', r.balance_sheet_cash]);
      csv13('arus-kas-' + V13.start + '-' + V13.end + '.csv', ['Kelompok', 'Pos Arus Kas', 'Nominal (Rp)'], out);
    };

    const row = (label, amt, cls = '') => el('tr', { class: cls }, el('td', {}, label), el('td', { class: 'num' }, amt == null ? '' : money(amt)));
    const directBody = () => {
      const items = (r && r.direct_items) || [];
      const grp = c => items.filter(x => x.class === c);
      const sec = (title, cls, subLabel, subVal) => [
        el('tr', { class: 'v13sec' }, el('td', { colspan: 2 }, title)),
        ...(grp(cls).length ? grp(cls).map(x => row(x.line_item, x.amount)) : [el('tr', {}, el('td', { colspan: 2, class: 'note' }, 'Belum ada mutasi pada periode ini.'))]),
        row(subLabel, subVal, 'v13sub')
      ];
      return [
        ...sec('A. ARUS KAS DARI AKTIVITAS OPERASI', 'OPERATING', 'Subtotal Kas Bersih dari Aktivitas Operasi (A)', r.totals.operating),
        ...sec('B. ARUS KAS DARI AKTIVITAS INVESTASI', 'INVESTING', 'Subtotal Kas Bersih dari Aktivitas Investasi (B)', r.totals.investing),
        ...sec('C. ARUS KAS DARI AKTIVITAS PENDANAAN', 'FINANCING', 'Subtotal Kas Bersih dari Aktivitas Pendanaan (C)', r.totals.financing),
        row('D. Kenaikan / (Penurunan) Bersih Kas & Setara Kas (A+B+C)', r.totals.net_change, 'v13sub'),
        row('E. Saldo Kas & Setara Kas Awal Periode', r.beginning_cash),
        row('F. Saldo Kas & Setara Kas Akhir Periode (D+E)', r.ending_cash_flow, 'v13tot')
      ];
    };
    const indirectBody = () => {
      const ind = r.indirect;
      return [
        el('tr', { class: 'v13sec' }, el('td', { colspan: 2 }, 'A. ARUS KAS DARI AKTIVITAS OPERASI (TIDAK LANGSUNG)')),
        row('Laba / (Rugi) Bersih Periode Berjalan', ind.net_income),
        row('Penyesuaian Beban Non-Kas: Penyusutan (6610–6630)', ind.depreciation_addback),
        ...(V13.cfStd === 'psak_118' ? [
          row('Reklasifikasi Pendapatan Bunga ke Investasi (7110)', ind.interest_income_adj),
          row('Reklasifikasi Beban Bunga ke Pendanaan (7220)', ind.interest_expense_adj)
        ] : []),
        row('Perubahan Modal Kerja (Piutang, DP Klien/Vendor, Utang Usaha)', ind.working_capital_change),
        row('Subtotal Kas Bersih dari Aktivitas Operasi (A)', ind.operating_total, 'v13sub'),
        el('tr', { class: 'v13sec' }, el('td', { colspan: 2 }, 'B. ARUS KAS DARI AKTIVITAS INVESTASI')),
        row('Subtotal Kas Bersih dari Aktivitas Investasi (B)', r.totals.investing, 'v13sub'),
        el('tr', { class: 'v13sec' }, el('td', { colspan: 2 }, 'C. ARUS KAS DARI AKTIVITAS PENDANAAN')),
        row('Subtotal Kas Bersih dari Aktivitas Pendanaan (C)', r.totals.financing, 'v13sub'),
        row('D. Kenaikan / (Penurunan) Bersih Kas & Setara Kas', r.totals.net_change, 'v13sub'),
        row('E. Saldo Kas & Setara Kas Awal Periode', r.beginning_cash),
        row('F. Saldo Kas & Setara Kas Akhir Periode (D+E)', r.ending_cash_flow, 'v13tot')
      ];
    };

    return [
      head('Laporan Arus Kas', 'Rekap arus kas otomatis dari jurnal double-entry (transfer internal antar kas/bank otomatis dikecualikan).',
        btn('Ekspor CSV', exportReport, 'ghost small')),
      el('div', { class: 'toolbar' }, fromInp, el('span', { class: 'note' }, 's/d'), toInp, modeSeg, stdSeg),
      r && el('div', { class: 'v13recon ' + (r.is_reconciled ? 'ok' : 'bad') },
        el('span', {}, r.is_reconciled
          ? '✓ Terrekonsiliasi: Saldo Kas Akhir Arus Kas (' + money(r.ending_cash_flow) + ') == Saldo Kas Neraca (' + money(r.balance_sheet_cash) + ')'
          : '⚠ Selisih rekonsiliasi: Arus Kas ' + money(r.ending_cash_flow) + ' vs Neraca ' + money(r.balance_sheet_cash)),
        el('span', { class: 'note', style: 'color:inherit' }, V13.cfStd === 'psak_118' ? 'Standar: PSAK 118 (2027)' : 'Standar: SAK EP')),
      r && el('div', { class: 'stats' },
        stat(money(r.totals.operating), 'Operasi (A)', r.totals.operating < 0 ? 'neg' : 'pos'),
        stat(money(r.totals.investing), 'Investasi (B)'),
        stat(money(r.totals.financing), 'Pendanaan (C)'),
        stat(money(r.ending_cash_flow), 'Saldo Akhir Kas (F)', r.ending_cash_flow < 0 ? 'neg' : 'pos')),
      r && el('div', { class: 'tablewrap' }, el('table', {},
        el('thead', {}, el('tr', {}, el('th', {}, 'Pos Arus Kas'), el('th', { class: 'num' }, 'Jumlah (Rp)'))),
        el('tbody', {}, V13.cfMode === 'direct' ? directBody() : indirectBody())))
    ];
  }

  function viewJurnalCoa() {
    const edit = can('finance', true);
    const subSeg = el('div', { class: 'v13seg' },
      el('button', { type: 'button', 'aria-pressed': V13.jrnSub === 'jurnal' ? 'true' : 'false', onclick: () => { V13.jrnSub = 'jurnal'; render(); } }, 'Jurnal Umum (' + V13.entries.length + ')'),
      el('button', { type: 'button', 'aria-pressed': V13.jrnSub === 'coa' ? 'true' : 'false', onclick: () => { V13.jrnSub = 'coa'; render(); } }, 'Master CoA (' + V13.accounts.length + ')'),
      el('button', { type: 'button', 'aria-pressed': V13.jrnSub === 'nominatif' ? 'true' : 'false', onclick: () => { V13.jrnSub = 'nominatif'; render(); } }, 'Daftar Nominatif (' + V13.nominative.length + ')'));

    let content;
    if (V13.jrnSub === 'jurnal') {
      content = table([
        { label: 'Tanggal', cell: e => shortDate(e.entry_date) },
        { label: 'No. Ref', cell: e => el('b', {}, e.ref_no) },
        { label: 'Aksi / Deskripsi', cell: e => [e.description, el('small', {}, e.action_type)] },
        { label: 'Total (Rp)', num: true, cell: e => money((e.journal_lines || []).reduce((a, l) => a + Number(l.debit || 0), 0)) },
        { label: 'Status', cell: e => el('span', { class: 'badge ' + (e.status === 'VOID' ? 'v13badge-void' : 'v13badge-post') }, e.status) },
        { label: '', ops: true, cell: e => [
          link('Detail', () => showEntryDetail(e)),
          edit && e.status === 'POSTED' && !e.reversal_of_id && link('VOID', () => void13(e), 'red')
        ] }
      ], V13.entries, 'Belum ada jurnal tercatat.');
    } else if (V13.jrnSub === 'coa') {
      const qInp = el('input', { type: 'search', class: 'search', placeholder: 'Cari kode atau nama akun…' }); qInp.value = V13.coaQ;
      const clsSel = el('select', {}, [['', 'Semua klasifikasi arus kas'], ...Object.entries(CF_CLASS_LABEL)].map(([v, t]) => el('option', { value: v }, t))); clsSel.value = V13.coaClass;
      const holder = el('div');
      const drawCoa = () => {
        const q = V13.coaQ.toLowerCase();
        const rows = V13.accounts.filter(a => (!V13.coaClass || a.cash_flow_class === V13.coaClass) &&
          (!q || a.code.includes(q) || a.name.toLowerCase().includes(q) || (a.category || '').toLowerCase().includes(q)));
        holder.replaceChildren(table([
          { label: 'Kode', cell: a => el(a.is_header ? 'b' : 'span', {}, a.code) },
          { label: 'Nama Akun', cell: a => [el(a.is_header ? 'b' : 'span', {}, a.name), a.description && el('small', {}, a.description)] },
          { label: 'Kategori', cell: a => a.category },
          { label: 'Saldo', cell: a => a.normal_balance },
          { label: 'Arus Kas', cell: a => CF_CLASS_LABEL[a.cash_flow_class] || '—' },
          { label: 'Pos Metode Langsung', cell: a => a.cash_flow_line_item || '—' },
          { label: 'Wajib Event', cell: a => a.require_project_code ? 'Ya' : '—' }
        ], rows, 'Tidak ada akun yang cocok.'));
      };
      qInp.oninput = () => { V13.coaQ = qInp.value; drawCoa(); };
      clsSel.onchange = () => { V13.coaClass = clsSel.value; drawCoa(); };
      drawCoa();
      content = el('div', {}, el('div', { class: 'toolbar' }, qInp, clsSel), holder);
    } else {
      content = el('div', {},
        V13.nominative.length > 0 && el('div', { class: 'toolbar' }, btn('Ekspor CSV Nominatif', () => csv13(
          'daftar-nominatif-entertainment.csv',
          ['Tanggal', 'Tempat', 'Alamat', 'Jenis Jamuan', 'Nominal', 'Nama Relasi', 'Jabatan', 'Perusahaan', 'Jenis Usaha', 'Tujuan'],
          V13.nominative.map(n => [n.event_date, n.venue_name, n.venue_address, n.entertainment_type, n.amount, n.relation_name, n.relation_title, n.relation_company, n.relation_business_type, n.purpose])
        ), 'ghost small')),
        table([
          { label: 'Tanggal', cell: n => shortDate(n.event_date) },
          { label: 'Tempat', cell: n => [el('b', {}, n.venue_name), el('small', {}, n.venue_address)] },
          { label: 'Relasi', cell: n => [n.relation_name, el('small', {}, n.relation_title + ' · ' + n.relation_company)] },
          { label: 'Jenis / Tujuan', cell: n => [n.entertainment_type, el('small', {}, n.purpose)] },
          { label: 'Nominal', num: true, cell: n => money(n.amount) }
        ], V13.nominative, 'Belum ada data Daftar Nominatif Biaya Entertainment.'));
    }

    return [
      head('Jurnal & CoA', 'Jejak audit jurnal double-entry (tanpa hapus permanen), master 124 akun CoA WO/EO, dan daftar nominatif pajak.',
        edit && btn('+ Jurnal Manual', openManualJournal),
        edit && btn('+ Jamuan Klien', openEntertainment, 'ghost')),
      el('div', { class: 'toolbar' }, subSeg),
      content
    ];
  }

  function viewProyek() {
    const edit = can('finance', true);
    const events = db.events || [];
    if (!V13.projId) {
      return [
        head('Proyek / Event', 'Ringkasan DP klien (2130), piutang (1130), DP vendor (1150), utang vendor (2110), talangan (1140), dan laba kotor per acara.'),
        table([
          { label: 'Acara', cell: ev => [el('b', {}, ev.couple_name), ev.event_date && el('small', {}, shortDate(ev.event_date))] },
          { label: 'Kontrak', num: true, cell: ev => money(ev.contract_value || 0) },
          { label: 'DP Klien (2130)', num: true, cell: ev => money(calcProjectSummary(ev.id).dpKlien) },
          { label: 'Piutang (1130)', num: true, cell: ev => money(calcProjectSummary(ev.id).piutang) },
          { label: 'DP Vendor (1150)', num: true, cell: ev => money(calcProjectSummary(ev.id).dpVendor) },
          { label: 'Utang Vendor (2110)', num: true, cell: ev => money(calcProjectSummary(ev.id).utangVendor) },
          { label: 'Laba Kotor', num: true, cell: ev => {
            const lk = calcProjectSummary(ev.id).labaKotor;
            return el('span', { class: lk < 0 ? 'v13amt-out' : lk > 0 ? 'v13amt-in' : '' }, money(lk));
          } },
          { label: '', ops: true, cell: ev => link('Buka', () => { V13.projId = ev.id; V13.projSub = 'ringkasan'; render(); }) }
        ], events, 'Belum ada acara. Tambahkan acara di menu Acara terlebih dahulu.')
      ];
    }

    const ev = events.find(x => x.id === V13.projId);
    if (!ev) { V13.projId = null; return viewProyek(); }
    const s = calcProjectSummary(ev.id);
    const kontrak = Number(ev.contract_value || 0);
    const basisRev = s.pendapatan > 0 ? s.pendapatan : kontrak;
    const marginPct = basisRev > 0 ? Math.round(((basisRev - s.hpp) / basisRev) * 100) : 0;
    const barPct = Math.max(0, Math.min(100, basisRev > 0 ? Math.round((s.hpp / basisRev) * 100) : 0));

    const subSeg = el('div', { class: 'v13seg' },
      ['ringkasan', 'klien', 'vendor', 'lr'].map(k => {
        const lbl = { ringkasan: 'Ringkasan & Jurnal', klien: 'Klien & Termin', vendor: 'Vendor & SPJ', lr: 'Laba Rugi' }[k];
        return el('button', { type: 'button', 'aria-pressed': V13.projSub === k ? 'true' : 'false', onclick: () => { V13.projSub = k; render(); } }, lbl);
      }));

    const jrnTable = rows => table([
      { label: 'Tanggal', cell: e => shortDate(e.entry_date) },
      { label: 'No. Ref', cell: e => el('b', {}, e.ref_no) },
      { label: 'Aksi / Keterangan', cell: e => [e.description, el('small', {}, e.action_type)] },
      { label: 'Total (Rp)', num: true, cell: e => money((e.journal_lines || []).reduce((a, l) => a + Number(l.debit || 0), 0)) },
      { label: 'Status', cell: e => el('span', { class: 'badge ' + (e.status === 'VOID' ? 'v13badge-void' : 'v13badge-post') }, e.status) },
      { label: '', ops: true, cell: e => [
        link('Detail', () => showEntryDetail(e)),
        edit && e.status === 'POSTED' && !e.reversal_of_id && link('VOID', () => void13(e), 'red')
      ] }
    ], rows, 'Belum ada jurnal pada bagian ini.');

    let subBody;
    if (V13.projSub === 'klien') {
      const kRows = s.entries.filter(e => ['TERIMA_DP_KLIEN', 'PELUNASAN_KLIEN', 'TERIMA_DANA_TITIPAN', 'BAYAR_TALANGAN_KLIEN', 'TERIMA_GANTI_TALANGAN', 'CLOSE_EVENT', 'CANCEL_EVENT'].includes(e.action_type));
      subBody = [
        edit && el('div', { class: 'v13quick' },
          btn('+ Terima DP / Termin', () => openDpKlien(ev.id), 'small'),
          btn('+ Pelunasan Klien', () => openPelunasanKlien(ev.id), 'small ghost'),
          btn('+ Dana Titipan', () => openDanaTitipan(ev.id), 'small ghost'),
          btn('+ Bayar Talangan', () => openTalangan(ev.id), 'small ghost'),
          btn('+ Ganti Talangan', () => openGantiTalangan(ev.id), 'small ghost')),
        jrnTable(kRows)
      ];
    } else if (V13.projSub === 'vendor') {
      const vRows = s.entries.filter(e => ['BAYAR_DP_VENDOR', 'TAGIHAN_VENDOR', 'LUNASI_VENDOR', 'CAIRKAN_KAS_LAPANGAN', 'SPJ_KAS_LAPANGAN', 'HONOR_KRU', 'TRANSPORT'].includes(e.action_type));
      subBody = [
        edit && el('div', { class: 'v13quick' },
          btn('+ Bayar DP Vendor', () => openDpVendor(ev.id), 'small'),
          btn('+ Tagihan Vendor', () => openTagihanVendor(ev.id), 'small ghost'),
          btn('+ Lunasi Vendor', () => openLunasiVendor(ev.id), 'small ghost'),
          btn('+ Cairkan Kas Lapangan', () => openKasLapangan(ev.id), 'small ghost'),
          btn('+ Input SPJ', () => openSpjLapangan(ev.id), 'small ghost'),
          btn('+ Honor Kru', () => openHonorKru(ev.id), 'small ghost')),
        jrnTable(vRows)
      ];
    } else if (V13.projSub === 'lr') {
      const agg = {};
      for (const e of s.entries) {
        for (const l of (e.journal_lines || []).filter(x => x.event_id === ev.id)) {
          if (l.account_code.startsWith('4') || l.account_code.startsWith('5')) {
            const v = l.account_code.startsWith('4') ? Number(l.credit) - Number(l.debit) : Number(l.debit) - Number(l.credit);
            agg[l.account_code] = (agg[l.account_code] || 0) + v;
          }
        }
      }
      const revRows = Object.entries(agg).filter(([c]) => c.startsWith('4')).sort();
      const hppRows = Object.entries(agg).filter(([c]) => c.startsWith('5')).sort();
      subBody = [
        el('div', { class: 'tablewrap' }, el('table', {},
          el('thead', {}, el('tr', {}, el('th', {}, 'Akun Laba Rugi Proyek'), el('th', { class: 'num' }, 'Jumlah (Rp)'))),
          el('tbody', {},
            el('tr', { class: 'v13sec' }, el('td', { colspan: 2 }, 'PENDAPATAN PROYEK (4xxx)')),
            ...(revRows.length ? revRows.map(([c, v]) => el('tr', {}, el('td', {}, c + ' · ' + accName13(c)), el('td', { class: 'num' }, money(v)))) : [el('tr', {}, el('td', { colspan: 2, class: 'note' }, 'Belum ada pendapatan diakui. Klik "Selesaikan Acara" setelah hari H.'))]),
            el('tr', { class: 'v13sub' }, el('td', {}, 'Total Pendapatan'), el('td', { class: 'num' }, money(s.pendapatan))),
            el('tr', { class: 'v13sec' }, el('td', { colspan: 2 }, 'BEBAN POKOK ACARA / HPP (5xxx)')),
            ...(hppRows.length ? hppRows.map(([c, v]) => el('tr', {}, el('td', {}, c + ' · ' + accName13(c)), el('td', { class: 'num' }, money(v)))) : [el('tr', {}, el('td', { colspan: 2, class: 'note' }, 'Belum ada HPP tercatat.'))]),
            el('tr', { class: 'v13sub' }, el('td', {}, 'Total HPP Proyek'), el('td', { class: 'num' }, money(s.hpp))),
            el('tr', { class: 'v13tot' }, el('td', {}, 'LABA / (RUGI) KOTOR PROYEK'), el('td', { class: 'num' }, money(s.labaKotor))))))
      ];
    } else {
      subBody = [
        edit && el('div', { class: 'v13quick' },
          btn('+ Terima DP / Termin', () => openDpKlien(ev.id), 'small'),
          btn('+ Bayar DP Vendor', () => openDpVendor(ev.id), 'small ghost'),
          btn('+ Kas Lapangan', () => openKasLapangan(ev.id), 'small ghost'),
          btn('+ Input SPJ', () => openSpjLapangan(ev.id), 'small ghost'),
          btn('+ Honor Kru', () => openHonorKru(ev.id), 'small ghost')),
        jrnTable(s.entries)
      ];
    }

    return [
      el('div', { class: 'v13proj-head' },
        el('div', {},
          link('← Kembali ke daftar proyek', () => { V13.projId = null; render(); }),
          el('h2', { style: 'margin-top:.2rem' }, ev.couple_name + (ev.event_date ? ' · ' + shortDate(ev.event_date) : ''))),
        edit && el('div', { class: 'actions' },
          btn('Selesaikan Acara', () => openCloseEvent(ev), 'small'),
          btn('Batalkan Event', () => openCancelEvent(ev), 'danger small'))),
      el('div', { class: 'stats' },
        stat(money(kontrak), 'Nilai Kontrak'),
        stat(money(s.dpKlien), 'DP Diterima (2130)'),
        stat(money(s.piutang), 'Piutang Klien (1130)'),
        stat(money(s.dpVendor), 'DP Vendor (1150)'),
        stat(money(s.utangVendor), 'Utang Vendor (2110)'),
        stat(money(s.talangan), 'Talangan (1140)'),
        stat(money(s.titipan), 'Titipan Klien (2140)'),
        stat(money(s.kasLapangan), 'Kas Lapangan (1115)')),
      el('div', { class: 'panel' },
        el('div', { style: 'display:flex;justify-content:space-between;gap:.5rem;flex-wrap:wrap;font-size:.86rem' },
          el('b', {}, 'Estimasi Laba Kotor Proyek'),
          el('span', {}, (s.pendapatan > 0 ? 'Pendapatan Diakui ' : 'Nilai Kontrak ') + money(basisRev) + ' vs HPP ' + money(s.hpp) + ' · Margin ' + marginPct + '%')),
        el('div', { class: 'v13bar' + (basisRev - s.hpp < 0 ? ' neg' : '') }, el('i', { style: 'width:' + barPct + '%' }))),
      el('div', { class: 'toolbar' }, subSeg),
      ...subBody.flat(4).filter(Boolean)
    ];
  }

  // ---------- Wrap PAGES.finance (khusus WO) ----------
  const baseFinance13 = PAGES.finance;
  PAGES.finance = function () {
    if (!isWo13() || !can('finance', false)) return baseFinance13.apply(this, arguments);
    if (V13.proFor !== proKey13()) {
      V13.proOpen = false;
      $('#view').replaceChildren(skel('table'));
      checkPro13().then(() => { if (user && org && route.top === 'db' && route.sub === 'finance') render(); });
      return;
    }
    if (V13.tab === 'pro' && !V13.proOpen) V13.tab = 'proyek';
    if (V13.tab === 'lama') {
      baseFinance13.apply(this, arguments);
      $('#view').prepend(tabsBar());
      return;
    }
    const holder = el('div', {}, tabsBar(), skel('table'));
    $('#view').replaceChildren(holder);
    load13(false).then(ok => {
      if (route.top !== 'db' || route.sub !== 'finance') return;
      if (!ok) {
        $('#view').replaceChildren(tabsBar(), viewError());
        return;
      }
      const body = V13.tab !== 'pro' ? viewProyek()
        : [proBar(), ...(V13.proSub === 'aruskas' ? viewArusKas()
          : V13.proSub === 'jurnal' ? viewJurnalCoa()
          : viewKas())];
      $('#view').replaceChildren(tabsBar(), ...body.flat(4).filter(Boolean));
    });
  };
}
