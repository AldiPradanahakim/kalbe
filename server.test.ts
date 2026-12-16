import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './server.ts';

async function withServer(fn: (base: string) => Promise<void>) {
  const app = createApp();
  await new Promise<void>((resolve) => app.server.listen(0, resolve));
  const address = app.server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => app.server.close(() => resolve()));
  }
}

async function post(base: string, path: string, body: unknown) {
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

test('lines and stock start from initial data', async () => {
  await withServer(async (base) => {
    const lines = await (await fetch(base + '/api/lines')).json();
    assert.equal(lines.length, 3);
    assert.deepEqual(lines.map((l: any) => l.status), ['Pending', 'Pending', 'Pending']);
    assert.equal(lines[0].lockedBy, null);
    assert.equal(lines[0].result, null);
    const stock = await (await fetch(base + '/api/stock')).json();
    assert.deepEqual(stock, { 'MAT-A': 5, 'MAT-B': 3, 'MAT-C': 0.03 });
  });
});

test('lock handles new, same operator, conflict, unknown, done', async () => {
  await withServer(async (base) => {
    assert.equal((await post(base, '/api/lines/L1/lock', { operator: 'budi' })).status, 200);
    assert.equal((await post(base, '/api/lines/L1/lock', { operator: 'budi' })).status, 200);
    const conflict = await post(base, '/api/lines/L1/lock', { operator: 'sari' });
    assert.equal(conflict.status, 409);
    assert.match(conflict.body.error, /budi/);
    assert.equal((await post(base, '/api/lines/NOPE/lock', { operator: 'budi' })).status, 404);
  });
});

test('unlock returns 403 for non-owner and releases for owner', async () => {
  await withServer(async (base) => {
    await post(base, '/api/lines/L1/lock', { operator: 'budi' });
    assert.equal((await post(base, '/api/lines/L1/unlock', { operator: 'sari' })).status, 403);
    assert.equal((await post(base, '/api/lines/L1/unlock', { operator: 'budi' })).status, 200);
    const lines = await (await fetch(base + '/api/lines')).json();
    assert.equal(lines[0].lockedBy, null);
  });
});

test('finish checks order: lock 403, zero 422, range 422, stock 422, then success', async () => {
  await withServer(async (base) => {
    const noLock = await post(base, '/api/lines/L1/finish', {
      operator: 'budi', weight: 250, containerWeight: 85, unit: 'g',
    });
    assert.equal(noLock.status, 403);

    await post(base, '/api/lines/L1/lock', { operator: 'budi' });
    const noZero = await post(base, '/api/lines/L1/finish', {
      operator: 'budi', weight: 250, containerWeight: 0, unit: 'g',
    });
    assert.equal(noZero.status, 422);

    const outOfRange = await post(base, '/api/lines/L1/finish', {
      operator: 'budi', weight: 300, containerWeight: 85, unit: 'g',
    });
    assert.equal(outOfRange.status, 422);

    const ok = await post(base, '/api/lines/L1/finish', {
      operator: 'budi', weight: 250, containerWeight: 85, unit: 'g',
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.status, 'Done');
    assert.equal(ok.body.lockedBy, null);
    assert.equal(ok.body.result.weight, 250);
    assert.equal(ok.body.result.unit, 'g');
    assert.equal(ok.body.result.operator, 'budi');
    assert.ok(ok.body.result.finishedAt);

    // Stock reduced by 0.25 kg
    const stock = await (await fetch(base + '/api/stock')).json();
    assert.equal(stock['MAT-A'], 4.75);

    // Done line cannot be locked again
    assert.equal((await post(base, '/api/lines/L1/lock', { operator: 'sari' })).status, 409);
  });
});

test('finish rejects insufficient stock for L3 (MAT-C only 0.03 kg)', async () => {
  await withServer(async (base) => {
    await post(base, '/api/lines/L3/lock', { operator: 'budi' });
    const res = await post(base, '/api/lines/L3/finish', {
      operator: 'budi', weight: 35.5, containerWeight: 85, unit: 'g',
    });
    assert.equal(res.status, 422);
    assert.match(res.body.error, /stock/i);
    const lines = await (await fetch(base + '/api/lines')).json();
    assert.equal(lines[2].status, 'Pending');
  });
});

test('finish converts kg/g units and accepts inclusive bounds', async () => {
  await withServer(async (base) => {
    await post(base, '/api/lines/L2/lock', { operator: 'budi' });
    // 1.2 kg ±0.5% => 1.194..1.206 kg; send 1194 g (lower bound)
    const res = await post(base, '/api/lines/L2/finish', {
      operator: 'budi', weight: 1194, containerWeight: 85, unit: 'g',
    });
    assert.equal(res.status, 200);
    const stock = await (await fetch(base + '/api/stock')).json();
    assert.equal(stock['MAT-B'], 3 - 1.194);
  });
});

test('audit logs lock, unlock and finish', async () => {
  await withServer(async (base) => {
    await post(base, '/api/lines/L1/lock', { operator: 'budi' });
    await post(base, '/api/lines/L1/unlock', { operator: 'budi' });
    await post(base, '/api/lines/L1/lock', { operator: 'budi' });
    await post(base, '/api/lines/L1/finish', {
      operator: 'budi', weight: 250, containerWeight: 85, unit: 'g',
    });
    const audit = await (await fetch(base + '/api/audit')).json();
    assert.deepEqual(audit.map((a: any) => a.action), ['lock', 'unlock', 'lock', 'finish']);
    assert.ok(audit.every((a: any) => a.operator === 'budi' && a.lineId === 'L1' && a.at));
  });
});

test('invalid operator or body returns 400, bad JSON returns 400', async () => {
  await withServer(async (base) => {
    assert.equal((await post(base, '/api/lines/L1/lock', {})).status, 400);
    assert.equal((await post(base, '/api/lines/L1/lock', { operator: '  ' })).status, 400);
    const res = await fetch(base + '/api/lines/L1/lock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad',
    });
    assert.equal(res.status, 400);
  });
});
