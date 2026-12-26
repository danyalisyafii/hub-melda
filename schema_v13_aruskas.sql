-- Melda Hub — Schema v13: Double-Entry Ledger, Kas & Bank, dan Laporan Arus Kas (Khusus WO)
-- Generated from Master CoA Google Sheet (124 akun: 113 Detail + 11 Header).
-- Aman dijalankan ulang (idempotent).

BEGIN;

-- 1. Master Bagan Akun (CoA) — Global read-only untuk semua WO
CREATE TABLE IF NOT EXISTS public.accounts (
  code VARCHAR(10) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(60) NOT NULL,
  sub_category VARCHAR(100),
  normal_balance VARCHAR(10) NOT NULL CHECK (normal_balance IN ('DEBIT', 'CREDIT')),
  report_type VARCHAR(20) NOT NULL CHECK (report_type IN ('NERACA', 'LABA_RUGI')),
  is_header BOOLEAN NOT NULL DEFAULT false,
  status VARCHAR(20) NOT NULL DEFAULT 'Wajib',
  description TEXT,
  psak118_category VARCHAR(60),
  cash_flow_class VARCHAR(20),
  cash_flow_line_item VARCHAR(160),
  system_tag VARCHAR(50),
  require_project_code BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true
);

-- 2. Header Jurnal Umum (Double-Entry, multi-tenant per org_id WO)
CREATE TABLE IF NOT EXISTS public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  ref_no VARCHAR(40) NOT NULL,
  entry_date DATE NOT NULL,
  action_type VARCHAR(60) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'POSTED' CHECK (status IN ('DRAFT', 'POSTED', 'VOID')),
  reversed_by_id UUID REFERENCES public.journal_entries(id),
  reversal_of_id UUID REFERENCES public.journal_entries(id),
  attachment_url TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, ref_no)
);

-- 3. Detail Baris Jurnal (Debit & Kredit)
CREATE TABLE IF NOT EXISTS public.journal_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  entry_id UUID NOT NULL REFERENCES public.journal_entries(id) ON DELETE CASCADE,
  account_code VARCHAR(10) NOT NULL REFERENCES public.accounts(code),
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  project_code VARCHAR(40),
  debit NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (debit >= 0),
  credit NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (credit >= 0),
  memo VARCHAR(255),
  CONSTRAINT chk_debit_or_credit CHECK ((debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0))
);

-- 4. Daftar Nominatif Biaya Entertainment (SE-27/PJ.22/1986 & Coretax)
CREATE TABLE IF NOT EXISTS public.entertainment_nominative (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  journal_entry_id UUID UNIQUE NOT NULL REFERENCES public.journal_entries(id) ON DELETE CASCADE,
  event_date DATE NOT NULL,
  venue_name VARCHAR(150) NOT NULL,
  venue_address TEXT NOT NULL,
  entertainment_type VARCHAR(100) NOT NULL,
  amount NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
  relation_name VARCHAR(150) NOT NULL,
  relation_title VARCHAR(100) NOT NULL,
  relation_company VARCHAR(150) NOT NULL,
  relation_business_type VARCHAR(100) NOT NULL,
  purpose TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_journal_entries_org_date_status ON public.journal_entries(org_id, entry_date, status);
CREATE INDEX IF NOT EXISTS idx_journal_lines_org_account ON public.journal_lines(org_id, account_code);
CREATE INDEX IF NOT EXISTS idx_journal_lines_entry ON public.journal_lines(entry_id);
CREATE INDEX IF NOT EXISTS idx_journal_lines_project ON public.journal_lines(org_id, project_code);
CREATE INDEX IF NOT EXISTS idx_entertainment_org_date ON public.entertainment_nominative(org_id, event_date);

-- 5. Seed 124 Akun Master CoA
INSERT INTO public.accounts (
  code, name, category, sub_category, normal_balance, report_type,
  is_header, status, description, psak118_category, cash_flow_class,
  cash_flow_line_item, system_tag, require_project_code
) VALUES
  ('1000', 'ASET', 'Aset', 'Induk Aset', 'DEBIT', 'NERACA', true, 'Wajib', 'Kelompok seluruh harta atau sumber daya milik usaha WO/EO', 'Tidak berlaku (Neraca)', NULL, NULL, 'header', false),
  ('1100', 'Aset Lancar', 'Aset', 'Induk Aset Lancar', 'DEBIT', 'NERACA', true, 'Wajib', 'Kas dan harta yang mudah cair atau terpakai kurang dari 1 tahun', 'Tidak berlaku (Neraca)', NULL, NULL, 'header', false),
  ('1110', 'Kas Kecil (Petty Cash)', 'Aset', 'Kas & Bank', 'DEBIT', 'NERACA', false, 'Wajib', 'Uang tunai pegangan kantor atau operasional harian (parkir, galon, beli lakban, uang receh)', 'Tidak berlaku (Neraca)', 'CASH_BANK', 'Pool Kas & Setara Kas', 'cash_bank', false),
  ('1115', 'Kas Operasional Lapangan (Uang Muka Event)', 'Aset', 'Kas & Bank', 'DEBIT', 'NERACA', false, 'Opsional', 'Uang tunai sementara yang dipegang koordinator lapangan saat hari H dan wajib dipertanggungjawabkan (SPJ)', 'Tidak berlaku (Neraca)', 'CASH_BANK', 'Pool Kas & Setara Kas', 'cash_bank', true),
  ('1120', 'Kas Bank Operasional (BCA/Mandiri/dll)', 'Aset', 'Kas & Bank', 'DEBIT', 'NERACA', false, 'Wajib', 'Rekening bank utama bisnis untuk terima transfer klien dan bayar tagihan kantor/vendor', 'Tidak berlaku (Neraca)', 'CASH_BANK', 'Pool Kas & Setara Kas', 'cash_bank', false),
  ('1125', 'Kas Bank Dana Titipan Klien (Escrow/Terpisah)', 'Aset', 'Kas & Bank', 'DEBIT', 'NERACA', false, 'Opsional', 'Rekening khusus terpisah untuk menampung uang titipan klien atau DP acara agar aman dari operasional kantor', 'Tidak berlaku (Neraca)', 'CASH_BANK', 'Pool Kas & Setara Kas', 'cash_bank', false),
  ('1130', 'Piutang Usaha Klien', 'Aset', 'Piutang', 'DEBIT', 'NERACA', false, 'Wajib', 'Tagihan pelunasan ke klien setelah acara selesai namun belum dibayar (atau sesuai termin invoice)', 'Tidak berlaku (Neraca)', 'OPERATING', 'Penerimaan Kas dari Pelanggan', 'ar_client', true),
  ('1140', 'Piutang Reimbursement (Dana Talangan Klien)', 'Aset', 'Piutang', 'DEBIT', 'NERACA', false, 'Wajib', 'Dana yang ditalangi WO/EO atas nama klien tanpa markup (mis. sewa venue, beli doorprize); bukan omzet & bukan beban', 'Tidak berlaku (Neraca)', 'OPERATING', 'Kas Masuk/Keluar Dana Titipan & Talangan Klien', 'ar_reimbursement', true),
  ('1145', 'Piutang Karyawan / Kasbon Kru', 'Aset', 'Piutang', 'DEBIT', 'NERACA', false, 'Opsional', 'Pinjaman sementara atau kasbon yang belum dipotong gaji / belum dipertanggungjawabkan', 'Tidak berlaku (Neraca)', 'OPERATING', 'Kasbon / Pinjaman Karyawan (Operasi)', 'ar_employee', false),
  ('1150', 'Uang Muka Vendor (DP Vendor)', 'Aset', 'Uang Muka & Beban Dibayar di Muka', 'DEBIT', 'NERACA', false, 'Wajib', 'DP yang dibayar WO/EO ke vendor (venue, dekor, katering, foto) sebelum acara; baru jadi beban saat hari H', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'prepaid_vendor', true),
  ('1155', 'Deposit / Uang Jaminan Sewa Kantor', 'Aset', 'Uang Muka & Beban Dibayar di Muka', 'DEBIT', 'NERACA', false, 'Opsional', 'Uang jaminan (security deposit) sewa ruko/kantor yang akan kembali saat masa sewa berakhir', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'deposit_rent', false),
  ('1160', 'Perlengkapan Habis Pakai Event', 'Aset', 'Persediaan & Perlengkapan', 'DEBIT', 'NERACA', false, 'Opsional', 'Stok barang habis pakai acara: ID card, lanyard, pita, lakban, ATK rundown, welcome kit', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'inventory_supplies', false),
  ('1170', 'Beban Dibayar di Muka - Sewa Kantor', 'Aset', 'Uang Muka & Beban Dibayar di Muka', 'DEBIT', 'NERACA', false, 'Opsional', 'Pembayaran sewa kantor/studio tahunan sekaligus yang diamortisasi jadi beban per bulan', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'prepaid_expense', false),
  ('1175', 'Beban Dibayar di Muka - Asuransi & Software', 'Aset', 'Uang Muka & Beban Dibayar di Muka', 'DEBIT', 'NERACA', false, 'Opsional', 'Pembayaran tahunan asuransi kendaraan/kantor atau langganan software tahunan', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'prepaid_expense', false),
  ('1180', 'Pajak Dibayar di Muka - PPh 23', 'Aset', 'Pajak Dibayar di Muka', 'DEBIT', 'NERACA', false, 'Opsional', 'Bukti potong PPh 23 (2%) dari klien korporat yang dapat dikreditkan saat hitung pajak tahunan', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Pajak & Perizinan', 'prepaid_tax', false),
  ('1182', 'Pajak Dibayar di Muka - PPh 25', 'Aset', 'Pajak Dibayar di Muka', 'DEBIT', 'NERACA', false, 'Opsional', 'Angsuran PPh Badan bulanan (bagi badan usaha non-UMKM / omzet lebih dari Rp4,8 M/tahun)', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Pajak & Perizinan', 'prepaid_tax', false),
  ('1185', 'Pajak Masukan (PPN Masukan)', 'Aset', 'Pajak Dibayar di Muka', 'DEBIT', 'NERACA', false, 'Opsional', 'PPN dari pembelian/vendor berfaktur pajak; hanya dipakai jika WO/EO sudah PKP', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Pajak & Perizinan', 'prepaid_tax', false),
  ('1200', 'Aset Tetap', 'Aset', 'Induk Aset Tetap', 'DEBIT', 'NERACA', true, 'Wajib', 'Peralatan tahan lama yang dimiliki sendiri oleh WO/EO untuk operasional dan acara', 'Tidak berlaku (Neraca)', NULL, NULL, 'header', false),
  ('1210', 'Peralatan Event (HT, Sound, Lighting, Stage)', 'Aset', 'Aset Tetap', 'DEBIT', 'NERACA', false, 'Wajib', 'Walkie-talkie/HT, repeater, sound system portable, lighting, properti dekorasi milik sendiri', 'Tidak berlaku (Neraca)', 'INVESTING', 'Pembelian / Penjualan Aset Tetap', 'fixed_asset', false),
  ('1219', 'Akumulasi Penyusutan Peralatan Event', 'Aset', 'Aset Tetap', 'CREDIT', 'NERACA', false, 'Wajib', 'Akun pengurang nilai peralatan event akibat pemakaian seiring waktu', 'Tidak berlaku (Neraca)', 'NON_CASH', 'Penyesuaian Non-Kas (Penyusutan)', 'accum_depreciation', false),
  ('1220', 'Peralatan Kantor & Elektronik (Laptop, Kamera)', 'Aset', 'Aset Tetap', 'DEBIT', 'NERACA', false, 'Wajib', 'Laptop admin, PC editing, printer, tablet presentasi klien, kamera dokumentasi internal', 'Tidak berlaku (Neraca)', 'INVESTING', 'Pembelian / Penjualan Aset Tetap', 'fixed_asset', false),
  ('1229', 'Akumulasi Penyusutan Peralatan Kantor', 'Aset', 'Aset Tetap', 'CREDIT', 'NERACA', false, 'Wajib', 'Akun pengurang nilai peralatan kantor akibat pemakaian', 'Tidak berlaku (Neraca)', 'NON_CASH', 'Penyesuaian Non-Kas (Penyusutan)', 'accum_depreciation', false),
  ('1230', 'Kendaraan Operasional', 'Aset', 'Aset Tetap', 'DEBIT', 'NERACA', false, 'Opsional', 'Mobil box, MPV, van, atau motor operasional pengangkut properti acara', 'Tidak berlaku (Neraca)', 'INVESTING', 'Pembelian / Penjualan Aset Tetap', 'fixed_asset', false),
  ('1239', 'Akumulasi Penyusutan Kendaraan', 'Aset', 'Aset Tetap', 'CREDIT', 'NERACA', false, 'Opsional', 'Akun pengurang nilai kendaraan operasional', 'Tidak berlaku (Neraca)', 'NON_CASH', 'Penyesuaian Non-Kas (Penyusutan)', 'accum_depreciation', false),
  ('1240', 'Inventaris & Furnitur Studio/Kantor', 'Aset', 'Aset Tetap', 'DEBIT', 'NERACA', false, 'Opsional', 'Meja meeting klien, kursi, sofa tunggu, lemari arsip, AC kantor, TV presentasi', 'Tidak berlaku (Neraca)', 'INVESTING', 'Pembelian / Penjualan Aset Tetap', 'fixed_asset', false),
  ('1249', 'Akumulasi Penyusutan Inventaris Kantor', 'Aset', 'Aset Tetap', 'CREDIT', 'NERACA', false, 'Opsional', 'Akun pengurang nilai furnitur dan inventaris kantor', 'Tidak berlaku (Neraca)', 'NON_CASH', 'Penyesuaian Non-Kas (Penyusutan)', 'accum_depreciation', false),
  ('1250', 'Renovasi & Prasarana Kantor', 'Aset', 'Aset Tetap', 'DEBIT', 'NERACA', false, 'Opsional', 'Biaya renovasi interior studio/kantor sewaan (partisi kaca, backdrop kantor) yang disusutkan', 'Tidak berlaku (Neraca)', 'INVESTING', 'Pembelian / Penjualan Aset Tetap', 'fixed_asset', false),
  ('1259', 'Akumulasi Penyusutan Renovasi Kantor', 'Aset', 'Aset Tetap', 'CREDIT', 'NERACA', false, 'Opsional', 'Akun pengurang nilai renovasi kantor', 'Tidak berlaku (Neraca)', 'NON_CASH', 'Penyesuaian Non-Kas (Penyusutan)', 'accum_depreciation', false),
  ('2000', 'LIABILITAS (KEWAJIBAN / UTANG)', 'Liabilitas', 'Induk Liabilitas', 'CREDIT', 'NERACA', true, 'Wajib', 'Seluruh kewajiban atau utang usaha yang harus dilunasi atau dipenuhi', 'Tidak berlaku (Neraca)', NULL, NULL, 'header', false),
  ('2100', 'Liabilitas Jangka Pendek', 'Liabilitas', 'Induk Liabilitas Jangka Pendek', 'CREDIT', 'NERACA', true, 'Wajib', 'Utang dan kewajiban pelaksanaan acara yang jatuh tempo kurang dari 1 tahun', 'Tidak berlaku (Neraca)', NULL, NULL, 'header', false),
  ('2110', 'Utang Usaha / Utang Vendor', 'Liabilitas', 'Utang Operasional', 'CREDIT', 'NERACA', false, 'Wajib', 'Tagihan dari vendor (dekor, katering, MUA, MC, foto, rental mobil) yang sudah terjadi namun belum dibayar lunas', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'ap_vendor', true),
  ('2120', 'Utang Gaji & Honor Kru', 'Liabilitas', 'Utang Operasional', 'CREDIT', 'NERACA', false, 'Wajib', 'Gaji karyawan tetap atau honor kru freelance hari H yang belum dicairkan saat tutup buku', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Gaji, THR & BPJS Karyawan', 'ap_payroll_bpjs', false),
  ('2125', 'Utang BPJS Kesehatan & Ketenagakerjaan', 'Liabilitas', 'Utang Operasional', 'CREDIT', 'NERACA', false, 'Opsional', 'Potongan iuran BPJS dari gaji karyawan (1% Kes, 2% JHT, 1% JP) + porsi perusahaan yang belum disetor', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Gaji, THR & BPJS Karyawan', 'ap_payroll_bpjs', false),
  ('2130', 'Uang Muka Pelanggan (Pendapatan Diterima di Muka)', 'Liabilitas', 'Uang Muka Klien', 'CREDIT', 'NERACA', false, 'Wajib', 'DP atau cicilan dari klien sebelum acara selesai; wajib dicatat utang jasa sampai hari H selesai', 'Tidak berlaku (Neraca)', 'OPERATING', 'Penerimaan Kas dari Pelanggan', 'unearned_revenue', true),
  ('2140', 'Utang Titipan Dana Klien (Pass-Through)', 'Liabilitas', 'Uang Muka Klien', 'CREDIT', 'NERACA', false, 'Opsional', 'Uang titipan dari klien khusus untuk dibayarkan ke vendor tertentu atas nama klien tanpa masuk omzet', 'Tidak berlaku (Neraca)', 'OPERATING', 'Kas Masuk/Keluar Dana Titipan & Talangan Klien', 'client_trust_payable', true),
  ('2150', 'Beban Yang Masih Harus Dibayar (Accrued)', 'Liabilitas', 'Utang Operasional', 'CREDIT', 'NERACA', false, 'Opsional', 'Tagihan listrik/WiFi/air/lembur bulan berjalan yang sudah dipakai namun invoicenya belum dibayar', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'accrued_expense', false),
  ('2160', 'Utang Pajak - PPh 21', 'Liabilitas', 'Utang Pajak', 'CREDIT', 'NERACA', false, 'Wajib', 'Potongan pajak penghasilan karyawan tetap dan kru lepas yang wajib disetor ke negara', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Pajak & Perizinan', 'tax_payable', false),
  ('2165', 'Utang Pajak - PPh 23', 'Liabilitas', 'Utang Pajak', 'CREDIT', 'NERACA', false, 'Wajib', 'Potongan PPh 23 (2%) saat WO/EO membayar jasa vendor badan usaha atau rental mobil/alat', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Pajak & Perizinan', 'tax_payable', false),
  ('2170', 'Utang Pajak - PPh Final UMKM (0,5%)', 'Liabilitas', 'Utang Pajak', 'CREDIT', 'NERACA', false, 'Wajib', 'PPh Final UMKM 0,5% dari omzet bulanan (jika omzet kurang dari Rp4,8 M/tahun dan memenuhi syarat)', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Pajak & Perizinan', 'tax_payable', false),
  ('2172', 'Utang Pajak - PPh Pasal 4 Ayat (2)', 'Liabilitas', 'Utang Pajak', 'CREDIT', 'NERACA', false, 'Opsional', 'Potongan pajak sewa tanah/gedung/kantor/venue (10%) yang belum disetor ke negara', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Pajak & Perizinan', 'tax_payable', false),
  ('2175', 'Utang Pajak - PPh 29 (PPh Badan)', 'Liabilitas', 'Utang Pajak', 'CREDIT', 'NERACA', false, 'Opsional', 'Kekurangan bayar pajak penghasilan tahunan badan usaha (non-UMKM)', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Pajak & Perizinan', 'tax_payable', false),
  ('2180', 'Pajak Keluaran (PPN Keluaran)', 'Liabilitas', 'Utang Pajak', 'CREDIT', 'NERACA', false, 'Opsional', 'PPN yang dipungut dari klien; hanya dipakai jika WO/EO sudah PKP', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Pajak & Perizinan', 'tax_payable', false),
  ('2185', 'Utang Kartu Kredit Perusahaan', 'Liabilitas', 'Utang Keuangan', 'CREDIT', 'NERACA', false, 'Opsional', 'Tagihan kartu kredit kantor (mis. untuk bayar Google/Meta Ads, software SaaS, tiket dinas)', 'Tidak berlaku (Neraca)', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'credit_card_payable', false),
  ('2200', 'Liabilitas Jangka Panjang', 'Liabilitas', 'Induk Liabilitas Jangka Panjang', 'CREDIT', 'NERACA', true, 'Opsional', 'Kewajiban yang jatuh temponya lebih dari 1 tahun', 'Tidak berlaku (Neraca)', NULL, NULL, 'header', false),
  ('2210', 'Utang Bank / KUR / Pembiayaan Usaha', 'Liabilitas', 'Pinjaman Jangka Panjang', 'CREDIT', 'NERACA', false, 'Opsional', 'Pinjaman modal kerja bank, KUR, atau leasing kendaraan operasional', 'Tidak berlaku (Neraca)', 'FINANCING', 'Penerimaan / Pembayaran Pinjaman & Pembiayaan', 'long_term_debt', false),
  ('2220', 'Utang Kepada Pemilik / Pemegang Saham', 'Liabilitas', 'Pinjaman Pemilik', 'CREDIT', 'NERACA', false, 'Opsional', 'Dana talangan pribadi pemilik untuk menutup kas kantor sementara yang akan dikembalikan', 'Tidak berlaku (Neraca)', 'FINANCING', 'Penerimaan / Pembayaran Pinjaman & Pembiayaan', 'long_term_debt', false),
  ('3000', 'EKUITAS (MODAL)', 'Ekuitas', 'Induk Ekuitas', 'CREDIT', 'NERACA', true, 'Wajib', 'Hak pemilik atas aset bersih usaha setelah dikurangi seluruh utang', 'Tidak berlaku (Neraca)', NULL, NULL, 'header', false),
  ('3110', 'Modal Pemilik / Modal Disetor', 'Ekuitas', 'Modal', 'CREDIT', 'NERACA', false, 'Wajib', 'Uang atau aset pribadi yang disetorkan pemilik sebagai modal awal atau tambahan modal WO/EO', 'Tidak berlaku (Neraca)', 'FINANCING', 'Setoran Modal Pemilik', 'owner_capital', false),
  ('3120', 'Prive / Pengambilan Pribadi Pemilik', 'Ekuitas', 'Modal', 'DEBIT', 'NERACA', false, 'Wajib', 'Pengambilan uang kas usaha oleh pemilik untuk keperluan pribadi (mengurangi modal, bukan beban usaha)', 'Tidak berlaku (Neraca)', 'FINANCING', 'Prive / Pengambilan Pemilik', 'owner_drawing', false),
  ('3130', 'Laba Ditahan (Retained Earnings)', 'Ekuitas', 'Saldo Laba', 'CREDIT', 'NERACA', false, 'Wajib', 'Akumulasi laba bersih tahun-tahun sebelumnya yang disimpan kembali di dalam bisnis', 'Tidak berlaku (Neraca)', 'NON_CASH', 'Non-Kas (Akun Tutup Buku / Ekuitas)', 'retained_earnings', false),
  ('3140', 'Laba/Rugi Tahun Berjalan', 'Ekuitas', 'Saldo Laba', 'CREDIT', 'NERACA', false, 'Wajib', 'Laba atau rugi bersih yang dihasilkan selama periode pembukuan aktif', 'Tidak berlaku (Neraca)', 'NON_CASH', 'Non-Kas (Akun Tutup Buku / Ekuitas)', 'retained_earnings', false),
  ('4000', 'PENDAPATAN USAHA', 'Pendapatan', 'Induk Pendapatan', 'CREDIT', 'LABA_RUGI', true, 'Wajib', 'Seluruh penghasilan riil dari jasa penyelenggaraan acara (diakui saat acara selesai)', 'Operasi', NULL, NULL, 'header', false),
  ('4110', 'Pendapatan Paket Wedding Organizer', 'Pendapatan', 'Pendapatan Utama', 'CREDIT', 'LABA_RUGI', false, 'Wajib', 'Fee jasa full planning, half planning, atau on-the-day coordination pernikahan', 'Operasi', 'OPERATING', 'Penerimaan Kas dari Pelanggan', 'revenue', true),
  ('4120', 'Pendapatan Paket Event Organizer (Korporat/Konser/Pameran)', 'Pendapatan', 'Pendapatan Utama', 'CREDIT', 'LABA_RUGI', false, 'Wajib', 'Fee jasa penyelenggaraan gathering, seminar, launching, festival, atau pameran', 'Operasi', 'OPERATING', 'Penerimaan Kas dari Pelanggan', 'revenue', true),
  ('4130', 'Pendapatan Add-On & Sewa Alat Milik Sendiri', 'Pendapatan', 'Pendapatan Tambahan', 'CREDIT', 'LABA_RUGI', false, 'Opsional', 'Jasa tambahan di luar paket utama, desain konsep custom, atau sewa HT/properti milik sendiri', 'Operasi', 'OPERATING', 'Penerimaan Kas dari Pelanggan', 'revenue', true),
  ('4140', 'Pendapatan Komisi / Referral Vendor', 'Pendapatan', 'Pendapatan Tambahan', 'CREDIT', 'LABA_RUGI', false, 'Opsional', 'Komisi atau fee resmi dari vendor rekanan atas rekomendasi klien', 'Operasi', 'OPERATING', 'Penerimaan Kas dari Pelanggan', 'revenue', true),
  ('4150', 'Pendapatan Sponsorship (Kas / In-Kind)', 'Pendapatan', 'Pendapatan Tambahan', 'CREDIT', 'LABA_RUGI', false, 'Opsional', 'Dana sponsor untuk acara publik/event EO yang menjadi hak penyelenggara', 'Operasi', 'OPERATING', 'Penerimaan Kas dari Pelanggan', 'revenue', true),
  ('4160', 'Pendapatan Pembatalan Acara (DP Hangus)', 'Pendapatan', 'Pendapatan Tambahan', 'CREDIT', 'LABA_RUGI', false, 'Opsional', 'Bagian DP klien yang hangus sesuai kontrak apabila klien membatalkan acara', 'Operasi', 'OPERATING', 'Penerimaan Kas dari Pelanggan', 'revenue', true),
  ('4190', 'Diskon / Potongan Harga Klien', 'Pendapatan', 'Pengurang Pendapatan', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Potongan harga promo atau diskon negosiasi yang diberikan ke klien (mengurangi omzet)', 'Operasi', 'OPERATING', 'Penerimaan Kas dari Pelanggan', 'revenue', true),
  ('5000', 'BEBAN POKOK ACARA (HPP PROYEK)', 'Beban Pokok Acara', 'Induk HPP Proyek', 'DEBIT', 'LABA_RUGI', true, 'Wajib', 'Semua biaya langsung yang hanya keluar karena adanya suatu event (wajib beri kode proyek)', 'Operasi', NULL, NULL, 'header', false),
  ('5110', 'Beban Vendor Dekorasi & Florist', 'Beban Pokok Acara', 'Biaya Vendor Langsung', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Pembayaran vendor pelaminan, bunga, backdrop, dan tata ruang (jika sistem paket/prinsipal)', 'Operasi', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'cogs_event', true),
  ('5120', 'Beban Vendor Katering & F&B Acara', 'Beban Pokok Acara', 'Biaya Vendor Langsung', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Biaya katering tamu, snack box, dan konsumsi acara yang termasuk dalam kontrak paket', 'Operasi', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'cogs_event', true),
  ('5130', 'Beban Vendor Foto, Video & Konten', 'Beban Pokok Acara', 'Biaya Vendor Langsung', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Jasa fotografer, videografer, booth foto, dan tim dokumentasi acara', 'Operasi', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'cogs_event', true),
  ('5140', 'Beban Vendor MUA, Attire & Busana', 'Beban Pokok Acara', 'Biaya Vendor Langsung', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Jasa rias pengantin/talent dan sewa busana yang masuk paket WO', 'Operasi', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'cogs_event', true),
  ('5150', 'Beban Vendor Hiburan (MC, Band, Singer, Talent)', 'Beban Pokok Acara', 'Biaya Vendor Langsung', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Honor MC, band akustik, DJ, penari, atau bintang tamu acara', 'Operasi', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'cogs_event', true),
  ('5160', 'Beban Sewa Venue, Gedung & Perizinan Acara', 'Beban Pokok Acara', 'Biaya Vendor Langsung', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Sewa lokasi acara, tenda, genset, dan biaya izin keramaian/keamanan lokal', 'Operasi', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'cogs_event', true),
  ('5170', 'Beban Produksi, Sound, Lighting & Multimedia', 'Beban Pokok Acara', 'Biaya Vendor Langsung', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Sewa panggung, sound system, LED screen, lighting, dan rigging acara', 'Operasi', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'cogs_event', true),
  ('5180', 'Beban Percetakan, Undangan & Souvenir', 'Beban Pokok Acara', 'Biaya Vendor Langsung', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Undangan cetak/digital, buku tamu, nametag, lanyard, backdrop cetak, dan souvenir', 'Operasi', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'cogs_event', true),
  ('5210', 'Beban Honor Kru & Freelancer Event (LO/Stage Crew)', 'Beban Pokok Acara', 'Biaya Tim Hari H', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Upah tim lepas, liaison officer, runner, dan koordinator lapangan per acara', 'Operasi', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'cogs_event', true),
  ('5220', 'Beban Konsumsi Kru Acara', 'Beban Pokok Acara', 'Biaya Tim Hari H', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Makan siang/malam, kopi, dan air mineral kru saat gladi resik maupun hari H acara', 'Operasi', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'cogs_event', true),
  ('5225', 'Beban Sewa Mobil & Transportasi Event (GoCar/Bensin/Tol)', 'Beban Pokok Acara', 'Biaya Tim Hari H', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Sewa mobil/Hiace/pikap angkut properti, GoCar/Grab kru ke venue, bensin, tol & parkir khusus event', 'Operasi', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'cogs_event', true),
  ('5228', 'Beban Akomodasi & Hotel Kru Luar Kota', 'Beban Pokok Acara', 'Biaya Tim Hari H', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Tiket pesawat/kereta dan penginapan tim untuk acara di luar kota', 'Operasi', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'cogs_event', true),
  ('5230', 'Beban Perlengkapan Habis Pakai Acara', 'Beban Pokok Acara', 'Biaya Tim Hari H', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Baterai HT, lakban, gunting, print cue card, tissue, dan logistik kecil lapangan', 'Operasi', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'cogs_event', true),
  ('5290', 'Beban Pembatalan Event (DP Vendor Hangus)', 'Beban Pokok Acara', 'Biaya Lain Acara', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'DP ke vendor yang hangus dan tidak bisa dikembalikan saat event dibatalkan', 'Operasi', 'OPERATING', 'Pembayaran Kas ke Vendor & Proyek Event', 'cogs_event', true),
  ('6000', 'BEBAN OPERASIONAL (KANTOR & UMUM)', 'Beban Operasional', 'Induk Beban Operasional', 'DEBIT', 'LABA_RUGI', true, 'Wajib', 'Biaya rutin untuk menjalankan kantor & bisnis setiap bulan meskipun sedang tidak ada event', 'Operasi', NULL, NULL, 'header', false),
  ('6110', 'Beban Gaji Pokok Karyawan Tetap', 'Beban Operasional', 'SDM & Karyawan', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Gaji bulanan tetap direktur/founder, project manager, admin finance, dan tim marketing', 'Operasi', 'OPERATING', 'Pembayaran Kas Gaji, THR & BPJS Karyawan', 'opex_payroll', false),
  ('6115', 'Beban Tunjangan Makan, Transport & Pulsa Karyawan', 'Beban Operasional', 'SDM & Karyawan', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Uang makan harian, uang transport tetap, atau subsidi paket data karyawan', 'Operasi', 'OPERATING', 'Pembayaran Kas Gaji, THR & BPJS Karyawan', 'opex_payroll', false),
  ('6120', 'Beban Lembur Karyawan Kantor', 'Beban Operasional', 'SDM & Karyawan', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Upah lembur staf tetap di luar jam kerja normal kantor', 'Operasi', 'OPERATING', 'Pembayaran Kas Gaji, THR & BPJS Karyawan', 'opex_payroll', false),
  ('6125', 'Beban Bonus, Insentif & Komisi Sales', 'Beban Operasional', 'SDM & Karyawan', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Bonus pencapaian target bulanan/tahunan dan komisi closing paket dari tim sales', 'Operasi', 'OPERATING', 'Pembayaran Kas Gaji, THR & BPJS Karyawan', 'opex_payroll', false),
  ('6130', 'Beban THR (Tunjangan Hari Raya)', 'Beban Operasional', 'SDM & Karyawan', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Pembayaran THR tahunan keagamaan bagi karyawan tetap dan kontrak', 'Operasi', 'OPERATING', 'Pembayaran Kas Gaji, THR & BPJS Karyawan', 'opex_payroll', false),
  ('6135', 'Beban BPJS Kesehatan (Porsi Perusahaan)', 'Beban Operasional', 'SDM & Karyawan', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Iuran BPJS Kesehatan sebesar 4% yang ditanggung perusahaan', 'Operasi', 'OPERATING', 'Pembayaran Kas Gaji, THR & BPJS Karyawan', 'opex_payroll', false),
  ('6140', 'Beban BPJS Ketenagakerjaan (Porsi Perusahaan)', 'Beban Operasional', 'SDM & Karyawan', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Iuran JHT (3,7%), JP (2%), JKK (0,24%-1,74%), dan JKM (0,3%) tanggungan perusahaan', 'Operasi', 'OPERATING', 'Pembayaran Kas Gaji, THR & BPJS Karyawan', 'opex_payroll', false),
  ('6145', 'Beban Pelatihan, Seminar & Sertifikasi Tim', 'Beban Operasional', 'SDM & Karyawan', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Workshop WO/EO, kursus Excel/finance, atau pelatihan public speaking karyawan', 'Operasi', 'OPERATING', 'Pembayaran Kas Gaji, THR & BPJS Karyawan', 'opex_payroll', false),
  ('6150', 'Beban Seragam & Atribut Tim Kantor', 'Beban Operasional', 'SDM & Karyawan', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Pembuatan seragam kerja, jas WO, kaos tim, dan kartu nama staf', 'Operasi', 'OPERATING', 'Pembayaran Kas Gaji, THR & BPJS Karyawan', 'opex_payroll', false),
  ('6155', 'Beban Pesangon & Kompensasi Karyawan', 'Beban Operasional', 'SDM & Karyawan', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Pesangon atau uang pisah jika ada karyawan tetap mengundurkan diri/PHK', 'Operasi', 'OPERATING', 'Pembayaran Kas Gaji, THR & BPJS Karyawan', 'opex_payroll', false),
  ('6210', 'Beban Pemasaran, Iklan & Media Sosial (Ads)', 'Beban Operasional', 'Pemasaran & Penjualan', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Biaya Instagram/TikTok/Google Ads, endorse, photoshoot portofolio, dan produksi konten promosi', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_marketing', false),
  ('6220', 'Beban Pameran / Wedding Fair & Promosi', 'Beban Operasional', 'Pemasaran & Penjualan', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Biaya buka booth di wedding expo, brosur company profile, dan iuran komunitas vendor', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_marketing', false),
  ('6230', 'Beban Jamuan & Entertainment Klien (Makan/Kopi)', 'Beban Operasional', 'Pemasaran & Penjualan', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Bayarin makan, kopi, atau bingkisan saat meeting/negosiasi klien (wajib buat Daftar Nominatif pajak)', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_marketing', false),
  ('6240', 'Beban Souvenir & Hadiah Relasi/Vendor', 'Beban Operasional', 'Pemasaran & Penjualan', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Hampers Lebaran/Natal atau gift apresiasi untuk vendor rekanan & klien lama', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_marketing', false),
  ('6310', 'Beban Sewa Kantor / Studio', 'Beban Operasional', 'Kantor & Utilitas', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Sewa ruko, studio meeting klien, gudang properti, atau co-working space bulanan', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_office', false),
  ('6315', 'Beban Iuran Keamanan, Kebersihan & IPL Kantor', 'Beban Operasional', 'Kantor & Utilitas', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Iuran lingkungan, satpam, sampah, dan service charge/IPL gedung atau ruko', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_office', false),
  ('6320', 'Beban Listrik Kantor (PLN)', 'Beban Operasional', 'Kantor & Utilitas', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Tagihan token atau pascabayar listrik kantor/studio/gudang', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_office', false),
  ('6322', 'Beban Air Kantor (PDAM)', 'Beban Operasional', 'Kantor & Utilitas', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Tagihan air bersih PDAM untuk kantor/studio', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_office', false),
  ('6325', 'Beban Internet / WiFi & Telepon Kantor', 'Beban Operasional', 'Kantor & Utilitas', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Tagihan IndiHome/Biznet/WiFi kantor, telepon kantor, dan pulsa nomor admin WA bisnis', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_office', false),
  ('6330', 'Beban Software, Aplikasi & Langganan Digital', 'Beban Operasional', 'Kantor & Utilitas', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Langganan software akuntansi, Google Workspace, Canva, Notion, Zoom, CapCut, cloud storage', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_office', false),
  ('6332', 'Beban Website, Domain & Hosting', 'Beban Operasional', 'Kantor & Utilitas', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Biaya perpanjangan domain .com/.id, hosting website, dan maintenance web portofolio', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_office', false),
  ('6340', 'Beban ATK, Kertas & Fotokopi Kantor', 'Beban Operasional', 'Kantor & Utilitas', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Kertas HVS, tinta printer, map arsip kontrak, pulpen, dan biaya fotokopi/jilid dokumen', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_office', false),
  ('6345', 'Beban Rumah Tangga Kantor (Pantry)', 'Beban Operasional', 'Kantor & Utilitas', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Air galon kantor, kopi, teh, snack ringan, tisu, sabun cuci piring, pewangi ruangan, obat P3K', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_office', false),
  ('6350', 'Beban Kurir, Ekspedisi & Pengiriman Dokumen', 'Beban Operasional', 'Kantor & Utilitas', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'GoSend/GrabExpress kirim kontrak atau paket, JNE/J&T kirim berkas ke klien atau vendor', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_office', false),
  ('6355', 'Beban Perawatan & Perbaikan Gedung/AC Kantor', 'Beban Operasional', 'Kantor & Utilitas', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Cuci AC rutin, perbaikan lampu/kran/pintu kantor, cat ulang studio', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_office', false),
  ('6360', 'Beban Perawatan & Perbaikan Peralatan/Elektronik', 'Beban Operasional', 'Kantor & Utilitas', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Servis laptop admin, ganti baterai HT rusak, servis printer dan kamera kantor', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_office', false),
  ('6365', 'Beban Asuransi Kantor & Peralatan', 'Beban Operasional', 'Kantor & Utilitas', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Premi asuransi kebakaran ruko, asuransi alat elektronik/kamera, atau asuransi kendaraan', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_office', false),
  ('6370', 'Beban Legalitas, Notaris & Jasa Konsultan', 'Beban Operasional', 'Kantor & Utilitas', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Biaya pembuatan PT/CV, akta notaris, jasa review kontrak hukum, konsultan pajak & audit', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_office', false),
  ('6410', 'Beban Sewa Mobil / Kendaraan Operasional Kantor', 'Beban Operasional', 'Transportasi & Perjalanan Dinas', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Rental mobil harian/bulanan untuk survei venue, meeting klien, atau operasional rutin kantor', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_transport', false),
  ('6420', 'Beban Transportasi Online (GoCar/Grab/Taksi/Ojek)', 'Beban Operasional', 'Transportasi & Perjalanan Dinas', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Ongkos GoCar, GrabCar, GoRide, taksi bandara, atau KRL untuk urusan kantor & meeting klien', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_transport', false),
  ('6430', 'Beban BBM, Tol & Parkir Kantor', 'Beban Operasional', 'Transportasi & Perjalanan Dinas', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Bensin kendaraan operasional kantor, isi ulang e-Toll, dan biaya parkir harian', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_transport', false),
  ('6435', 'Beban Servis & Sparepart Kendaraan Kantor', 'Beban Operasional', 'Transportasi & Perjalanan Dinas', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Ganti oli, servis berkala, tambal/ganti ban, dan cuci mobil operasional kantor', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_transport', false),
  ('6440', 'Beban Perjalanan Dinas & Akomodasi Kantor', 'Beban Operasional', 'Transportasi & Perjalanan Dinas', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Tiket dan hotel staf untuk survei venue luar kota, meeting calon klien, atau menghadiri pameran', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_transport', false),
  ('6510', 'Beban Pajak Kendaraan (STNK/KIR) & PBB', 'Beban Operasional', 'Pajak & Perizinan', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Pajak tahunan STNK/5 tahunan kendaraan operasional, uji KIR, dan PBB gedung kantor', 'Operasi', 'OPERATING', 'Pembayaran Kas Pajak & Perizinan', 'opex_tax_license', false),
  ('6520', 'Beban Bea Materai', 'Beban Operasional', 'Pajak & Perizinan', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Pembelian materai fisik/e-materai untuk kontrak klien, SPK vendor, dan kuitansi', 'Operasi', 'OPERATING', 'Pembayaran Kas Pajak & Perizinan', 'opex_tax_license', false),
  ('6530', 'Beban Pajak Daerah / Reklame / Izin Usaha', 'Beban Operasional', 'Pajak & Perizinan', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Pajak reklame papan nama kantor, perpanjangan izin usaha, atau pajak daerah non-proyek', 'Operasi', 'OPERATING', 'Pembayaran Kas Pajak & Perizinan', 'opex_tax_license', false),
  ('6540', 'Beban Pajak Usaha (PPh Final UMKM 0,5%)', 'Beban Operasional', 'Pajak & Perizinan', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Pajak penghasilan final UMKM 0,5% dari omzet (jika dicatat sebagai beban usaha)', 'Pajak Penghasilan', 'OPERATING', 'Pembayaran Kas Pajak & Perizinan', 'income_tax_exp', false),
  ('6610', 'Beban Penyusutan Peralatan Event', 'Beban Operasional', 'Penyusutan', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Alokasi penurunan nilai bulanan/tahunan atas HT, sound, lighting, dan properti event', 'Operasi', 'NON_CASH', 'Penyesuaian Non-Kas (Penyusutan)', 'depreciation_exp', false),
  ('6620', 'Beban Penyusutan Peralatan & Inventaris Kantor', 'Beban Operasional', 'Penyusutan', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Alokasi penurunan nilai laptop, printer, AC, dan furnitur kantor', 'Operasi', 'NON_CASH', 'Penyesuaian Non-Kas (Penyusutan)', 'depreciation_exp', false),
  ('6630', 'Beban Penyusutan Kendaraan Operasional', 'Beban Operasional', 'Penyusutan', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Alokasi penurunan nilai kendaraan operasional milik perusahaan', 'Operasi', 'NON_CASH', 'Penyesuaian Non-Kas (Penyusutan)', 'depreciation_exp', false),
  ('6710', 'Beban Operasional Kantor Lain-lain', 'Beban Operasional', 'Lain-lain Operasional', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Pengeluaran kecil kantor yang tidak masuk kategori di atas (mis. sumbangan warga/RT, karangan bunga)', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'opex_other', false),
  ('7000', 'PENDAPATAN & BEBAN LAIN-LAIN', 'Pendapatan & Beban Lain-lain', 'Induk Non-Operasional', 'CREDIT', 'LABA_RUGI', true, 'Opsional', 'Transaksi di luar kegiatan inti penyelenggaraan acara', 'Campuran (Lihat Detail)', NULL, NULL, 'header', false),
  ('7110', 'Pendapatan Bunga Bank / Jasa Giro', 'Pendapatan & Beban Lain-lain', 'Pendapatan Lain-lain', 'CREDIT', 'LABA_RUGI', false, 'Opsional', 'Bunga yang diterima dari saldo rekening bank atau deposito usaha', 'Investasi', 'INVESTING', 'Penerimaan Bunga Bank / Jasa Giro', 'interest_income', false),
  ('7120', 'Pendapatan Lain-lain (Laba Jual Aset Bekas)', 'Pendapatan & Beban Lain-lain', 'Pendapatan Lain-lain', 'CREDIT', 'LABA_RUGI', false, 'Opsional', 'Keuntungan penjualan aset kantor bekas atau pemasukan insidental di luar jasa WO/EO', 'Operasi', 'INVESTING', 'Penerimaan Penjualan Aset Bekas', 'gain_asset_disposal', false),
  ('7210', 'Beban Administrasi Bank Bulanan', 'Pendapatan & Beban Lain-lain', 'Beban Keuangan & Bank', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Biaya admin rekening bank bulanan, biaya cetak rekening koran, atau biaya buku cek/bilyet', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'bank_fee', false),
  ('7215', 'Beban Biaya Transfer & Payment Gateway (BI-Fast/QRIS)', 'Pendapatan & Beban Lain-lain', 'Beban Keuangan & Bank', 'DEBIT', 'LABA_RUGI', false, 'Wajib', 'Biaya admin transfer antarbank, fee QRIS (MDR), virtual account, dan payment gateway', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'bank_fee', false),
  ('7220', 'Beban Bunga Pinjaman / Leasing', 'Pendapatan & Beban Lain-lain', 'Beban Keuangan & Bank', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Bunga atas pinjaman modal kerja bank, KUR, atau bunga cicilan kendaraan operasional', 'Pendanaan', 'FINANCING', 'Pembayaran Bunga Pinjaman / Leasing', 'interest_expense', false),
  ('7230', 'Beban Lain-lain / Selisih Pembulatan', 'Pendapatan & Beban Lain-lain', 'Beban Lain-lain', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Selisih kecil pembulatan angka transfer atau kerugian penjualan aset bekas', 'Operasi', 'OPERATING', 'Pembayaran Kas Operasional Kantor & Pemasaran', 'other_non_op_exp', false),
  ('7240', 'Beban Denda & Sanksi Pajak', 'Pendapatan & Beban Lain-lain', 'Beban Lain-lain', 'DEBIT', 'LABA_RUGI', false, 'Opsional', 'Denda keterlambatan lapor/setor pajak (tidak boleh mengurangi penghasilan bruto secara fiskal)', 'Operasi', 'OPERATING', 'Pembayaran Kas Pajak & Perizinan', 'other_non_op_exp', false)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  sub_category = EXCLUDED.sub_category,
  normal_balance = EXCLUDED.normal_balance,
  report_type = EXCLUDED.report_type,
  is_header = EXCLUDED.is_header,
  status = EXCLUDED.status,
  description = EXCLUDED.description,
  psak118_category = EXCLUDED.psak118_category,
  cash_flow_class = EXCLUDED.cash_flow_class,
  cash_flow_line_item = EXCLUDED.cash_flow_line_item,
  system_tag = EXCLUDED.system_tag,
  require_project_code = EXCLUDED.require_project_code;

-- 6. Row Level Security (khusus WO dengan akses finance)
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entertainment_nominative ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS accounts_read ON public.accounts;
CREATE POLICY accounts_read ON public.accounts FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS journal_entries_read ON public.journal_entries;
CREATE POLICY journal_entries_read ON public.journal_entries FOR SELECT TO authenticated
  USING (public.is_platform_admin() OR public.can(org_id, 'finance', false));

DROP POLICY IF EXISTS journal_lines_read ON public.journal_lines;
CREATE POLICY journal_lines_read ON public.journal_lines FOR SELECT TO authenticated
  USING (public.is_platform_admin() OR public.can(org_id, 'finance', false));

DROP POLICY IF EXISTS entertainment_read ON public.entertainment_nominative;
CREATE POLICY entertainment_read ON public.entertainment_nominative FOR SELECT TO authenticated
  USING (public.is_platform_admin() OR public.can(org_id, 'finance', false));

-- 7. RPC: post_journal_entry (ACID, validasi Debit=Kredit, non-header, wajib project code)
CREATE OR REPLACE FUNCTION public.post_journal_entry(
  p_org uuid,
  p_entry_date date,
  p_action_type text,
  p_description text,
  p_lines jsonb,
  p_attachment_url text DEFAULT NULL,
  p_nominative jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_kind text;
  v_line jsonb;
  v_acc record;
  v_debit numeric(18,2);
  v_credit numeric(18,2);
  v_total_d numeric(18,2) := 0;
  v_total_c numeric(18,2) := 0;
  v_proj text;
  v_ev uuid;
  v_seq integer;
  v_ref text;
  v_entry_id uuid;
  v_prefix text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Silakan masuk terlebih dahulu.'; END IF;
  IF NOT (public.is_platform_admin() OR public.can(p_org, 'finance', true)) THEN
    RAISE EXCEPTION 'Anda tidak memiliki izin menulis data keuangan.';
  END IF;
  SELECT kind INTO v_kind FROM public.organizations WHERE id = p_org;
  IF v_kind IS NULL OR v_kind = 'personal' THEN
    RAISE EXCEPTION 'Fitur jurnal dan arus kas hanya tersedia untuk akun Wedding Organizer.';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) < 2 THEN
    RAISE EXCEPTION 'Jurnal minimal harus memiliki 2 baris (Debit dan Kredit).';
  END IF;

  FOR v_line IN SELECT * FROM jsonb_array_elements(p_lines) LOOP
    v_debit := COALESCE((v_line->>'debit')::numeric(18,2), 0);
    v_credit := COALESCE((v_line->>'credit')::numeric(18,2), 0);
    IF (v_debit <= 0 AND v_credit <= 0) OR (v_debit > 0 AND v_credit > 0) THEN
      RAISE EXCEPTION 'Setiap baris harus mengisi salah satu Debit > 0 atau Kredit > 0.';
    END IF;
    SELECT * INTO v_acc FROM public.accounts WHERE code = v_line->>'account_code' AND is_active = true;
    IF v_acc.code IS NULL OR v_acc.is_header THEN
      RAISE EXCEPTION 'Akun % tidak valid atau merupakan akun Header.', v_line->>'account_code';
    END IF;
    v_proj := NULLIF(btrim(COALESCE(v_line->>'project_code', '')), '');
    v_ev := NULLIF(btrim(COALESCE(v_line->>'event_id', '')), '')::uuid;
    IF v_acc.require_project_code AND v_proj IS NULL AND v_ev IS NULL THEN
      RAISE EXCEPTION 'Akun % (%) wajib menyertakan proyek/acara.', v_acc.code, v_acc.name;
    END IF;
    v_total_d := v_total_d + v_debit;
    v_total_c := v_total_c + v_credit;
  END LOOP;

  IF v_total_d <> v_total_c THEN
    RAISE EXCEPTION 'Jurnal tidak seimbang: Total Debit (%) != Total Kredit (%).', v_total_d, v_total_c;
  END IF;

  v_prefix := 'JRN-' || to_char(p_entry_date, 'YYYYMM') || '-';
  SELECT COALESCE(MAX(NULLIF(substring(ref_no FROM length(v_prefix) + 1), '')::integer), 0) + 1
    INTO v_seq
  FROM public.journal_entries
  WHERE org_id = p_org AND ref_no LIKE v_prefix || '%';
  v_ref := v_prefix || lpad(v_seq::text, 4, '0');

  INSERT INTO public.journal_entries (org_id, ref_no, entry_date, action_type, description, status, attachment_url, created_by)
  VALUES (p_org, v_ref, p_entry_date, COALESCE(NULLIF(btrim(p_action_type), ''), 'MANUAL'), COALESCE(NULLIF(btrim(p_description), ''), 'Jurnal umum'), 'POSTED', NULLIF(btrim(COALESCE(p_attachment_url, '')), ''), auth.uid())
  RETURNING id INTO v_entry_id;

  FOR v_line IN SELECT * FROM jsonb_array_elements(p_lines) LOOP
    v_ev := NULLIF(btrim(COALESCE(v_line->>'event_id', '')), '')::uuid;
    v_proj := NULLIF(btrim(COALESCE(v_line->>'project_code', '')), '');
    IF v_ev IS NOT NULL AND v_proj IS NULL THEN
      SELECT left(couple_name, 40) INTO v_proj FROM public.events WHERE id = v_ev AND org_id = p_org;
    END IF;
    INSERT INTO public.journal_lines (org_id, entry_id, account_code, event_id, project_code, debit, credit, memo)
    VALUES (
      p_org, v_entry_id, v_line->>'account_code', v_ev, v_proj,
      COALESCE((v_line->>'debit')::numeric(18,2), 0),
      COALESCE((v_line->>'credit')::numeric(18,2), 0),
      NULLIF(btrim(COALESCE(v_line->>'memo', '')), '')
    );
  END LOOP;

  IF p_nominative IS NOT NULL AND jsonb_typeof(p_nominative) = 'object' THEN
    INSERT INTO public.entertainment_nominative (
      org_id, journal_entry_id, event_date, venue_name, venue_address,
      entertainment_type, amount, relation_name, relation_title,
      relation_company, relation_business_type, purpose
    ) VALUES (
      p_org, v_entry_id,
      COALESCE((p_nominative->>'event_date')::date, p_entry_date),
      COALESCE(NULLIF(btrim(p_nominative->>'venue_name'), ''), '-'),
      COALESCE(NULLIF(btrim(p_nominative->>'venue_address'), ''), '-'),
      COALESCE(NULLIF(btrim(p_nominative->>'entertainment_type'), ''), 'Jamuan makan/minum'),
      COALESCE((p_nominative->>'amount')::numeric(18,2), v_total_d),
      COALESCE(NULLIF(btrim(p_nominative->>'relation_name'), ''), '-'),
      COALESCE(NULLIF(btrim(p_nominative->>'relation_title'), ''), '-'),
      COALESCE(NULLIF(btrim(p_nominative->>'relation_company'), ''), '-'),
      COALESCE(NULLIF(btrim(p_nominative->>'relation_business_type'), ''), '-'),
      COALESCE(NULLIF(btrim(p_nominative->>'purpose'), ''), p_description)
    );
  END IF;

  RETURN jsonb_build_object('id', v_entry_id, 'ref_no', v_ref, 'total', v_total_d);
END;
$fn$;

-- 8. RPC: void_journal_entry (Audit trail — tanpa hard-delete, buat jurnal pembalik otomatis)
CREATE OR REPLACE FUNCTION public.void_journal_entry(p_entry_id uuid, p_reason text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_orig record;
  v_rev_id uuid;
  v_rev_ref text;
  v_prefix text;
  v_seq integer;
BEGIN
  SELECT * INTO v_orig FROM public.journal_entries WHERE id = p_entry_id;
  IF v_orig.id IS NULL THEN RAISE EXCEPTION 'Jurnal tidak ditemukan.'; END IF;
  IF NOT (public.is_platform_admin() OR public.can(v_orig.org_id, 'finance', true)) THEN
    RAISE EXCEPTION 'Anda tidak memiliki izin membatalkan jurnal.';
  END IF;
  IF v_orig.status = 'VOID' THEN RAISE EXCEPTION 'Jurnal ini sudah dibatalkan (VOID).'; END IF;
  IF v_orig.reversal_of_id IS NOT NULL THEN RAISE EXCEPTION 'Jurnal pembalik tidak dapat dibatalkan.'; END IF;

  v_prefix := 'REV-' || to_char(CURRENT_DATE, 'YYYYMM') || '-';
  SELECT COALESCE(MAX(NULLIF(substring(ref_no FROM length(v_prefix) + 1), '')::integer), 0) + 1
    INTO v_seq
  FROM public.journal_entries
  WHERE org_id = v_orig.org_id AND ref_no LIKE v_prefix || '%';
  v_rev_ref := v_prefix || lpad(v_seq::text, 4, '0');

  INSERT INTO public.journal_entries (org_id, ref_no, entry_date, action_type, description, status, reversal_of_id, created_by)
  VALUES (
    v_orig.org_id, v_rev_ref, CURRENT_DATE, 'VOID_REVERSAL',
    'Pembalik ' || v_orig.ref_no || CASE WHEN NULLIF(btrim(COALESCE(p_reason, '')), '') IS NOT NULL THEN ' — ' || btrim(p_reason) ELSE '' END,
    'POSTED', v_orig.id, auth.uid()
  ) RETURNING id INTO v_rev_id;

  INSERT INTO public.journal_lines (org_id, entry_id, account_code, event_id, project_code, debit, credit, memo)
  SELECT org_id, v_rev_id, account_code, event_id, project_code, credit, debit, 'Pembalik: ' || COALESCE(memo, v_orig.ref_no)
  FROM public.journal_lines
  WHERE entry_id = v_orig.id;

  UPDATE public.journal_entries SET status = 'VOID', reversed_by_id = v_rev_id WHERE id = v_orig.id;

  RETURN jsonb_build_object('voided_id', v_orig.id, 'reversal_id', v_rev_id, 'reversal_ref', v_rev_ref);
END;
$fn$;

-- 9. RPC: cash_flow_report (Metode Langsung & Tidak Langsung, SAK EP / PSAK 118, Rekonsiliasi Neraca)
CREATE OR REPLACE FUNCTION public.cash_flow_report(
  p_org uuid,
  p_start_date date,
  p_end_date date,
  p_standard text DEFAULT 'sak_ep'
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_kind text;
  v_beginning numeric(18,2) := 0;
  v_ending_bs numeric(18,2) := 0;
  v_net_change numeric(18,2) := 0;
  v_ending_cf numeric(18,2) := 0;
  v_direct jsonb := '[]'::jsonb;
  v_accounts jsonb := '[]'::jsonb;
  v_net_income numeric(18,2) := 0;
  v_depr numeric(18,2) := 0;
  v_wc_change numeric(18,2) := 0;
  v_inv_total numeric(18,2) := 0;
  v_fin_total numeric(18,2) := 0;
  v_op_direct numeric(18,2) := 0;
  v_interest_inc numeric(18,2) := 0;
  v_interest_exp numeric(18,2) := 0;
BEGIN
  IF NOT (public.is_platform_admin() OR public.can(p_org, 'finance', false)) THEN
    RAISE EXCEPTION 'Akses ditolak.';
  END IF;
  SELECT kind INTO v_kind FROM public.organizations WHERE id = p_org;
  IF v_kind = 'personal' THEN RAISE EXCEPTION 'Khusus akun Wedding Organizer.'; END IF;

  -- Saldo awal kas & bank sebelum p_start_date
  SELECT COALESCE(SUM(l.debit - l.credit), 0)
    INTO v_beginning
  FROM public.journal_lines l
  JOIN public.journal_entries e ON e.id = l.entry_id
  JOIN public.accounts a ON a.code = l.account_code
  WHERE l.org_id = p_org
    AND e.status IN ('POSTED', 'VOID')
    AND e.entry_date < p_start_date
    AND a.system_tag = 'cash_bank';

  -- Saldo akhir kas & bank menurut Neraca per p_end_date
  SELECT COALESCE(SUM(l.debit - l.credit), 0)
    INTO v_ending_bs
  FROM public.journal_lines l
  JOIN public.journal_entries e ON e.id = l.entry_id
  JOIN public.accounts a ON a.code = l.account_code
  WHERE l.org_id = p_org
    AND e.status IN ('POSTED', 'VOID')
    AND e.entry_date <= p_end_date
    AND a.system_tag = 'cash_bank';

  -- Saldo per akun kas & bank (1110, 1115, 1120, 1125)
  SELECT COALESCE(jsonb_agg(jsonb_build_object('code', code, 'name', name, 'balance', bal) ORDER BY code), '[]'::jsonb)
    INTO v_accounts
  FROM (
    SELECT a.code, a.name, COALESCE(SUM(CASE WHEN e.entry_date <= p_end_date AND e.status IN ('POSTED','VOID') THEN l.debit - l.credit ELSE 0 END), 0) AS bal
    FROM public.accounts a
    LEFT JOIN public.journal_lines l ON l.account_code = a.code AND l.org_id = p_org
    LEFT JOIN public.journal_entries e ON e.id = l.entry_id
    WHERE a.system_tag = 'cash_bank'
    GROUP BY a.code, a.name
  ) s;

  -- Metode Langsung: kelompokkan kas masuk/keluar berdasarkan akun LAWAN (kecualikan transfer sesama cash_bank)
  WITH cash_entries AS (
    SELECT
      e.id AS entry_id,
      COALESCE(SUM(CASE WHEN a.system_tag = 'cash_bank' THEN l.debit - l.credit ELSE 0 END), 0) AS net_cash,
      COUNT(*) FILTER (WHERE a.system_tag <> 'cash_bank') AS non_cash_cnt
    FROM public.journal_entries e
    JOIN public.journal_lines l ON l.entry_id = e.id
    JOIN public.accounts a ON a.code = l.account_code
    WHERE e.org_id = p_org
      AND e.status IN ('POSTED', 'VOID')
      AND e.entry_date BETWEEN p_start_date AND p_end_date
    GROUP BY e.id
    HAVING BOOL_OR(a.system_tag = 'cash_bank')
       AND COUNT(*) FILTER (WHERE a.system_tag <> 'cash_bank') > 0
  ),
  counter_alloc AS (
    SELECT
      ce.entry_id,
      CASE
        WHEN p_standard = 'psak_118' AND a.code = '7110' THEN 'INVESTING'
        WHEN p_standard = 'psak_118' AND a.code = '7220' THEN 'FINANCING'
        ELSE COALESCE(NULLIF(a.cash_flow_class, 'NON_CASH'), 'OPERATING')
      END AS cf_class,
      COALESCE(a.cash_flow_line_item, 'Arus Kas Operasi Lainnya') AS cf_line,
      -- Alokasi proporsional bila ada lebih dari satu akun lawan
      ce.net_cash * (CASE WHEN SUM(l.debit + l.credit) OVER (PARTITION BY ce.entry_id) > 0
        THEN (l.debit + l.credit) / SUM(l.debit + l.credit) OVER (PARTITION BY ce.entry_id)
        ELSE 1.0 / ce.non_cash_cnt END) AS amount
    FROM cash_entries ce
    JOIN public.journal_lines l ON l.entry_id = ce.entry_id
    JOIN public.accounts a ON a.code = l.account_code
    WHERE a.system_tag <> 'cash_bank'
  )
  SELECT
    COALESCE(jsonb_agg(jsonb_build_object('class', cf_class, 'line_item', cf_line, 'amount', round(amt, 2)) ORDER BY cf_class, cf_line), '[]'::jsonb),
    COALESCE(SUM(round(amt, 2)), 0),
    COALESCE(SUM(CASE WHEN cf_class = 'OPERATING' THEN round(amt, 2) ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN cf_class = 'INVESTING' THEN round(amt, 2) ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN cf_class = 'FINANCING' THEN round(amt, 2) ELSE 0 END), 0)
  INTO v_direct, v_net_change, v_op_direct, v_inv_total, v_fin_total
  FROM (
    SELECT cf_class, cf_line, SUM(amount) AS amt
    FROM counter_alloc
    GROUP BY cf_class, cf_line
    HAVING round(SUM(amount), 2) <> 0
  ) g;

  -- Metode Tidak Langsung: Laba Bersih + Penyusutan (Non-Kas) + Perubahan Modal Kerja
  SELECT COALESCE(SUM(l.credit - l.debit), 0)
    INTO v_net_income
  FROM public.journal_lines l
  JOIN public.journal_entries e ON e.id = l.entry_id
  JOIN public.accounts a ON a.code = l.account_code
  WHERE l.org_id = p_org
    AND e.status IN ('POSTED', 'VOID')
    AND e.entry_date BETWEEN p_start_date AND p_end_date
    AND a.report_type = 'LABA_RUGI';

  SELECT COALESCE(SUM(l.debit - l.credit), 0)
    INTO v_depr
  FROM public.journal_lines l
  JOIN public.journal_entries e ON e.id = l.entry_id
  JOIN public.accounts a ON a.code = l.account_code
  WHERE l.org_id = p_org
    AND e.status IN ('POSTED', 'VOID')
    AND e.entry_date BETWEEN p_start_date AND p_end_date
    AND a.system_tag = 'depreciation_exp';

  SELECT
    COALESCE(SUM(CASE WHEN a.code = '7110' THEN l.credit - l.debit ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN a.code = '7220' THEN l.debit - l.credit ELSE 0 END), 0)
  INTO v_interest_inc, v_interest_exp
  FROM public.journal_lines l
  JOIN public.journal_entries e ON e.id = l.entry_id
  JOIN public.accounts a ON a.code = l.account_code
  WHERE l.org_id = p_org
    AND e.status IN ('POSTED', 'VOID')
    AND e.entry_date BETWEEN p_start_date AND p_end_date;

  -- Perubahan modal kerja (selain kas/bank, aset tetap, utang jangka panjang, ekuitas)
  SELECT COALESCE(SUM(l.credit - l.debit), 0)
    INTO v_wc_change
  FROM public.journal_lines l
  JOIN public.journal_entries e ON e.id = l.entry_id
  JOIN public.accounts a ON a.code = l.account_code
  WHERE l.org_id = p_org
    AND e.status IN ('POSTED', 'VOID')
    AND e.entry_date BETWEEN p_start_date AND p_end_date
    AND a.report_type = 'NERACA'
    AND a.system_tag <> 'cash_bank'
    AND a.cash_flow_class = 'OPERATING';

  v_ending_cf := round(v_beginning + v_net_change, 2);

  RETURN jsonb_build_object(
    'standard', p_standard,
    'start_date', p_start_date,
    'end_date', p_end_date,
    'cash_accounts', v_accounts,
    'direct_items', v_direct,
    'totals', jsonb_build_object(
      'operating', round(v_op_direct, 2),
      'investing', round(v_inv_total, 2),
      'financing', round(v_fin_total, 2),
      'net_change', round(v_net_change, 2)
    ),
    'indirect', jsonb_build_object(
      'net_income', round(v_net_income, 2),
      'depreciation_addback', round(v_depr, 2),
      'interest_income_adj', CASE WHEN p_standard = 'psak_118' THEN round(-v_interest_inc, 2) ELSE 0 END,
      'interest_expense_adj', CASE WHEN p_standard = 'psak_118' THEN round(v_interest_exp, 2) ELSE 0 END,
      'working_capital_change', round(v_wc_change, 2),
      'operating_total', round(v_net_income + v_depr + v_wc_change + (CASE WHEN p_standard = 'psak_118' THEN -v_interest_inc + v_interest_exp ELSE 0 END), 2)
    ),
    'beginning_cash', round(v_beginning, 2),
    'ending_cash_flow', v_ending_cf,
    'balance_sheet_cash', round(v_ending_bs, 2),
    'is_reconciled', (v_ending_cf = round(v_ending_bs, 2))
  );
END;
$fn$;

GRANT EXECUTE ON FUNCTION public.post_journal_entry(uuid, date, text, text, jsonb, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.void_journal_entry(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cash_flow_report(uuid, date, date, text) TO authenticated;

COMMIT;
