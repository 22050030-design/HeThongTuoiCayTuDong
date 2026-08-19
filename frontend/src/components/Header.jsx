export default function Header({ connected, latest, onLogout }) {
  const last = latest?.ts ? new Date(latest.ts).toLocaleTimeString('vi-VN') : '--:--:--';
  return (
    <header className="header">
      <div className="header-brand">
        <span className="logo">🌱</span>
        <div>
          <h1>Smart Irrigation</h1>
          <p>Hệ thống tưới cây tự động</p>
        </div>
      </div>
      <div className="header-status">
        <span className="last-update">Cập nhật: {last}</span>
        <span className={`pill ${connected ? 'pill-on' : 'pill-off'}`}>
          <span className="dot" />
          {connected === null ? 'Đang kết nối...' : connected ? 'Đã kết nối' : 'Mất kết nối'}
        </span>
        {onLogout && <button className="logout-btn" onClick={onLogout} title="Đăng xuất">⏻</button>}
      </div>
    </header>
  );
}
