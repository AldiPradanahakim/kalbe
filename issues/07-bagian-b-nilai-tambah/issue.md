# 07 — Bagian B: Nilai Tambah

**Bagian:** B — Mini project, "Weighing Station"
**Estimasi:** lanjutan Bagian B

## Nilai tambah (hanya jika semua yang wajib sudah berjalan)

- Layar pengecekan harian menggunakan **Soal 2**: timbang beban uji 100 g sebanyak 3 kali, dan blokir penimbangan sampai pengecekan lulus.
- Lock kedaluwarsa setelah 5 menit tanpa aktivitas.
- `GET /api/audit`: setiap lock, unlock dan finish beserta siapa dan kapan.
- Tampilkan rencana wadah dari **Soal 3** untuk baris dengan target besar.
- Menyimpan data (SQLite atau file JSON), atau test untuk endpoint `finish`.

## Checklist

- [ ] Semua fitur wajib Bagian B sudah berjalan sebelum mengerjakan nilai tambah.
- [ ] (Opsional) Layar pengecekan harian memakai Soal 2 dan memblokir penimbangan sampai lulus.
- [ ] (Opsional) Lock kedaluwarsa setelah 5 menit tanpa aktivitas.
- [ ] (Opsional) `GET /api/audit` mencatat lock, unlock, dan finish beserta siapa dan kapan.
- [ ] (Opsional) Rencana wadah dari Soal 3 ditampilkan untuk baris dengan target besar.
- [ ] (Opsional) Persistensi data (SQLite/file JSON) atau test endpoint `finish`.
