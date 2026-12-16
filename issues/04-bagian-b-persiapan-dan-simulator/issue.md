# 04 — Bagian B: Persiapan Mini Project dan Simulator Timbangan

**Bagian:** B — Mini project, "Weighing Station"
**Estimasi:** bagian dari 35 menit Bagian B

## Cerita

Sebuah **order** adalah daftar **baris** (line). Setiap baris adalah satu bahan yang harus ditimbang, dengan berat target. Beberapa weighing station mengerjakan order yang sama secara bersamaan, jadi saat operator memilih satu baris, baris itu **dikunci** (lock): hanya operator tersebut yang boleh menimbangnya.

Operator meletakkan wadah kosong di timbangan, menekan **Zero**, menuang bahan sampai beratnya masuk rentang yang diizinkan dan stabil, lalu menekan **Finish**. Server menyimpan hasilnya dan mengurangi stok sebanyak berat yang ditimbang.

## Stack

Satu repository yang bisa dijalankan dengan satu perintah (misalnya `npm install && npm run dev`):

- **Server:** framework Node apa pun (Next.js route handlers, Express, Fastify, Hono, ...). Menyimpan data **di memory** sudah cukup (restart akan mereset data). SQLite atau file JSON adalah nilai tambah, tidak wajib.
- **Browser:** framework apa pun (React, Vue, Svelte, TypeScript biasa). Simulator timbangan di bawah berjalan di browser.
- **Tanpa login.** Operator mengetik nama, dan browser mengirim nama tersebut di setiap request. Simpan di `sessionStorage`, supaya dua tab browser bisa berperan sebagai dua operator.

## Diberikan: data awal (dimuat ke server saat start)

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

## Diberikan: simulator timbangan (salin ke kode browser Anda sebagai `scale-simulator.ts`)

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

## Checklist

- [ ] Satu repository yang bisa dijalankan dengan satu perintah (misalnya `npm install && npm run dev`).
- [ ] Framework server Node apa pun; penyimpanan di memory sudah cukup.
- [ ] Framework browser apa pun; simulator berjalan di browser.
- [ ] Tanpa login; nama operator disimpan di `sessionStorage`.
- [ ] Data awal (lines dan stockKg) dimuat ke server saat start.
- [ ] `scale-simulator.ts` disalin ke kode browser.
