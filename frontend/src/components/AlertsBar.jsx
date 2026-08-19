export default function AlertsBar({ alerts }) {
  if (!alerts.length) return null;
  return (
    <div className="alerts">
      {alerts.map((a) => (
        <div key={a.id} className={`alert alert-${a.severity}`}>
          <span className="alert-icon">
            {a.severity === 'danger' ? '🔴' : a.severity === 'warning' ? '⚠️' : '🌧️'}
          </span>
          <span>{a.message}</span>
          <small>{a.created_at}</small>
        </div>
      ))}
    </div>
  );
}
