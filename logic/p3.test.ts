import test from 'node:test';
import assert from 'node:assert/strict';
import { planContainers, type Scale } from './p3.ts';

const scales: Scale[] = [
  { id: 'A', minKg: 0.01, maxKg: 2, online: true, checkedToday: true },
  { id: 'B', minKg: 0.5, maxKg: 30, online: true, checkedToday: true },
  { id: 'C', minKg: 5, maxKg: 150, online: false, checkedToday: true },
  { id: 'D', minKg: 1, maxKg: 60, online: true, checkedToday: false },
];

test('contoh dari soal: 1.5 kg memakai timbangan presisi terkecil yang muat', () => {
  assert.deepEqual(planContainers(1.5, scales), [
    { scaleId: 'A', qty: 1.5 },
  ]);
});

test('contoh dari soal: 12 kg memakai timbangan B', () => {
  assert.deepEqual(planContainers(12, scales), [
    { scaleId: 'B', qty: 12 },
  ]);
});

test('contoh dari soal: 61.2 kg dipecah menjadi wadah penuh lalu sisa', () => {
  assert.deepEqual(planContainers(61.2, scales), [
    { scaleId: 'B', qty: 30 },
    { scaleId: 'B', qty: 30 },
    { scaleId: 'A', qty: 1.2 },
  ]);
});

test('contoh dari soal: 0.005 kg di bawah semua minKg mengembalikan null', () => {
  assert.equal(planContainers(0.005, scales), null);
});

test('tidak memakai timbangan offline atau belum dicek hari ini', () => {
  const onlyUnavailable: Scale[] = [
    { id: 'C', minKg: 5, maxKg: 150, online: false, checkedToday: true },
    { id: 'D', minKg: 1, maxKg: 60, online: true, checkedToday: false },
  ];

  assert.equal(planContainers(10, onlyUnavailable), null);
});

test('timbangan dengan maxKg sama dipilih berdasarkan id A sampai Z', () => {
  const tied: Scale[] = [
    { id: 'Z', minKg: 1, maxKg: 10, online: true, checkedToday: true },
    { id: 'M', minKg: 1, maxKg: 10, online: true, checkedToday: true },
    { id: 'A', minKg: 1, maxKg: 10, online: true, checkedToday: true },
  ];

  assert.deepEqual(planContainers(5, tied), [
    { scaleId: 'A', qty: 5 },
  ]);
});

test('wadah penuh memakai maxKg terbesar; jika sama pilih id paling awal', () => {
  const tiedLarge: Scale[] = [
    { id: 'B', minKg: 1, maxKg: 10, online: true, checkedToday: true },
    { id: 'A', minKg: 1, maxKg: 10, online: true, checkedToday: true },
  ];

  assert.deepEqual(planContainers(25, tiedLarge), [
    { scaleId: 'A', qty: 10 },
    { scaleId: 'A', qty: 10 },
    { scaleId: 'A', qty: 5 },
  ]);
});

test('target tepat di batas min atau max muat dalam satu wadah', () => {
  assert.deepEqual(planContainers(0.01, scales), [
    { scaleId: 'A', qty: 0.01 },
  ]);
  assert.deepEqual(planContainers(2, scales), [
    { scaleId: 'A', qty: 2 },
  ]);
  assert.deepEqual(planContainers(30, scales), [
    { scaleId: 'B', qty: 30 },
  ]);
});

test('target kelipatan maxKg tetap direncanakan dengan benar', () => {
  assert.deepEqual(planContainers(60, scales), [
    { scaleId: 'B', qty: 30 },
    { scaleId: 'B', qty: 30 },
  ]);
  assert.deepEqual(planContainers(90, scales), [
    { scaleId: 'B', qty: 30 },
    { scaleId: 'B', qty: 30 },
    { scaleId: 'B', qty: 30 },
  ]);
});

test('sisa di bawah minKg semua timbangan mengembalikan null', () => {
  assert.equal(planContainers(60.001, scales), null);
});

test('tidak ada timbangan yang bisa dipakai mengembalikan null', () => {
  assert.equal(planContainers(1, []), null);
});

test('targetKg <= 0 melempar Error', () => {
  assert.throws(() => planContainers(0, scales), Error);
  assert.throws(() => planContainers(-1, scales), Error);
});

test('hasil kuantitas eksak tanpa error floating point', () => {
  const result = planContainers(30.3, scales);

  assert.deepEqual(result, [
    { scaleId: 'B', qty: 30 },
    { scaleId: 'A', qty: 0.3 },
  ]);
  assert.equal(result?.[1].qty, 0.3);
});
