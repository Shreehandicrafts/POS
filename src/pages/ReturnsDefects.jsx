import React, { useState } from 'react';
import { useStore } from '../store/useStore';
import { fmt } from '../utils/helpers';
import Modal from '../components/Modal';
import { 
  Undo2, Search, Filter, Edit3, Plus, X, ArrowLeftRight
} from 'lucide-react';

export default function ReturnsDefects() {
  const returnLogs = useStore(s => s.returnLogs);
  const updateReturnLog = useStore(s => s.updateReturnLog);

  const [search,    setSearch]    = useState('');
  const [filter,    setFilter]    = useState('ALL'); // ALL, PENDING, DEFECTIVE, etc.
  const [selected,  setSelected]  = useState(null);

  // Filter logic
  const filtered = returnLogs.filter(log => {
    const matchesSearch = 
      log.invoiceNo?.toLowerCase().includes(search.toLowerCase()) ||
      log.productSnapshot?.name?.toLowerCase().includes(search.toLowerCase()) ||
      log.productSnapshot?.sku?.toLowerCase().includes(search.toLowerCase());
    
    if (filter === 'ALL') return matchesSearch;
    return matchesSearch && log.status === filter;
  });

  const getStatusVar = (status) => {
    switch (status) {
      case 'Pending Inspection':  return 'warning';
      case 'Defective Confirmed': return 'danger';
      case 'Sent to Vendor':      return 'info';
      case 'Repaired':            return 'success';
      case 'Disposed':            return 'text-muted';
      case 'Restocked':           return 'success';
      case 'Processed':           return 'success';
      default:                    return 'text-secondary';
    }
  };

  const getActionIcon = (type) => {
    if (type.startsWith('REPLACE')) return <ArrowLeftRight size={16} color="var(--info)" />;
    return <Undo2 size={16} color="var(--danger)" />;
  };

  return (
    <div className="page-container">
      <div className="page-header flex justify-between items-center" style={{ marginBottom: 24 }}>
        <div className="page-title" style={{ marginBottom: 0 }}>
          <Undo2 size={28} color="var(--gold)" /> Returns & Defects
        </div>

        <div className="flex gap-3">
          <div className="search-wrap" style={{ width: 300 }}>
            <Search className="search-icon" size={18} />
            <input 
              className="form-control" 
              placeholder="Search Bill #, Product, or SKU..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2" style={{ background: 'var(--bg-card2)', padding: '0 12px', borderRadius: 8, border: '1px solid var(--border)' }}>
            <Filter size={16} color="var(--text-muted)" />
            <select 
              className="form-control" 
              style={{ border: 'none', background: 'transparent', width: 160 }}
              value={filter}
              onChange={e => setFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="Pending Inspection">Pending Inspection</option>
              <option value="Defective Confirmed">Defective Confirmed</option>
              <option value="Sent to Vendor">Sent to Vendor</option>
              <option value="Repaired">Repaired</option>
              <option value="Disposed">Disposed</option>
              <option value="Restocked">Restocked</option>
              <option value="Processed">Processed</option>
            </select>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Bill #</th>
              <th>Customer</th>
              <th>Product</th>
              <th>Action</th>
              <th>Inv. Action</th>
              <th>Refund/Charge</th>
              <th>Status</th>
              <th>Processed By</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
                  No return records found.
                </td>
              </tr>
            ) : (
              filtered.map(log => (
                <tr key={log.id}>
                  <td style={{ fontSize: '0.85rem' }}>
                    {new Date(log.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })}
                  </td>
                  <td style={{ fontWeight: 600 }}>#{log.invoiceNo}</td>
                  <td style={{ fontSize: '0.85rem' }}>{log.customerName || '—'}</td>
                  <td>
                    <div style={{ fontWeight: 500 }}>{log.productSnapshot?.name}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--gold)' }}>{log.productSnapshot?.sku}</div>
                  </td>
                  <td>
                    <div className="flex items-center gap-2" style={{ fontSize: '0.85rem' }}>
                      {getActionIcon(log.actionType)}
                      {log.actionType.startsWith('REPLACE') ? 'Replacement' : 'Return'}
                    </div>
                  </td>
                  <td>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: log.inventoryAction === 'RESTOCKED' ? 'var(--success)' : 'var(--warning)' }}>
                      {log.inventoryAction}
                    </span>
                  </td>
                  <td style={{ fontWeight: 600, color: log.amountDiff < 0 ? 'var(--danger)' : log.amountDiff > 0 ? 'var(--success)' : 'var(--text-muted)' }}>
                    {log.amountDiff === 0 ? '—' : fmt(log.amountDiff)}
                  </td>
                  <td>
                    <span style={{ 
                      display: 'inline-block',
                      padding: '4px 10px',
                      borderRadius: '12px',
                      fontSize: '0.7rem',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: '0.03em',
                      border: `1px solid var(--${getStatusVar(log.status)})`,
                      color: `var(--${getStatusVar(log.status)})`,
                      background: `var(--${getStatusVar(log.status)}-bg, rgba(201,168,76,0.08))`,
                    }}>
                      {log.status}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{log.processedBy?.split('@')[0]}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn-icon" onClick={() => setSelected(log)}>
                      <Edit3 size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <DetailsModal 
          log={selected} 
          onClose={() => setSelected(null)} 
          onUpdate={updateReturnLog}
        />
      )}
    </div>
  );
}

function DetailsModal({ log, onClose, onUpdate }) {
  const [form, setForm] = useState({
    status:            log.status,
    notes:             log.notes || '',
    inspectionRemarks: log.inspectionRemarks || '',
    images:            log.images || []
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onUpdate(log.id, form);
      onClose();
    } catch (err) {
      alert('Failed to update: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setForm(prev => ({ ...prev, images: [...prev.images, ev.target.result] }));
    };
    reader.readAsDataURL(file);
  };

  const removeImage = (index) => {
    setForm(prev => ({ ...prev, images: prev.images.filter((_, i) => i !== index) }));
  };

  return (
    <Modal title={`Audit Record — Bill #${log.invoiceNo}`} onClose={onClose} size="lg">
      <div className="modal-body">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
          {/* Left: Snapshots & Info */}
          <div>
            <h4 style={{ marginBottom: 12 }}>Product Snapshot</h4>
            <div className="card" style={{ background: 'var(--bg-card2)', border: '1px solid var(--border)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: '0.85rem' }}>
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>NAME</div>
                  <div style={{ fontWeight: 600 }}>{log.productSnapshot?.name}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>SKU</div>
                  <div style={{ fontWeight: 600 }}>{log.productSnapshot?.sku}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>SALE PRICE</div>
                  <div style={{ fontWeight: 600 }}>{fmt(log.productSnapshot?.unitPrice)}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>COST PRICE</div>
                  <div style={{ fontWeight: 600 }}>{fmt(log.productSnapshot?.costPrice)}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>DIMENSIONS</div>
                  <div style={{ fontWeight: 600 }}>{log.productSnapshot?.dimensions || 'N/A'}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>WEIGHT</div>
                  <div style={{ fontWeight: 600 }}>{log.productSnapshot?.weight || 'N/A'}</div>
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>CUSTOMER</div>
                  <div style={{ fontWeight: 600, color: 'var(--gold)' }}>{log.customerName || '—'}</div>
                </div>
              </div>
            </div>

            <h4 style={{ marginTop: 24, marginBottom: 12 }}>Replacement Details</h4>
            {log.replacementItems?.length > 0 ? (
              <div className="flex flex-col gap-2">
                {log.replacementItems.map((item, idx) => (
                  <div key={idx} className="card" style={{ padding: '8px 12px', fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between' }}>
                    <span>{item.name} {item.sku && `[${item.sku}]`}</span>
                    <span style={{ fontWeight: 600 }}>{fmt(item.unitPrice)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No replacement items involved.</div>
            )}
          </div>

          {/* Right: Editable Fields */}
          <div className="flex flex-col gap-4">
            <div>
              <label className="form-label">Audit Status</label>
              <select className="form-control" 
                value={form.status}
                onChange={e => setForm({ ...form, status: e.target.value })}
              >
                <option value="Processed">Processed</option>
                <option value="Pending Inspection">Pending Inspection</option>
                <option value="Defective Confirmed">Defective Confirmed</option>
                <option value="Sent to Vendor">Sent to Vendor</option>
                <option value="Repaired">Repaired</option>
                <option value="Disposed">Disposed</option>
                <option value="Restocked">Restocked</option>
              </select>
            </div>

            <div>
              <label className="form-label">Inspection Remarks</label>
              <textarea className="form-control" rows={3}
                placeholder="Details about damage, condition, or warranty..."
                value={form.inspectionRemarks}
                onChange={e => setForm({ ...form, inspectionRemarks: e.target.value })}
              />
            </div>

            <div>
              <label className="form-label">Notes</label>
              <textarea className="form-control" rows={2}
                placeholder="General comments..."
                value={form.notes}
                onChange={e => setForm({ ...form, notes: e.target.value })}
              />
            </div>

            <div>
              <label className="form-label flex justify-between">
                <span>Evidence Photos</span>
                <span style={{ fontSize: '0.72rem', color: 'var(--gold)' }}>{form.images.length} uploaded</span>
              </label>
              <div className="flex gap-2 flex-wrap" style={{ marginTop: 8 }}>
                {form.images.map((img, idx) => (
                  <div key={idx} style={{ position: 'relative', width: 60, height: 60, borderRadius: 4, overflow: 'hidden', border: '1px solid var(--border)' }}>
                    <img src={img} alt={`Evidence ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button onClick={() => removeImage(idx)} style={{ position: 'absolute', top: 0, right: 0, background: 'rgba(0,0,0,0.5)', color: '#fff', border: 'none', padding: 2 }}>
                      <X size={10} />
                    </button>
                  </div>
                ))}
                <label style={{ width: 60, height: 60, borderRadius: 4, border: '1px dashed var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                  <Plus size={20} color="var(--text-muted)" />
                  <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImageUpload} />
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-footer">
        <button className="btn btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : 'Update Audit Record'}
        </button>
      </div>
    </Modal>
  );
}
