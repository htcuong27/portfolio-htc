const { createHash, timingSafeEqual } = require('node:crypto');

const DEFAULT_STUDIO_PIN_SHA256 =
  'abf6c4227a94db45b60b02f1e54c5b82f00e5932ed31b7f42b504665ca3dd21f';

const DEFAULT_ALLOWED_ORIGINS = ['https://htcuong27.github.io'];

function sha256Hex(value) {
  return createHash('sha256').update(String(value).trim()).digest('hex');
}

function verifyPin(pin) {
  const expected = (process.env.STUDIO_PIN_SHA256 || DEFAULT_STUDIO_PIN_SHA256)
    .trim()
    .toLowerCase();
  const actual = sha256Hex(pin).toLowerCase();
  if (expected.length !== actual.length) {
    return false;
  }
  return timingSafeEqual(Buffer.from(expected), Buffer.from(actual));
}

function isAllowedOrigin(origin) {
  if (typeof origin !== 'string' || !origin) {
    return false;
  }
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    return true;
  }
  const extra = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return [...DEFAULT_ALLOWED_ORIGINS, ...extra].includes(origin);
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Vary', 'Origin');
  }
}

async function parseJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body);
  }
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 2 * 1024 * 1024) {
      const err = new Error('Payload too large');
      err.statusCode = 413;
      throw err;
    }
  }
  return raw ? JSON.parse(raw) : {};
}

module.exports = async function handler(req, res) {
  applyCors(req, res);
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const origin = req.headers.origin;
  if (origin && !isAllowedOrigin(origin)) {
    return res.status(403).json({ ok: false, error: 'Origin not allowed' });
  }

  let body;
  try {
    body = await parseJsonBody(req);
  } catch (err) {
    if (err && err.statusCode === 413) {
      return res.status(413).json({ ok: false, error: 'Payload too large' });
    }
    return res.status(400).json({ ok: false, error: 'Invalid JSON body' });
  }

  const { pin, portfolio } = body || {};

  if (!pin || !verifyPin(pin)) {
    return res.status(401).json({ ok: false, error: 'Invalid PIN' });
  }

  if (
    !portfolio ||
    typeof portfolio !== 'object' ||
    !portfolio.personalInfo ||
    !Array.isArray(portfolio.experiences)
  ) {
    return res.status(400).json({ ok: false, error: 'Invalid portfolio payload' });
  }

  const token = (
    process.env.PERSONAL_ACCESS_TOKEN ||
    process.env.GITHUB_TOKEN ||
    ''
  ).trim();
  if (!token) {
    return res.status(500).json({
      ok: false,
      error: 'Server missing PERSONAL_ACCESS_TOKEN environment variable.',
    });
  }

  const owner = (process.env.GITHUB_OWNER || 'htcuong27').trim();
  const repo = (process.env.GITHUB_REPO || 'portfolio').trim();
  const branch = (process.env.GITHUB_BRANCH || 'main').trim();
  const filePath = (process.env.GITHUB_DATA_PATH || 'public/data.json').trim();

  const endpoint = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${filePath}`;
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'portfolio-pdf-studio-api',
  };

  try {
    let sha;
    const getRes = await fetch(
      `${endpoint}?ref=${encodeURIComponent(branch)}`,
      { headers },
    );

    if (getRes.ok) {
      const existing = await getRes.json();
      sha = existing.sha;
    } else if (getRes.status === 401 || getRes.status === 403) {
      return res.status(502).json({
        ok: false,
        error: 'GitHub token unauthorized. Check PERSONAL_ACCESS_TOKEN on Vercel.',
      });
    } else if (getRes.status !== 404) {
      return res.status(502).json({
        ok: false,
        error: `Failed to read existing data.json from GitHub (${getRes.status}).`,
      });
    }

    const formatted = `${JSON.stringify(portfolio, null, 2)}\n`;
    const putRes = await fetch(endpoint, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message: 'chore(portfolio): update public/data.json via PDF Studio',
        content: Buffer.from(formatted, 'utf8').toString('base64'),
        branch,
        ...(sha ? { sha } : {}),
      }),
    });

    if (!putRes.ok) {
      const errBody = await putRes.json().catch(() => null);
      return res.status(502).json({
        ok: false,
        error:
          (errBody && errBody.message) ||
          `GitHub push failed (${putRes.status}).`,
      });
    }

    const result = await putRes.json();
    return res.status(200).json({
      ok: true,
      mode: 'remote-server',
      commitUrl: result?.commit?.html_url,
    });
  } catch (err) {
    console.error('[vercel-api] Save failed:', err);
    return res.status(500).json({
      ok: false,
      error: 'Network error while pushing data.json to GitHub.',
    });
  }
};
