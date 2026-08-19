const API_BASE = import.meta.env.VITE_API_BASE || '';

function getApiKey() {
  return localStorage.getItem('api_key') || '';
}

export function setApiKey(key) {
  localStorage.setItem('api_key', key);
}

export function getStoredApiKey() {
  return localStorage.getItem('api_key') || '';
}

export function getWsUrl() {
  const saved = localStorage.getItem('api_base');
  const base = saved || API_BASE;
  if (base) {
    const wsProto = base.startsWith('https') ? 'wss' : 'ws';
    const host = base.replace(/^https?:\/\//, '');
    return `${wsProto}://${host}`;
  }
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}`;
}

function authHeaders() {
  const key = getApiKey();
  return key ? { 'X-API-Key': key } : {};
}

async function req(path, opts = {}) {
  const url = API_BASE ? `${API_BASE}${path}` : path;
  const headers = { ...authHeaders(), ...opts.headers };
  const res = await fetch(url, { ...opts, headers });
  if (res.status === 401) {
    throw new Error('API key không hợp lệ. Vui lòng kiểm tra lại.');
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json();
}

const jsonOpts = (body) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...authHeaders() },
  body: JSON.stringify(body),
});

export const api = {
  status: () => req('/api/status'),
  sensors: () => req('/api/sensors'),
  history: (hours) => req(`/api/history?hours=${hours}`),
  logs: (limit = 50) => req(`/api/logs?limit=${limit}`),
  settings: () => req('/api/settings'),
  alerts: (limit = 20) => req(`/api/alerts?limit=${limit}`),
  mode: (mode) => req('/api/mode', jsonOpts({ mode })),
  pump: (state) => req('/api/pump', jsonOpts({ state })),
  saveSettings: (s) => req('/api/settings', jsonOpts(s)),
};
