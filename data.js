// Melda Hub — pustaka bawaan. Disalin ke database tiap WO saat pertama dipakai, lalu bebas diedit di menu Database.
// Nama dan urutan prosesi adat bisa berbeda antar daerah dan keluarga: anggap ini titik awal, bukan aturan baku.

const STAGE_SEED = [['Belum mulai', false], ['Dikerjakan', false], ['Menunggu konfirmasi', false], ['Selesai', true]];

// [nama role, penjelasan]
const ROLE_SEED = [
  ['Project Manager', 'Penanggung jawab utama acara: menyusun rencana kerja, memimpin tim, menjadi penghubung utama dengan klien dan vendor, serta mengambil keputusan di hari-H.'],
  ['Conceptor', 'Merancang konsep dan tema acara (alur, dekorasi, nuansa), lalu memastikan pelaksanaan di lapangan sesuai konsep yang disetujui klien.'],
  ['Finance', 'Mengelola anggaran acara, termin pembayaran klien, pembayaran vendor, dan laporan keuangan.'],
  ['Team Leader', 'Memimpin kru di lapangan: membagi tugas, memantau tiap PIC, dan memastikan pekerjaan berjalan sesuai rundown.'],
  ['Bride & Groom Assistant', 'Mendampingi pengantin sepanjang acara: jadwal rias dan busana, makan dan minum, barang pribadi, serta arahan saat prosesi.'],
  ['Family PIC', 'Mendampingi keluarga inti: memastikan hadir tepat waktu, posisi saat prosesi, busana, dan urutan sesi foto keluarga.'],
  ['Stage Manager', 'Mengatur jalannya acara di panggung atau pelaminan: memberi aba-aba ke MC, musik, dan pengisi acara sesuai rundown.'],
  ['LO MC & Entertainment', 'Penghubung dengan MC, band, penari, dan pengisi acara: menyampaikan brief, cue, dan memenuhi kebutuhan mereka.'],
  ['VIP PIC', 'Menyambut dan mendampingi tamu VIP: tempat duduk, alur salam dengan pengantin, dan hidangan khusus.'],
  ['Food & Beverage PIC', 'Mengawasi katering: jumlah porsi, waktu buka hidangan, isi ulang, serta hidangan keluarga dan VIP.'],
  ['Tools PIC', 'Menyiapkan dan menjaga perlengkapan prosesi dan properti (baki, cincin, mahar, alat adat), dari loading sampai dikembalikan.'],
  ['Runner', 'Kru serbaguna untuk kebutuhan mendadak: mengantar barang, memanggil orang, dan membantu divisi lain.'],
  ['LO Vendor', 'Memastikan semua vendor datang, loading, dan bekerja sesuai jadwal dan kontrak, serta menjadi kontak vendor di hari-H.'],
  ['Guest Relation', 'Mengatur meja penerima tamu, buku tamu, kotak amplop, suvenir, dan alur antrean tamu.'],
  ['Usher', 'Mengarahkan tamu ke tempat duduk, antrean salam, dan area makan.'],
  ['Time Keeper', 'Menjaga waktu tiap sesi dan memberi tanda ke Stage Manager bila acara mundur dari rundown.'],
  ['Dokumentasi PIC', 'Mendampingi fotografer dan videografer: daftar foto wajib, urutan foto keluarga, dan momen penting yang tidak boleh terlewat.'],
  ['Ceremony PIC', 'Menyiapkan prosesi akad atau pemberkatan: berkas, penghulu atau pemuka agama, saksi, mahar, dan tata tempat.'],
  ['Decoration PIC', 'Mengawasi pemasangan dan pembongkaran dekorasi sesuai desain dan jadwal venue.'],
  ['Transport & Logistik PIC', 'Mengatur kendaraan pengantin, keluarga, dan tamu, serta parkir dan jalur loading barang.'],
  ['Makeup & Wardrobe PIC', 'Mengatur jadwal rias dan busana pengantin, keluarga, dan pendamping, termasuk retouch di sela acara.'],
  ['Show Director', 'Mengarahkan keseluruhan pertunjukan dari sisi kreatif dan teknis: tata suara, cahaya, layar, dan transisi antarsesi.']
];

// tradisi: [[kegiatan, keterangan, peralatan, [roles yang bekerja]]]
const ACTIVITY_SEED = {
  'Islam (akad nikah)': [
    ['Kedatangan rombongan pengantin pria', 'Rombongan mempelai pria tiba dan disambut keluarga mempelai wanita.', 'Payung, kalung bunga, hantaran', ['Family PIC', 'Team Leader', 'Runner']],
    ['Pembukaan dan pembacaan ayat suci Al-Qur\'an', 'MC membuka acara, dilanjutkan tilawah dan saritilawah.', 'Mikrofon, Al-Qur\'an, meja akad', ['LO MC & Entertainment', 'Ceremony PIC']],
    ['Khutbah nikah', 'Nasihat pernikahan dari penghulu atau ustaz sebelum ijab kabul.', 'Mikrofon, kursi akad', ['Ceremony PIC', 'Stage Manager']],
    ['Ijab kabul', 'Wali menikahkan dan mempelai pria mengucapkan kabul di hadapan dua saksi.', 'Meja akad, mikrofon, teks ijab kabul, berkas KUA', ['Ceremony PIC', 'Bride & Groom Assistant', 'Dokumentasi PIC']],
    ['Doa nikah', 'Doa bersama setelah akad dinyatakan sah.', 'Mikrofon', ['Ceremony PIC']],
    ['Penyerahan mahar dan tukar cincin', 'Mempelai pria menyerahkan mahar, lalu kedua mempelai saling memasangkan cincin.', 'Mahar, kotak cincin, baki', ['Tools PIC', 'Bride & Groom Assistant', 'Dokumentasi PIC']],
    ['Penandatanganan buku nikah', 'Mempelai, wali, dan saksi menandatangani dokumen, lalu serah terima buku nikah.', 'Buku nikah, pena, berkas KUA', ['Ceremony PIC', 'Dokumentasi PIC']],
    ['Sungkem kepada orang tua', 'Pengantin memohon doa restu kepada kedua orang tua.', 'Kursi orang tua, bantal sungkem, tisu', ['Family PIC', 'Bride & Groom Assistant', 'Dokumentasi PIC']],
    ['Foto bersama keluarga', 'Sesi foto pengantin dengan keluarga inti dan keluarga besar.', 'Daftar urutan foto', ['Dokumentasi PIC', 'Family PIC']]
  ],
  'Kristen Protestan': [
    ['Prosesi masuk gereja', 'Pengantin, orang tua, dan pengiring memasuki ruang ibadah.', 'Buket, bunga tabur, musik pengiring', ['Ceremony PIC', 'Bride & Groom Assistant']],
    ['Pujian dan doa pembukaan', 'Jemaat menyanyi dan pendeta membuka ibadah.', 'Lembar tata ibadah, mikrofon', ['LO MC & Entertainment']],
    ['Pembacaan Alkitab dan khotbah', 'Pendeta menyampaikan firman untuk kedua mempelai.', 'Alkitab, mimbar', ['Ceremony PIC']],
    ['Janji nikah', 'Kedua mempelai mengucapkan janji di hadapan Tuhan dan jemaat.', 'Teks janji, mikrofon', ['Ceremony PIC', 'Dokumentasi PIC']],
    ['Tukar cincin', 'Kedua mempelai saling memasangkan cincin sebagai tanda janji.', 'Cincin, bantal cincin', ['Tools PIC', 'Bride & Groom Assistant']],
    ['Peneguhan dan pemberkatan', 'Pendeta meneguhkan dan memberkati pernikahan.', 'Bangku berlutut', ['Ceremony PIC', 'Dokumentasi PIC']],
    ['Penandatanganan akta dan catatan sipil', 'Mempelai dan saksi menandatangani dokumen gereja dan catatan sipil.', 'Akta, pena, meja', ['Ceremony PIC']],
    ['Doa syafaat dan berkat penutup', 'Doa bagi keluarga baru, ditutup dengan berkat.', '', ['Ceremony PIC']],
    ['Prosesi keluar dan foto bersama', 'Pengantin keluar diiringi pujian, dilanjutkan sesi foto.', 'Bunga tabur', ['Dokumentasi PIC', 'Family PIC']]
  ],
  'Katolik': [
    ['Perarakan masuk', 'Imam, petugas liturgi, dan kedua mempelai berarak menuju altar.', 'Buket, lilin, musik liturgi', ['Ceremony PIC', 'Bride & Groom Assistant']],
    ['Liturgi Sabda dan homili', 'Bacaan Kitab Suci dan homili dari imam.', 'Teks misa, mikrofon', ['Ceremony PIC']],
    ['Janji perkawinan', 'Kedua mempelai mengucapkan janji di hadapan imam dan dua saksi.', 'Teks janji, Kitab Suci', ['Ceremony PIC', 'Dokumentasi PIC']],
    ['Pemberkatan dan pengenaan cincin', 'Imam memberkati cincin, lalu mempelai saling mengenakannya.', 'Cincin, air suci', ['Tools PIC', 'Bride & Groom Assistant']],
    ['Liturgi Ekaristi', 'Perayaan Ekaristi bila pernikahan dirayakan dalam misa.', 'Persembahan', ['Ceremony PIC']],
    ['Doa di hadapan Bunda Maria', 'Mempelai berdoa dan mempersembahkan bunga di depan patung Maria.', 'Buket bunga, lilin', ['Bride & Groom Assistant', 'Dokumentasi PIC']],
    ['Penandatanganan dokumen', 'Penandatanganan dokumen gereja dan catatan sipil oleh mempelai dan saksi.', 'Dokumen, pena, meja', ['Ceremony PIC']],
    ['Berkat penutup dan perarakan keluar', 'Imam memberi berkat penutup, pengantin berarak keluar.', 'Bunga tabur', ['Dokumentasi PIC', 'Family PIC']]
  ],
  'Hindu (Bali)': [
    ['Ngekeb', 'Calon mempelai wanita dipersiapkan dan dibersihkan sebelum hari upacara.', 'Lulur, air kembang, kain kuning', ['Bride & Groom Assistant', 'Makeup & Wardrobe PIC']],
    ['Mungkah lawang', 'Mempelai pria menjemput mempelai wanita; pintu kamar diketuk sebagai tanda permohonan.', 'Kain kuning, uang kepeng, tembang', ['Ceremony PIC', 'Family PIC']],
    ['Mesegeh agung', 'Penyambutan mempelai wanita di kediaman mempelai pria.', 'Banten, uang kepeng satakan', ['Ceremony PIC', 'Tools PIC']],
    ['Mekala-kalaan (madengen-dengen)', 'Penyucian kedua mempelai, ditutup dengan memutus benang.', 'Banten, sanggar pesaksi, benang, tikeh dadakan', ['Ceremony PIC', 'Tools PIC', 'Dokumentasi PIC']],
    ['Mewidhi widana (natab banten beduur)', 'Peresmian pernikahan di sanggah atau merajan, dipimpin pemangku atau sulinggih.', 'Banten, tirta, dupa', ['Ceremony PIC', 'Family PIC']],
    ['Mejauman (ngabe tipat bantal)', 'Kunjungan ke keluarga mempelai wanita untuk berpamitan kepada leluhur.', 'Tipat bantal, hantaran', ['Family PIC', 'Transport & Logistik PIC']],
    ['Mepamit', 'Mempelai wanita berpamitan di merajan keluarganya.', 'Banten pamitan', ['Family PIC', 'Dokumentasi PIC']]
  ],
  'Buddha': [
    ['Persembahan di altar', 'Mempelai menyalakan lilin dan dupa serta mempersembahkan bunga di altar Buddha.', 'Lilin, dupa, bunga, buah', ['Ceremony PIC', 'Tools PIC']],
    ['Pembacaan Vandana, Tisarana, dan Pancasila', 'Penghormatan, pernyataan berlindung, dan lima sila, dipimpin pandita.', 'Buku paritta, mikrofon', ['Ceremony PIC']],
    ['Ikrar perkawinan', 'Kedua mempelai mengucapkan ikrar.', 'Teks ikrar', ['Ceremony PIC', 'Dokumentasi PIC']],
    ['Pemasangan cincin', 'Kedua mempelai saling memasangkan cincin.', 'Cincin, baki', ['Tools PIC', 'Bride & Groom Assistant']],
    ['Pengikatan pita kuning dan pemakaian kain kuning', 'Simbol penyatuan kedua mempelai; pelaksanaannya mengikuti tradisi vihara setempat.', 'Pita kuning, kain kuning', ['Ceremony PIC', 'Family PIC']],
    ['Pemercikan air pemberkatan', 'Pandita atau bhikkhu memercikkan air pemberkatan kepada mempelai.', 'Air pemberkatan, bunga', ['Ceremony PIC']],
    ['Wejangan dan paritta pemberkatan', 'Nasihat perkawinan dan pembacaan paritta pemberkatan.', 'Buku paritta', ['Ceremony PIC']],
    ['Penandatanganan dan penutup', 'Penandatanganan surat perkawinan, ditutup dengan penghormatan.', 'Dokumen, pena', ['Ceremony PIC', 'Dokumentasi PIC']]
  ],
  'Konghucu': [
    ['Sembahyang kepada Tian dan Nabi Kongzi', 'Mempelai bersembahyang di altar, dipimpin rohaniwan.', 'Dupa, lilin, altar', ['Ceremony PIC', 'Tools PIC']],
    ['Peneguhan pernikahan (Liep Gwan)', 'Mempelai mengucapkan ikrar peneguhan di hadapan altar.', 'Teks peneguhan', ['Ceremony PIC', 'Dokumentasi PIC']],
    ['Pembacaan surat doa dan nasihat rohaniwan', 'Rohaniwan membacakan doa dan memberi nasihat perkawinan.', 'Surat doa, mikrofon', ['Ceremony PIC']],
    ['Penghormatan kepada orang tua', 'Mempelai memberi hormat kepada orang tua kedua belah pihak.', 'Kursi orang tua', ['Family PIC', 'Dokumentasi PIC']],
    ['Penandatanganan surat peneguhan', 'Mempelai dan saksi menandatangani surat peneguhan.', 'Dokumen, pena', ['Ceremony PIC']]
  ],
  'Tionghoa': [
    ['Sangjit (seserahan)', 'Keluarga pria membawa hantaran dalam nampan ke keluarga wanita; sebagian dikembalikan.', 'Nampan merah, hantaran, angpao', ['Family PIC', 'Tools PIC']],
    ['Penjemputan pengantin wanita', 'Mempelai pria menjemput, sering disertai permainan penghalang dari pendamping wanita.', 'Angpao, buket', ['Bride & Groom Assistant', 'Dokumentasi PIC']],
    ['Tea pai (upacara teh)', 'Pengantin menyuguhkan teh kepada orang tua dan kerabat yang lebih tua, lalu menerima angpao atau perhiasan.', 'Set teh, nampan, bantal berlutut, angpao', ['Family PIC', 'Tools PIC', 'Dokumentasi PIC']],
    ['Toast bersama (yam seng)', 'Bersulang bersama tamu di resepsi.', 'Gelas, minuman', ['Stage Manager', 'Food & Beverage PIC']]
  ],
  'Adat Jawa': [
    ['Pasang tarub, bleketepe, dan tuwuhan', 'Memasang anyaman daun kelapa dan tetumbuhan di gerbang rumah sebagai tanda hajat.', 'Bleketepe, janur, pisang raja, tebu, cengkir', ['Decoration PIC', 'Tools PIC']],
    ['Siraman', 'Calon pengantin dimandikan oleh orang tua dan para sesepuh.', 'Air dari tujuh sumber, kembang setaman, gayung, kendi, kain', ['Ceremony PIC', 'Tools PIC', 'Family PIC']],
    ['Dodol dawet', 'Orang tua menjual dawet kepada tamu dengan alat bayar pecahan genting.', 'Dawet, kreweng, payung', ['Family PIC', 'Tools PIC']],
    ['Midodareni', 'Malam sebelum akad; calon pengantin wanita berdiam ditemani keluarga dan menerima kunjungan keluarga pria.', 'Kembar mayang, hantaran', ['Family PIC', 'Ceremony PIC']],
    ['Srah-srahan', 'Penyerahan hantaran dari keluarga mempelai pria.', 'Hantaran, pisang sanggan', ['Family PIC', 'Tools PIC']],
    ['Panggih: balangan gantal', 'Kedua pengantin saling melempar gantal (lintingan sirih).', 'Gantal, kembar mayang', ['Ceremony PIC', 'Tools PIC', 'Dokumentasi PIC']],
    ['Ngidak tigan dan wijikan', 'Mempelai pria menginjak telur, lalu mempelai wanita membasuh kakinya.', 'Telur, bokor, air kembang', ['Tools PIC', 'Bride & Groom Assistant']],
    ['Sinduran dan bobot timbang', 'Ayah menuntun pengantin dengan kain sindur, lalu memangku keduanya.', 'Kain sindur', ['Family PIC', 'Ceremony PIC']],
    ['Kacar-kucur', 'Mempelai pria menuangkan biji-bijian dan uang logam ke pangkuan mempelai wanita.', 'Perlengkapan kacar-kucur, kain', ['Tools PIC', 'Dokumentasi PIC']],
    ['Dulangan (dahar klimah)', 'Kedua pengantin saling menyuapi.', 'Nasi kuning, piring, sendok', ['Tools PIC', 'Food & Beverage PIC']],
    ['Sungkeman', 'Pengantin sungkem kepada orang tua dan sesepuh.', 'Kursi orang tua, tisu', ['Family PIC', 'Dokumentasi PIC']],
    ['Kirab', 'Pengantin berjalan keluar-masuk pelaminan diiringi pengiring, biasanya untuk berganti busana.', 'Payung, pengiring, musik gamelan', ['Stage Manager', 'Bride & Groom Assistant']]
  ],
  'Adat Sunda': [
    ['Ngebakan (siraman)', 'Calon pengantin dimandikan oleh orang tua dan sesepuh.', 'Air kembang, gayung, kain', ['Ceremony PIC', 'Tools PIC']],
    ['Ngeuyeuk seureuh', 'Nasihat berumah tangga dengan perlengkapan sirih, dipimpin pangeuyeuk.', 'Sirih, pinang, kain, lilin', ['Ceremony PIC', 'Tools PIC']],
    ['Mapag panganten', 'Penyambutan pengantin pria oleh Ki Lengser dan para penari.', 'Payung, penari, musik degung', ['LO MC & Entertainment', 'Stage Manager']],
    ['Seserahan', 'Penyerahan hantaran dari keluarga mempelai pria.', 'Hantaran', ['Family PIC', 'Tools PIC']],
    ['Sawer', 'Orang tua menabur beras, kunyit, uang logam, dan permen diiringi kidung.', 'Bokor sawer, payung', ['Tools PIC', 'LO MC & Entertainment']],
    ['Nincak endog', 'Mempelai pria menginjak telur, lalu mempelai wanita membasuh kakinya.', 'Telur, kendi, elekan', ['Tools PIC', 'Bride & Groom Assistant']],
    ['Meuleum harupat', 'Batang lidi dibakar lalu dipadamkan sebagai lambang meredam amarah.', 'Harupat, lilin, kendi', ['Tools PIC']],
    ['Buka pintu', 'Dialog berbalas pantun di depan pintu sebelum pengantin pria masuk.', 'Mikrofon', ['LO MC & Entertainment', 'Ceremony PIC']],
    ['Huap lingkung dan pabetot bakakak', 'Kedua pengantin saling menyuapi, lalu tarik-menarik ayam bakakak.', 'Nasi kuning, bakakak hayam', ['Tools PIC', 'Food & Beverage PIC']],
    ['Sungkeman', 'Pengantin sungkem kepada orang tua.', 'Kursi orang tua, tisu', ['Family PIC', 'Dokumentasi PIC']]
  ],
  'Adat Madura': [
    ['Nyalabar', 'Penjajakan awal: keluarga pria mencari tahu dan menyampaikan niat kepada keluarga wanita.', '', ['Family PIC']],
    ['Lamaran dan bhan-ghibhan', 'Rombongan keluarga pria datang melamar dengan membawa seserahan.', 'Hantaran, kendaraan rombongan', ['Family PIC', 'Tools PIC', 'Transport & Logistik PIC']],
    ['Akad nikah (kabin)', 'Selamatan dan akad nikah, dipimpin pemuka agama atau penghulu.', 'Meja akad, mikrofon, berkas KUA', ['Ceremony PIC', 'Dokumentasi PIC']],
    ['Mokka\' blabar', 'Tradisi membuka penghalang sebelum pengantin pria masuk, diiringi musik dan dialog. Dikenal terutama di Sumenep.', 'Tali penghalang, musik saronen', ['LO MC & Entertainment', 'Ceremony PIC']],
    ['Mantan (resepsi)', 'Pesta pernikahan dengan pengantin di pelaminan.', 'Pelaminan, sound system', ['Stage Manager', 'Guest Relation']],
    ['Main manten', 'Kunjungan pengantin ke keluarga pihak lain setelah pesta.', 'Kendaraan, hantaran', ['Family PIC', 'Transport & Logistik PIC']]
  ],
  'Adat Minangkabau': [
    ['Maminang dan batimbang tando', 'Lamaran dan pertukaran tanda ikatan antara dua keluarga.', 'Sirih lengkap, benda tanda', ['Family PIC']],
    ['Malam bainai', 'Memasang inai di kuku calon mempelai wanita pada malam sebelum akad.', 'Inai, busana adat, payung', ['Makeup & Wardrobe PIC', 'Family PIC']],
    ['Manjapuik marapulai', 'Menjemput mempelai pria secara adat ke rumah mempelai wanita.', 'Sirih lengkap, payung kuning, busana adat', ['Family PIC', 'Transport & Logistik PIC']],
    ['Penyambutan di rumah anak daro', 'Rombongan disambut tari dan taburan beras kuning.', 'Beras kuning, carano, penari', ['LO MC & Entertainment', 'Tools PIC']],
    ['Basandiang di pelaminan', 'Kedua pengantin duduk bersanding menerima tamu.', 'Pelaminan', ['Stage Manager', 'Guest Relation']],
    ['Manikam jajak', 'Kunjungan pengantin ke rumah orang tua mempelai pria setelah pernikahan.', 'Hantaran', ['Family PIC']]
  ],
  'Adat Batak Toba': [
    ['Marhusip dan marhata sinamot', 'Perundingan keluarga tentang rencana pesta dan sinamot.', '', ['Family PIC']],
    ['Martumpol', 'Ikat janji kedua calon mempelai di gereja.', 'Dokumen gereja', ['Ceremony PIC']],
    ['Martonggo raja', 'Rapat keluarga dan kerabat untuk persiapan pesta adat.', '', ['Family PIC', 'Project Manager']],
    ['Pemberkatan nikah', 'Pemberkatan di gereja (manjalo pasu-pasu parbagason).', 'Cincin, dokumen', ['Ceremony PIC', 'Dokumentasi PIC']],
    ['Pesta unjuk', 'Pesta adat dengan pembagian jambar dan penyerahan hidangan adat.', 'Jambar, dengke, tikar', ['Stage Manager', 'Food & Beverage PIC', 'Family PIC']],
    ['Mangulosi', 'Pemberian ulos kepada pengantin oleh pihak hula-hula dan kerabat.', 'Ulos', ['Family PIC', 'Tools PIC', 'Dokumentasi PIC']],
    ['Paulak une dan maningkir tangga', 'Kunjungan balasan antar keluarga setelah pesta.', 'Hantaran', ['Family PIC']]
  ],
  'Adat Betawi': [
    ['Ngelamar dan bawa tande putus', 'Lamaran, lalu penyerahan tanda bahwa calon mempelai wanita sudah terikat.', 'Hantaran', ['Family PIC']],
    ['Arak-arakan pengantin pria', 'Rombongan pengantin pria diarak dengan rebana, kembang kelapa, dan roti buaya.', 'Rebana, kembang kelapa, roti buaya', ['LO MC & Entertainment', 'Transport & Logistik PIC']],
    ['Buka palang pintu', 'Adu pantun dan silat sebelum rombongan pria diizinkan masuk.', 'Mikrofon, pesilat, rebana', ['LO MC & Entertainment', 'Stage Manager']],
    ['Di puade', 'Kedua pengantin duduk di pelaminan.', 'Pelaminan', ['Stage Manager', 'Guest Relation']]
  ],
  'Adat Bugis-Makassar': [
    ['Mappettuada', 'Kedua keluarga memutuskan hari pernikahan, mahar, dan uang belanja.', '', ['Family PIC']],
    ['Mappacci', 'Malam penyucian calon pengantin dengan daun pacar.', 'Daun pacci, bantal, sarung, lilin', ['Ceremony PIC', 'Tools PIC']],
    ['Mappenre botting', 'Mengantar pengantin pria ke rumah mempelai wanita.', 'Kendaraan, hantaran', ['Family PIC', 'Transport & Logistik PIC']],
    ['Mappasikarawa', 'Sentuhan pertama pengantin pria kepada pengantin wanita setelah akad.', '', ['Ceremony PIC', 'Dokumentasi PIC']],
    ['Tudang botting', 'Pengantin duduk bersanding menerima tamu.', 'Pelaminan', ['Stage Manager', 'Guest Relation']],
    ['Mapparola', 'Kunjungan balasan pengantin ke rumah keluarga pria.', 'Kendaraan, hantaran', ['Family PIC', 'Transport & Logistik PIC']]
  ],
  'Resepsi umum': [
    ['Persiapan dan rias pengantin', 'Rias, busana, dan sesi foto sebelum acara.', 'Ruang rias, busana, aksesori', ['Makeup & Wardrobe PIC', 'Bride & Groom Assistant']],
    ['Penerimaan tamu', 'Tamu mengisi buku tamu dan menerima suvenir.', 'Buku tamu, kotak amplop, suvenir', ['Guest Relation', 'Usher']],
    ['Kirab masuk pengantin', 'Pengantin dan keluarga memasuki ruang resepsi.', 'Musik pengiring, payung, bunga tabur', ['Stage Manager', 'Bride & Groom Assistant', 'LO MC & Entertainment']],
    ['Sambutan keluarga', 'Perwakilan keluarga menyampaikan sambutan.', 'Mikrofon', ['LO MC & Entertainment', 'Family PIC']],
    ['Doa', 'Doa bersama untuk pengantin.', 'Mikrofon', ['LO MC & Entertainment']],
    ['Potong kue atau tumpeng', 'Pengantin memotong kue atau tumpeng dan menyuapi orang tua.', 'Kue atau tumpeng, pisau, piring', ['Tools PIC', 'Food & Beverage PIC']],
    ['Salam dan foto dengan tamu', 'Tamu naik ke pelaminan untuk memberi selamat dan berfoto.', 'Jalur antrean', ['Usher', 'Dokumentasi PIC', 'VIP PIC']],
    ['Hiburan', 'Penampilan band, penyanyi, atau tari.', 'Sound system, daftar lagu', ['LO MC & Entertainment', 'Show Director']],
    ['Lempar bunga', 'Pengantin melempar buket kepada tamu.', 'Buket lempar', ['Stage Manager', 'Dokumentasi PIC']],
    ['Foto bersama keluarga dan kerabat', 'Sesi foto sesuai daftar urutan.', 'Daftar urutan foto', ['Dokumentasi PIC', 'Family PIC']],
    ['Penutupan', 'MC menutup acara; pengantin meninggalkan ruangan.', 'Mikrofon', ['LO MC & Entertainment', 'Stage Manager']]
  ]
};

// [kategori, isian, untuk siapa: klien (tampil ke mempelai) atau internal]
const CHECK_SEED = [
  ['Administrasi', 'Surat pengantar RT/RW dan kelurahan', 'klien'],
  ['Administrasi', 'Formulir nikah N1, N2, dan N4', 'klien'],
  ['Administrasi', 'Pas foto 2x3 dan 4x6 latar biru', 'klien'],
  ['Administrasi', 'Fotokopi KTP, KK, dan akta lahir kedua mempelai', 'klien'],
  ['Administrasi', 'Fotokopi KTP orang tua dan dua saksi', 'klien'],
  ['Administrasi', 'Surat numpang nikah (bila beda domisili)', 'klien'],
  ['Administrasi', 'Pendaftaran ke KUA atau catatan sipil', 'klien'],
  ['Administrasi', 'Bimbingan pranikah dan surat keterangan sehat', 'klien'],
  ['Konsep dan anggaran', 'Tentukan tanggal utama dan cadangan', 'klien'],
  ['Konsep dan anggaran', 'Tentukan konsep, tema, dan warna', 'klien'],
  ['Konsep dan anggaran', 'Tentukan perkiraan jumlah tamu', 'klien'],
  ['Konsep dan anggaran', 'Tetapkan target anggaran', 'klien'],
  ['Vendor', 'Booking venue', 'klien'],
  ['Vendor', 'Booking katering dan test food', 'klien'],
  ['Vendor', 'Booking rias dan busana', 'klien'],
  ['Vendor', 'Booking dekorasi', 'klien'],
  ['Vendor', 'Booking dokumentasi', 'klien'],
  ['Vendor', 'Booking MC dan hiburan', 'klien'],
  ['Vendor', 'Telepon vendor: minta penawaran harga', 'internal'],
  ['Vendor', 'Survei venue dan alur tamu', 'internal'],
  ['Vendor', 'Cek kontrak dan DP semua vendor', 'internal'],
  ['Vendor', 'Technical meeting bersama semua vendor', 'internal'],
  ['Vendor', 'Konfirmasi ulang semua vendor H-7', 'internal'],
  ['Busana dan rias', 'Fitting pertama busana pengantin', 'klien'],
  ['Busana dan rias', 'Fitting busana orang tua dan keluarga', 'klien'],
  ['Busana dan rias', 'Tes rias', 'klien'],
  ['Busana dan rias', 'Fitting terakhir', 'klien'],
  ['Undangan dan tamu', 'Susun daftar tamu', 'klien'],
  ['Undangan dan tamu', 'Pesan undangan dan suvenir', 'klien'],
  ['Undangan dan tamu', 'Sebar undangan tahap pertama', 'klien'],
  ['Undangan dan tamu', 'Sebar undangan tahap kedua', 'klien'],
  ['Keluarga dan adat', 'Rapat keluarga: rundown dan petugas', 'klien'],
  ['Keluarga dan adat', 'Tentukan wali, saksi, dan petugas penerima tamu', 'klien'],
  ['Keluarga dan adat', 'Siapkan cincin, mahar, dan seserahan', 'klien'],
  ['Keluarga dan adat', 'Serahkan barang seserahan ke penghias', 'klien'],
  ['Dokumentasi', 'Sesi foto prewedding', 'klien'],
  ['Dokumentasi', 'Pilih foto untuk dicetak', 'klien'],
  ['Dokumentasi', 'Susun daftar foto wajib di hari-H', 'internal'],
  ['Keuangan', 'Tagih DP klien', 'internal'],
  ['Keuangan', 'Tagih termin kedua klien', 'internal'],
  ['Keuangan', 'Tagih pelunasan klien', 'internal'],
  ['Keuangan', 'Pelunasan semua vendor', 'internal'],
  ['Tim internal', 'Susun rundown final', 'internal'],
  ['Tim internal', 'Bagi tugas dan jobdesk kru', 'internal'],
  ['Tim internal', 'Briefing kru', 'internal'],
  ['Tim internal', 'Cek perlengkapan prosesi', 'internal'],
  ['Tim internal', 'Siapkan emergency kit', 'internal'],
  ['Tim internal', 'Gladi bersih', 'internal'],
  ['Hari-H', 'Loading dekorasi di venue', 'internal'],
  ['Hari-H', 'Antar suvenir ke venue', 'internal'],
  ['Hari-H', 'Cek sound system dan pencahayaan', 'internal'],
  ['Hari-H', 'Siapkan barang pribadi pengantin', 'klien'],
  ['Pasca-acara', 'Kembalikan busana dan properti sewaan', 'internal'],
  ['Pasca-acara', 'Evaluasi tim dan laporan akhir ke klien', 'internal']
];
