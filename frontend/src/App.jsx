import { useCallback, useEffect, useRef, useState } from 'react';
import { api, setApiKey, getStoredApiKey, getWsUrl } from './api.js';
import Header from './components/Header.jsx';
import AlertsBar from './components/AlertsBar.jsx';
import SensorCard from './components/SensorCard.jsx';
import ModeControl from './components/ModeControl.jsx';
import PumpControl from './components/PumpControl.jsx';
import SettingsPanel from './components/SettingsPanel.jsx';
import ChartPanel from './components/ChartPanel.jsx';
import HistoryPanel from './components/HistoryPanel.jsx';

export function fmtDuration(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '0 giây';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h} giờ ${m} phút`;
  if (m > 0) return `${m} phút ${s} giây`;
  return `${s} giây`;
}

function LoginScreen({ onLogin }) {
  const [key, setKey] = useState('');
  const [serverUrl, setServerUrl] = useState(() => localStorage.getItem('api_base') || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!key.trim()) { setError('Vui lòng nhập API Key'); return; }
    setLoading(true);
    setError('');
    setApiKey(key.trim());
    if (serverUrl.trim()) {
      localStorage.setItem('api_base', serverUrl.trim().replace(/\/+$/, ''));
    } else {
      localStorage.removeItem('api_base');
    }
    try {
      await api.status();
      onLogin();
    } catch {
      setError('API Key không hợp lệ hoặc server không khả dụng');
      setApiKey('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-icon">🔐</div>
        <h2>Hệ thống Tưới Cây Tự Động</h2>
        <p>Nhập API Key và URL server để truy cập dashboard</p>
        <form onSubmit={handleSubmit}>
          <input
            type="text"
            className="login-input"
            placeholder="URL server (ví dụ: https://xxx.trycloudflare.com)"
            value={serverUrl}
            onChange={(e) => { setServerUrl(e.target.value); setError(''); }}
            autoFocus
          />
          <input
            type="password"
            className="login-input"
            placeholder="Nhập API Key..."
            value={key}
            onChange={(e) => { setKey(e.target.value); setError(''); }}
          />
          {error && <div className="login-error">{error}</div>}
          <button type="submit" className="login-btn" disabled={loading}>
            {loading ? 'Đang kiểm tra...' : 'Đăng nhập'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function App() {
  const [authenticated, setAuthenticated] = useState(!!getStoredApiKey());
  const [connected, setConnected] = useState(null);
  const [latest, setLatest] = useState(null);
  const [history, setHistory] = useState([]);
  const [logs, setLogs] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [range, setRange] = useState(24);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const showToast = (msg, ok = true) => {
    setToast({ msg, ok });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  };

  const refreshStatus = useCallback(async () => {
    try {
      const s = await api.status();
      setConnected(s.connected);
      if (s.latest) setLatest(s.latest);
    } catch { /* backend chưa sẵn sàng */ }
  }, []);

  const refreshHistory = useCallback(async () => {
    try { setHistory(await api.history(range)); } catch { /* ignore */ }
  }, [range]);

  const refreshLogs = useCallback(async () => {
    try { setLogs(await api.logs(50)); } catch { /* ignore */ }
  }, []);

  const refreshAlerts = useCallback(async () => {
    try { setAlerts(await api.alerts(20)); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    refreshStatus();
    refreshHistory();
    refreshLogs();
    refreshAlerts();
    const t1 = setInterval(refreshStatus, 5000);
    const t2 = setInterval(refreshHistory, 60000);
    const t3 = setInterval(() => { refreshLogs(); refreshAlerts(); }, 15000);
    return () => { clearInterval(t1); clearInterval(t2); clearInterval(t3); };
  }, [authenticated, refreshStatus, refreshHistory, refreshLogs, refreshAlerts]);

  useEffect(() => {
    if (!authenticated) return;
    const key = getStoredApiKey();
    const wsBase = getWsUrl();
    const ws = new WebSocket(`${wsBase}/ws?key=${encodeURIComponent(key)}`);
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.type === 'data') setLatest(msg.data);
        else if (msg.type === 'status') setConnected(msg.connected);
      } catch { /* ignore */ }
    };
    ws.onerror = () => { /* fallback qua polling */ };
    return () => ws.close();
  }, [authenticated]);

  const doAction = async (fn) => {
    setBusy(true);
    try {
      await fn();
      showToast('✓ Đã gửi lệnh đến thiết bị');
      await refreshStatus();
    } catch (err) {
      showToast(`✗ ${err.message}`, false);
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = () => {
    setApiKey('');
    setAuthenticated(false);
    setConnected(null);
    setLatest(null);
    setHistory([]);
    setLogs([]);
    setAlerts([]);
  };

  if (!authenticated) {
    return <LoginScreen onLogin={() => setAuthenticated(true)} />;
  }

  const d = latest || {};
  const stats = latest ? {
    pumpTime: fmtDuration(latest.pumpTime || 0),
    cycles: latest.cycles || 0,
  } : null;

  return (
    <div className="app">
      <Header connected={connected} latest={latest} onLogout={handleLogout} />

      <div className="container">
        <AlertsBar alerts={alerts} />

        <section className="grid sensors">
          <SensorCard type="soil" value={d.soil} />
          <SensorCard type="temp" value={d.temperature} />
          <SensorCard type="hum" value={d.humidity} />
          <SensorCard type="rain" value={d.rain} />
          <SensorCard type="light" value={d.light} />
          <SensorCard type="pump" value={d.pump} />
        </section>

        <section className="grid two">
          <ModeControl mode={d.mode} connected={connected} busy={busy} onMode={(m) => doAction(() => api.mode(m))} />
          <PumpControl mode={d.mode} pump={d.pump} connected={connected} busy={busy} onPump={(s) => doAction(() => api.pump(s))} />
        </section>

        <section className="grid two">
          <SettingsPanel latest={latest} connected={connected} busy={busy} onSave={(s) => doAction(() => api.saveSettings(s))} />
          <div className="card">
            <h3>Thống kê</h3>
            {stats ? (
              <>
                <div className="stat">
                  <span>⏱️ Tổng thời gian bơm</span>
                  <b>{stats.pumpTime}</b>
                </div>
                <div className="stat">
                  <span>🔢 Số chu kỳ tưới</span>
                  <b>{stats.cycles} lần</b>
                </div>
                <div className="stat">
                  <span>🎚️ Ngưỡng tưới</span>
                  <b>{latest.minSoil}% → {latest.maxSoil}%</b>
                </div>
                <div className="stat">
                  <span>🌙 Tưới ban đêm</span>
                  <b>{latest.nightWater ? 'Cho phép' : 'Tắt'}</b>
                </div>
              </>
            ) : (
              <p className="empty">Chờ dữ liệu từ thiết bị...</p>
            )}
          </div>
        </section>

        <ChartPanel history={history} range={range} onRange={setRange} />
        <HistoryPanel logs={logs} />

        <footer className="footer">
          ESP32 → Blynk Cloud → Backend (Node.js) → Dashboard (React). Token Blynk chỉ nằm trong backend.
        </footer>
      </div>

      {toast && <div className={`toast ${toast.ok ? 'ok' : 'err'}`}>{toast.msg}</div>}
    </div>
  );
}
