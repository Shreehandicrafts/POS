import React, { useState, useEffect } from 'react';
import Modal from './Modal';
import { useStore } from '../store/useStore';
import { fmt } from '../utils/helpers';
import { RefreshCw, Undo2, Package, AlertTriangle, Search, Check, Plus, X } from 'lucide-react';

export default function ReturnModal({ isOpen, onClose, bill }) {
  const products          = useStore(s => s.products);
  const processReturnReplace = useStore(s => s.processReturnReplace);

  const [step,           setStep]           = useState(1);
  const [selectedItem,   setSelectedItem]   = useState(null);
  const [actionType,     setActionType]     = useState(null);   // 'REPLACE' | 'RETURN'
  const [replaceSubtype, setReplaceSubtype] = useState(null);   // 'SAME' | 'DIFF'
  const [replaceCart,    setReplaceCart]    = useState([]);     // array of {product, qty}
  const [search,         setSearch]         = useState('');
  const [processing,     setProcessing]     = useState(false);
  const [initialNotes,   setInitialNotes]   = useState('');

  // Auto-select and skip Step 1 if the bill has only 1 item
  useEffect(() => {
    if (isOpen && bill?.items?.length === 1) {
      setSelectedItem(bill.items[0]);
      setStep(2);
    }
  }, [isOpen, bill]);

  if (!isOpen || !bill) return null;

  const handleNext = () => setStep(s => s + 1);
  const handleBack = () => setStep(s => Math.max(1, s - 1));
  const resetAndClose = () => {
    setStep(1); setSelectedItem(null); setActionType(null);
    setReplaceSubtype(null); setReplaceCart([]); setSearch('');
    onClose();
  };

  const filteredProducts = search.trim().length > 1
    ? products.filter(p =>
        p.name.toLowerCase().includes(search.toLowerCase()) || p.sku?.includes(search)
      )
    : [];

  // ── Replace Cart helpers ──
  const cartTotal      = replaceCart.reduce((s, i) => s + i.product.salePrice * i.qty, 0);
  const originalPrice  = (selectedItem?.unitPrice || 0) * (selectedItem?.qty || 1);
  const priceDiff      = cartTotal - originalPrice;

  const addToReplaceCart = (product) => {
    setReplaceCart(prev => {
      const existing = prev.find(i => i.product.id === product.id);
      if (existing) return prev.map(i => i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i);
      return [...prev, { product, qty: 1 }];
    });
    setSearch('');
  };

  const updateCartQty = (productId, qty) => {
    if (qty <= 0) {
      setReplaceCart(prev => prev.filter(i => i.product.id !== productId));
    } else {
      setReplaceCart(prev => prev.map(i => i.product.id === productId ? { ...i, qty } : i));
    }
  };

  const removeFromCart = (productId) =>
    setReplaceCart(prev => prev.filter(i => i.product.id !== productId));

  // ── Process final action ──
  const handleProcess = async (returnedItemFate) => {
    setProcessing(true);
    try {
      let finalAction = '';
      let newItems    = null;  // will be array for DIFF, null for SAME/pure-return

      if (actionType === 'REPLACE') {
        if (replaceSubtype === 'SAME') {
          finalAction = returnedItemFate === 'INV' ? 'REPLACE_SAME_INV' : 'REPLACE_SAME_DEFECT';
        } else {
          if (!replaceCart.length) { alert('Add at least one replacement product.'); setProcessing(false); return; }
          finalAction = returnedItemFate === 'INV' ? 'REPLACE_DIFF_INV' : 'REPLACE_DIFF_DEFECT';
          newItems = replaceCart.map(i => ({
            cartKey:   Date.now() + '_' + Math.random(),
            productId: i.product.id,
            name:      i.product.name,
            sku:       i.product.sku,
            unitPrice: i.product.salePrice,
            costPrice: i.product.costPrice,
            qty:       i.qty,
          }));
        }
      } else {
        finalAction = returnedItemFate === 'INV' ? 'RETURN_INV' : 'RETURN_DEFECT';
      }

      await processReturnReplace(bill.id, selectedItem, finalAction, newItems, initialNotes);
      alert('Done! Bill and inventory updated successfully.');
      resetAndClose();
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setProcessing(false);
    }
  };

  // ── Shared "What to do with returned item?" panel ──
  const ReturnedItemFateStep = ({ title }) => (
    <div>
      <h4 style={{ marginBottom: 4 }}>{title}</h4>
      <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 20 }}>
        What should happen to the <strong style={{ color: 'var(--gold)' }}>{selectedItem?.name} {selectedItem?.sku && `[${selectedItem.sku}]`}</strong> the customer is handing back?
      </p>
      <div className="flex flex-col gap-4">
        <button className="btn btn-outline" style={{ padding: 16, justifyContent: 'flex-start', height: 'auto', textAlign: 'left' }}
          onClick={() => handleProcess('INV')} disabled={processing}>
          <Package size={24} style={{ marginRight: 16, color: 'var(--success)', flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 600, fontSize: '1rem', marginBottom: 4 }}>Return to Inventory</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Item is in good condition. Stock +1.</div>
          </div>
        </button>
        <button className="btn btn-outline" style={{ padding: 16, justifyContent: 'flex-start', height: 'auto', textAlign: 'left' }}
          onClick={() => handleProcess('DEFECT')} disabled={processing}>
          <AlertTriangle size={24} style={{ marginRight: 16, color: 'var(--danger)', flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 600, fontSize: '1rem', marginBottom: 4 }}>Mark as Defect</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Damaged / broken. Stock NOT increased.</div>
          </div>
        </button>
      </div>

      <div style={{ marginTop: 20 }}>
        <label className="form-label">Initial Notes / Inspection Remarks (Optional)</label>
        <textarea 
          className="form-control" 
          rows={3} 
          placeholder="Why is this item being returned? Describe defects if any..."
          value={initialNotes}
          onChange={e => setInitialNotes(e.target.value)}
        />
      </div>
    </div>
  );

  return (
    <Modal title={`Return / Replace — Bill #${bill.invoiceNo}`} onClose={resetAndClose} size="lg">
      <div className="modal-body" style={{ minHeight: 320 }}>

        {/* STEP 1 — Select Item */}
        {step === 1 && (
          <div>
            <h4 style={{ marginBottom: 16 }}>Select the item to process:</h4>
            <div className="flex flex-col gap-2">
              {!bill.items?.length && <div style={{ color: 'var(--text-muted)' }}>No items on this bill.</div>}
              {bill.items?.map((item, idx) => (
                <div key={idx} className="card flex items-center justify-between"
                  style={{
                    cursor: 'pointer', padding: '12px 16px',
                    border: selectedItem?.cartKey === item.cartKey ? '2px solid var(--gold)' : '1px solid var(--border)',
                    background: selectedItem?.cartKey === item.cartKey ? 'var(--bg-card2)' : 'transparent',
                    transition: 'border 0.15s',
                  }}
                  onClick={() => setSelectedItem(item)}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{item.name} {item.sku && <span style={{ fontWeight: 400, color: 'var(--gold)', fontSize: '0.85em' }}>[{item.sku}]</span>}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Qty: {item.qty} &nbsp;|&nbsp; {fmt(item.unitPrice)} each
                    </div>
                  </div>
                  {selectedItem?.cartKey === item.cartKey && <Check size={18} color="var(--gold)" />}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STEP 2 — Choose Action */}
        {step === 2 && (
          <div>
            <h4 style={{ marginBottom: 16 }}>
              What would you like to do with <span style={{ color: 'var(--gold)' }}>{selectedItem?.name} {selectedItem?.sku && `[${selectedItem.sku}]`}</span>?
            </h4>
            <div className="flex gap-4">
              <div className="card flex-1 flex flex-col items-center gap-3"
                style={{ cursor: 'pointer', padding: 24, textAlign: 'center' }}
                onClick={() => { setActionType('REPLACE'); handleNext(); }}>
                <RefreshCw size={32} color="var(--info)" />
                <div style={{ fontWeight: 600, fontSize: '1rem' }}>Replace</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Give the customer new item(s).</div>
              </div>
              <div className="card flex-1 flex flex-col items-center gap-3"
                style={{ cursor: 'pointer', padding: 24, textAlign: 'center' }}
                onClick={() => { setActionType('RETURN'); handleNext(); }}>
                <Undo2 size={32} color="var(--danger)" />
                <div style={{ fontWeight: 600, fontSize: '1rem' }}>Return</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Customer returns item. Bill totals update.</div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 — Replace: Choose Same or Different */}
        {step === 3 && actionType === 'REPLACE' && !replaceSubtype && (
          <div>
            <h4 style={{ marginBottom: 16 }}>Replacing: <span style={{ color: 'var(--gold)' }}>{selectedItem?.name} {selectedItem?.sku && `[${selectedItem.sku}]`}</span></h4>
            <div className="flex gap-4">
              <div className="card flex-1 flex flex-col items-center gap-3"
                style={{ cursor: 'pointer', padding: 24, textAlign: 'center' }}
                onClick={() => setReplaceSubtype('SAME')}>
                <Package size={28} color="var(--success)" />
                <div style={{ fontWeight: 600 }}>Same Product</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Identical replacement, no price change.</div>
              </div>
              <div className="card flex-1 flex flex-col items-center gap-3"
                style={{ cursor: 'pointer', padding: 24, textAlign: 'center' }}
                onClick={() => setReplaceSubtype('DIFF')}>
                <Search size={28} color="var(--info)" />
                <div style={{ fontWeight: 600 }}>Different Product(s)</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Swap with one or more other items.</div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 — Replace DIFF: Multi-product replacement cart */}
        {step === 3 && actionType === 'REPLACE' && replaceSubtype === 'DIFF' && (
          <div style={{ display: 'flex', gap: 20, height: '100%' }}>
            {/* Left: Search */}
            <div style={{ flex: 1 }}>
              <h4 style={{ marginBottom: 12 }}>Add replacement products:</h4>
              <div className="search-wrap" style={{ marginBottom: 12 }}>
                <Search className="search-icon" size={16} />
                <input className="form-control" placeholder="Search inventory..." value={search}
                  onChange={e => setSearch(e.target.value)} autoFocus />
              </div>
              {search.trim().length > 1 && (
                <div className="flex flex-col gap-2" style={{ maxHeight: 250, overflowY: 'auto' }}>
                  {filteredProducts.length === 0 && (
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center', padding: 12 }}>No products found.</div>
                  )}
                  {filteredProducts.map(p => (
                    <div key={p.id} className="card flex justify-between items-center"
                      style={{ cursor: 'pointer', padding: '10px 12px', border: '1px solid var(--border)' }}
                      onClick={() => addToReplaceCart(p)}>
                      <div>
                        <div style={{ fontWeight: 500, fontSize: '0.9rem' }}>{p.name} {p.sku && <span style={{ color: 'var(--gold)', fontSize: '0.8em' }}>[{p.sku}]</span>}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Stock: {p.qty}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span style={{ color: 'var(--gold)', fontWeight: 600 }}>{fmt(p.salePrice)}</span>
                        <button className="btn-icon" style={{ color: 'var(--success)', borderColor: 'var(--success)', padding: '4px 6px' }}>
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Divider */}
            <div style={{ width: 1, background: 'var(--border)', margin: '0 4px' }} />

            {/* Right: Cart + Summary */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <h4 style={{ marginBottom: 12 }}>Replacement Cart:</h4>
              {replaceCart.length === 0 ? (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', textAlign: 'center', padding: 20 }}>
                  Search and add items on the left.
                </div>
              ) : (
                <div className="flex flex-col gap-2" style={{ flex: 1, overflowY: 'auto', marginBottom: 12 }}>
                  {replaceCart.map(({ product, qty }) => (
                    <div key={product.id} className="card flex items-center justify-between" style={{ padding: '8px 12px' }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 500, fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {product.name} {product.sku && <span style={{ color: 'var(--gold)', fontSize: '0.8em' }}>[{product.sku}]</span>}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{fmt(product.salePrice)} × {qty} = {fmt(product.salePrice * qty)}</div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button className="btn-icon" style={{ padding: '2px 6px', fontSize: '1rem', lineHeight: 1 }}
                          onClick={() => updateCartQty(product.id, qty - 1)}>−</button>
                        <span style={{ minWidth: 24, textAlign: 'center', fontWeight: 600 }}>{qty}</span>
                        <button className="btn-icon" style={{ padding: '2px 6px', fontSize: '1rem', lineHeight: 1 }}
                          onClick={() => updateCartQty(product.id, qty + 1)}>+</button>
                        <button className="btn-icon" style={{ color: 'var(--danger)', borderColor: 'rgba(224,82,82,0.3)', padding: '4px 6px', marginLeft: 4 }}
                          onClick={() => removeFromCart(product.id)}>
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Price diff summary */}
              {replaceCart.length > 0 && (
                <div style={{ padding: '12px 16px', background: 'var(--bg-card2)', borderRadius: 8, border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Returned ({selectedItem?.name} {selectedItem?.sku && `[${selectedItem.sku}]`}):</span>
                    <span>{fmt(originalPrice)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 8 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Replacement Total ({replaceCart.reduce((s,i)=>s+i.qty,0)} items):</span>
                    <span>{fmt(cartTotal)}</span>
                  </div>
                  <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8, fontWeight: 700 }}>
                    {priceDiff > 0 ? (
                      <div style={{ color: 'var(--success)', display: 'flex', justifyContent: 'space-between' }}>
                        <span>→ Collect from Customer:</span><span>{fmt(priceDiff)}</span>
                      </div>
                    ) : priceDiff < 0 ? (
                      <div style={{ color: 'var(--danger)', display: 'flex', justifyContent: 'space-between' }}>
                        <span>→ Refund Customer:</span><span>{fmt(Math.abs(priceDiff))}</span>
                      </div>
                    ) : (
                      <div style={{ color: 'var(--text-muted)', textAlign: 'center' }}>No price difference</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 4 — REPLACE: What happens to the returned item? */}
        {step === 4 && actionType === 'REPLACE' && (
          <ReturnedItemFateStep title="What happens to the returned item?" />
        )}

        {/* STEP 3 — Pure RETURN: What happens to the returned item? */}
        {step === 3 && actionType === 'RETURN' && (
          <ReturnedItemFateStep title="How should we handle the returned item?" />
        )}

      </div>

      {/* Footer */}
      <div className="modal-footer" style={{ justifyContent: step > 1 ? 'space-between' : 'flex-end' }}>
        {step > 1 && (
          <button className="btn btn-outline" onClick={handleBack} disabled={processing}>← Back</button>
        )}
        {step === 1 && (
          <button className="btn btn-gold" disabled={!selectedItem} onClick={handleNext}>Next →</button>
        )}
        {step === 3 && actionType === 'REPLACE' && replaceSubtype === 'SAME' && (
          <button className="btn btn-gold" onClick={handleNext}>Next →</button>
        )}
        {step === 3 && actionType === 'REPLACE' && replaceSubtype === 'DIFF' && replaceCart.length > 0 && (
          <button className="btn btn-gold" onClick={handleNext}>Confirm Items & Next →</button>
        )}
      </div>
    </Modal>
  );
}
