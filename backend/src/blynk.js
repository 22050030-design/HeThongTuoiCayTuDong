import { config } from './config.js';

const TOKEN = config.blynkToken;
const BASE = config.blynkBase;

async function api(qs) {
  const url = `${BASE}/${qs}&token=${TOKEN}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Blynk API failed (${res.status}): ${body || url}`);
  }
  return res;
}

export async function getValues(pins) {
  const res = await api(`get?${pins.map((p) => `V${p}`).join('&')}`);
  return res.json(); // object keyed theo "V0", "V1", ...
}

export async function updateValues(pairs) {
  const q = Object.entries(pairs)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  const res = await api(`update?${q}`);
  const text = await res.text();
  if (text && text.trim() !== 'OK') throw new Error(`Blynk update failed: ${text}`);
  return true;
}

export async function isConnected() {
  try {
    const res = await api('isHardwareConnected');
    return (await res.text()) === 'true';
  } catch {
    return false;
  }
}
