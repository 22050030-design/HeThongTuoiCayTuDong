export default function PumpControl({ mode, pump, connected, busy, onPump }) {
  const visible = mode === 1;
  return (
    <div className={`card pump-panel ${visible ? '' : 'dim'}`}>
      <h3>Điều khiển bơm {!visible && <small>(cần chế độ MANUAL)</small>}</h3>
      <div className="pump-state">
        <span className={`pump-led ${pump ? 'on' : 'off'}`} />
        Máy bơm đang <b>{pump ? 'BẬT' : 'TẮT'}</b>
      </div>
      <div className="pump-buttons">
        <button
          className="pump-btn on"
          disabled={!visible || !connected || busy || pump}
          onClick={() => onPump(1)}
        >
          💧 BẬT
        </button>
        <button
          className="pump-btn off"
          disabled={!visible || !connected || busy || !pump}
          onClick={() => onPump(0)}
        >
          ⛔ TẮT
        </button>
      </div>
    </div>
  );
}
