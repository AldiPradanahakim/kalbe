# Tes Teknis: Full-stack Engineer Next.js

**Total waktu: 60 menit.** Anda akan membuat beberapa bagian kecil dari aplikasi yang membantu operator menimbang bahan di timbangan digital dan menyimpan hasilnya. Anda tidak perlu pengetahuan apa pun tentang timbangan: semua yang Anda butuhkan dijelaskan di dokumen ini.

| Bagian | Isi | Saran waktu |
| --- | --- | --- |
| A | Soal logika 1 sampai 3 | 20 menit |
| B | Mini project: "Weighing Station" (API dan UI) | 35 menit |
| C | README dan pengumpulan | 5 menit |

**Anda tidak diharapkan menyelesaikan semuanya.** Kerjakan berurutan, dan pastikan yang sudah Anda buat tetap berjalan. Bagian kecil yang berjalan dan punya test lebih baik daripada bagian besar yang rusak.

Setelah tes ada **sesi review selama 15 menit**. Anda menjelaskan kode Anda kepada kami, lalu kami meminta Anda membuat satu perubahan kecil secara langsung.

---

## Aturan

- **Bahasa pemrograman:** TypeScript (diutamakan) atau JavaScript, untuk server dan browser.
- **Tools AI boleh digunakan:** ChatGPT, Claude, Copilot, Cursor, agent, apa saja. Dengan dua syarat:
  1. Anda harus bisa menjelaskan setiap baris yang Anda kumpulkan. Di sesi review kami akan memilih beberapa baris dan bertanya "kenapa baris ini ada?".
  2. Tambahkan `AI_USAGE.md` singkat: tools apa yang Anda pakai, untuk apa, dan satu hal yang salah dari AI yang harus Anda perbaiki (atau "tidak ada", jika memang begitu).
- Internet dan dokumentasi boleh digunakan. Jangan meminta bantuan orang lain.
- Gunakan **folder baru yang kosong** di komputer Anda. Jangan clone atau menyalin project lain ke dalamnya.
- Commit secara bertahap (satu commit per soal atau fitur sudah cukup). Kami membaca history-nya.

---

## Cara kerja timbangan (baca ini dulu)

- **Pesan:** timbangan mengirim hasil bacaannya beberapa kali per detik, dalam bentuk pesan teks JSON ke sebuah kanal bernama (**topic**, misalnya `scales/SC-01/weight`). Aplikasi Anda melakukan **subscribe** ke topic tersebut untuk menerima pesannya. Sebagian pesan bisa rusak, dan koneksinya bisa terputus.
- **Wadah dan Zero:** bahan selalu ditimbang di dalam wadah. Operator terlebih dahulu meletakkan wadah **kosong** di timbangan lalu menekan **Zero**. Setelah itu timbangan tidak lagi menghitung berat wadah. Setiap pesan berisi `weight` (berat bahannya saja) dan `containerWeight` (berat yang tidak dihitung tadi).
- **Stabil:** saat bahan sedang dituang, angkanya terus berubah. Saat angkanya berhenti berubah, pesan berisi `"stable": true`. Hasil hanya boleh disimpan dari bacaan yang stabil.
- **Rentang yang diizinkan:** setiap barang yang ditimbang punya target dan selisih yang diizinkan dalam persen. Contoh: 250 g ±1% berarti boleh dari 247.5 g sampai 252.5 g, **kedua batas termasuk**.
- **Jangan pernah lebih dari yang sebenarnya:** jika berat harus ditampilkan dengan desimal lebih sedikit, **buang** desimal sisanya (`1.2349` menjadi `1.234`). Jangan pernah dibulatkan ke atas.

---

## Bagian A: Soal logika (pure function)

Letakkan di `logic/` dengan satu file per soal (`p1.ts`, `p2.ts`, `p3.ts`). Export function dengan **nama dan urutan argumen yang persis sama** seperti di bawah: kami menjalankan test tersembunyi terhadap export Anda.

Tambahkan test untuk setiap soal. Runner apa pun boleh (`node:test`, `vitest`, `jest`, atau `assert` biasa), asalkan semua test bisa dijalankan dengan satu perintah.

### Soal 1: Membaca pesan timbangan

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

| Pemanggilan | Hasil |
| --- | --- |
| `readScaleMessage('{"weight":1234.5678,"containerWeight":85,"unit":"g","stable":true}', 'kg', 3)` | `{ weight: 1.234, containerWeight: 0.085, stable: true }` |
| `readScaleMessage('{"weight":1199.96,"containerWeight":0,"unit":"g"}', 'kg', 3)` | `{ weight: 1.199, containerWeight: 0, stable: false }` (bukan `1.2`) |
| `readScaleMessage('{"weight":1.005,"containerWeight":0,"unit":"kg","stable":true}', 'kg', 3)` | `{ weight: 1.005, containerWeight: 0, stable: true }` |
| `readScaleMessage('ERR', 'g', 1)` | `null` |

> **Petunjuk:** di JavaScript, `1.005 * 1000` hasilnya `1004.9999999999999`, jadi kalau langsung dipotong hasilnya `1.004` (dan `0.29` punya masalah yang sama). Hilangkan dulu error kecil itu, misalnya dengan membulatkan ke 6 desimal, baru setelah itu dipotong.

### Soal 2: Pengecekan harian timbangan

Setiap pagi, sebelum timbangan dipakai, operator menimbang **beban uji yang beratnya sudah diketahui pasti** (misalnya tepat 100 g) beberapa kali. Timbangan lulus jika rata-ratanya cukup dekat dengan berat yang diketahui itu.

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

| Pemanggilan | Hasil |
| --- | --- |
| `dailyScaleCheck([100.02, 99.98, 100.01], 100, 0.05)` | `{ average: 100.0033, deviationPct: 0.003, passed: true }` |
| `dailyScaleCheck([20.1, 20.1, 20.1], 20, 0.5)` | `{ average: 20.1, deviationPct: 0.5, passed: true }` |
| `dailyScaleCheck([9.95, 9.94], 10, 0.5)` | `{ average: 9.945, deviationPct: 0.55, passed: false }` |

> **Petunjuk:** cetak selisihnya sebelum dipotong: untuk baris 2 dan 3 nilainya `0.5000000000000071` dan `0.5499999999999972`. Potong dengan cara yang sama seperti di Soal 1 (function-nya boleh dipakai ulang), lalu bandingkan nilai yang sudah dipotong dengan `tolerancePct`.

### Soal 3: Merencanakan wadah

Sebuah timbangan hanya bisa menimbang antara `minKg` dan `maxKg`. Jumlah yang besar harus dibagi ke beberapa wadah.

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

---

## Bagian B: Mini project, "Weighing Station"

### Cerita

Sebuah **order** adalah daftar **baris** (line). Setiap baris adalah satu bahan yang harus ditimbang, dengan berat target. Beberapa weighing station mengerjakan order yang sama secara bersamaan, jadi saat operator memilih satu baris, baris itu **dikunci** (lock): hanya operator tersebut yang boleh menimbangnya.

Operator meletakkan wadah kosong di timbangan, menekan **Zero**, menuang bahan sampai beratnya masuk rentang yang diizinkan dan stabil, lalu menekan **Finish**. Server menyimpan hasilnya dan mengurangi stok sebanyak berat yang ditimbang.

### Stack

Satu repository yang bisa dijalankan dengan satu perintah (misalnya `npm install && npm run dev`):

- **Server:** framework Node apa pun (Next.js route handlers, Express, Fastify, Hono, ...). Menyimpan data **di memory** sudah cukup (restart akan mereset data). SQLite atau file JSON adalah nilai tambah, tidak wajib.
- **Browser:** framework apa pun (React, Vue, Svelte, TypeScript biasa). Simulator timbangan di bawah berjalan di browser.
- **Tanpa login.** Operator mengetik nama, dan browser mengirim nama tersebut di setiap request. Simpan di `sessionStorage`, supaya dua tab browser bisa berperan sebagai dua operator.

### Diberikan: data awal (dimuat ke server saat start)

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

### Server: kontrak API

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

### Diberikan: simulator timbangan (salin ke kode browser Anda sebagai `scale-simulator.ts`)

```ts
// Fake scale for the interview mini project. Works like a scale on a message bus:
// every `intervalMs` it publishes a JSON string on its topic. Weights are in grams.
// While the weight changes, the value moves slowly and jumps a little, like a real scale.
export function createScale(id = 'SC-01', { intervalMs = 200, noiseG = 0.3 } = {}) {
  const topic = `scales/${id}/weight`
  let load = 0 // grams really on the scale
  let shown = 0 // grams the display has reached so far
  let containerWeight = 0 // grams ignored since the last zero()
  let online = true
  let glitch = false
  const handlers = new Set<(raw: string) => void>()
  const r1 = (n: number) => Math.round(n * 10) / 10
  const moving = () => Math.abs(load - shown) > 0.5

  const timer = setInterval(() => {
    if (!online) return
    shown += (load - shown) * 0.35
    const total = r1(shown + (Math.random() * 2 - 1) * noiseG * (moving() ? 10 : 1))
    const raw = glitch && Math.random() < 0.3
      ? ['ERR', '{"weight":', '{"weight":"--","containerWeight":0,"unit":"g"}'][Math.floor(Math.random() * 3)]
      : JSON.stringify({ weight: r1(total - containerWeight), containerWeight, unit: 'g', stable: !moving() })
    handlers.forEach(h => h(raw))
  }, intervalMs)

  return {
    topic,
    /** Subscribe to a topic. Returns an unsubscribe function. */
    subscribe(t: string, handler: (raw: string) => void) {
      if (t !== topic) throw new Error(`Unknown topic: ${t}`)
      handlers.add(handler)
      return () => { handlers.delete(handler) }
    },
    /** The operator's hands: put something on / take something off the scale (grams). */
    add(g: number) { load = Math.max(0, load + g) },
    remove(g: number) { load = Math.max(0, load - g) },
    clearScale() { load = 0 },
    /**
     * The Zero button: what is on the scale now (the empty container) is ignored from now on.
     * Like a real scale, it refuses (returns false) while the weight is still moving.
     */
    zero(): boolean {
      if (moving()) return false
      containerWeight = r1(shown)
      return true
    },
    /** Undo zero(): the full weight counts again. */
    clearZero() { containerWeight = 0 },
    /** Network drop: no messages while false. */
    setOnline(v: boolean) { online = v },
    /** Bad messages: about 1 in 3 messages is broken while true. */
    setGlitch(v: boolean) { glitch = v },
    destroy() { clearInterval(timer); handlers.clear() },
  }
}
```

### Browser: wajib ada

1. Input **nama operator**, disimpan di `sessionStorage`.
2. **Daftar baris** dari `GET /api/lines`: material, target, unit, status, dan siapa yang sedang mengunci.
3. **Pilih baris:** panggil `lock`. Jika `409`, tampilkan pesan dari server (misalnya "locked by budi") dan tetap di halaman daftar.
4. **Layar penimbangan** untuk baris yang dikunci: target, minimum dan maksimum dalam unit baris, ditambah tombol **Cancel** yang memanggil `unlock`.
5. **Berat live:** subscribe ke `scale.topic` dan proses setiap pesan dengan function **Soal 1** Anda, dalam unit baris (3 desimal untuk kg, 1 desimal untuk g). Abaikan `null` (pesan rusak tidak boleh mengubah tampilan). Unsubscribe saat layar penimbangan ditutup.
6. **Status:** `UNDER` / `IN RANGE` / `OVER`, masing-masing dengan warnanya sendiri, dan peringatan **"No signal"** jika tidak ada pesan valid selama lebih dari 2 detik.
7. **Tombol simulator** sebagai tangan operator: `Place container (85 g)`, `+100 g`, `+10 g`, `+1 g`, `+0.1 g`, `-10 g`, `-1 g`, `Clear scale`, serta switch `Online` dan `Glitch`.
8. Tombol **Zero** (memanggil `scale.zero()`). Jika timbangan menolak karena beratnya masih bergerak, beri tahu operator.
9. Tombol **Finish**, aktif **hanya** jika wadah sudah di-Zero (`containerWeight > 0`), bacaan stabil, berat dalam rentang yang diizinkan, dan ada sinyal. Tombol ini memanggil `finish`, menampilkan error dari server jika ada, dan kembali ke daftar yang sudah diperbarui jika berhasil.

### Nilai tambah (hanya jika semua yang wajib sudah berjalan)

- Layar pengecekan harian menggunakan **Soal 2**: timbang beban uji 100 g sebanyak 3 kali, dan blokir penimbangan sampai pengecekan lulus.
- Lock kedaluwarsa setelah 5 menit tanpa aktivitas.
- `GET /api/audit`: setiap lock, unlock dan finish beserta siapa dan kapan.
- Tampilkan rencana wadah dari **Soal 3** untuk baris dengan target besar.
- Menyimpan data (SQLite atau file JSON), atau test untuk endpoint `finish`.

---

## Bagian C: Pengumpulan

Kirim **zip folder project Anda termasuk `.git`** (tanpa `node_modules`), atau link ke repository **private** yang Anda bagikan kepada kami.

Root repository harus berisi:

- `README.md`: cara install, menjalankan aplikasi dan menjalankan test; apa saja yang belum selesai, dan apa yang akan Anda lakukan jika punya waktu lebih.
- `AI_USAGE.md` (lihat Aturan).
- `logic/` berisi Soal 1 sampai 3 beserta test-nya.
- Mini project-nya.

Selamat mengerjakan.
