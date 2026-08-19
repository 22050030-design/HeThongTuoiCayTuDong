const tones = {
  soil: { icon: '🪴', label: 'Độ ẩm đất', unit: '%', color: '#34d399' },
  temp: { icon: '🌡️', label: 'Nhiệt độ', unit: '°C', color: '#f59e0b' },
  hum: { icon: '💧', label: 'Độ ẩm không khí', unit: '%', color: '#38bdf8' },
  rain: { icon: '🌧️', label: 'Trạng thái mưa', unit: '', color: '#60a5fa' },
  light: { icon: '☀️', label: 'Ánh sáng', unit: '', color: '#facc15' },
  pump: { icon: '💦', label: 'Máy bơm', unit: '', color: '#a78bfa' },
};

export default function SensorCard({ type, value }) {
  const t = tones[type];
  const active = value !== undefined && value !== null;
  let text = '--';
  let sub = null;
  let showBar = false;

  if (active) {
    switch (type) {
      case 'soil':
        text = Math.round(value);
        showBar = true;
        sub = value < 30 ? 'Đất quá khô' : value > 70 ? 'Đất ẩm tốt' : 'Độ ẩm bình thường';
        break;
      case 'temp':
        text = value.toFixed(1);
        break;
      case 'hum':
        text = Math.round(value);
        showBar = true;
        break;
      case 'rain':
        text = value ? 'Mưa' : 'Khô';
        break;
      case 'light':
        text = value ? 'Tối' : 'Sáng';
        break;
      case 'pump':
        text = value ? 'BẬT' : 'TẮT';
        break;
      default:
        text = String(value);
    }
  }

  return (
    <div className={`card sensor ${type}`}>
      <div className="sensor-icon" style={{ background: `${t.color}22`, color: t.color }}>
        {t.icon}
      </div>
      <div className="sensor-body">
        <span className="sensor-label">{t.label}</span>
        <div className="sensor-value">
          {text}
          {active && t.unit && <span className="unit">{t.unit}</span>}
        </div>
        {sub && <span className="sensor-sub">{sub}</span>}
        {showBar && (
          <div className="bar">
            <div
              className={`bar-fill ${Number(value) > 75 ? 'bar-high' : ''}`}
              style={{ width: `${Math.min(100, Math.max(0, Number(value)))}%`, background: t.color }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
