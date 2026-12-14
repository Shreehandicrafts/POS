import { useState, useEffect, useCallback } from 'react';
import { useStore } from './store/useStore';
import LoadingScreen from './components/LoadingScreen';
import TopNav from './components/TopNav';
import Dashboard from './pages/Dashboard';
import POS from './pages/POS';
import Bills from './pages/Bills';
import Inventory from './pages/Inventory';
import Expenses from './pages/Expenses';
import Settings from './pages/Settings';
import Login from './pages/Login';
import PublicInvoice from './pages/PublicInvoice';
import Suppliers from './pages/Suppliers';
import ReturnsDefects from './pages/ReturnsDefects';
import { AlertTriangle } from 'lucide-react';

import FloatingCalculator from './components/FloatingCalculator';
import FloatingNotes from './components/FloatingNotes';
import CommandBar from './components/CommandBar';
import EODReportModal from './components/EODReportModal';

function PageContent() {
  const page = useStore((s) => s.page);
  const pages = {
    dashboard: Dashboard,
    pos: POS,
    bills: Bills,
    inventory: Inventory,
    expenses: Expenses,
    settings: Settings,
    suppliers: Suppliers,
    returns: ReturnsDefects
  };
  const Component = pages[page] || Dashboard;
  if (!Component) return <div style={{ padding: 40, color: 'var(--danger)', fontWeight: 700 }}>Critical Error: Component for "{page}" is undefined.</div>;
  return <Component />;
}

function DBError({ message }) {
  return (
    <div className="loading-screen" style={{ flexDirection: 'column', gap: 16 }}>
      <div style={{ marginBottom: 12, color: 'var(--danger)' }}><AlertTriangle size={48} /></div>
      <div style={{ fontSize: '1.2rem', color: 'var(--danger)', fontWeight: 700 }}>Connection Error</div>
      <div style={{ color:'var(--text-secondary)', fontSize:'0.85rem', textAlign:'center', maxWidth:400 }}>{message}</div>
      <button className="btn btn-gold" onClick={() => window.location.reload()}>Retry</button>
    </div>
  );
}

export default function App() {
  const init     = useStore((s) => s.init);
  const loading  = useStore((s) => s.loading);
  const error    = useStore((s) => s.error);
  const settings = useStore((s) => s.settings);
  const session  = useStore((s) => s.session);
  const showcaseMode = useStore((s) => s.showcaseMode);
  
  const isPublicReport = new URLSearchParams(window.location.search).has('inv');

  // Network listener for Offline Queue syncing

  // Network listener for Offline Queue syncing
  useEffect(() => {
    const handleOnline = () => {
      console.log("Internet restored. Triggering offline sync...");
      useStore.getState().syncOfflineData();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  // Update Favicon with circular logo
  useEffect(() => {
    const shopLogo = settings.logo || '/logo.png';
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = shopLogo;
    img.onload = () => {
      ctx.clearRect(0, 0, 64, 64);
      ctx.beginPath();
      ctx.arc(32, 32, 30, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 64, 64);
      ctx.drawImage(img, 0, 0, 64, 64);
      
      const link = document.querySelector("link[rel*='icon']") || document.createElement('link');
      link.type = 'image/x-icon';
      link.rel = 'shortcut icon';
      link.href = canvas.toDataURL('image/x-icon');
      document.getElementsByTagName('head')[0].appendChild(link);
    };
  }, [settings.logo]);

  // Apply theme
  useEffect(() => {
    document.documentElement.setAttribute(
      'data-theme',
      settings.theme === 'light' ? 'light' : 'dark'
    );
  }, [settings.theme]);

  // Load all data from Supabase on mount
  useEffect(() => { init(); }, [init]);

  // Loading animation — show once per session
  const [animDone,   setAnimDone]   = useState(() => sessionStorage.getItem('sh_loaded') === '1');
  const [appVisible, setAppVisible] = useState(animDone && !loading);

  const handleAnimDone = useCallback(() => {
    sessionStorage.setItem('sh_loaded', '1');
    setAnimDone(true);
  }, []);

  // Show app once both animation AND data are ready
  // Also only show app if logged in or at login screen
  useEffect(() => {
    if (animDone && !loading) {
      setTimeout(() => setAppVisible(true), 60);
    }
  }, [animDone, loading, session]);

  if (isPublicReport) {
    return <PublicInvoice />;
  }

  if (error) return <DBError message={error} />;

  if (!animDone) return <LoadingScreen onDone={handleAnimDone} />;
  
  if (loading) {
    return (
      <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', flexDirection:'column', gap:16 }}>
        <div style={{ fontFamily:'Cinzel,serif', fontSize:'1rem', color:'var(--gold)', letterSpacing:'0.1em' }}>
          Connecting to database...
        </div>
        <div style={{ width:200, height:2, background:'var(--border)', borderRadius:1, overflow:'hidden' }}>
          <div style={{ height:'100%', background:'linear-gradient(90deg,var(--gold-dark),var(--gold-light))', animation:'loadBar 1.5s ease infinite', width:'60%' }} />
        </div>
      </div>
    );
  }

  if (!session) {
    return <Login />;
  }

  return (
    <div className={`app-shell${appVisible ? ' visible' : ''}`}>
      <TopNav />
      <div className="page-content">
        <PageContent />
      </div>
      {!showcaseMode && (
        <>
          <FloatingCalculator />
          <FloatingNotes />
          <CommandBar />
        </>
      )}
      <EODReportModal />
    </div>
  );
}
