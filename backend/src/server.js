import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import routes from './routes.js';
import { pollOnce } from './poller.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const hasApiKey = !!config.apiKey;

function checkApiKey(req, res, next) {
  if (!hasApiKey) return next();
  const key = req.headers['x-api-key'] || req.query?.key;
  if (key === config.apiKey) return next();
  return res.status(401).json({ ok: false, error: 'Unauthorized: invalid or missing API key' });
}

const app = express();
app.use(express.json());
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,X-API-Key');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const limiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Too many requests, please try again later' },
});
app.use('/api', limiter);
app.use('/api', checkApiKey, routes);

const dist = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api|ws).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

const server = http.createServer(app);

const wss = new WebSocketServer({ server, path: '/ws' });
const clients = new Set();
wss.on('connection', (ws, req) => {
  if (hasApiKey) {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const key = url.searchParams.get('key');
    if (key !== config.apiKey) {
      ws.close(4001, 'Unauthorized');
      return;
    }
  }
  clients.add(ws);
  ws.on('close', () => clients.delete(ws));
});

function broadcast(msg) {
  const data = JSON.stringify(msg);
  for (const c of clients) {
    if (c.readyState === 1) c.send(data);
  }
}

server.listen(config.port, config.host, () => {
  console.log(`[backend] http://${config.host}:${config.port}`);
  console.log(`[backend] API key: ${hasApiKey ? 'YÊU CẦU' : 'KHÔNG (chế độ mở)'}`);
  console.log(`[backend] Blynk token: ${config.blynkToken ? 'đã cấu hình' : 'THIẾU - kiểm tra .env'}`);
});

setInterval(() => pollOnce(broadcast), config.pollIntervalMs);
pollOnce(broadcast);
