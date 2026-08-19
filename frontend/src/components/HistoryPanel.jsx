export default function HistoryPanel({ logs }) {
  return (
    <div className="card">
      <h3>Lịch sử tưới</h3>
      {logs.length === 0 ? (
        <p className="empty">Chưa có dữ liệu. Sẽ hiện lịch sử khi bơm bật/tắt.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Hành động</th>
                <th>Chế độ</th>
                <th>Độ ẩm đất</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td>{l.created_at}</td>
                  <td>
                    <span className={`badge ${l.action === 'ON' ? 'on' : 'off'}`}>
                      {l.action === 'ON' ? '▲ BẬT' : '▼ TẮT'}
                    </span>
                  </td>
                  <td>{l.mode}</td>
                  <td>{l.soil != null ? `${l.soil}%` : '--'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
