export default function ModeControl({ mode, connected, busy, onMode }) {
  return (
    <div className="card">
      <h3>Chế độ hệ thống</h3>
      <div className="mode-buttons">
        <button
          className={`mode-btn ${mode === 0 ? 'active' : ''}`}
          disabled={!connected || busy}
          onClick={() => onMode(0)}
        >
          AUTO
          <small>Tự động tưới theo cảm biến</small>
        </button>
        <button
          className={`mode-btn manual ${mode === 1 ? 'active' : ''}`}
          disabled={!connected || busy}
          onClick={() => onMode(1)}
        >
          MANUAL
          <small>Điều khiển bơm bằng tay</small>
        </button>
      </div>
      <p className="hint">
        {mode === 1 ? '⛔ Bơm do bạn điều khiển. Hệ thống tự động sẽ tạm dừng.' : '✓ ESP32 tự quyết định khi nào tưới dựa trên độ ẩm đất.'}
      </p>
    </div>
  );
}
