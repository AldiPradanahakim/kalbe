# Tes Teknis: Full-stack Engineer Next.js — Weighing Station

## Cara install

```bash
npm install
```

## Menjalankan aplikasi

```bash
npm run dev
```

Buka `http://localhost:3000` di browser. Server berjalan di port 3000 (bisa diubah lewat env `PORT`).

Fitur utama:
- Input nama operator (disimpan di `sessionStorage`, jadi dua tab bisa menjadi dua operator).
- Daily scale check 100 g × 3 memakai Soal 2; penimbangan diblokir sampai pengecekan lulus.
- Daftar baris dengan status, pengunci, dan hasil.
- Lock/unlock/finish dengan pengecekan server-side (urutan 403 → 422 containerWeight → 422 rentang → 422 stok → 200).
- Layar penimbangan: berat live dari simulator via `readScaleMessage`, status `UNDER` / `IN RANGE` / `OVER`, peringatan `No signal` > 2 detik, tombol simulator dan Zero, tombol Finish yang hanya aktif saat syarat terpenuhi.
- Nilai tambah: lock kedaluwarsa 5 menit, `GET /api/audit`, rencana wadah dari `planContainers`, dan test endpoint `finish`.

## Menjalankan test

```bash
npm test
npm run typecheck
```

`npm test` menjalankan test Soal 1–3 di `logic/*.test.ts` dan test endpoint server di `server.test.ts`.

## Yang belum selesai / rencana jika ada waktu lebih

- Penyimpanan masih di memory (restart mereset data); rencana berikutnya: persist ke SQLite atau file JSON.
- Daily check disimpan di `localStorage` browser dan belum tercatat di server/audit.
- Belum ada test otomatis untuk UI browser; verifikasi UI dilakukan manual/headless.
- Lock expiry 5 menit dicek saat ada request ke API (belum ada timer aktif di background).
