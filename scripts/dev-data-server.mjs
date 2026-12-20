import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_JSON_PATH = path.resolve(__dirname, '../public/data.json');
const PORT = Number(process.env.STUDIO_API_PORT || 4310);

const STUDIO_PIN_SHA256 =
  process.env.STUDIO_PIN_SHA256 ||
  'abf6c4227a94db45b60b02f1e54c5b82f00e5932ed31b7f42b504665ca3dd21f';

function sha256(value) {
  return createHash('sha256').update(String(value).trim()).digest('hex');
}

function getCorsHeaders(req) {
  const origin = req.headers.origin;
  if (
    typeof origin === 'string' &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
  ) {
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin',
    };
  }
  return {};
}

function sendJson(req, res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...getCorsHeaders(req),
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, getCorsHeaders(req));
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/api/health') {
    return sendJson(req, res, 200, { ok: true, target: 'public/data.json' });
  }

  if (req.method !== 'POST' || req.url !== '/api/save-data-json') {
    return sendJson(req, res, 404, { ok: false, error: 'Not found' });
  }

  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 2 * 1024 * 1024) {
      return sendJson(req, res, 413, { ok: false, error: 'Payload too large' });
    }
  }

  try {
    const parsed = JSON.parse(body);
    const { pin, portfolio } = parsed ?? {};

    if (!pin || sha256(pin) !== STUDIO_PIN_SHA256) {
      return sendJson(req, res, 401, { ok: false, error: 'Invalid PIN' });
    }

    if (
      !portfolio ||
      typeof portfolio !== 'object' ||
      !portfolio.personalInfo ||
      !Array.isArray(portfolio.experiences)
    ) {
      return sendJson(req, res, 400, { ok: false, error: 'Invalid portfolio payload' });
    }

    const formatted = `${JSON.stringify(portfolio, null, 2)}\n`;
    await writeFile(DATA_JSON_PATH, formatted, 'utf8');
    console.log(`[studio-api] Saved public/data.json (${formatted.length} bytes)`);
    return sendJson(req, res, 200, { ok: true, mode: 'local-server' });
  } catch (err) {
    console.error('[studio-api] Save failed:', err);
    return sendJson(req, res, 500, { ok: false, error: 'Failed to write public/data.json' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[studio-api] Listening on http://127.0.0.1:${PORT} -> ${DATA_JSON_PATH}`);
});
