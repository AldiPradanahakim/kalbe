# 03 — Bagian A Soal 3: Merencanakan Wadah

**Bagian:** A — Soal logika (pure function)
**File:** `logic/p3.ts`
**Estimasi:** bagian dari 20 menit Bagian A

## Konteks

Letakkan di `logic/` dengan satu file per soal (`p1.ts`, `p2.ts`, `p3.ts`). Export function dengan **nama dan urutan argumen yang persis sama** seperti di bawah: kami menjalankan test tersembunyi terhadap export Anda. Tambahkan test yang bisa dijalankan dengan satu perintah.

Sebuah timbangan hanya bisa menimbang antara `minKg` dan `maxKg`. Jumlah yang besar harus dibagi ke beberapa wadah.

## Spesifikasi

```ts
type Scale = { id: string; minKg: number; maxKg: number; online: boolean; checkedToday: boolean }

function planContainers(targetKg: number, scales: Scale[]): { scaleId: string; qty: number }[] | null
```

Aturan:

1. Hanya gunakan timbangan yang `online` **dan** `checkedToday`.
2. Jika seluruh jumlah muat di timbangan yang bisa dipakai (`minKg <= target <= maxKg`), gunakan **satu** wadah pada timbangan yang muat dengan **`maxKg` terkecil** (yang paling presisi). Jika `maxKg` sama: `id` A sampai Z.
3. Jika jumlahnya lebih besar dari `maxKg` semua timbangan yang bisa dipakai, ambil timbangan yang bisa dipakai dengan `maxKg` terbesar (jika `maxKg` sama: `id` A sampai Z) dan isi **wadah penuh** sebesar `maxKg`-nya sampai sisanya muat dalam `maxKg` tersebut. Rencanakan sisanya dengan aturan 2.
4. Jika ada bagian yang tidak bisa ditempatkan (tidak ada timbangan yang bisa dipakai, atau jumlah atau sisa di bawah `minKg` semua timbangan yang bisa dipakai), kembalikan `null`.
5. Kuantitas dalam kg dengan maksimal 3 desimal dan harus eksak: `0.3`, bukan `0.30000000000000004`.
6. `targetKg <= 0`: lempar `Error`.

## Contoh

```ts
const scales = [
  { id: 'A', minKg: 0.01, maxKg: 2,   online: true,  checkedToday: true },
  { id: 'B', minKg: 0.5,  maxKg: 30,  online: true,  checkedToday: true },
  { id: 'C', minKg: 5,    maxKg: 150, online: false, checkedToday: true },  // offline
  { id: 'D', minKg: 1,    maxKg: 60,  online: true,  checkedToday: false }, // not checked today
]

planContainers(1.5, scales)   // [ { scaleId: 'A', qty: 1.5 } ]
planContainers(12, scales)    // [ { scaleId: 'B', qty: 12 } ]
planContainers(61.2, scales)  // [ { scaleId: 'B', qty: 30 }, { scaleId: 'B', qty: 30 }, { scaleId: 'A', qty: 1.2 } ]
planContainers(0.005, scales) // null
```

> **Petunjuk:** kerjakan `61.2` di kertas dulu: sebanyak mungkin wadah penuh di timbangan terbesar, lalu satu wadah untuk sisanya di timbangan yang paling cocok. Hitung dalam gram bulat (kg × 1000) dan bagi 1000 di akhir, supaya `30.3 - 30` hasilnya tepat `0.3`.

## Checklist

- [ ] File `logic/p3.ts` dengan export `planContainers` dan signature persis sama.
- [ ] Hanya memakai timbangan `online` dan `checkedToday`.
- [ ] Aturan pemilihan timbangan dan wadah penuh diterapkan sesuai urutan.
- [ ] Mengembalikan `null` jika ada bagian yang tidak bisa ditempatkan.
- [ ] Kuantitas eksak sampai 3 desimal.
- [ ] Melempar `Error` jika `targetKg <= 0`.
- [ ] Test untuk Soal 3 ditambahkan dan bisa dijalankan dengan satu perintah.
