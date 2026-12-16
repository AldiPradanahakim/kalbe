# 06 — Bagian B: Browser — Fitur Wajib

**Bagian:** B — Mini project, "Weighing Station"
**Estimasi:** bagian dari 35 menit Bagian B
**Prasyarat:** Soal 1 (`readScaleMessage`), server API, dan `scale-simulator.ts`

## Wajib ada

1. Input **nama operator**, disimpan di `sessionStorage`.
2. **Daftar baris** dari `GET /api/lines`: material, target, unit, status, dan siapa yang sedang mengunci.
3. **Pilih baris:** panggil `lock`. Jika `409`, tampilkan pesan dari server (misalnya "locked by budi") dan tetap di halaman daftar.
4. **Layar penimbangan** untuk baris yang dikunci: target, minimum dan maksimum dalam unit baris, ditambah tombol **Cancel** yang memanggil `unlock`.
5. **Berat live:** subscribe ke `scale.topic` dan proses setiap pesan dengan function **Soal 1** Anda, dalam unit baris (3 desimal untuk kg, 1 desimal untuk g). Abaikan `null` (pesan rusak tidak boleh mengubah tampilan). Unsubscribe saat layar penimbangan ditutup.
6. **Status:** `UNDER` / `IN RANGE` / `OVER`, masing-masing dengan warnanya sendiri, dan peringatan **"No signal"** jika tidak ada pesan valid selama lebih dari 2 detik.
7. **Tombol simulator** sebagai tangan operator: `Place container (85 g)`, `+100 g`, `+10 g`, `+1 g`, `+0.1 g`, `-10 g`, `-1 g`, `Clear scale`, serta switch `Online` dan `Glitch`.
8. Tombol **Zero** (memanggil `scale.zero()`). Jika timbangan menolak karena beratnya masih bergerak, beri tahu operator.
9. Tombol **Finish**, aktif **hanya** jika wadah sudah di-Zero (`containerWeight > 0`), bacaan stabil, berat dalam rentang yang diizinkan, dan ada sinyal. Tombol ini memanggil `finish`, menampilkan error dari server jika ada, dan kembali ke daftar yang sudah diperbarui jika berhasil.

## Checklist

- [ ] Input nama operator tersimpan di `sessionStorage` dan dikirim di setiap request.
- [ ] Daftar baris menampilkan material, target, unit, status, dan pengunci.
- [ ] Memilih baris memanggil `lock`; `409` menampilkan pesan server dan tetap di daftar.
- [ ] Layar penimbangan menampilkan target, min/max dalam unit baris, dan tombol Cancel yang memanggil `unlock`.
- [ ] Berat live memakai `readScaleMessage` dari Soal 1, mengabaikan `null`, dan unsubscribe saat layar ditutup.
- [ ] Status `UNDER` / `IN RANGE` / `OVER` punya warna sendiri; "No signal" muncul jika tidak ada pesan valid > 2 detik.
- [ ] Semua tombol simulator dan switch Online/Glitch tersedia.
- [ ] Tombol Zero memanggil `scale.zero()` dan memberi tahu operator jika ditolak.
- [ ] Tombol Finish hanya aktif saat syarat terpenuhi, menangani error server, dan kembali ke daftar terbaru saat sukses.
