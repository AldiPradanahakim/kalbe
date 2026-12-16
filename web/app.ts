import { readScaleMessage } from '../logic/p1.ts';
import { dailyScaleCheck } from '../logic/p2.ts';
import { planContainers, type Scale } from '../logic/p3.ts';
import { createScale } from './scale-simulator.ts';

type LineResult = {
  weight: number;
  unit: string;
  operator: string;
  finishedAt: string;
};

type Line = {
  lineId: string;
  material: string;
  target: number;
  unit: string;
  tolerancePct: number;
  status: 'Pending' | 'Done';
  lockedBy: string | null;
  result: LineResult | null;
};

type Reading = {
  weight: number;
  containerWeight: number;
  stable: boolean;
  at: number;
};

const OPERATOR_KEY = 'weighing-station-operator';
const DAILY_CHECK_KEY = 'weighing-station-daily-check';

const scale = createScale('SC-01');

const PLAN_SCALES: Scale[] = [
  { id: 'A', minKg: 0.01, maxKg: 2, online: true, checkedToday: true },
  { id: 'B', minKg: 0.5, maxKg: 30, online: true, checkedToday: true },
  { id: 'C', minKg: 5, maxKg: 150, online: true, checkedToday: true },
];

let operator = sessionStorage.getItem(OPERATOR_KEY) ?? '';
let lines: Line[] = [];
let screen: 'daily' | 'list' | 'weighing' = 'list';
let activeLine: Line | null = null;
let reading: Reading | null = null;
let unsubscribe: (() => void) | null = null;
let lastValidAt = 0;
let weighError = '';
let listError = '';
let zeroMessage = '';
let dailyReadings: number[] = [];
let dailyMessage = '';
let containerPlaced = false;

const root = document.getElementById('app')!;
const jsonHeaders = () => ({ 'Content-Type': 'application/json' });

function decimalsFor(unit: string): number {
  return unit === 'kg' ? 3 : 1;
}

function formatWeight(value: number, unit: string): string {
  const decimals = decimalsFor(unit);
  const factor = 10 ** decimals;
  return (Math.trunc(value * factor) / factor).toFixed(decimals);
}

function formatBound(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    if (ch === '&') return '&amp;';
    if (ch === '<') return '&lt;';
    if (ch === '>') return '&gt;';
    if (ch === '"') return '&quot;';
    return '&#39;';
  });
}

function lineBounds(line: Pick<Line, 'target' | 'tolerancePct'>) {
  const min = line.target * (1 - line.tolerancePct / 100);
  const max = line.target * (1 + line.tolerancePct / 100);
  return { min, max };
}

function toKg(value: number, unit: string): number {
  if (unit === 'kg') return value;
  if (unit === 'g') return value / 1000;
  return value / 1_000_000;
}

async function api<T>(path: string, options?: RequestInit): Promise<{ ok: boolean; status: number; body: T }> {
  const response = await fetch(path, options);
  let body: any = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  return { ok: response.ok, status: response.status, body };
}

async function refreshLines(): Promise<void> {
  const res = await api<Line[]>('/api/lines');
  if (res.ok && Array.isArray(res.body)) lines = res.body;
}

function stopScaleSubscription(): void {
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
}

function startWeighing(line: Line): void {
  activeLine = line;
  reading = null;
  lastValidAt = 0;
  weighError = '';
  zeroMessage = '';
  containerPlaced = false;
  screen = 'weighing';
  stopScaleSubscription();
  const decimals = decimalsFor(line.unit);
  unsubscribe = scale.subscribe(scale.topic, (raw) => {
    const msg = readScaleMessage(raw, line.unit, decimals);
    if (msg === null) return;
    reading = { weight: msg.weight, containerWeight: msg.containerWeight, stable: msg.stable, at: Date.now() };
    lastValidAt = Date.now();
    updateLiveDom();
  });
  render();
}

function updateLiveDom(): void {
  if (screen === 'daily') {
    const signalOk = hasSignal();
    const liveEl = document.querySelector('.live-weight');
    if (!liveEl) return;
    liveEl.className = `live-weight ${signalOk ? '' : 'no-signal'}`;
    liveEl.textContent = signalOk ? (reading ? `${formatWeight(reading.weight, 'g')} g` : '--') : 'No signal';
    const stableEl = document.getElementById('daily-stable');
    if (stableEl) stableEl.textContent = `Stable: ${reading?.stable ? 'yes' : 'no'}`;
    const readingsEl = document.getElementById('daily-readings');
    if (readingsEl) readingsEl.textContent = `Readings: ${dailyReadings.map((r) => r.toFixed(1)).join(', ') || '-'}`;
    const btn = document.getElementById('record-reading') as HTMLButtonElement | null;
    if (btn) btn.disabled = !signalOk || reading?.stable !== true;
    return;
  }
  if (screen !== 'weighing' || !activeLine) return;
  const line = activeLine;
  const { min, max } = lineBounds(line);
  const signalOk = hasSignal();
  const weight = reading?.weight ?? 0;
  const status = !reading ? '' : weight < min ? 'UNDER' : weight > max ? 'OVER' : 'IN RANGE';
  const statusClass = status === 'UNDER' ? 'under' : status === 'OVER' ? 'over' : status === 'IN RANGE' ? 'in-range' : '';
  const liveEl = document.querySelector('.live-weight');
  if (liveEl) {
    liveEl.className = `live-weight ${statusClass} ${signalOk ? '' : 'no-signal'}`;
    liveEl.textContent = signalOk ? `${formatWeight(weight, line.unit)} ${line.unit}` : 'No signal';
  }
  const statusEl = document.querySelector('.status');
  if (statusEl) {
    statusEl.className = `status ${statusClass}`;
    statusEl.textContent = signalOk ? status : 'No signal';
  }
  const infoEl = document.getElementById('weigh-info');
  if (infoEl) {
    infoEl.textContent = `Stable: ${reading?.stable ? 'yes' : 'no'} | Container weight: ${reading ? formatWeight(reading.containerWeight, line.unit) : '--'} ${line.unit} | Zeroed: ${(reading?.containerWeight ?? 0) > 0 ? 'yes' : 'no'}`;
  }
  const finishButton = document.getElementById('finish') as HTMLButtonElement | null;
  if (finishButton) {
    finishButton.disabled = !((reading?.containerWeight ?? 0) > 0 && reading?.stable === true && inRange(line, weight) && signalOk && status !== '');
  }
}

function closeWeighing(): void {
  stopScaleSubscription();
  activeLine = null;
  reading = null;
  lastValidAt = 0;
  screen = 'list';
}

function hasSignal(): boolean {
  return lastValidAt > 0 && Date.now() - lastValidAt <= 2000;
}

function inRange(line: Line, weight: number): boolean {
  const { min, max } = lineBounds(line);
  return weight >= min - 1e-9 && weight <= max + 1e-9;
}

function dailyPassed(): boolean {
  return localStorage.getItem(DAILY_CHECK_KEY) === 'passed';
}

function markDailyPassed(): void {
  localStorage.setItem(DAILY_CHECK_KEY, 'passed');
}

function startDailyCheck(): void {
  dailyReadings = [];
  dailyMessage = '';
  reading = null;
  lastValidAt = 0;
  screen = 'daily';
  stopScaleSubscription();
  unsubscribe = scale.subscribe(scale.topic, (raw) => {
    const msg = readScaleMessage(raw, 'g', 1);
    if (msg === null) return;
    reading = { weight: msg.weight, containerWeight: msg.containerWeight, stable: msg.stable, at: Date.now() };
    lastValidAt = Date.now();
    updateLiveDom();
  });
  render();
}

function simulatorControls(): string {
  return `
    <div class="sim-panel">
      <h3>Simulator</h3>
      <div class="row">
        <button data-sim="container">Place container (85 g)</button>
        <button data-sim="add" data-g="100">+100 g</button>
        <button data-sim="add" data-g="10">+10 g</button>
        <button data-sim="add" data-g="1">+1 g</button>
        <button data-sim="add" data-g="0.1">+0.1 g</button>
        <button data-sim="remove" data-g="10">-10 g</button>
        <button data-sim="remove" data-g="1">-1 g</button>
        <button data-sim="clear">Clear scale</button>
        <button data-sim="zero" class="zero">Zero</button>
      </div>
      <div class="row">
        <label><input type="checkbox" id="online-toggle" checked> Online</label>
        <label><input type="checkbox" id="glitch-toggle"> Glitch</label>
      </div>
      <p id="zero-message" class="warn">${zeroMessage}</p>
    </div>
  `;
}

function renderDaily(): string {
  const live = reading ? `${formatWeight(reading.weight, 'g')} g` : '--';
  const signalOk = hasSignal();
  const stable = reading?.stable === true;
  return `
    <div class="top">
      <h1>Daily Scale Check</h1>
      <button id="daily-back">Back to order lines</button>
    </div>
    <p>Place the 100 g test weight and record 3 stable readings. Weighing is blocked until the check passes.</p>
    <div class="card">
      <div class="live-weight ${signalOk ? '' : 'no-signal'}">${signalOk ? live : 'No signal'}</div>
      <p id="daily-stable">Stable: ${stable ? 'yes' : 'no'}</p>
      <p id="daily-readings">Readings: ${dailyReadings.map((r) => r.toFixed(1)).join(', ') || '-'}</p>
      <button id="record-reading" ${!signalOk || !stable ? 'disabled' : ''}>Record 100 g reading</button>
      <button id="reset-daily">Reset readings</button>
      ${dailyMessage ? `<p class="warn">${escapeHtml(dailyMessage)}</p>` : ''}
    </div>
    ${simulatorControls()}
  `;
}

function renderList(): string {
  const operatorName = operator.trim();
  const dailyOk = dailyPassed();
  const rows = lines.map((line) => {
    const locked = line.lockedBy ? `🔒 ${escapeHtml(line.lockedBy)}` : '';
    const result = line.result
      ? `${formatWeight(line.result.weight, line.result.unit)} ${line.result.unit} by ${escapeHtml(line.result.operator)}`
      : '';
    return `
      <tr>
        <td>${line.lineId}</td>
        <td>${escapeHtml(line.material)}</td>
        <td>${formatWeight(line.target, line.unit)} ${line.unit}</td>
        <td>${line.status}</td>
        <td>${locked}</td>
        <td>${result}</td>
        <td>${line.status === 'Pending'
          ? `<button data-lock="${line.lineId}" ${line.lockedBy && line.lockedBy !== operatorName ? 'disabled' : ''}>${line.lockedBy === operatorName && operatorName ? 'Resume' : 'Weigh'}</button>`
          : ''}</td>
      </tr>
    `;
  }).join('');
  return `
    <header class="top">
      <h1>Weighing Station</h1>
      <div class="operator-box">
        <label>Operator <input id="operator-input" value="${escapeHtml(operator)}" placeholder="e.g. budi"></label>
      </div>
    </header>
    ${listError ? `<p class="error">${escapeHtml(listError)}</p>` : ''}
    ${dailyOk
      ? `<p class="ok">Daily check: passed</p>`
      : `<div class="card notice">
           <strong>Daily scale check belum lulus.</strong> Penimbangan diblokir sampai pengecekan beban uji 100 g × 3 selesai.
           <button id="start-daily">Mulai daily check</button>
         </div>`}
    <h2>Order lines</h2>
    <table>
      <thead><tr><th>Line</th><th>Material</th><th>Target</th><th>Status</th><th>Locked by</th><th>Result</th><th></th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function renderWeighing(): string {
  if (!activeLine) return renderList();
  const line = activeLine;
  const { min, max } = lineBounds(line);
  const signalOk = hasSignal();
  const weight = reading?.weight ?? 0;
  const status = !reading ? '' : weight < min ? 'UNDER' : weight > max ? 'OVER' : 'IN RANGE';
  const statusClass = status === 'UNDER' ? 'under' : status === 'OVER' ? 'over' : status === 'IN RANGE' ? 'in-range' : '';
  const zeroed = (reading?.containerWeight ?? 0) > 0;
  const canFinish = zeroed && reading?.stable === true && inRange(line, weight) && signalOk && status !== '';
  const targetKg = toKg(line.target, line.unit);
  let planHtml = '';
  try {
    const plan = planContainers(targetKg, PLAN_SCALES);
    if (plan && plan.length > 1) {
      const parts = plan.map((p) => `${p.qty} kg on ${p.scaleId}`);
      planHtml = `<p class="plan">Container plan: ${parts.join(', ')}</p>`;
    }
  } catch {
    planHtml = '';
  }
  return `
    <header class="top">
      <h1>Weighing ${line.lineId} — ${escapeHtml(line.material)}</h1>
      <div>Operator: <strong>${escapeHtml(operator)}</strong></div>
    </header>
    <div class="card">
      <p>Target: <strong>${formatWeight(line.target, line.unit)} ${line.unit}</strong> (±${line.tolerancePct}%)</p>
      <p>Range: <strong>${formatBound(min)} – ${formatBound(max)} ${line.unit}</strong></p>
      ${planHtml}
      <div class="live-weight ${statusClass} ${signalOk ? '' : 'no-signal'}">
        ${signalOk ? `${formatWeight(weight, line.unit)} ${line.unit}` : 'No signal'}
      </div>
      <p class="status ${statusClass}">${signalOk ? status : 'No signal'}</p>
      <p id="weigh-info">Stable: ${reading?.stable ? 'yes' : 'no'} | Container weight: ${reading ? formatWeight(reading.containerWeight, line.unit) : '--'} ${line.unit} | Zeroed: ${zeroed ? 'yes' : 'no'}</p>
      <p id="zero-message" class="warn">${escapeHtml(zeroMessage)}</p>
      ${weighError ? `<p class="error">${escapeHtml(weighError)}</p>` : ''}
      <div class="row">
        <button id="finish" ${canFinish ? '' : 'disabled'}>Finish</button>
        <button id="cancel" class="danger">Cancel</button>
      </div>
    </div>
    ${simulatorControls()}
  `;
}

function render(): void {
  if (screen === 'daily') root.innerHTML = renderDaily();
  else if (screen === 'list') root.innerHTML = renderList();
  else root.innerHTML = renderWeighing();
  bindEvents();
}

function bindEvents(): void {
  const operatorInput = document.getElementById('operator-input') as HTMLInputElement | null;
  operatorInput?.addEventListener('input', () => {
    operator = operatorInput.value;
    const trimmed = operator.trim();
    if (trimmed) sessionStorage.setItem(OPERATOR_KEY, trimmed);
    else sessionStorage.removeItem(OPERATOR_KEY);
  });

  document.getElementById('start-daily')?.addEventListener('click', () => startDailyCheck());
  document.getElementById('daily-back')?.addEventListener('click', () => {
    stopScaleSubscription();
    reading = null;
    lastValidAt = 0;
    screen = 'list';
    render();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-lock]').forEach((button) => {
    button.addEventListener('click', async () => {
      const lineId = button.dataset.lock!;
      listError = '';
      const operatorName = operator.trim();
      if (!operatorName) {
        listError = 'Isi nama operator terlebih dahulu.';
        render();
        return;
      }
      operator = operatorName;
      sessionStorage.setItem(OPERATOR_KEY, operator);
      if (!dailyPassed()) {
        startDailyCheck();
        return;
      }
      const res = await api<{ error?: string }>(`/api/lines/${lineId}/lock`, {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ operator }),
      });
      if (!res.ok) {
        listError = res.body?.error ?? `Lock failed (${res.status})`;
        await refreshLines();
        render();
        return;
      }
      await refreshLines();
      const line = lines.find((l) => l.lineId === lineId);
      if (line) startWeighing(line);
    });
  });

  const recordButton = document.getElementById('record-reading');
  const resetDailyButton = document.getElementById('reset-daily');
  recordButton?.addEventListener('click', () => {
    if (!reading || !reading.stable || !hasSignal()) return;
    dailyReadings.push(reading.weight);
    if (dailyReadings.length >= 3) {
      try {
        const check = dailyScaleCheck(dailyReadings.slice(0, 3), 100, 0.5);
        if (check.passed) {
          markDailyPassed();
          dailyMessage = `Daily check passed (avg ${check.average} g, deviation ${check.deviationPct}%).`;
          stopScaleSubscription();
          scale.clearScale();
          containerPlaced = false;
          void refreshLines().then(() => {
            screen = 'list';
            render();
          });
        } else {
          dailyMessage = `Daily check failed (avg ${check.average} g, deviation ${check.deviationPct}%). Reset and try again.`;
          render();
        }
      } catch (error) {
        dailyMessage = error instanceof Error ? error.message : 'Daily check failed';
        render();
      }
    } else {
      dailyMessage = `Recorded ${dailyReadings.length}/3.`;
      render();
    }
  });
  resetDailyButton?.addEventListener('click', () => {
    dailyReadings = [];
    dailyMessage = '';
    render();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-sim]').forEach((button) => {
    button.addEventListener('click', () => {
      const sim = button.dataset.sim;
      if (sim === 'container') {
        if (!containerPlaced) {
          scale.add(85);
          containerPlaced = true;
        }
      } else if (sim === 'add') {
        scale.add(Number(button.dataset.g));
      } else if (sim === 'remove') {
        scale.remove(Number(button.dataset.g));
      } else if (sim === 'clear') {
        scale.clearScale();
        containerPlaced = false;
      } else if (sim === 'zero') {
        zeroMessage = '';
        const ok = scale.zero();
        if (!ok) {
          zeroMessage = 'Scale refused Zero: weight is still moving.';
        } else {
          zeroMessage = 'Zero accepted.';
        }
        render();
      }
    });
  });

  const onlineToggle = document.getElementById('online-toggle') as HTMLInputElement | null;
  const glitchToggle = document.getElementById('glitch-toggle') as HTMLInputElement | null;
  onlineToggle?.addEventListener('change', () => scale.setOnline(onlineToggle.checked));
  glitchToggle?.addEventListener('change', () => scale.setGlitch(glitchToggle.checked));

  const finishButton = document.getElementById('finish');
  finishButton?.addEventListener('click', async () => {
    if (!activeLine || !reading) return;
    const line = activeLine;
    weighError = '';
    const res = await api<{ error?: string }>(`/api/lines/${line.lineId}/finish`, {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({
        operator,
        weight: reading.weight,
        containerWeight: reading.containerWeight,
        unit: line.unit,
      }),
    });
    if (!res.ok) {
      weighError = res.body?.error ?? `Finish failed (${res.status})`;
      render();
      return;
    }
    stopScaleSubscription();
    activeLine = null;
    reading = null;
    await refreshLines();
    screen = 'list';
    render();
  });

  const cancelButton = document.getElementById('cancel');
  cancelButton?.addEventListener('click', async () => {
    if (!activeLine) return;
    const line = activeLine;
    const res = await api<{ error?: string }>(`/api/lines/${line.lineId}/unlock`, {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ operator }),
    });
    if (!res.ok) {
      weighError = res.body?.error ?? `Unlock failed (${res.status})`;
      render();
      return;
    }
    closeWeighing();
    await refreshLines();
    render();
  });
}

setInterval(() => {
  if ((screen === 'weighing' || screen === 'daily') && !hasSignal() && reading !== null) {
    updateLiveDom();
  }
}, 500);

async function init(): Promise<void> {
  await refreshLines();
  render();
}

void init();
