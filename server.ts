import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCK_TTL_MS = 5 * 60 * 1000;

type LineStatus = 'Pending' | 'Done';
type Line = {
  lineId: string;
  material: string;
  target: number;
  unit: string;
  tolerancePct: number;
  status: LineStatus;
  lockedBy: string | null;
  lockedAt: number;
  result: { weight: number; unit: string; operator: string; finishedAt: string } | null;
};

type AuditEntry = {
  action: 'lock' | 'unlock' | 'finish';
  lineId: string;
  operator: string;
  at: string;
};

export type AppState = {
  lines: Line[];
  stockKg: Record<string, number>;
  audit: AuditEntry[];
};

const INITIAL_LINES = [
  { lineId: 'L1', material: 'MAT-A', target: 250, unit: 'g', tolerancePct: 1 },
  { lineId: 'L2', material: 'MAT-B', target: 1.2, unit: 'kg', tolerancePct: 0.5 },
  { lineId: 'L3', material: 'MAT-C', target: 35.5, unit: 'g', tolerancePct: 2 },
];

const INITIAL_STOCK_KG: Record<string, number> = {
  'MAT-A': 5,
  'MAT-B': 3,
  'MAT-C': 0.03,
};

const FACTORS_TO_G: Record<string, number> = { kg: 1000, g: 1, mg: 0.001 };

export function createState(): AppState {
  return {
    lines: INITIAL_LINES.map((line) => ({
      ...line,
      status: 'Pending' as LineStatus,
      lockedBy: null,
      lockedAt: 0,
      result: null,
    })),
    stockKg: { ...INITIAL_STOCK_KG },
    audit: [],
  };
}

function expireLocks(state: AppState, now = Date.now()): void {
  for (const line of state.lines) {
    if (line.lockedBy !== null && now - line.lockedAt > LOCK_TTL_MS) {
      line.lockedBy = null;
      line.lockedAt = 0;
    }
  }
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(payload);
}

function sendError(res: http.ServerResponse, status: number, error: string): void {
  sendJson(res, status, { error });
}

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown> | null> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 1_000_000) return null;
    chunks.push(buf);
  }
  try {
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function normalizedOperator(body: Record<string, unknown>): string | null {
  const operator = body.operator;
  if (typeof operator !== 'string' || operator.trim().length === 0) return null;
  return operator.trim();
}

function findLine(state: AppState, lineId: string): Line | undefined {
  return state.lines.find((line) => line.lineId === lineId);
}

function publicLine(line: Line) {
  const { lockedAt: _lockedAt, ...rest } = line;
  return rest;
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function serveFile(res: http.ServerResponse, filePath: string): void {
  try {
    const content = fs.readFileSync(filePath);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] ?? 'application/octet-stream' });
    res.end(content);
  } catch {
    sendError(res, 404, 'File not found');
  }
}

function serveTranspiledTs(res: http.ServerResponse, filePath: string): void {
  const root = path.resolve(__dirname);
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(root + path.sep) || !resolved.endsWith('.ts')) {
    sendError(res, 404, 'File not found');
    return;
  }
  try {
    const source = fs.readFileSync(resolved, 'utf8');
    const output = ts.transpileModule(source, {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
      },
      fileName: resolved,
    }).outputText;
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
    res.end(output);
  } catch {
    sendError(res, 404, 'File not found');
  }
}

export function createApp(state: AppState = createState()) {
  const server = http.createServer(async (req, res) => {
    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', 'http://localhost');
    const pathname = url.pathname;
    const now = Date.now();

    if (pathname === '/api/lines' && method === 'GET') {
      expireLocks(state, now);
      sendJson(res, 200, state.lines.map(publicLine));
      return;
    }

    if (pathname === '/api/stock' && method === 'GET') {
      sendJson(res, 200, state.stockKg);
      return;
    }

    if (pathname === '/api/audit' && method === 'GET') {
      sendJson(res, 200, state.audit);
      return;
    }

    const lineMatch = /^\/api\/lines\/([^/]+)\/(lock|unlock|finish)$/.exec(pathname);
    if (lineMatch && method === 'POST') {
      const lineId = decodeURIComponent(lineMatch[1]);
      const action = lineMatch[2];
      const body = await readJsonBody(req);
      if (body === null) {
        sendError(res, 400, 'Invalid JSON body');
        return;
      }
      expireLocks(state, now);
      const line = findLine(state, lineId);
      if (!line) {
        sendError(res, 404, `Line ${lineId} not found`);
        return;
      }
      const operator = normalizedOperator(body);
      if (operator === null) {
        sendError(res, 400, 'Operator is required');
        return;
      }

      if (action === 'lock') {
        if (line.status === 'Done') {
          sendError(res, 409, 'Line is already done');
          return;
        }
        if (line.lockedBy !== null && line.lockedBy !== operator) {
          sendError(res, 409, `locked by ${line.lockedBy}`);
          return;
        }
        line.lockedBy = operator;
        line.lockedAt = now;
        state.audit.push({ action: 'lock', lineId, operator, at: new Date(now).toISOString() });
        sendJson(res, 200, publicLine(line));
        return;
      }

      if (action === 'unlock') {
        if (line.lockedBy !== operator) {
          sendError(res, 403, 'You do not own this lock');
          return;
        }
        line.lockedBy = null;
        line.lockedAt = 0;
        state.audit.push({ action: 'unlock', lineId, operator, at: new Date(now).toISOString() });
        sendJson(res, 200, publicLine(line));
        return;
      }

      // finish
      if (line.lockedBy !== operator) {
        sendError(res, 403, 'You do not own this lock');
        return;
      }
      const { weight, containerWeight, unit } = body;
      if (
        typeof weight !== 'number' || !Number.isFinite(weight) ||
        typeof containerWeight !== 'number' || !Number.isFinite(containerWeight) ||
        typeof unit !== 'string'
      ) {
        sendError(res, 400, 'weight, containerWeight and unit are required');
        return;
      }
      const normalizedUnit = unit.trim().toLowerCase();
      if (!Object.hasOwn(FACTORS_TO_G, normalizedUnit)) {
        sendError(res, 400, 'Unknown unit');
        return;
      }
      if (containerWeight <= 0) {
        sendError(res, 422, 'Press Zero with the empty container on the scale first');
        return;
      }

      const factor = FACTORS_TO_G[normalizedUnit];
      const lineFactor = FACTORS_TO_G[line.unit.toLowerCase()];
      const weightG = weight * factor;
      const targetG = line.target * lineFactor;
      const minG = targetG * (1 - line.tolerancePct / 100);
      const maxG = targetG * (1 + line.tolerancePct / 100);
      if (weightG < minG - 1e-9 || weightG > maxG + 1e-9) {
        sendError(res, 422, `Weight out of allowed range (${minG / lineFactor} - ${maxG / lineFactor} ${line.unit})`);
        return;
      }

      const neededKg = weightG / 1000;
      const stock = state.stockKg[line.material] ?? 0;
      if (stock + 1e-9 < neededKg) {
        sendError(res, 422, `Not enough stock for ${line.material}`);
        return;
      }

      state.stockKg[line.material] = Math.max(0, Math.round((stock - neededKg) * 1e6) / 1e6);
      line.status = 'Done';
      line.lockedBy = null;
      line.lockedAt = 0;
      line.result = { weight, unit: normalizedUnit, operator, finishedAt: new Date(now).toISOString() };
      state.audit.push({ action: 'finish', lineId, operator, at: new Date(now).toISOString() });
      sendJson(res, 200, publicLine(line));
      return;
    }

    if (method === 'GET') {
      if (pathname === '/' || pathname === '/index.html') {
        serveFile(res, path.join(__dirname, 'public', 'index.html'));
        return;
      }
      if (pathname === '/styles.css') {
        serveFile(res, path.join(__dirname, 'public', 'styles.css'));
        return;
      }
      if (pathname.startsWith('/web/') || pathname.startsWith('/logic/')) {
        serveTranspiledTs(res, path.join(__dirname, pathname));
        return;
      }
      if (pathname.startsWith('/public/')) {
        serveFile(res, path.join(__dirname, pathname));
        return;
      }
    }

    sendError(res, 404, 'Not found');
  });
  return { server, state };
}

export function startServer(port = Number(process.env.PORT ?? 3000)) {
  const app = createApp();
  const server = app.server.listen(port, () => {
    const address = server.address();
    const actualPort = typeof address === 'object' && address ? address.port : port;
    console.log(`Weighing Station running at http://localhost:${actualPort}`);
  });
  return { ...app, server };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  startServer();
}
