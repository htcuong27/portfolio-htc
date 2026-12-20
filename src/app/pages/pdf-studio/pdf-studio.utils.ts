import { Portfolio } from '../../shared/models/portfolio.model';
import { STUDIO_API_BASE_URL } from './studio-api.config';

const STUDIO_PIN_SHA256 =
  'abf6c4227a94db45b60b02f1e54c5b82f00e5932ed31b7f42b504665ca3dd21f';

const LOCAL_API_DIRECT_BASE = 'http://127.0.0.1:4310';

export function isLocalhostRuntime(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

export function getProductionApiBaseUrl(): string {
  return STUDIO_API_BASE_URL.trim().replace(/\/+$/, '');
}

export function hasProductionApiConfigured(): boolean {
  return getProductionApiBaseUrl().length > 0;
}

function getLocalApiEndpoints(path: string): string[] {
  const endpoints = [path];
  if (isLocalhostRuntime()) {
    endpoints.push(`${LOCAL_API_DIRECT_BASE}${path}`);
  }
  return endpoints;
}

export async function checkLocalServerAvailable(): Promise<boolean> {
  if (!isLocalhostRuntime()) {
    return false;
  }

  for (const endpoint of getLocalApiEndpoints('/api/health')) {
    try {
      const res = await fetch(endpoint, { method: 'GET', cache: 'no-store' });
      const contentType = res.headers.get('content-type') ?? '';
      if (res.ok && contentType.includes('application/json')) {
        const body = (await res.json()) as { ok?: boolean };
        if (body?.ok === true) {
          return true;
        }
      }
    } catch {
      // Try next endpoint.
    }
  }
  return false;
}

export async function verifyStudioPin(pin: string): Promise<boolean> {
  const normalized = pin.trim();
  if (!normalized) {
    return false;
  }

  const encoder = new TextEncoder();
  const data = encoder.encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hex = Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

  return hex === STUDIO_PIN_SHA256;
}

export type SaveDataJsonResult =
  | { status: 'local-server' }
  | { status: 'remote-server'; commitUrl?: string }
  | { status: 'error'; error: string };

export async function savePortfolioToDataJson(
  portfolio: Portfolio,
  pin: string,
): Promise<SaveDataJsonResult> {
  // Tier 1: Local dev server endpoint (/api/save-data-json -> public/data.json)
  // On localhost, try Angular proxy first and fall back to direct local API port (4310).
  if (isLocalhostRuntime()) {
    for (const endpoint of getLocalApiEndpoints('/api/save-data-json')) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin, portfolio }),
        });

        const contentType = res.headers.get('content-type') ?? '';
        const isJson = contentType.includes('application/json');
        const payload = isJson
          ? ((await res.json().catch(() => null)) as {
              ok?: boolean;
              error?: string;
            } | null)
          : null;

        if (res.ok && payload?.ok === true) {
          return { status: 'local-server' };
        }
        if (res.status === 401) {
          return { status: 'error', error: 'Server rejected PIN.' };
        }
        if (isJson && payload?.error && res.status >= 400) {
          return { status: 'error', error: payload.error };
        }
      } catch {
        // Try next local endpoint or Tier 2.
      }
    }
  }

  // Tier 2: Production Vercel Serverless API (holds PERSONAL_ACCESS_TOKEN server-side)
  const remoteBase = getProductionApiBaseUrl();
  if (remoteBase) {
    return pushToProductionBackend(remoteBase, portfolio, pin);
  }

  if (isLocalhostRuntime()) {
    return {
      status: 'error',
      error:
        'Local save server is not running. Start with "npm start" (or run "npm run start:api").',
    };
  }

  return {
    status: 'error',
    error:
      'Production backend API is not configured. Set STUDIO_API_URL in GitHub Actions variables/secrets and redeploy.',
  };
}

async function pushToProductionBackend(
  baseUrl: string,
  portfolio: Portfolio,
  pin: string,
): Promise<SaveDataJsonResult> {
  try {
    const res = await fetch(`${baseUrl}/api/save-data-json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin, portfolio }),
    });

    const contentType = res.headers.get('content-type') ?? '';
    const isJson = contentType.includes('application/json');
    const payload = isJson
      ? ((await res.json().catch(() => null)) as {
          ok?: boolean;
          commitUrl?: string;
          error?: string;
        } | null)
      : null;

    if (res.ok && payload?.ok === true) {
      return {
        status: 'remote-server',
        commitUrl: payload.commitUrl,
      };
    }

    if (res.status === 401) {
      return { status: 'error', error: 'Server rejected PIN.' };
    }

    return {
      status: 'error',
      error: payload?.error || `Backend API failed (${res.status}).`,
    };
  } catch {
    return {
      status: 'error',
      error: 'Network error while calling production backend API.',
    };
  }
}

export function createStudioId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${random}`;
}
