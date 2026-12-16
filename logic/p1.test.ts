import test from 'node:test';
import assert from 'node:assert/strict';
import { readScaleMessage } from './p1.ts';

test('contoh dari soal: konversi g ke kg dan potong 3 desimal', () => {
  assert.deepEqual(
    readScaleMessage(
      '{"weight":1234.5678,"containerWeight":85,"unit":"g","stable":true}',
      'kg',
      3
    ),
    { weight: 1.234, containerWeight: 0.085, stable: true }
  );
});

test('contoh dari soal: tidak membulatkan ke atas', () => {
  assert.deepEqual(
    readScaleMessage(
      '{"weight":1199.96,"containerWeight":0,"unit":"g"}',
      'kg',
      3
    ),
    { weight: 1.199, containerWeight: 0, stable: false }
  );
});

test('contoh dari soal: 1.005 kg tetap 1.005', () => {
  assert.deepEqual(
    readScaleMessage(
      '{"weight":1.005,"containerWeight":0,"unit":"kg","stable":true}',
      'kg',
      3
    ),
    { weight: 1.005, containerWeight: 0, stable: true }
  );
});

test('contoh dari soal: pesan rusak mengembalikan null', () => {
  assert.equal(readScaleMessage('ERR', 'g', 1), null);
});

test('unit tidak case-sensitive dan boleh berspasi', () => {
  assert.deepEqual(
    readScaleMessage(
      '{"weight":1.5,"containerWeight":0.25,"unit":" G ","stable":true}',
      ' KG ',
      3
    ),
    { weight: 0.001, containerWeight: 0, stable: true }
  );
});

test('konversi kg ke mg dan pemotongan desimal', () => {
  assert.deepEqual(
    readScaleMessage(
      '{"weight":0.0001239,"containerWeight":0.0005,"unit":"kg","stable":true}',
      'mg',
      2
    ),
    { weight: 123.9, containerWeight: 500, stable: true }
  );
});

test('stable hanya true jika benar-benar boolean true', () => {
  assert.equal(
    readScaleMessage(
      '{"weight":10,"containerWeight":0,"unit":"g","stable":"true"}',
      'g',
      0
    )?.stable,
    false
  );
  assert.equal(
    readScaleMessage(
      '{"weight":10,"containerWeight":0,"unit":"g","stable":false}',
      'g',
      0
    )?.stable,
    false
  );
  assert.equal(
    readScaleMessage(
      '{"weight":10,"containerWeight":0,"unit":"g"}',
      'g',
      0
    )?.stable,
    false
  );
});

test('mengembalikan null untuk JSON dan struktur tidak valid', () => {
  const invalidRawMessages = [
    'ERR',
    '',
    '{',
    'null',
    '[]',
    '"text"',
    '123',
    '{"containerWeight":0,"unit":"g"}',
    '{"weight":"12","containerWeight":0,"unit":"g"}',
    '{"weight":12,"unit":"g"}',
    '{"weight":12,"containerWeight":"0","unit":"g"}',
    '{"weight":12,"containerWeight":0}',
    '{"weight":1e400,"containerWeight":0,"unit":"g"}',
    '{"weight":12,"containerWeight":0,"unit":"lb"}',
    '{"weight":12,"containerWeight":0,"unit":12}',
    '{"weight":12,"containerWeight":0,"unit":"g"}',
  ];

  for (const raw of invalidRawMessages.slice(0, -1)) {
    assert.equal(readScaleMessage(raw, 'g', 2), null, raw);
  }
});

test('mengembalikan null untuk displayUnit atau decimals tidak valid', () => {
  const validRaw =
    '{"weight":12,"containerWeight":0,"unit":"g","stable":true}';

  assert.equal(readScaleMessage(validRaw, 'lb', 2), null);
  assert.equal(readScaleMessage(validRaw, '', 2), null);
  assert.equal(readScaleMessage(validRaw, 'g', -1), null);
  assert.equal(readScaleMessage(validRaw, 'g', 7), null);
  assert.equal(readScaleMessage(validRaw, 'g', 1.5), null);
});

test('tidak pernah mengembalikan -0', () => {
  const result = readScaleMessage(
    '{"weight":-0.0001,"containerWeight":-0,"unit":"g","stable":true}',
    'g',
    1
  );

  assert.ok(result !== null);
  assert.equal(Object.is(result.weight, -0), false);
  assert.equal(Object.is(result.containerWeight, -0), false);
  assert.equal(result.weight, 0);
  assert.equal(result.containerWeight, 0);
});

test('pemotongan desimal 0 sampai 6 bekerja', () => {
  const raw = '{"weight":123.456789,"containerWeight":0,"unit":"g"}';

  assert.equal(readScaleMessage(raw, 'g', 0)?.weight, 123);
  assert.equal(readScaleMessage(raw, 'g', 1)?.weight, 123.4);
  assert.equal(readScaleMessage(raw, 'g', 2)?.weight, 123.45);
  assert.equal(readScaleMessage(raw, 'g', 3)?.weight, 123.456);
  assert.equal(readScaleMessage(raw, 'g', 4)?.weight, 123.4567);
  assert.equal(readScaleMessage(raw, 'g', 6)?.weight, 123.456789);
});

test('unit berupa properti bawaan Object ditolak sebagai unit tidak dikenal', () => {
  assert.equal(
    readScaleMessage(
      '{"weight":1,"containerWeight":0,"unit":"constructor"}',
      'g',
      1
    ),
    null
  );
  assert.equal(
    readScaleMessage(
      '{"weight":1,"containerWeight":0,"unit":"__proto__"}',
      'g',
      1
    ),
    null
  );
  assert.equal(
    readScaleMessage(
      '{"weight":1,"containerWeight":0,"unit":"g"}',
      'constructor',
      1
    ),
    null
  );
  assert.equal(
    readScaleMessage(
      '{"weight":1,"containerWeight":0,"unit":"g"}',
      '__proto__',
      1
    ),
    null
  );
});

test('0.29 tidak terdampak error floating point', () => {
  assert.equal(
    readScaleMessage(
      '{"weight":0.29,"containerWeight":0,"unit":"kg","stable":true}',
      'kg',
      2
    )?.weight,
    0.29
  );
});
