# 05 — Bagian B: Server — Kontrak API

**Bagian:** B — Mini project, "Weighing Station"
**Estimasi:** bagian dari 35 menit Bagian B

## Kontrak API

**Gunakan path dan status code yang persis sama**: kami mengujinya dengan script. Semua body berupa JSON. Response error berbentuk `{ "error": "<pesan untuk operator>" }`.

| Method dan path | Body | Hasil |
| --- | --- | --- |
| `GET /api/lines` | | `200`, semua baris beserta `status` (`"Pending"` atau `"Done"`), `lockedBy` (nama atau `null`) dan `result` (atau `null`) |
| `GET /api/stock` | | `200`, misalnya `{ "MAT-A": 5, "MAT-B": 3, "MAT-C": 0.03 }` (kg) |
| `POST /api/lines/:lineId/lock` | `{ "operator" }` | `200`. Lock ulang oleh operator yang sama juga `200`. `409` jika dikunci orang lain atau sudah `Done`. `404` untuk baris yang tidak dikenal. |
| `POST /api/lines/:lineId/unlock` | `{ "operator" }` | `200`. `403` jika operator bukan pemilik lock. |
| `POST /api/lines/:lineId/finish` | `{ "operator", "weight", "containerWeight", "unit" }` | Lihat di bawah. |

`finish` melakukan pengecekan dengan urutan berikut:

1. `403`: operator bukan pemilik lock.
2. `422`: `containerWeight` tidak lebih besar dari 0 (operator belum menekan Zero dengan wadah di atas timbangan).
3. `422`: `weight`, setelah dikonversi dari `unit` ke unit baris, berada di luar rentang yang diizinkan. **Server mengecek ini sendiri. Jangan pernah percaya pada browser.**
4. `422`: stok bahan tidak cukup (stok dalam kg).
5. Selain itu `200`. Simpan `result: { weight, unit, operator, finishedAt }`, ubah `status` menjadi `"Done"`, kurangi stok sebanyak berat yang ditimbang, dan lepaskan lock.

`operator` yang tidak ada atau body yang tidak valid boleh mengembalikan `400`.

## Data awal (referensi)

```json
{
  "lines": [
    { "lineId": "L1", "material": "MAT-A", "target": 250,  "unit": "g",  "tolerancePct": 1 },
    { "lineId": "L2", "material": "MAT-B", "target": 1.2,  "unit": "kg", "tolerancePct": 0.5 },
    { "lineId": "L3", "material": "MAT-C", "target": 35.5, "unit": "g",  "tolerancePct": 2 }
  ],
  "stockKg": { "MAT-A": 5, "MAT-B": 3, "MAT-C": 0.03 }
}
```

`tolerancePct` adalah selisih yang diizinkan dalam persen. Stok `MAT-C` sengaja dibuat sedikit: Finish untuk L3 harus ditolak.

## Checklist

- [ ] `GET /api/lines` mengembalikan semua baris dengan `status`, `lockedBy`, dan `result`.
- [ ] `GET /api/stock` mengembalikan stok dalam kg.
- [ ] `POST /api/lines/:lineId/lock` menangani lock baru, lock ulang operator yang sama (`200`), konflik (`409`), dan baris tidak dikenal (`404`).
- [ ] `POST /api/lines/:lineId/unlock` mengembalikan `403` jika bukan pemilik lock.
- [ ] `POST /api/lines/:lineId/finish` mengecek urutan: lock (`403`), containerWeight (`422`), rentang berat (`422`), stok (`422`), lalu sukses (`200`).
- [ ] Finish yang sukses menyimpan `result: { weight, unit, operator, finishedAt }`, mengubah status menjadi `"Done"`, mengurangi stok, dan melepas lock.
- [ ] Response error berbentuk `{ "error": "<pesan untuk operator>" }`.
- [ ] Body/`operator` tidak valid boleh mengembalikan `400`.
- [ ] Path dan status code persis sesuai kontrak.
