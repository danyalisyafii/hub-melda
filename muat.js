// Melda Hub — daftar file versi tambahan (versi 10 ke atas), dimuat berurutan setelah v9.js.
// Tiap ada versi baru, cukup unggah file versi itu dan file muat.js yang baru; index.html dan 404.html tidak perlu diganti lagi.
for (const file of ['v10.js?v=10.2', 'v11.js?v=11', 'v12.js?v=12.1', 'v13.js?v=13.4', 'v14.js?v=14.3']) {
  const s = document.createElement('script');
  s.src = '/' + file;
  s.async = false;   // jaga urutan
  document.body.append(s);
}
