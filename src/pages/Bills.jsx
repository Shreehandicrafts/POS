import { useState, useMemo } from 'react';
import { useStore } from '../store/useStore';
import Modal from '../components/Modal';
import { fmt, fmtDate, today } from '../utils/helpers';
import { generatePDF } from '../utils/pdf';
import { generateReportPDF } from '../utils/reportPdf';
import StatCard from '../components/StatCard';
import ReturnModal from '../components/ReturnModal';
import { ReceiptText, Edit2, Printer, Trash2, Banknote, Smartphone, CreditCard, Search, Share2, PlusCircle, Zap, TrendingUp, Trophy, Eye, Undo2, XCircle, Download } from 'lucide-react';

export default function Bills() {
  const bills = useStore((s) => s.bills);
  const expenses = useStore((s) => s.expenses);
  const deleteBill = useStore((s) => s.deleteBill);
  const removeBillOnly = useStore((s) => s.removeBillOnly);
  const updateBill = useStore((s) => s.updateBill);
  const settings = useStore((s) => s.settings);

  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [editBill, setEditBill] = useState(null);
  const [viewingBill, setViewingBill] = useState(null);
  const [returnBill, setReturnBill] = useState(null);
  const [viewMode, setViewMode] = useState('bills'); // 'bills' or 'quotations'
  const [reportMonth, setReportMonth] = useState(String(new Date().getMonth()));
  const [reportYear, setReportYear] = useState(String(new Date().getFullYear()));
  const convertQuotationToBill = useStore((s) => s.convertQuotationToBill);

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

  const sorted = [...bills].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  
  const todayStr  = today();
  const monthStr  = todayStr.slice(0, 7);
  const validBills = bills.filter(b => !b.isQuotation);
  const monthBills = validBills.filter(b => b.createdAt?.startsWith(monthStr));
  
  // Helper to calculate accurate historic profit for a single bill
  const getBillProfit = (bill) => {
    const totalCost = (bill.items || []).reduce((sum, item) => {
      return sum + ((parseFloat(item.costPrice) || 0) * (item.qty || 1));
    }, 0);
    const revenueWithoutTax = (bill.grandTotal || 0) - (bill.taxAmount || 0);
    return revenueWithoutTax - totalCost;
  };

  const todayBills = validBills.filter(b => b.createdAt?.startsWith(todayStr));
  
  // Sales Totals
  const todayTotal = todayBills.reduce((s, b) => s + (b.grandTotal || 0), 0);
  const allTimeTotal = validBills.reduce((s, b) => s + (b.grandTotal || 0), 0);

  // Profit Totals
  const todayProfit = todayBills.reduce((s, b) => s + getBillProfit(b), 0);
  const monthProfit = monthBills.reduce((s, b) => s + getBillProfit(b), 0);
  const allTimeProfit = validBills.reduce((s, b) => s + getBillProfit(b), 0);

  // Quotation specific stats
  const quotes = bills.filter(b => b.isQuotation);
  const todayQuotes = quotes.filter(b => b.createdAt?.startsWith(todayStr)).reduce((s, b) => s + (b.grandTotal || 0), 0);
  const monthQuotes = quotes.filter(b => b.createdAt?.startsWith(monthStr)).reduce((s, b) => s + (b.grandTotal || 0), 0);
  const allTimeQuotes = quotes.reduce((s, b) => s + (b.grandTotal || 0), 0);

  const filtered = useMemo(() => {
    return sorted.filter((b) => {
      const q = search.toLowerCase();
      const dt = b.createdAt?.split('T')[0];
      const isQuote = !!b.isQuotation;
      const matchMode = (viewMode === 'quotations' && isQuote) || (viewMode === 'bills' && !isQuote);
      const matchSearch = !q || b.invoiceNo?.toLowerCase().includes(q) ||
        b.customerName?.toLowerCase().includes(q) || b.customerPhone?.includes(q);
      const matchFrom = !dateFrom || dt >= dateFrom;
      const matchTo = !dateTo || dt <= dateTo;
      return matchMode && matchSearch && matchFrom && matchTo;
    });
  }, [sorted, search, dateFrom, dateTo, viewMode]);

  const totalFiltered = filtered.reduce((s, b) => s + (b.grandTotal || 0), 0);

  const handleDelete = (bill) => {
    if (window.confirm(`Delete invoice ${bill.invoiceNo}? Inventory will be restored.`)) deleteBill(bill.id);
  };

  const handleRemoveOnly = (bill) => {
    if (window.confirm(`FORCE REMOVE: Delete bill ${bill.invoiceNo} WITHOUT changing inventory?`)) {
      removeBillOnly(bill.id);
    }
  };

  const payBadge = (m) => m === 'Cash' ? 'badge-green' : m === 'UPI' ? 'badge-blue' : 'badge-gold';

  const clearFilters = () => { setSearch(''); setDateFrom(''); setDateTo(''); };

  const handlePrint = (bill) => {
    const blob = generatePDF(bill, settings);
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
  };

  const handleWhatsApp = (bill) => {
    if (!bill || !bill.customerPhone) return;
    const name = bill.customerName || 'Customer';
    const link = window.location.origin + '/?inv=' + bill.invoiceNo;
    const text = ` *Hello ${name}!*%0A%0A*Thank you* for shopping at *Shree Handicrafts*.%0A%0A Invoice: *${bill.invoiceNo}*%0A Total: *${fmt(bill.grandTotal)}*%0A%0AView your digital bill here:%0A${link}%0A%0AHave a great day! `;
    const waUrl = `https://wa.me/${bill.customerPhone.replace(/\D/g, '')}?text=${text}`;
    window.open(waUrl, '_blank');
  };

  return (
    <div>
      <div className="flex items-center justify-between" style={{ marginBottom: 20 }}>
        <div className="page-title" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ReceiptText size={28} /> {viewMode === 'bills' ? 'Bills' : 'Quotations'}
        </div>
        <div className="flex gap-2" style={{ background: 'var(--bg-card2)', padding: '4px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
          <button className={`btn btn-sm ${viewMode === 'bills' ? 'btn-gold' : 'btn-outline'}`} onClick={() => setViewMode('bills')}>Bills</button>
          <button className={`btn btn-sm ${viewMode === 'quotations' ? 'btn-gold' : 'btn-outline'}`} onClick={() => setViewMode('quotations')}>Quotations</button>
        </div>
      </div>
      
      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(5, 1fr)', marginBottom: 24, gap: '1rem' }}>
        {viewMode === 'bills' ? (
          <>
            <StatCard label="Today's Sales" value={fmt(todayTotal)} type="gold" icon={<Zap size={20} />} />
            <StatCard label="Today's Profit" value={fmt(todayProfit)} type="green" icon={<TrendingUp size={20} />} />
            <StatCard label="Monthly Profit" value={fmt(monthProfit)} type="green" icon={<Trophy size={20} />} />
            <StatCard label="Total Profit" value={fmt(allTimeProfit)} type="blue" icon={<Banknote size={20} />} />
            <StatCard label="Total Sales" value={fmt(allTimeTotal)} type="gold" icon={<Banknote size={20} />} />
          </>
        ) : (
          <>
            <StatCard label="Today's Quotes" value={fmt(todayQuotes)} type="gold" icon={<Zap size={20} />} />
            <StatCard label="Month Quotes" value={fmt(monthQuotes)} type="gold" icon={<TrendingUp size={20} />} />
            <StatCard label="Total Quotes" value={fmt(allTimeQuotes)} type="blue" icon={<Banknote size={20} />} />
            <StatCard label="Showing" value={filtered.length} type="green" icon={<ReceiptText size={20} />} />
          </>
        )}
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 16, padding: '16px 20px', background: 'var(--bg-card2)' }}>
        <div className="flex gap-4 items-end" style={{ flexWrap: 'wrap' }}>
          <div className="search-wrap" style={{ flex: 1, minWidth: 260 }}>
            <label className="form-label">Search Invoices</label>
            <div style={{ position: 'relative' }}>
              <span className="search-icon" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}>
                <Search size={16} />
              </span>
              <input className="form-control" placeholder="Invoice #, Customer, Phone..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ paddingLeft: '38px' }} />
            </div>
          </div>
          <div className="flex gap-3">
            <div className="flex flex-col gap-1">
              <label className="form-label" style={{ margin: 0 }}>From Date</label>
              <input className="form-control" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} style={{ width: 160 }} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="form-label" style={{ margin: 0 }}>To Date</label>
              <input className="form-control" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} style={{ width: 160 }} />
            </div>
          </div>
          <div className="flex gap-2 items-center">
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
          </div>
          {(search || dateFrom || dateTo) && (
            <button className="btn btn-outline" onClick={clearFilters} style={{ height: '42px' }}>✕ Clear</button>
          )}
        </div>
      </div>

      {/* Summary strip */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
        <div className="card flex items-center gap-4" style={{ padding: '16px 24px', borderLeft: '4px solid var(--border)' }}>
          <div style={{ background: 'var(--gold-glow)', padding: 12, borderRadius: '50%', color: 'var(--gold)' }}><ReceiptText size={24} /></div>
          <div>
            <div className="stat-label" style={{ marginBottom: 2 }}>Showing</div>
            <div className="stat-value" style={{ fontSize: '1.4rem' }}>{filtered.length} {viewMode === 'bills' ? 'Bills' : 'Quotes'}</div>
          </div>
        </div>
        <div className="card flex items-center gap-4" style={{ padding: '16px 24px', borderLeft: '4px solid var(--gold)' }}>
          <div style={{ background: 'var(--gold-glow)', padding: 12, borderRadius: '50%', color: 'var(--gold)' }}><Banknote size={24} /></div>
          <div>
            <div className="stat-label" style={{ marginBottom: 2 }}>Total {viewMode === 'bills' ? 'Revenue' : 'Estimate'}</div>
            <div className="stat-value" style={{ fontSize: '1.4rem', color: 'var(--gold)' }}>{fmt(totalFiltered)}</div>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><ReceiptText size={48} /></div>
          <div className="empty-state-text">{search || dateFrom || dateTo ? 'No bills match your filters.' : 'No bills yet. Start billing from the POS page!'}</div>
        </div>
      ) : (
        <div className="table-wrap card" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Invoice No</th><th>Date & Time</th><th>Customer</th>
                <th>Biller</th><th>Items</th><th>Payment</th>
                <th style={{ textAlign: 'right' }}>Amount</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id}>
                  <td><span className="badge badge-gold" style={{ fontFamily: 'Cinzel,serif', fontSize: '0.75rem' }}>{b.invoiceNo}</span></td>
                  <td style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                    {fmtDate(b.createdAt)}<br />
                    <span style={{ color: 'var(--text-muted)' }}>
                      {new Date(b.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </td>
                  <td>
                    <div style={{ fontWeight: 700 }}>{b.customerName || 'Walk-in'}</div>
                    {b.customerPhone && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{b.customerPhone}</div>}
                  </td>
                  <td style={{ color: 'var(--text-secondary)', fontSize: '0.82rem' }}>{b.biller || '—'}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{b.items?.length} item{b.items?.length !== 1 ? 's' : ''}</td>
                  <td><span className={`badge ${payBadge(b.paymentMethod)}`}>{b.paymentMethod}</span></td>
                  <td style={{ textAlign: 'right', fontFamily: 'Cinzel,serif', fontWeight: 700, color: 'var(--gold)' }}>{fmt(b.grandTotal)}</td>
                  <td>
                    <div className="flex gap-2">
                      <button className="btn-icon" title="Quick Preview" onClick={() => setViewingBill(b)} style={{ borderColor: 'var(--gold)', color: 'var(--gold)' }}><Eye size={16} /></button>
                      {viewMode === 'bills' && (
                        <button className="btn-icon" title="Return / Replace" onClick={() => setReturnBill(b)} style={{ borderColor: 'var(--info)', color: 'var(--info)' }}><Undo2 size={16} /></button>
                      )}
                      <button className="btn btn-outline btn-sm" onClick={() => setEditBill(b)}><Edit2 size={14} /> Edit</button>
                      <button className="btn-icon" title="Reprint Invoice" onClick={() => handlePrint(b)}><Printer size={16} /></button>
                      <button 
                        className="btn-icon" 
                        title={b.customerPhone ? "Share to WhatsApp" : "No Phone Number"} 
                        onClick={() => handleWhatsApp(b)} 
                        disabled={!b.customerPhone}
                        style={{ 
                          borderColor: b.customerPhone ? 'rgba(37,211,102,0.3)' : 'var(--border)', 
                          color: b.customerPhone ? '#25D366' : 'var(--text-muted)',
                          opacity: b.customerPhone ? 1 : 0.4,
                          cursor: b.customerPhone ? 'pointer' : 'not-allowed'
                        }}
                      >
                        <Share2 size={16} />
                      </button>
                      <button className="btn-icon" title="Delete & Restore Stock" onClick={() => handleDelete(b)} style={{ borderColor: 'rgba(224,82,82,0.3)', color: 'var(--danger)' }}><Trash2 size={16} /></button>
                      {viewMode === 'quotations' && (
                        <button 
                          className="btn-icon" 
                          title="Convert to Bill" 
                          onClick={() => convertQuotationToBill(b.id)} 
                          style={{ borderColor: 'var(--gold)', color: 'var(--gold)', background: 'var(--gold-glow)' }}
                        >
                          <PlusCircle size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editBill && <EditBillModal bill={editBill} onClose={() => setEditBill(null)} updateBill={updateBill} settings={settings} />}
      {viewingBill && <BillSummaryModal bill={viewingBill} onClose={() => setViewingBill(null)} />}
      <ReturnModal isOpen={!!returnBill} onClose={() => setReturnBill(null)} bill={returnBill} />
    </div>
  );
}

// ── Quick Summary Modal ──
function BillSummaryModal({ bill, onClose }) {
  return (
    <Modal title={`Bill Summary — ${bill.invoiceNo}`} onClose={onClose} size="sm">
      <div className="modal-body" style={{ padding: '0 24px 24px' }}>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 4 }}>Total Amount</div>
          <div style={{ fontSize: '2.2rem', fontFamily: 'Cinzel,serif', fontWeight: 700, color: 'var(--gold)' }}>{fmt(bill.grandTotal)}</div>
          <div className={`badge ${bill.paymentMethod === 'Cash' ? 'badge-green' : 'badge-blue'}`} style={{ marginTop: 8 }}>Paid via {bill.paymentMethod}</div>
        </div>

        <div className="card-header" style={{ marginBottom: 12, fontSize: '0.8rem', borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>Items Purchased</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 300, overflowY: 'auto' }}>
          {bill.items?.map((item, idx) => (
            <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{item.name}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{item.qty} × {fmt(item.unitPrice)}</div>
              </div>
              <div style={{ fontWeight: 700, fontFamily: 'Cinzel,serif', color: 'var(--gold)' }}>{fmt(item.unitPrice * item.qty)}</div>
            </div>
          ))}
        </div>

        {bill.serviceTotal > 0 && (
           <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--border)', fontSize: '0.85rem' }}>
             <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
               <span>Service Charges</span>
               <span>{fmt(bill.serviceTotal)}</span>
             </div>
           </div>
        )}

        <div style={{ marginTop: 16, paddingTop: 12, borderTop: '2px solid var(--border)', display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
          <span style={{ fontWeight: 700 }}>Total Units</span>
          <span style={{ fontWeight: 700, color: 'var(--gold)' }}>{bill.items?.reduce((s, i) => s + i.qty, 0)} items</span>
        </div>
      </div>
      <div className="modal-footer">
        <button className="btn btn-gold w-full" onClick={onClose} style={{ justifyContent: 'center' }}>Close Preview</button>
      </div>
    </Modal>
  );
}

// ── Edit Bill Modal ──
function EditBillModal({ bill, onClose, updateBill, settings }) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    customerName: bill.customerName || '',
    customerPhone: bill.customerPhone || '',
    customerAddress: bill.customerAddress || '',
    paymentMethod: bill.paymentMethod || 'Cash',
    items: bill.items ? [...bill.items] : [],
    discount: bill.discount || 0,
    discountDisplay: bill.discountDisplay || '',
    discountType: bill.discountType || 'percent',
    tax: bill.tax || 0,
    roundOff: bill.roundOff || 0,
    showGstin: bill.showGstin !== false,
  });

  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const updateItemQty = (idx, qty) => {
    setForm(f => ({
      ...f,
      items: f.items.map((item, i) => i === idx ? { ...item, qty: Math.max(1, qty) } : item)
    }));
  };

  const removeItem = (idx) => setForm(f => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));

  const subtotal = form.items.reduce((s, i) => s + (i.unitPrice * i.qty), 0);
  const discAmt = form.discountType === 'percent'
    ? subtotal * parseFloat(form.discountDisplay || 0) / 100
    : parseFloat(form.discount || 0);
  const taxAmt = (subtotal - discAmt) * parseFloat(form.tax || 0) / 100;
  const grandTotal = subtotal - discAmt + taxAmt;

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = {
        ...bill,
        ...form,
        discount: discAmt,
        taxAmount: taxAmt,
        subtotal,
        roundOff: form.roundOff || 0,
        grandTotal,
      };
      await updateBill(bill.id, updated);
      const blob = generatePDF(updated, settings);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
      onClose();
    } catch (err) {
      alert('Error updating bill: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Edit Bill — ${bill.invoiceNo}`} onClose={onClose} size="lg">
      <div className="modal-body">
        {/* Customer */}
        <div className="card-header" style={{ marginBottom: 12 }}>Customer Details</div>
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Customer Name</label>
            <input className="form-control" value={form.customerName} onChange={e => setField('customerName', e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Phone</label>
            <input className="form-control" value={form.customerPhone} onChange={e => setField('customerPhone', e.target.value)} />
          </div>
        </div>

        {/* Payment */}
        <div className="form-group">
          <label className="form-label">Payment Method</label>
          <div className="flex gap-2">
            {['Cash', 'UPI', 'Card'].map(m => (
              <button key={m} className={`btn btn-sm flex items-center gap-2 ${form.paymentMethod === m ? 'btn-gold' : 'btn-outline'}`}
                onClick={() => setField('paymentMethod', m)}>
                {m === 'Cash' ? <Banknote size={16} /> : m === 'UPI' ? <Smartphone size={16} /> : <CreditCard size={16} />} {m}
              </button>
            ))}
          </div>
        </div>

        <hr className="divider" />

        {/* Items */}
        <div className="card-header" style={{ marginBottom: 12 }}>Items</div>
        {form.items.map((item, idx) => (
          <div key={idx} className="cart-item" style={{ marginBottom: 8 }}>
            <div style={{ flex: 1 }}>
              <div className="cart-item-name">{item.name}</div>
              <div className="cart-item-sku">{item.sku} · {fmt(item.unitPrice)} each</div>
            </div>
            <div className="cart-qty">
              <button className="qty-btn" onClick={() => updateItemQty(idx, item.qty - 1)}>−</button>
              <span className="qty-val">{item.qty}</span>
              <button className="qty-btn" onClick={() => updateItemQty(idx, item.qty + 1)}>+</button>
              <button className="btn-icon" style={{ fontSize: '0.75rem', padding: '4px 6px' }} onClick={() => removeItem(idx)}>✕</button>
            </div>
            <div className="cart-item-total">{fmt(item.unitPrice * item.qty)}</div>
          </div>
        ))}

        <label style={{ display:'flex', alignItems:'center', gap:8, cursor:'pointer', marginBottom:12, padding:'8px 12px', background:'var(--bg-card2)', borderRadius:'var(--radius-sm)', border:'1px solid var(--border)' }}>
          <input type="checkbox" checked={form.showGstin !== false} onChange={e => setField('showGstin', e.target.checked)} style={{ width:18, height:18, cursor:'pointer' }} />
          <span style={{ fontSize:'0.75rem', fontWeight:600, color:'var(--text-secondary)' }}>Show GSTIN on this bill</span>
        </label>

        <hr className="divider" />

        {/* Discount & Tax */}
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Discount</label>
            <div className="flex gap-2">
              <select className="form-control" style={{ width: 70 }} value={form.discountType} onChange={e => setField('discountType', e.target.value)}>
                <option value="percent">%</option>
                <option value="inr">Rs.</option>
              </select>
              <input className="form-control" type="number" min="0" value={form.discountDisplay} onChange={e => setField('discountDisplay', e.target.value)} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Tax (%)</label>
            <input className="form-control" type="number" min="0" value={form.tax} onChange={e => setField('tax', e.target.value)} />
          </div>
        </div>

        {/* Totals */}
        <div style={{ background: 'var(--bg-card2)', borderRadius: 'var(--radius-sm)', padding: '12px 16px' }}>
          <div className="totals-row"><span>Subtotal</span><span>{fmt(subtotal)}</span></div>
          {discAmt > 0 && <div className="totals-row" style={{ color: 'var(--danger)' }}><span>Discount</span><span>- {fmt(discAmt)}</span></div>}
          {taxAmt > 0 && <div className="totals-row" style={{ color: 'var(--info)' }}><span>Tax</span><span>+ {fmt(taxAmt)}</span></div>}
          <div className="totals-grand"><span>Grand Total</span><span>{fmt(grandTotal)}</span></div>
        </div>
      </div>
      <div className="modal-footer">
        <button className="btn btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save & Reprint PDF'}
        </button>
      </div>
    </Modal>
  );
}
