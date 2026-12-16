import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyScaleCheck } from './p2.ts';

test('contoh dari soal: rata-rata dekat beban uji lulus', () => {
  assert.deepEqual(
    dailyScaleCheck([100.02, 99.98, 100.01], 100, 0.05),
    { average: 100.0033, deviationPct: 0.003, passed: true }
  );
});

test('contoh dari soal: selisih tepat pada batas toleransi lulus', () => {
  assert.deepEqual(
    dailyScaleCheck([20.1, 20.1, 20.1], 20, 0.5),
    { average: 20.1, deviationPct: 0.5, passed: true }
  );
});

test('contoh dari soal: selisih di atas toleransi gagal', () => {
  assert.deepEqual(
    dailyScaleCheck([9.95, 9.94], 10, 0.5),
    { average: 9.945, deviationPct: 0.55, passed: false }
  );
});

test('average dibulatkan ke 4 desimal untuk tampilan', () => {
  assert.deepEqual(
    dailyScaleCheck([1, 1, 1], 1, 0),
    { average: 1, deviationPct: 0, passed: true }
  );
  assert.equal(dailyScaleCheck([1.00001], 1, 1).average, 1);
  assert.equal(dailyScaleCheck([1.00006], 1, 1).average, 1.0001);
});

test('deviationPct memakai rata-rata eksak lalu dipotong 3 desimal', () => {
  const result = dailyScaleCheck([10.009], 10, 0.1);

  assert.equal(result.average, 10.009);
  assert.equal(result.deviationPct, 0.09);
  assert.equal(result.passed, true);
});

test('melempar Error untuk readings kosong atau berisi non-finite', () => {
  assert.throws(() => dailyScaleCheck([], 100, 1), Error);
  assert.throws(() => dailyScaleCheck([100, Number.NaN], 100, 1), Error);
  assert.throws(() => dailyScaleCheck([100, Number.POSITIVE_INFINITY], 100, 1), Error);
  assert.throws(
    () => dailyScaleCheck(['100' as unknown as number], 100, 1),
    Error
  );
});

test('melempar Error untuk knownWeight <= 0 atau non-finite', () => {
  assert.throws(() => dailyScaleCheck([100], 0, 1), Error);
  assert.throws(() => dailyScaleCheck([100], -10, 1), Error);
  assert.throws(() => dailyScaleCheck([100], Number.NaN, 1), Error);
  assert.throws(() => dailyScaleCheck([100], Number.POSITIVE_INFINITY, 1), Error);
});
