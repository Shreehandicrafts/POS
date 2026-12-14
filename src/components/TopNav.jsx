import logo from '../assets/logo.png';
import { useStore } from '../store/useStore';
import { 
  LayoutDashboard, ShoppingCart, ReceiptText, 
  Package, Banknote, Settings, LogOut, Users,
  Cloud, CloudOff, Undo2
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pos',       label: 'POS',       icon: ShoppingCart },
  { id: 'bills',     label: 'Bills',     icon: ReceiptText },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'expenses',  label: 'Expenses',  icon: Banknote },
  { id: 'suppliers', label: 'Suppliers', icon: Users },
  { id: 'returns',   label: 'Returns & Defects', icon: Undo2 },
  { id: 'settings',  label: 'Settings',  icon: Settings },
];

export default function TopNav() {
  const page    = useStore((s) => s.page);
  const setPage = useStore((s) => s.setPage);
  const settings = useStore((s) => s.settings);
  const logout   = useStore((s) => s.logout);
  const offlineQueue = useStore((s) => s.offlineQueue);
  const logoSrc  = settings.logo || logo;

  return (
    <nav className="top-nav">
      <div className="nav-brand" onClick={() => setPage('dashboard')}>
        <img src={logoSrc} alt="Logo" onError={(e) => (e.target.style.display = 'none')} />
        <div className="nav-brand-text">
          <span className="nav-brand-name">Shree Handicrafts</span>
          <span className="nav-brand-tag">BRINGS POSITIVE VIBES TO YOUR HOME</span>
        </div>
      </div>
      <div className="nav-links">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            className={`nav-link${page === item.id ? ' active' : ''}`}
            onClick={() => setPage(item.id)}
          >
            <item.icon size={20} strokeWidth={2} />
            <span className="label"> {item.label}</span>
          </button>
        ))}
      </div>

      <div className="nav-actions" style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginLeft: 'auto' }}>
        {/* Sync Indicator */}
        <div className="sync-status" title={offlineQueue.length > 0 ? `${offlineQueue.length} items pending sync` : 'All data synced'}>
          {offlineQueue.length > 0 ? (
            <CloudOff size={18} style={{ color: '#f59e0b' }} />
          ) : (
            <Cloud size={18} style={{ color: '#10b981' }} />
          )}
        </div>


        <button className="nav-link logout-btn" onClick={logout} style={{ color: '#ff4d4d', padding: '0.5rem' }}>
          <LogOut size={20} strokeWidth={2} />
          <span className="label"> Logout</span>
        </button>
      </div>
    </nav>
  );
}
