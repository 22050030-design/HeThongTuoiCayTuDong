import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT || 3001),
  host: process.env.HOST || '0.0.0.0',
  blynkToken: process.env.BLYNK_TOKEN || '',
  blynkBase: process.env.BLYNK_BASE || 'https://blynk.cloud/external/api',
  pollIntervalMs: Number(process.env.POLL_INTERVAL_MS || 3000),
  dbFile: process.env.DB_FILE || 'data/irrigation.db',
  historyHours: Number(process.env.HISTORY_HOURS || 168),
  pumpLongMs: Number(process.env.PUMP_LONG_MS || 10 * 60 * 1000),
  apiKey: process.env.API_KEY || '',
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX || 100),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60000),
};
