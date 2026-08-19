import { getValues } from './blynk.js';
import { config } from './config.js';
import {
  saveSensor,
  addPumpLog,
  addSettingsLog,
  addAlert,
  resolveAlerts,
} from './db.js';

export const state = { latest: null, connected: false, lastError: null };

const activeAlertTypes = new Set();
let prevPump = null;
let prevSettingsKey = null;
let pumpOnSince = null;
let longPumpAlerted = false;

const toNum = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};
const toInt = (v, def = 0) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : def;
};

function setAlert(type, severity, message, active) {
  if (active && !activeAlertTypes.has(type)) {
    activeAlertTypes.add(type);
    addAlert(type, severity, message);
  } else if (!active && activeAlertTypes.has(type)) {
    activeAlertTypes.delete(type);
    resolveAlerts(type);
  }
}

export async function pollOnce(broadcast) {
  try {
    const v = await getValues([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

    const pick = (key, def) => (v[key] !== undefined && v[key] !== null ? v[key] : def);
    const s = {
      soil: toNum(pick('V0')),
      temperature: toNum(pick('V1')),
      humidity: toNum(pick('V2')),
      rain: toInt(pick('V3')),
      pump: toInt(pick('V4')),
      mode: toInt(pick('V5')),
      commandWater: toInt(pick('V6')),
      light: toInt(pick('V7')),
      minSoil: toInt(pick('V8'), 40),
      maxSoil: toInt(pick('V9'), 70),
      nightWater: toInt(pick('V10'), 1),
      pumpTime: toInt(pick('V11')),
      cycles: toInt(pick('V12')),
      connected: true,
      ts: new Date().toISOString(),
    };

    state.latest = s;
    state.lastError = null;

    if (!state.connected) {
      state.connected = true;
      setAlert('DISCONNECTED', 'danger', 'ESP32 đã kết nối lại với Blynk Cloud.', false);
      broadcast({ type: 'status', connected: true });
    }

    saveSensor(s);

    if (prevPump !== null && prevPump !== s.pump) {
      addPumpLog(s.pump ? 'ON' : 'OFF', s.mode ? 'MANUAL' : 'AUTO', s.soil);
    }
    prevPump = s.pump;

    const settingsKey = `${s.minSoil}|${s.maxSoil}|${s.nightWater}`;
    if (prevSettingsKey !== null && prevSettingsKey !== settingsKey) {
      addSettingsLog(s.minSoil, s.maxSoil, s.nightWater);
    }
    prevSettingsKey = settingsKey;

    if (s.pump) {
      if (pumpOnSince === null) pumpOnSince = Date.now();
      else if (Date.now() - pumpOnSince > config.pumpLongMs && !longPumpAlerted) {
        longPumpAlerted = true;
        setAlert(
          'PUMP_LONG', 'warning',
          `Máy bơm đã hoạt động liên tục ${Math.round(config.pumpLongMs / 60000)} phút. Vui lòng kiểm tra hệ thống.`,
          true,
        );
      }
    } else {
      pumpOnSince = null;
      longPumpAlerted = false;
      setAlert('PUMP_LONG', 'warning', '', false);
    }

    setAlert('RAIN', 'info', 'Đang mưa. Hệ thống tạm dừng tưới.', s.rain === 1);

    broadcast({ type: 'data', data: s });
  } catch (err) {
    state.lastError = err.message;
    if (state.connected) {
      state.connected = false;
      setAlert('DISCONNECTED', 'danger', 'Mất kết nối với ESP32. Không nhận được dữ liệu.', true);
      broadcast({ type: 'status', connected: false });
    }
  }
}
