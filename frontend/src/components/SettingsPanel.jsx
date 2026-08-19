import { useEffect, useState } from 'react';

export default function SettingsPanel({ latest, connected, busy, onSave }) {
  const [draft, setDraft] = useState({ minSoil: 40, maxSoil: 70, nightWater: true });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (latest) {
      setDraft({
        minSoil: latest.minSoil ?? 40,
        maxSoil: latest.maxSoil ?? 70,
        nightWater: latest.nightWater !== 0,
      });
    }
  }, [latest?.minSoil, latest?.maxSoil, latest?.nightWater]);

  const invalid = draft.minSoil >= draft.maxSoil;

  const save = async () => {
    if (invalid) return;
    await onSave(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="card">
      <h3>Cấu hình tưới</h3>
      <div className="setting-row">
        <label>
          <span>Bắt đầu tưới khi độ ẩm &lt; <b>{draft.minSoil}%</b></span>
          <input
            type="range" min="0" max="100"
            value={draft.minSoil}
            onChange={(e) => setDraft({ ...draft, minSoil: Number(e.target.value) })}
          />
        </label>
      </div>
      <div className="setting-row">
        <label>
          <span>Dừng tưới khi độ ẩm ≥ <b>{draft.maxSoil}%</b></span>
          <input
            type="range" min="0" max="100"
            value={draft.maxSoil}
            onChange={(e) => setDraft({ ...draft, maxSoil: Number(e.target.value) })}
          />
        </label>
      </div>
      <div className="setting-row switch-row">
        <span>Tưới ban đêm</span>
        <label className="switch">
          <input
            type="checkbox"
            checked={draft.nightWater}
            onChange={(e) => setDraft({ ...draft, nightWater: e.target.checked })}
          />
          <span className="slider" />
        </label>
      </div>
      {invalid && <p className="error-text">⚠️ Ngưỡng bắt đầu phải nhỏ hơn ngưỡng dừng</p>}
      <button
        className="save-btn"
        disabled={!connected || busy || invalid}
        onClick={save}
      >
        {saved ? '✓ Đã lưu' : '💾 Lưu cài đặt'}
      </button>
    </div>
  );
}
