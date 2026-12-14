export default function StatCard({ label, value, sub, type = 'gold', icon }) {
  return (
    <div className={`stat-card ${type}`}>
      {icon && <div className="stat-icon">{icon}</div>}
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}
