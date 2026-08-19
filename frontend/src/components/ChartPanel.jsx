import { useState } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';

const ranges = [
  { label: '1h', value: 1 },
  { label: '6h', value: 6 },
  { label: '24h', value: 24 },
  { label: '7d', value: 168 },
];

function fmtLabel(ts, range) {
  const d = new Date(ts.replace(' ', 'T'));
  return range >= 24
    ? d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    : d.toLocaleTimeString('vi-VN');
}

export default function ChartPanel({ history, range, onRange }) {
  const data = history.map((h) => ({
    ...h,
    label: fmtLabel(h.ts, range),
  }));

  return (
    <div className="card chart-card">
      <div className="chart-head">
        <h3>Biểu đồ cảm biến</h3>
        <div className="range-buttons">
          {ranges.map((r) => (
            <button
              key={r.value}
              className={range === r.value ? 'active' : ''}
              onClick={() => onRange(r.value)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid stroke="#ffffff14" />
          <XAxis dataKey="label" stroke="#64748b" tick={{ fontSize: 11 }} minTickGap={40} />
          <YAxis stroke="#64748b" tick={{ fontSize: 11 }} width={40} />
          <Tooltip
            contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
            labelStyle={{ color: '#94a3b8' }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="soil" name="Độ ẩm đất (%)" stroke="#34d399" dot={false} strokeWidth={2} />
          <Line type="monotone" dataKey="hum" name="Độ ẩm KK (%)" stroke="#38bdf8" dot={false} strokeWidth={2} />
          <Line type="monotone" dataKey="temp" name="Nhiệt độ (°C)" stroke="#f59e0b" dot={false} strokeWidth={2} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
