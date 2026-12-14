import { useState, useMemo } from 'react';
import { useStore } from '../store/useStore';
import Modal from '../components/Modal';
import StatCard from '../components/StatCard';
import { fmt } from '../utils/helpers';
import { Users, Phone, Mail, MapPin, Trash2, Edit2, Search, Building2, Package, Tag, Eye } from 'lucide-react';

const CATEGORIES = ['Artisan', 'Wholesaler', 'Woodwork', 'Metalwork', 'Textiles', 'General', 'Other'];
const emptyForm = { name: '', contact_person: '', phone: '', email: '', address: '', category: '', notes: '' };

export default function Suppliers() {
  const suppliers      = useStore((s) => s.suppliers);
  const products       = useStore((s) => s.products);
  const addSupplier    = useStore((s) => s.addSupplier);
  const updateSupplier = useStore((s) => s.updateSupplier);
  const deleteSupplier = useStore((s) => s.deleteSupplier);

  const [search,   setSearch]   = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [viewingSupplierProducts, setViewingSupplierProducts] = useState(null);
  const [form,     setForm]     = useState(emptyForm);
  const [saving,   setSaving]   = useState(false);

  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const filtered = useMemo(() => {
    return suppliers.filter(s => 
      s.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.contact_person?.toLowerCase().includes(search.toLowerCase()) ||
      s.phone?.toLowerCase().includes(search.toLowerCase()) ||
      s.category?.toLowerCase().includes(search.toLowerCase())
    );
  }, [suppliers, search]);

  const totalProducts = products.filter(p => p.lastSupplierId).length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editItem) await updateSupplier(editItem.id, form);
      else await addSupplier(form);
      setShowForm(false);
      setEditItem(null);
      setForm(emptyForm);
    } catch(err) { alert('Error: ' + err.message); }
    finally { setSaving(false); }
  };

  return (
    <div>
      <div className="page-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Users size={28} /> Suppliers
        </div>
        <button className="btn btn-gold" onClick={() => setShowForm(true)}>
          + Add Supplier
        </button>
      </div>

      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: 28, gap: '20px' }}>
        <StatCard 
          label="Total Active Suppliers" 
          value={suppliers.length} 
          type="blue" 
          icon={<Building2 size={24} />} 
          sub="Verified Partners"
        />
        <StatCard 
          label="Inventory Items Linked" 
          value={totalProducts} 
          type="gold" 
          icon={<Package size={24} />} 
          sub="Total Stock Variety"
        />
      </div>

      {/* Search */}
      <div className="card" style={{ padding: '16px 20px', marginBottom: 20 }}>
        <div className="search-wrap">
          <Search className="search-icon" size={16} />
          <input
            className="form-control"
            placeholder="Search by name, phone, email or category..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><Users size={48} /></div>
          <div className="empty-state-text">{search ? 'No suppliers match your search.' : 'No suppliers yet. Add your first supplier!'}</div>
        </div>
      ) : (
        <div className="table-wrap card" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Name / Contact</th>
                <th>Category</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Address</th>
                <th>Products Linked</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(s => {
                const linkedProducts = products.filter(p => String(p.lastSupplierId) === String(s.id));
                return (
                  <tr key={s.id}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{s.name}</div>
                      {s.contact_person && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>Contact: {s.contact_person}</div>}
                    </td>
                    <td>
                      {s.category ? <span className="badge badge-gold"><Tag size={10} style={{ marginRight: 4 }} /> {s.category}</span> : '—'}
                    </td>
                    <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                      {s.phone ? <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Phone size={12} /> {s.phone}</div> : '—'}
                    </td>
                    <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                      {s.email ? <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Mail size={12} /> {s.email}</div> : '—'}
                    </td>
                    <td>
                      {s.address ? (
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: '0.8rem', color: 'var(--text-muted)', maxWidth: 200 }}>
                          <MapPin size={12} style={{ marginTop: 2 }} />
                          <span style={{ lineHeight: 1.3 }}>{s.address}</span>
                        </div>
                      ) : '—'}
                    </td>
                    <td>
                      {linkedProducts.length > 0 ? (
                        <button 
                          className="btn btn-outline btn-sm flex items-center gap-2" 
                          onClick={() => setViewingSupplierProducts(s)}
                          style={{ borderColor: 'var(--gold)', color: 'var(--gold)' }}
                        >
                          <Eye size={14} /> View ({linkedProducts.length})
                        </button>
                      ) : (
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>No products linked</span>
                      )}
                    </td>
                    <td>
                      <div className="flex gap-2 justify-end">
                        <button className="btn-icon" onClick={() => { setEditItem(s); setForm(s); setShowForm(true); }} title="Edit"><Edit2 size={16} /></button>
                        <button className="btn-icon" onClick={() => setDeleteId(s.id)} style={{ borderColor: 'rgba(224,82,82,0.3)', color: 'var(--danger)' }} title="Delete"><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Suppliers Products Modal */}
      {viewingSupplierProducts && (
        <SupplierProductsModal 
          supplier={viewingSupplierProducts} 
          onClose={() => setViewingSupplierProducts(null)} 
        />
      )}

      {/* Add / Edit Modal */}
      {showForm && (
        <Modal title={editItem ? 'Edit Supplier' : 'Add Supplier'} onClose={() => { setShowForm(false); setEditItem(null); setForm(emptyForm); }} size="sm">
          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Supplier / Brand Name *</label>
                <input className="form-control" required value={form.name} onChange={e=>setField('name', e.target.value)} placeholder="e.g. Artish Ravi" />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Contact Person</label>
                  <input className="form-control" value={form.contact_person} onChange={e=>setField('contact_person', e.target.value)} placeholder="Name" />
                </div>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select className="form-control" value={form.category} onChange={e=>setField('category', e.target.value)}>
                    <option value="">Select Category</option>
                    {CATEGORIES.map(c=><option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input className="form-control" value={form.phone} onChange={e=>setField('phone', e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input className="form-control" type="email" value={form.email} onChange={e=>setField('email', e.target.value)} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Address</label>
                <textarea className="form-control" rows="2" value={form.address} onChange={e=>setField('address', e.target.value)} />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => { setShowForm(false); setEditItem(null); setForm(emptyForm); }}>Cancel</button>
              <button type="submit" className="btn btn-gold" disabled={saving}>{saving?'Saving...':(editItem?'Update':'Add Supplier')}</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation */}
      {deleteId && (
        <Modal title="Delete Supplier?" onClose={() => setDeleteId(null)} size="xs">
          <div className="modal-body" style={{ textAlign: 'center', padding: '24px' }}>
            <div style={{ color: 'var(--danger)', marginBottom: '16px' }}><Trash2 size={48} /></div>
            <p>This will permanently remove this supplier. Products linked to them will remain, but the supplier info will be gone.</p>
          </div>
          <div className="modal-footer">
            <button className="btn btn-outline" onClick={() => setDeleteId(null)}>Cancel</button>
            <button className="btn btn-danger" onClick={() => { deleteSupplier(deleteId); setDeleteId(null); }}>Delete</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function SupplierProductsModal({ supplier, onClose }) {
  const products = useStore(s => s.products);
  const setPage = useStore(s => s.setPage);
  const setActiveAction = useStore(s => s.setActiveAction);

  const linked = products.filter(p => String(p.lastSupplierId) === String(supplier.id));

  const handleJumpToEdit = (productId) => {
    setActiveAction({ type: 'EDIT_PRODUCT', payload: { id: productId } });
    setPage('inventory');
    onClose();
  };

  return (
    <Modal title={`Products supplied by ${supplier.name}`} onClose={onClose} size="md">
      <div className="modal-body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {linked.map(p => (
            <div key={p.id} className="card" style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-card2)' }}>
              <div>
                <div style={{ fontWeight: 700, color: 'var(--gold)' }}>{p.name}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>SKU: {p.sku} | Price: {fmt(p.salePrice)} | Stock: {p.qty}</div>
              </div>
              <button 
                className="btn btn-outline btn-sm flex items-center gap-2" 
                onClick={() => handleJumpToEdit(p.id)}
              >
                <Edit2 size={14} /> Edit Product
              </button>
            </div>
          ))}
        </div>
      </div>
      <div className="modal-footer">
        <button className="btn btn-gold w-full" onClick={onClose} style={{ justifyContent: 'center' }}>Close</button>
      </div>
    </Modal>
  );
}
