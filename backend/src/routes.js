import { Router } from 'express';
import { state } from './poller.js';
import { updateValues } from './blynk.js';
import {
  getHistory,
  getPumpLogs,
  getSettings,
  getAlerts,
} from './db.js';

const r = Router();

const intVal = (v, min, max) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

r.get('/status', (req, res) => {
  res.json({
    connected: state.connected,
    lastError: state.lastError,
    latest: state.latest,
  });
});

r.get('/sensors', (req, res) => {
  res.json(state.latest || null);
});

r.get('/history', (req, res) => {
  const hours = Math.min(Math.max(intVal(req.query.hours, 1, 168) ?? 24, 1), 168);
  res.json(getHistory(hours));
});

r.get('/logs', (req, res) => {
  const limit = Math.min(intVal(req.query.limit, 1, 200) ?? 50, 200);
  res.json(getPumpLogs(limit));
});

r.get('/settings', (req, res) => {
  res.json(getSettings());
});

r.get('/alerts', (req, res) => {
  const limit = Math.min(intVal(req.query.limit, 1, 200) ?? 50, 200);
  res.json(getAlerts(limit));
});

r.get('/stats', (req, res) => {
  res.json(state.latest ? {
    pumpTime: state.latest.pumpTime,
    cycles: state.latest.cycles,
    minSoil: state.latest.minSoil,
    maxSoil: state.latest.maxSoil,
    nightWater: state.latest.nightWater,
  } : null);
});

async function writeToBlynk(pairs, res) {
  try {
    await updateValues(pairs);
    res.json({ ok: true });
  } catch (err) {
    res.status(502).json({ ok: false, error: err.message });
  }
}

r.post('/mode', (req, res) => {
  const mode = intVal(req.body?.mode, 0, 1);
  if (mode === null) return res.status(400).json({ ok: false, error: 'mode phải là 0 (AUTO) hoặc 1 (MANUAL)' });
  writeToBlynk({ V5: mode }, res);
});

r.post('/pump', (req, res) => {
  const val = intVal(req.body?.state, 0, 1);
  if (val === null) return res.status(400).json({ ok: false, error: 'state phải là 0 hoặc 1' });
  if (state.latest && state.latest.mode !== 1) {
    return res.status(400).json({ ok: false, error: 'Bơm tay chỉ dùng được ở chế độ MANUAL' });
  }
  writeToBlynk({ V6: val }, res);
});

r.post('/settings', (req, res) => {
  const pairs = {};
  const { minSoil, maxSoil, nightWater } = req.body || {};

  if (minSoil !== undefined) {
    const m = intVal(minSoil, 0, 100);
    if (m === null) return res.status(400).json({ ok: false, error: 'minSoil phải là số từ 0-100' });
    pairs.V8 = m;
  }
  if (maxSoil !== undefined) {
    const m = intVal(maxSoil, 0, 100);
    if (m === null) return res.status(400).json({ ok: false, error: 'maxSoil phải là số từ 0-100' });
    pairs.V9 = m;
  }
  if (nightWater !== undefined) {
    pairs.V10 = nightWater ? 1 : 0;
  }
  if (!Object.keys(pairs).length) {
    return res.status(400).json({ ok: false, error: 'Không có tham số hợp lệ (minSoil, maxSoil, nightWater)' });
  }
  writeToBlynk(pairs, res);
});

export default r;
