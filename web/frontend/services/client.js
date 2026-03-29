// web/frontend/services/client.js
//
// Use the global fetch() API — App Bridge intercepts it and adds the session
// token for requests to your app domain (see Shopify resource-fetching docs).
// Axios is NOT intercepted and breaks embedded auth unless you call idToken() manually.

const BASE_URL = import.meta.env.VITE_BACKEND_URL || '';

function apiUrl(path) {
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${BASE_URL}/api${p}`;
}

/** @param {string} path
 *  @param {RequestInit} [init]
 *  @returns {Promise<any>}
 */
async function apiFetch(path, init = {}) {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(apiUrl(path), { ...init, headers });

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }

  if (!res.ok) {
    const msg =
      (data && (data.error || data.message)) ||
      res.statusText ||
      'Request failed';
    const err = new Error(msg);
    err.response = { status: res.status, data };
    throw err;
  }

  return data;
}

// ── Timers ──────────────────────────────────────────────────────────────────

export async function fetchTimers() {
  const data = await apiFetch('/timers');
  return data.timers;
}

export async function createTimer(timerData) {
  const data = await apiFetch('/timers', {
    method: 'POST',
    body: JSON.stringify(timerData),
  });
  return data.timer;
}

export async function updateTimer(id, timerData) {
  const data = await apiFetch(`/timers/${id}`, {
    method: 'PUT',
    body: JSON.stringify(timerData),
  });
  return data.timer;
}

export async function deleteTimer(id) {
  await apiFetch(`/timers/${id}`, { method: 'DELETE' });
}

export async function fetchTimer(id) {
  const data = await apiFetch('/timers');
  return data.timers.find((t) => t._id === id) || null;
}

// ── Analytics ───────────────────────────────────────────────────────────────

export async function fetchAnalytics(timerId) {
  return apiFetch(`/analytics/${timerId}`);
}
