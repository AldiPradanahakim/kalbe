# 01 — Bagian A Soal 1: Membaca Pesan Timbangan

**Bagian:** A — Soal logika (pure function)
**File:** `logic/p1.ts`
**Estimasi:** bagian dari 20 menit Bagian A

## Konteks

Bagian A adalah soal logika (pure function). Letakkan di `logic/` dengan satu file per soal (`p1.ts`, `p2.ts`, `p3.ts`). Export function dengan **nama dan urutan argumen yang persis sama** seperti di bawah: kami menjalankan test tersembunyi terhadap export Anda.

Tambahkan test untuk setiap soal. Runner apa pun boleh (`node:test`, `vitest`, `jest`, atau `assert` biasa), asalkan semua test bisa dijalankan dengan satu perintah.

## Spesifikasi

```ts
function readScaleMessage(
  raw: string,          // the JSON text received from the topic
  displayUnit: string,  // unit to show: 'kg' | 'g' | 'mg'
  decimals: number      // decimals to show, 0 to 6
): { weight: number; containerWeight: number; stable: boolean } | null
```

Contoh pesan yang valid: `{"weight": 1234.5, "containerWeight": 85.2, "unit": "g", "stable": true}`.

- Konversi `weight` dan `containerWeight` dari `unit` pesan ke `displayUnit` (`1 kg = 1000 g`, `1 g = 1000 mg`), lalu **potong** ke `decimals`. Jangan pernah mengembalikan `-0`; kembalikan `0`.
- Unit tidak case-sensitive dan boleh ada spasi di sekitarnya (`" G "` valid).
- `stable` bernilai `true` hanya jika pesan berisi `"stable": true`. Nilai lain, atau jika tidak ada, berarti `false`.
- **Kembalikan `null` dan jangan pernah throw** untuk pesan yang rusak: JSON tidak valid, `weight` atau `containerWeight` tidak ada atau bukan angka finite (teks `"12"` bukan angka), atau unit tidak dikenal (di pesan maupun di `displayUnit`). Pesan yang rusak tidak boleh membuat aplikasi crash.

## Contoh

| Pemanggilan | Hasil |
| --- | --- |
| `readScaleMessage('{"weight":1234.5678,"containerWeight":85,"unit":"g","stable":true}', 'kg', 3)` | `{ weight: 1.234, containerWeight: 0.085, stable: true }` |
| `readScaleMessage('{"weight":1199.96,"containerWeight":0,"unit":"g"}', 'kg', 3)` | `{ weight: 1.199, containerWeight: 0, stable: false }` (bukan `1.2`) |
| `readScaleMessage('{"weight":1.005,"containerWeight":0,"unit":"kg","stable":true}', 'kg', 3)` | `{ weight: 1.005, containerWeight: 0, stable: true }` |
| `readScaleMessage('ERR', 'g', 1)` | `null` |

> **Petunjuk:** di JavaScript, `1.005 * 1000` hasilnya `1004.9999999999999`, jadi kalau langsung dipotong hasilnya `1.004` (dan `0.29` punya masalah yang sama). Hilangkan dulu error kecil itu, misalnya dengan membulatkan ke 6 desimal, baru setelah itu dipotong.

## Checklist

- [ ] File `logic/p1.ts` dengan export `readScaleMessage` dan signature persis sama.
- [ ] Konversi unit dan potong desimal tanpa pembulatan ke atas; `-0` menjadi `0`.
- [ ] Unit case-insensitive dan trim spasi.
- [ ] `stable` hanya `true` jika nilainya boolean `true`.
- [ ] Mengembalikan `null` (tidak pernah throw) untuk semua input rusak.
- [ ] Test untuk Soal 1 ditambahkan dan bisa dijalankan dengan satu perintah.
