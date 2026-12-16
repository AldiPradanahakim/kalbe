# 00 — Ringkasan Tes, Aturan, dan Cara Kerja Timbangan

**Bagian:** Umum
**Perkiraan waktu total:** 60 menit
**Sesi review:** 15 menit setelah tes

## Ringkasan

Tes Teknis: Full-stack Engineer Next.js.

Anda akan membuat beberapa bagian kecil dari aplikasi yang membantu operator menimbang bahan di timbangan digital dan menyimpan hasilnya. Anda tidak perlu pengetahuan apa pun tentang timbangan: semua yang Anda butuhkan dijelaskan di dokumen ini.

| Bagian | Isi | Saran waktu |
| --- | --- | --- |
| A | Soal logika 1 sampai 3 | 20 menit |
| B | Mini project: "Weighing Station" (API dan UI) | 35 menit |
| C | README dan pengumpulan | 5 menit |

**Anda tidak diharapkan menyelesaikan semuanya.** Kerjakan berurutan, dan pastikan yang sudah Anda buat tetap berjalan. Bagian kecil yang berjalan dan punya test lebih baik daripada bagian besar yang rusak.

Setelah tes ada **sesi review selama 15 menit**. Anda menjelaskan kode Anda kepada kami, lalu kami meminta Anda membuat satu perubahan kecil secara langsung.

## Aturan

- **Bahasa pemrograman:** TypeScript (diutamakan) atau JavaScript, untuk server dan browser.
- **Tools AI boleh digunakan:** ChatGPT, Claude, Copilot, Cursor, agent, apa saja. Dengan dua syarat:
  1. Anda harus bisa menjelaskan setiap baris yang Anda kumpulkan. Di sesi review kami akan memilih beberapa baris dan bertanya "kenapa baris ini ada?".
  2. Tambahkan `AI_USAGE.md` singkat: tools apa yang Anda pakai, untuk apa, dan satu hal yang salah dari AI yang harus Anda perbaiki (atau "tidak ada", jika memang begitu).
- Internet dan dokumentasi boleh digunakan. Jangan meminta bantuan orang lain.
- Gunakan **folder baru yang kosong** di komputer Anda. Jangan clone atau menyalin project lain ke dalamnya.
- Commit secara bertahap (satu commit per soal atau fitur sudah cukup). Kami membaca history-nya.

## Cara kerja timbangan (baca ini dulu)

- **Pesan:** timbangan mengirim hasil bacaannya beberapa kali per detik, dalam bentuk pesan teks JSON ke sebuah kanal bernama (**topic**, misalnya `scales/SC-01/weight`). Aplikasi Anda melakukan **subscribe** ke topic tersebut untuk menerima pesannya. Sebagian pesan bisa rusak, dan koneksinya bisa terputus.
- **Wadah dan Zero:** bahan selalu ditimbang di dalam wadah. Operator terlebih dahulu meletakkan wadah **kosong** di timbangan lalu menekan **Zero**. Setelah itu timbangan tidak lagi menghitung berat wadah. Setiap pesan berisi `weight` (berat bahannya saja) dan `containerWeight` (berat yang tidak dihitung tadi).
- **Stabil:** saat bahan sedang dituang, angkanya terus berubah. Saat angkanya berhenti berubah, pesan berisi `"stable": true`. Hasil hanya boleh disimpan dari bacaan yang stabil.
- **Rentang yang diizinkan:** setiap barang yang ditimbang punya target dan selisih yang diizinkan dalam persen. Contoh: 250 g ±1% berarti boleh dari 247.5 g sampai 252.5 g, **kedua batas termasuk**.
- **Jangan pernah lebih dari yang sebenarnya:** jika berat harus ditampilkan dengan desimal lebih sedikit, **buang** desimal sisanya (`1.2349` menjadi `1.234`). Jangan pernah dibulatkan ke atas.

## Checklist

- [ ] Gunakan folder project baru yang kosong.
- [ ] Gunakan TypeScript (diutamakan) atau JavaScript untuk server dan browser.
- [ ] Commit secara bertahap per soal/fitur.
- [ ] Siapkan `AI_USAGE.md` sesuai aturan.
