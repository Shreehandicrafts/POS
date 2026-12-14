import { useState, useMemo, useEffect } from 'react';
import { useStore } from '../store/useStore';
import Modal from '../components/Modal';
import StatCard from '../components/StatCard';
import { fmt, fmtDate, today } from '../utils/helpers';
import { Banknote, TrendingDown, Trash2, Eye, FileText, Image as ImageIcon, Zap, Trophy } from 'lucide-react';

export default function Expenses() {
  const expenses      = useStore((s) => s.expenses);
  const addExpense    = useStore((s) => s.addExpense);
  const updateExpense = useStore((s) => s.updateExpense);
  const deleteExpense = useStore((s) => s.deleteExpense);
  const activeAction      = useStore((s) => s.activeAction);
  const clearActiveAction = useStore((s) => s.clearActiveAction);

  const [showAdd, setShowAdd] = useState(false);
  const [viewingExpense, setViewingExpense] = useState(null);
  const [viewingBill, setViewingBill] = useState(null);
  const [form, setForm] = useState({ name: '', category: '', vendor: '', amount: '', date: today(), note: '', attachment: null, paymentMode: 'Cash' });
  const [categoryCustom, setCategoryCustom] = useState(false);
  const CATEGORIES = ['Fuel','Transportation','Courier','Dunzo/Rapido','Packing Material','Stall Cost','Printing','Auditor Fee','GST','Bags'];
  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleBillUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setField('attachment', ev.target.result);
    reader.readAsDataURL(file);
  };

  // Smart Expense Link
  useEffect(() => {
    if (activeAction?.type === 'ADD_EXPENSE') {
      const { amount, category } = activeAction.payload;
      setForm({ name: category || '', category: 'General', vendor: '', amount: amount || '', date: today(), note: '', attachment: null, paymentMode: 'Cash' });
      setShowAdd(true);
      clearActiveAction();
    }
  }, [activeAction, clearActiveAction]);

  const todayStr  = today();
  const monthStr  = todayStr.slice(0, 7);
  const monthExpenses = expenses.filter((e) => e.date?.startsWith(monthStr));
  const todayTotal = expenses.filter((e) => e.date === todayStr).reduce((s, e) => s + (e.amount || 0), 0);
  const monthTotal = monthExpenses.reduce((s, e) => s + (e.amount || 0), 0);
  const allTimeTotal = expenses.reduce((s, e) => s + (e.amount || 0), 0);
  const largestMonthExpense = monthExpenses.length ? Math.max(...monthExpenses.map(e => e.amount || 0)) : 0;

  const grouped = useMemo(() => {
    const g = {};
    [...expenses]
      .sort((a, b) => b.date?.localeCompare(a.date))
      .forEach((e) => {
        if (!g[e.date]) g[e.date] = [];
        g[e.date].push(e);
      });
    return g;
  }, [expenses]);

  const handleSave = async () => {
    if (!form.name.trim()) return alert('Expense name is required');
    if (!form.amount)      return alert('Amount is required');
    try {
      await addExpense({ ...form });
      setForm({ name: '', category: '', vendor: '', amount: '', date: today(), note: '', attachment: null, paymentMode: 'Cash' });
      setShowAdd(false);
      setCategoryCustom(false);
    } catch (err) {
      alert('Error saving expense: ' + err.message);
    }
  };

  const handleDelete = (id) => {
    if (window.confirm('Delete this expense?')) deleteExpense(id);
  };

  return (
    <div>
      <div className="flex items-center justify-between" style={{ marginBottom: 20 }}>
        <div className="page-title" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Banknote size={28} /> Expenses
        </div>
        <button className="btn btn-gold" onClick={() => setShowAdd(true)}>+ Add Expense</button>
      </div>

      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 24, gap: '1rem' }}>
        <StatCard label="Today's Total"    value={fmt(todayTotal)} type="red" icon={<Zap size={20} />} />
        <StatCard label="Month Total"      value={fmt(monthTotal)} type="red" icon={<TrendingDown size={20} />} />
        <StatCard label="All-Time Total"   value={fmt(allTimeTotal)} type="gold" icon={<Banknote size={20} />} />
        <StatCard label="Largest Spend"    value={fmt(largestMonthExpense)} type="gold" icon={<Trophy size={20} />} />
      </div>

      {Object.keys(grouped).length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><Banknote size={48} /></div>
          <div className="empty-state-text">No expenses recorded yet.</div>
        </div>
      ) : (
        Object.entries(grouped).map(([date, items]) => (
          <div key={date} style={{ marginBottom: 24 }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 10 }}>
              {fmtDate(date)}
              <span style={{ marginLeft: 10, color: 'var(--gold)' }}>{fmt(items.reduce((s, e) => s + (e.amount || 0), 0))}</span>
            </div>
            <div className="table-wrap card" style={{ padding: 0 }}>
              <table>
                <thead>
                  <tr><th>Name</th><th>Category</th><th>Vendor</th><th>Note</th><th style={{ textAlign: 'right' }}>Amount</th><th></th></tr>
                </thead>
                <tbody>
                  {items.map((e) => (
                    <tr key={e.id}>
                      <td style={{ fontWeight: 700 }}>
                        <div className="flex items-center gap-2">
                          {e.name}
                          {e.items && e.items.length > 0 && (
                            <span className="badge badge-gold" style={{ fontSize: '0.6rem' }}>Grouped</span>
                          )}
                        </div>
                      </td>
                      <td>{e.category ? <span className="badge badge-gold">{e.category}</span> : '—'}</td>
                      <td style={{ color: 'var(--text-secondary)' }}>{e.vendor || '—'}</td>
                      <td style={{ color: 'var(--text-secondary)', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.note || '—'}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'Cinzel, serif', fontWeight: 700, color: 'var(--gold)' }}>{fmt(e.amount)}</td>
                      <td>
                        <div className="flex gap-2 justify-end">
                          {e.attachment && (
                            <button className="btn-icon" onClick={() => setViewingBill(e.attachment)} title="View Bill Attachment">
                              <ImageIcon size={16} />
                            </button>
                          )}
                          {e.items && e.items.length > 0 && (
                            <button className="btn-icon" onClick={() => setViewingExpense(e)}>
                              <Eye size={16} />
                            </button>
                          )}
                          <button className="btn-icon" onClick={() => handleDelete(e.id)} style={{ borderColor: 'rgba(224,82,82,0.3)', color: 'var(--danger)' }}>
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}

      {showAdd && (
        <Modal title="Add Expense" onClose={() => setShowAdd(false)} size="sm">
          <div className="modal-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Name *</label>
                <input className="form-control" value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="e.g. Packaging material" autoFocus />
              </div>
              <div className="form-group">
                <label className="form-label">Category</label>
                <select className="form-control" value={categoryCustom ? 'Custom' : form.category} onChange={(e) => {
                  const v = e.target.value;
                  if (v === 'Custom') { setCategoryCustom(true); setField('category', ''); }
                  else { setCategoryCustom(false); setField('category', v); }
                }}>
                  <option value="">— Select —</option>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  <option value="Custom">Custom</option>
                </select>
                {categoryCustom && (
                  <input className="form-control" style={{ marginTop: 8 }} value={form.category} onChange={(e) => setField('category', e.target.value)} placeholder="Type custom category..." autoFocus />
                )}
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Vendor</label>
                <input className="form-control" value={form.vendor} onChange={(e) => setField('vendor', e.target.value)} placeholder="Vendor name" />
              </div>
              <div className="form-group">
                <label className="form-label">Amount (₹) *</label>
                <input className="form-control" type="number" min="0" value={form.amount} onChange={(e) => setField('amount', e.target.value)} placeholder="0.00" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Date</label>
                <input className="form-control" type="date" value={form.date} onChange={(e) => setField('date', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Payment Mode</label>
                <input 
                  className="form-control" 
                  value={form.paymentMode} 
                  list="exp-payment-modes"
                  placeholder="e.g. GP, Cash, Card..."
                  onChange={(e) => {
                    const v = e.target.value;
                    const up = v.toUpperCase();
                    if (up === 'GP') setField('paymentMode', 'GPAY/UPI');
                    else if (up === 'CASH') setField('paymentMode', 'Cash');
                    else if (up === 'CAR') setField('paymentMode', 'Card');
                    else setField('paymentMode', v);
                  }}
                />
                <datalist id="exp-payment-modes">
                  <option value="Cash" />
                  <option value="GPAY/UPI" />
                  <option value="Card" />
                  <option value="Bank Transfer" />
                </datalist>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Note</label>
              <input className="form-control" value={form.note} onChange={(e) => setField('note', e.target.value)} placeholder="Optional note" />
            </div>
            
            <div className="form-group" style={{ marginTop: 12 }}>
              <label className="form-label">Bill / Receipt Image</label>
              <label style={{ cursor: 'pointer' }}>
                <div className="image-upload-area" style={{ height: 100, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  {form.attachment ? (
                    <img src={form.attachment} alt="Bill Preview" style={{ height: '80%', objectFit: 'contain' }} />
                  ) : (
                    <>
                      <ImageIcon size={24} />
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>Upload Bill Attachment</span>
                    </>
                  )}
                </div>
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleBillUpload} />
              </label>
              {form.attachment && <button className="btn btn-danger btn-sm" style={{ width: '100%', marginTop: 8, justifyContent: 'center' }} onClick={() => setField('attachment', null)}>Remove Bill</button>}
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-outline" onClick={() => setShowAdd(false)}>Cancel</button>
            <button className="btn btn-gold" onClick={handleSave}>Save Expense</button>
          </div>
        </Modal>
      )}

      {viewingBill && (
        <Modal title="Bill Attachment Preview" onClose={() => setViewingBill(null)} size="lg">
          <div className="modal-body" style={{ textAlign: 'center', background: '#000', borderRadius: 'var(--radius-sm)', padding: 10 }}>
            <img src={viewingBill} alt="Bill Full View" style={{ maxWidth: '100%', maxHeight: '70vh', border: '1px solid var(--border)' }} />
          </div>
          <div className="modal-footer">
            <button className="btn btn-gold" onClick={() => setViewingBill(null)}>Close Preview</button>
          </div>
        </Modal>
      )}

      {viewingExpense && (
        <Modal title="Supplier Bill Details" onClose={() => setViewingExpense(null)} size="lg">
          <div className="modal-body">
            <div className="flex justify-between items-center" style={{ marginBottom: 20 }}>
              <div>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Vendor</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--gold)' }}>{viewingExpense.vendor}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Amount</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--gold)', fontFamily: 'Cinzel, serif' }}>{fmt(viewingExpense.amount)}</div>
              </div>
            </div>

            <div className="table-wrap" style={{ border: '1px solid var(--border)' }}>
              <table>
                <thead>
                  <tr>
                    <th>Item / Variation</th>
                    <th>Batch No</th>
                    <th style={{ textAlign: 'center' }}>Qty</th>
                    <th style={{ textAlign: 'right' }}>Unit Cost</th>
                    <th style={{ textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(viewingExpense.items || []).map((item, idx) => (
                    <tr key={idx}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{item.productName}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Variation: {item.variantLabel}</div>
                      </td>
                      <td style={{ fontSize: '0.8rem', fontWeight: 600 }}>{item.batchNo || '—'}</td>
                      <td style={{ textAlign: 'center', fontWeight: 700 }}>{item.qty}</td>
                      <td style={{ textAlign: 'right' }}>{fmt(item.unitCost)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--gold)' }}>{fmt(item.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <div className="form-group" style={{ marginTop: 20 }}>
              <label className="form-label">Bill Attachment</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {viewingExpense.attachment ? (
                  <div style={{ position: 'relative', width: 120, height: 80, borderRadius: 4, overflow: 'hidden', border: '1px solid var(--border)' }}>
                    <img src={viewingExpense.attachment} alt="Bill" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button 
                      onClick={() => setViewingBill(viewingExpense.attachment)}
                      style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', color: '#fff', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Eye size={20} />
                    </button>
                  </div>
                ) : (
                  <div style={{ padding: '12px 20px', border: '2px dashed var(--border)', borderRadius: 'var(--radius-sm)', flex: 1, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                    No bill uploaded yet
                  </div>
                )}
                
                <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', gap: '6px' }}>
                  <ImageIcon size={16} /> {viewingExpense.attachment ? 'Change Bill' : 'Upload Bill'}
                  <input 
                    type="file" 
                    accept="image/*" 
                    style={{ display: 'none' }} 
                    onChange={async (e) => {
                      const file = e.target.files[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = async (ev) => {
                        try {
                          const updated = await updateExpense(viewingExpense.id, { attachment: ev.target.result });
                          setViewingExpense(updated);
                        } catch (err) { alert('Upload failed: ' + err.message); }
                      };
                      reader.readAsDataURL(file);
                    }} 
                  />
                </label>
              </div>
            </div>

            <div className="alert alert-warn" style={{ marginTop: 20 }}>
              <FileText size={16} />
              <div style={{ fontSize: '0.85rem' }}>
                This expense was automatically compiled from multiple restock entries today.
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-gold" onClick={() => setViewingExpense(null)}>Close</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
