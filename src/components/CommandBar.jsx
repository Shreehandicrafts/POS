import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useStore } from '../store/useStore';
import { 
  Search, Command, ShoppingCart, ReceiptText, 
  Package, Banknote, Users, Settings, LayoutDashboard,
  ArrowRight, IndianRupee, TrendingUp, AlertCircle
} from 'lucide-react';
import { fmt } from '../utils/helpers';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pos',       label: 'POS (Sales)', icon: ShoppingCart },
  { id: 'bills',     label: 'Bills',     icon: ReceiptText },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'expenses',  label: 'Expenses',  icon: Banknote },
  { id: 'suppliers', label: 'Suppliers', icon: Users },
  { id: 'settings',  label: 'Settings',  icon: Settings },
];

export default function CommandBar() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  const { 
    products, setPage, getDashData 
  } = useStore((s) => ({
    products: s.products,
    setPage: s.setPage,
    getDashData: s.getDashData
  }));

  // Close shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(prev => !prev);
        setQuery('');
        setActiveIndex(0);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  // Command Logic & Result Filtering
  const getResults = useCallback(() => {
    if (!query) return [];
    const q = query.toLowerCase().trim();
    const results = [];

    // 1. Navigation Match
    NAV_ITEMS.forEach(item => {
      if (item.label.toLowerCase().includes(q) || item.id.includes(q)) {
        results.push({ type: 'nav', id: item.id, label: `Go to ${item.label}`, icon: item.icon });
      }
    });

    // 2. Product Search (SKU or Name)
    const productMatches = products.filter(p => 
      p.name.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q)
    ).slice(0, 5);

    productMatches.forEach(p => {
      results.push({ 
        type: 'product', 
        id: p.id, 
        label: p.name, 
        icon: Package, 
        meta: `${p.sku || 'No SKU'} • ₹${p.salePrice || 0} • ${p.qty} in stock`,
        product: p 
      });
    });

    // 3. Smart Commands
    // A. Today Insight
    if ('today'.includes(q) || 'stats'.includes(q)) {
      const stats = getDashData();
      results.push({
        type: 'stats',
        id: 'stat-today',
        label: "Today's Pulse",
        icon: TrendingUp,
        meta: `Sales: ${fmt(stats.todaySales)} | Profit: ${fmt(stats.todayProfit)}`
      });
    }

    // B. Expense Command: "exp 500 Food"
    if (q.startsWith('exp ')) {
      const parts = query.split(' ');
      const amount = parseFloat(parts[1]);
      const desc = parts.slice(2).join(' ');
      if (!isNaN(amount)) {
        results.push({
          type: 'cmd-expense',
          id: 'cmd-exp',
          label: `Add Expense: ${fmt(amount)}`,
          icon: IndianRupee,
          meta: `Category/Title: ${desc || 'Uncategorized'}`,
          payload: { amount, category: desc || 'General', date: new Date().toISOString().split('T')[0] }
        });
      }
    }

    // C. Restock Command: "add [qty] [name or sku]"
    if (q.startsWith('add ')) {
      const parts = query.split(' ');
      const qtyText = parts[1];
      const searchTerm = parts.slice(2).join(' ').toLowerCase();
      const qty = parseInt(qtyText);

      if (!isNaN(qty) && searchTerm) {
        const matches = products.filter(p => 
          p.sku?.toLowerCase().includes(searchTerm) || 
          p.name?.toLowerCase().includes(searchTerm)
        ).slice(0, 4);

        matches.forEach(product => {
          const hasVariants = product.variants?.length > 0;
          results.push({
            type: 'cmd-stock',
            id: `cmd-stock-${product.id}`,
            label: `Restock: ${product.name} ${hasVariants ? '(Variants Available)' : ''}`,
            icon: Package,
            meta: `Add Quantity: ${qty} | SKU: ${product.sku || 'No SKU'}`,
            payload: { productId: product.id, sku: product.sku, qty }
          });
        });
      } else if (!isNaN(qty)) {
        results.push({ type: 'info', id: 'info-stock', label: 'Restock Command', icon: AlertCircle, meta: "Type the product name or SKU: add 10 [name/sku]" });
      }
    }

    // D. End Of Day Report: "eod"
    if ('eod'.includes(q) || 'z-report'.includes(q)) {
      results.push({
        type: 'cmd-eod',
        id: 'cmd-eod',
        label: 'Generate EOD Wrap-up (Z-Report)',
        icon: TrendingUp,
        meta: 'Close the day and view the AI summary'
      });
    }

    return results;
  }, [query, products, getDashData]);

  const results = getResults();

  const handleExecute = (item) => {
    if (!item) return;

    if (item.type === 'nav') {
      setPage(item.id);
    } else if (item.type === 'product') {
      setPage('inventory');
    } else if (item.type === 'cmd-expense') {
      useStore.getState().setActiveAction({ type: 'ADD_EXPENSE', payload: item.payload });
      setPage('expenses');
    } else if (item.type === 'cmd-stock') {
      useStore.getState().setActiveAction({ type: 'RESTOCK', payload: item.payload });
      setPage('inventory');
    } else if (item.type === 'cmd-eod') {
      useStore.getState().setActiveAction({ type: 'EOD_REPORT' });
    }

    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(prev => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(prev => (prev - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleExecute(results[activeIndex]);
    }
  };

  if (!open) return null;

  return (
    <div className="command-bar-overlay" onClick={() => setOpen(false)}>
      <div className="command-bar-box" onClick={e => e.stopPropagation()}>
        <div className="command-bar-input-wrap">
          <Search size={24} color="var(--gold)" />
          <input 
            ref={inputRef}
            className="command-bar-input"
            placeholder="Search anything... (e.g. 'pos', 'exp 500', 'SKU-01')"
            value={query}
            onChange={e => { setQuery(e.target.value); setActiveIndex(0); }}
            onKeyDown={handleKeyDown}
          />
        </div>

        <div className="command-bar-results custom-scrollbar">
          {results.length === 0 ? (
            <div style={{ padding: '40px 20px', textAlign: 'center' }}>
              <div style={{ color: 'var(--gold)', marginBottom: 8 }}><Command size={32} /></div>
              <div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>Quick Command Hub</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: 8, maxWidth: 380, margin: '8px auto' }}>
                Type <span className="command-kbd">pos</span> to navigate, <span className="command-kbd">add 50</span> to restock, or <span className="command-kbd">exp 500</span> for expenses.
              </div>
            </div>
          ) : (
            results.map((item, idx) => (
              <div 
                key={item.id} 
                className={`command-result-item ${idx === activeIndex ? 'active' : ''}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleExecute(item)}
              >
                <div className="command-result-icon">
                  <item.icon size={18} />
                </div>
                <div className="command-result-label">
                  {item.label}
                  {item.meta && <div className="command-result-meta">{item.meta}</div>}
                </div>
                {idx === activeIndex && <ArrowRight size={16} color="var(--gold)" />}
              </div>
            ))
          )}
        </div>

        <div className="command-bar-footer">
          <div className="command-shortcut-hint">
            <span className="command-kbd">↑↓</span> to navigate
          </div>
          <div className="command-shortcut-hint">
            <span className="command-kbd">Enter</span> to select
          </div>
          <div className="command-shortcut-hint">
            <span className="command-kbd">Esc</span> to close
          </div>
        </div>
      </div>
    </div>
  );
}
