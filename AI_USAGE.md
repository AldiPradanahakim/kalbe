# AI Usage

## Tools yang dipakai

- **omp coding agent (Model: deepseek-v4.1-flash)** — membantu menulis implementasi server (`server.ts`), UI browser (`web/app.ts`), menyalin simulator, test endpoint (`server.test.ts`), dan dokumentasi ini.

## Untuk apa

- Scaffolding API in-memory sesuai kontrak Bagian B.
- Menulis UI TypeScript sederhana tanpa framework (list, weighing screen, simulator controls, daily check).
- Menulis test `node:test` untuk endpoint lock/unlock/finish/audit.
- Review tipe dan menjalankan `tsc --noEmit` serta `npm test`.

## Kesalahan AI yang diperbaiki

- Versi awal UI membiarkan beban uji 100 g dari daily check tertinggal di timbangan, dan tombol `Place container (85 g)` tetap menganggap wadah sudah terpasang setelah `Clear scale`. Akibatnya Zero bisa diterima dengan `containerWeight = 0` dan tombol Finish tidak aktif. Diperbaiki di commit `5113dd7` dengan membersihkan skala setelah daily check lulus dan mereset status wadah saat `Clear scale`.
