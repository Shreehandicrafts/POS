import { useState } from 'react';
import {
  AreaChart, Area, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, PieChart, Pie, Cell,
  ComposedChart, Line
} from 'recharts';
import { useStore } from '../store/useStore';
import StatCard from '../components/StatCard';
import { fmt } from '../utils/helpers';
import { generateReportPDF } from '../utils/reportPdf';
import { 
  LayoutDashboard, AlertTriangle, 
  TrendingUp, ReceiptText, Trophy,
  Calendar, PieChart as PieIcon,
  ShoppingCart, Wallet, History, BarChart3, Package, Download
} from 'lucide-react';

const COLORS = ['#D4AF37', '#52C98A', '#3498DB', '#E74C3C', '#9B59B6', '#E67E22'];

const chartTooltipStyle = {
  background: '#1A1408',
  border: '1px solid rgba(212,175,55,0.4)',
  borderRadius: 8,
  padding: '12px',
  boxShadow: '0 8px 30px rgba(0,0,0,0.6)',
};

const tooltipTextStyle = {
  color: '#FFFFFF',
  fontSize: '0.85rem'
};

export default function Dashboard() {
  const getDashData = useStore((s) => s.getDashData);
  const bills = useStore((s) => s.bills);
  const expenses = useStore((s) => s.expenses);
  const settings = useStore((s) => s.settings);
  const d = getDashData();

  const now = new Date();
  const [reportMonth, setReportMonth] = useState(String(now.getMonth()));
  const [reportYear, setReportYear] = useState(String(now.getFullYear()));

  const handleDownloadReport = () => {
    const month = parseInt(reportMonth);
    const year = parseInt(reportYear);
    const monthStart = new Date(year, month, 1).toISOString().split('T')[0];
    const monthEnd = new Date(year, month + 1, 0).toISOString().split('T')[0];
    const monthYear = new Date(year, month).toLocaleString('en-IN', { month: 'long', year: 'numeric' });

    const filteredBills = bills.filter(b => {
      if (b.isQuotation) return false;
      const d = b.createdAt?.split('T')[0];
      return d >= monthStart && d <= monthEnd;
    });
    const filteredExpenses = expenses.filter(e => {
      const d = e.date || e.createdAt?.split('T')[0];
      return d >= monthStart && d <= monthEnd;
    });

    generateReportPDF(filteredBills, filteredExpenses, monthYear, settings);
  };

  return (
    <div style={{ animation: 'fadeIn 0.4s ease' }}>
      {/* Header Section */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
        <div>
          <h1 className="page-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '12px', fontSize: '1.8rem' }}>
            <LayoutDashboard size={32} color="var(--gold)" /> Sales Analytics
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: 4 }}>
            Overview of your handicrafts business performance
          </p>
        </div>

        <div className="flex gap-3 items-center">
          <div className="flex flex-col gap-1">
            <label className="form-label" style={{ margin: 0, fontSize: '0.68rem' }}>Report Month</label>
            <div className="flex gap-1">
              <select className="form-control" style={{ width: 110, height: 36, fontSize: '0.75rem' }} value={reportMonth} onChange={e => setReportMonth(e.target.value)}>
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i} value={i}>{new Date(2000, i).toLocaleString('en-IN', { month: 'long' })}</option>
                ))}
              </select>
              <input className="form-control" type="number" style={{ width: 70, height: 36, fontSize: '0.75rem' }} value={reportYear} onChange={e => setReportYear(e.target.value)} />
            </div>
          </div>
          <button className="btn btn-gold" style={{ height: 36, whiteSpace: 'nowrap' }} onClick={handleDownloadReport}>
            <Download size={14} /> Report
          </button>
          <div className="card" style={{ padding: '8px 14px', borderRadius: 12, background: 'var(--bg-card2)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: '0.68rem', color: 'var(--gold)', letterSpacing: '0.1em', fontWeight: 700, marginBottom: 2 }}>CURRENT SESSION</div>
            <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 600 }}>
              {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
            </div>
          </div>
        </div>
      </div>

      {/* Low stock alert */}
      {d.lowStock.length > 0 && (
        <div className="alert alert-danger" style={{ marginBottom: 24, borderRadius: 12, borderLeft: '4px solid var(--danger)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
            <AlertTriangle size={18} /> 
            <span><strong>Inventory Notice:</strong> {d.lowStockCount} items are running below threshold. Please review restock needs.</span>
          </div>
        </div>
      )}

      {/* Primary Metrics */}
      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(5, 1fr)', gap: 20, marginBottom: 28 }}>
        <StatCard 
          label="Today's Sales" 
          value={fmt(d.todaySales)} 
          sub={`${d.todayBillCount} orders recorded`} 
          type="gold" 
          icon={<ShoppingCart size={24} />} 
        />
        <StatCard 
          label="Net Profit (Today)" 
          value={fmt(d.todayProfit)} 
          sub="Margins after cost" 
          type="green" 
          icon={<TrendingUp size={24} />} 
        />
        <StatCard 
          label="Total Profit" 
          value={fmt(d.totalProfit)} 
          sub="All-time earnings" 
          type="green" 
          icon={<Trophy size={24} />} 
        />
        <StatCard 
          label="Inventory Wealth" 
          value={fmt(d.inventoryWorth)} 
          sub={`${d.totalItems} products in stock`} 
          type="blue" 
          icon={<Wallet size={24} />} 
        />
        <StatCard 
          label="Monthly Overhead" 
          value={fmt(d.monthExpenses)} 
          sub="Total billable expenses" 
          type="red" 
          icon={<ReceiptText size={24} />} 
        />
      </div>

      {/* Main Charts & Widgets */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 24, marginBottom: 24 }}>
        
        {/* Left: Financial Performance */}
        <div className="card" style={{ minHeight: 400 }}>
          <div className="card-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ background: 'var(--gold-glow)', padding: 8, borderRadius: 8 }}><BarChart3 size={18} color="var(--gold)" /></div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>Financial Health</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Revenue vs Expenses (Last 6 Months)</div>
              </div>
            </div>
          </div>
          <div style={{ padding: '0 12px 20px 0', height: 320, marginTop: 10 }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={d.financialChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(201,168,76,0.05)" vertical={false} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
                <Tooltip contentStyle={chartTooltipStyle} labelStyle={tooltipTextStyle} itemStyle={tooltipTextStyle} cursor={{ fill: 'rgba(212,175,55,0.05)' }} />
                <Legend iconType="circle" wrapperStyle={{ paddingTop: 20, fontSize: 12 }} />
                <Bar dataKey="Sales" fill="var(--gold)" radius={[6, 6, 0, 0]} barSize={24} />
                <Line type="monotone" dataKey="Expenses" stroke="#E74C3C" strokeWidth={3} dot={{ r: 4, fill: '#E74C3C', strokeWidth: 2 }} activeDot={{ r: 6 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Top Selling Products */}
        <div className="card" style={{ minHeight: 400 }}>
          <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ background: 'rgba(82, 201, 138, 0.1)', padding: 8, borderRadius: 8 }}><Trophy size={18} color="#52C98A" /></div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>Top Performance</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Most sold items by quantity</div>
            </div>
          </div>
          <div style={{ padding: '16px 20px' }}>
            {d.topSellers.length === 0 ? (
              <div className="empty-state" style={{ padding: '40px 0' }}>No sales data yet</div>
            ) : d.topSellers.map((item, idx) => (
              <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
                <div style={{ width: 48, height: 48, borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)', background: 'var(--bg-secondary)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {item.image ? <img src={item.image} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Package size={20} color="var(--text-muted)" />}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                    <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.name}</div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 800, color: idx === 0 ? 'var(--gold)' : 'var(--text-muted)', opacity: 0.5, marginLeft: 12 }}>#{idx + 1}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 8 }}>
                    <span style={{ color: 'var(--gold)', fontWeight: 700 }}>{item.qty} units sold</span>
                    <span>•</span>
                    <span>{fmt(item.revenue)} total</span>
                  </div>
                  <div style={{ height: 6, background: 'var(--border)', borderRadius: 3, width: '100%', overflow: 'hidden' }}>
                    <div 
                      style={{ 
                        height: '100%', 
                        background: `linear-gradient(90deg, var(--gold-dark), var(--gold))`, 
                        width: `${Math.min(100, (item.qty / (d.topSellers[0]?.qty || 1)) * 100)}%`,
                        borderRadius: 3
                      }} 
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24, marginBottom: 24 }}>
        
        {/* Weekly Trend */}
        <div className="card">
          <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Calendar size={18} color="var(--gold)" />
            <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Weekly Momentum</div>
          </div>
          <div style={{ padding: '10px 0 20px 0', height: 180 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={d.dailyChart}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--gold)" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="var(--gold)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 10 }} dy={5} />
                <Tooltip contentStyle={chartTooltipStyle} itemStyle={tooltipTextStyle} labelStyle={tooltipTextStyle} />
                <Area type="monotone" dataKey="Sales" stroke="var(--gold)" strokeWidth={3} fill="url(#salesGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Expenses */}
        <div className="card">
          <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <PieIcon size={18} color="#E74C3C" />
            <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Expense Breakdown</div>
          </div>
          <div style={{ padding: '10px 0', height: 180 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie 
                  data={d.expenseDistribution} 
                  dataKey="value" 
                  cx="50%" 
                  cy="50%" 
                  innerRadius={40} 
                  outerRadius={60} 
                  paddingAngle={5} 
                  stroke="none"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {d.expenseDistribution.map((entry, idx) => <Cell key={`c-${idx}`} fill={COLORS[idx % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={chartTooltipStyle} itemStyle={tooltipTextStyle} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '0.7rem', paddingTop: 10 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Bills */}
        <div className="card">
          <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <History size={18} color="var(--blue)" />
            <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Recent Activity</div>
          </div>
          <div style={{ padding: '12px 16px' }}>
            {d.recentBills.length === 0 ? (
              <div className="empty-state" style={{ padding: '20px 0' }}>No recent bills</div>
            ) : d.recentBills.map(bill => (
              <div key={bill.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
                <div style={{ flex: 1, minWidth: 0, marginRight: 12 }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{bill.invoiceNo}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{bill.customerName || 'Walk-in Customer'}</div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--gold)' }}>{fmt(bill.grandTotal)}</div>
                  <div style={{ fontSize: '0.62rem', fontWeight: 700, padding: '2px 6px', background: 'rgba(212,175,55,0.1)', color: 'var(--gold)', borderRadius: 4, display: 'inline-block', marginTop: 2, textTransform: 'uppercase' }}>{bill.paymentMethod}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Low Stock Table */}
      {d.lowStock.length > 0 && (
        <div className="card" style={{ marginBottom: 40 }}>
          <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={20} color="var(--danger)" /> 
            <div style={{ fontWeight: 700 }}>Critical Stock Inventory</div>
            <div style={{ marginLeft: 'auto', fontSize: '0.75rem', background: 'var(--danger-bg)', color: 'var(--danger)', padding: '4px 10px', borderRadius: 8 }}>{d.lowStockCount} items total</div>
          </div>
          <div className="table-wrap">
            <table style={{ background: 'transparent' }}>
              <thead>
                <tr><th>Product</th><th>Variant</th><th>Supplier</th><th>SKU</th><th>Category</th><th>Current Stock</th><th>Action</th></tr>
              </thead>
              <tbody>
                {d.lowStock.map(a => (
                  <tr key={a.id}>
                    <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{a.name}</td>
                    <td>{a.variant ? <span className="badge badge-gold">{a.variant}</span> : <span style={{ color: 'var(--text-muted)' }}>—</span>}</td>
                    <td><span style={{ fontSize: '0.85rem', color: 'var(--gold)', fontWeight: 600 }}>{a.supplier}</span></td>
                    <td><span style={{ fontSize: '0.8rem', opacity: 0.7 }}>{a.sku}</span></td>
                    <td>{a.category1 || 'General'}</td>
                    <td><span style={{ color: 'var(--danger)', fontWeight: 800 }}>{a.qty}</span> <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>/ {a.threshold || 5}</span></td>
                    <td><button className="btn btn-gold btn-sm" onClick={() => (window.location.hash = '#inventory')}>Restock</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
