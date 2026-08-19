import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.isAbsolute(config.dbFile)
  ? config.dbFile
  : path.join(__dirname, '..', config.dbFile);

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);

db.exec(`
CREATE TABLE IF NOT EXISTS sensor_data (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  soil REAL NOT NULL,
  temperature REAL NOT NULL,
  humidity REAL NOT NULL,
  rain INTEGER NOT NULL,
  light INTEGER NOT NULL,
  pump INTEGER NOT NULL,
  mode INTEGER NOT NULL,
  min_soil INTEGER NOT NULL,
  max_soil INTEGER NOT NULL,
  night_water INTEGER NOT NULL,
  pump_time INTEGER NOT NULL,
  cycles INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE INDEX IF NOT EXISTS idx_sensor_created ON sensor_data(created_at);

CREATE TABLE IF NOT EXISTS pump_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,
  mode TEXT NOT NULL,
  soil REAL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS settings_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  min_soil INTEGER NOT NULL,
  max_soil INTEGER NOT NULL,
  night_water INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  severity TEXT NOT NULL,
  message TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  resolved_at TEXT
);
`);

const insertSensorStmt = db.prepare(`INSERT INTO sensor_data
  (soil, temperature, humidity, rain, light, pump, mode, min_soil, max_soil, night_water, pump_time, cycles)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

export function saveSensor(s) {
  insertSensorStmt.run(
    s.soil, s.temperature, s.humidity, s.rain, s.light, s.pump, s.mode,
    s.minSoil, s.maxSoil, s.nightWater, s.pumpTime, s.cycles,
  );
}

export function getHistory(hours) {
  return db.prepare(`
    SELECT soil, temperature AS temp, humidity AS hum, rain, pump, mode, created_at AS ts
    FROM sensor_data
    WHERE created_at >= datetime('now','localtime', '-' || ? || ' hours')
    ORDER BY id`).all(hours);
}

export function addPumpLog(action, mode, soil) {
  return db.prepare('INSERT INTO pump_logs (action, mode, soil) VALUES (?, ?, ?)').run(action, mode, soil);
}

export function getPumpLogs(limit) {
  return db.prepare('SELECT * FROM pump_logs ORDER BY id DESC LIMIT ?').all(limit);
}

export function addSettingsLog(minSoil, maxSoil, nightWater) {
  db.prepare('INSERT INTO settings_log (min_soil, max_soil, night_water) VALUES (?, ?, ?)').run(minSoil, maxSoil, nightWater);
}

export function getSettings() {
  return db.prepare('SELECT * FROM settings_log ORDER BY id DESC LIMIT 1').get() || null;
}

export function addAlert(type, severity, message) {
  db.prepare('INSERT INTO alerts (type, severity, message) VALUES (?, ?, ?)').run(type, severity, message);
}

export function resolveAlerts(type) {
  db.prepare("UPDATE alerts SET active = 0, resolved_at = datetime('now','localtime') WHERE type = ? AND active = 1").run(type);
}

export function getActiveAlerts() {
  return db.prepare('SELECT * FROM alerts WHERE active = 1 ORDER BY id DESC').all();
}

export function getAlerts(limit) {
  return db.prepare('SELECT * FROM alerts ORDER BY id DESC LIMIT ?').all(limit);
}

export function getPumpStats() {
  return db.prepare("SELECT COUNT(*) AS on_off_events FROM pump_logs").get();
}
