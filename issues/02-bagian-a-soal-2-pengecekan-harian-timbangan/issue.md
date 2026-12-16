# 02 — Bagian A Soal 2: Pengecekan Harian Timbangan

**Bagian:** A — Soal logika (pure function)
**File:** `logic/p2.ts`
**Estimasi:** bagian dari 20 menit Bagian A

## Konteks

Letakkan di `logic/` dengan satu file per soal (`p1.ts`, `p2.ts`, `p3.ts`). Export function dengan **nama dan urutan argumen yang persis sama** seperti di bawah: kami menjalankan test tersembunyi terhadap export Anda. Tambahkan test yang bisa dijalankan dengan satu perintah.

Setiap pagi, sebelum timbangan dipakai, operator menimbang **beban uji yang beratnya sudah diketahui pasti** (misalnya tepat 100 g) beberapa kali. Timbangan lulus jika rata-ratanya cukup dekat dengan berat yang diketahui itu.

## Spesifikasi

```ts
function dailyScaleCheck(
  readings: number[],    // what the scale showed for the test weight, each time
  knownWeight: number,   // the exact weight of the test weight, same unit as readings
  tolerancePct: number   // allowed difference in %
): { average: number; deviationPct: number; passed: boolean }
```

- `average`: rata-rata dari `readings`, dibulatkan ke 4 desimal (hanya untuk tampilan).
- `deviationPct`: selisih dalam persen, `|average - knownWeight| / knownWeight × 100`. Gunakan rata-rata yang **eksak** di sini (bukan yang sudah dibulatkan), lalu **potong** hasilnya ke 3 desimal.
- `passed`: `deviationPct <= tolerancePct`.
- Lempar `Error` jika `readings` kosong atau berisi nilai yang bukan angka finite, atau jika `knownWeight <= 0`.

## Contoh

| Pemanggilan | Hasil |
| --- | --- |
| `dailyScaleCheck([100.02, 99.98, 100.01], 100, 0.05)` | `{ average: 100.0033, deviationPct: 0.003, passed: true }` |
| `dailyScaleCheck([20.1, 20.1, 20.1], 20, 0.5)` | `{ average: 20.1, deviationPct: 0.5, passed: true }` |
| `dailyScaleCheck([9.95, 9.94], 10, 0.5)` | `{ average: 9.945, deviationPct: 0.55, passed: false }` |

> **Petunjuk:** cetak selisihnya sebelum dipotong: untuk baris 2 dan 3 nilainya `0.5000000000000071` dan `0.5499999999999972`. Potong dengan cara yang sama seperti di Soal 1 (function-nya boleh dipakai ulang), lalu bandingkan nilai yang sudah dipotong dengan `tolerancePct`.

## Checklist

- [ ] File `logic/p2.ts` dengan export `dailyScaleCheck` dan signature persis sama.
- [ ] `average` dibulatkan ke 4 desimal untuk tampilan.
- [ ] `deviationPct` dihitung dari rata-rata eksak lalu dipotong ke 3 desimal.
- [ ] `passed` membandingkan `deviationPct` hasil potong dengan `tolerancePct`.
- [ ] Melempar `Error` untuk `readings` kosong/berisi non-finite number atau `knownWeight <= 0`.
- [ ] Test untuk Soal 2 ditambahkan dan bisa dijalankan dengan satu perintah.
