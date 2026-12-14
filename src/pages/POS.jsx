import { useState, useRef, useEffect } from 'react';
import { useStore } from '../store/useStore';
import Modal from '../components/Modal';
import { fmt } from '../utils/helpers';
import { generatePDF } from '../utils/pdf';
import { User, Package, ShoppingCart, ReceiptText, Banknote, Smartphone, CreditCard, Search, CheckCircle, Share2, Printer, PlusCircle } from 'lucide-react';

// ── Step 1: Biller ──
function BillerStep({ onNext }) {
  const [name, setName] = useState('');
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'60vh' }}>
      <div className="card" style={{ maxWidth:400, width:'100%', textAlign:'center' }}>
        <div style={{ marginBottom:12, color: 'var(--gold)' }}><User size={48} style={{ margin: '0 auto' }} /></div>
        <div className="card-header" style={{ textAlign:'center', borderBottom:'none', marginBottom:16 }}>Who is billing today?</div>
        <div className="form-group">
          <input className="form-control" value={name} onChange={e=>setName(e.target.value)}
            placeholder="Enter your name" style={{ textAlign:'center', fontSize:'1rem' }}
            onKeyDown={e=>e.key==='Enter'&&name.trim()&&onNext(name.trim())} autoFocus />
        </div>
        <button className="btn btn-gold w-full" style={{ justifyContent:'center' }} onClick={()=>name.trim()&&onNext(name.trim())}>Continue →</button>
      </div>
    </div>
  );
}

// ── Step 2: Customer ──
function CustomerStep({ onNext, onBack }) {
  const customers = useStore(s=>s.customers);
  const [customer, setCustomer] = useState({ name:'', phone:'', address:'' });
  const [isQuotation, setIsQuotation] = useState(false);
  const [suggestions, setSuggestions] = useState([]);

  const handlePhone = v => {
    setCustomer(c=>({...c,phone:v}));
    setSuggestions(v.length>=3 ? customers.filter(c=>c.phone?.includes(v)) : []);
  };
  const selectSuggestion = c => { setCustomer({name:c.name,phone:c.phone,address:c.address||''}); setSuggestions([]); };

  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'65vh' }}>
      <div className="card" style={{ maxWidth:440, width:'100%' }}>
        <div className="card-header">Customer Details</div>
        <div className="form-group" style={{ position:'relative' }}>
          <label className="form-label">Phone Number</label>
          <input className="form-control" value={customer.phone} onChange={e=>handlePhone(e.target.value)} placeholder="Customer phone number" autoFocus />
          {suggestions.length>0 && (
            <div style={{ position:'absolute', top:'100%', left:0, right:0, background:'var(--bg-panel)', border:'1px solid var(--border)', borderRadius:'var(--radius-sm)', zIndex:10, boxShadow:'var(--shadow-deep)' }}>
              {suggestions.map(c=>(
                <div key={c.id} onClick={()=>selectSuggestion(c)}
                  style={{ padding:'10px 14px', cursor:'pointer', borderBottom:'1px solid var(--border)', fontSize:'0.85rem' }}
                  onMouseEnter={e=>e.currentTarget.style.background='var(--gold-glow)'}
                  onMouseLeave={e=>e.currentTarget.style.background=''}>
                  <strong>{c.name}</strong> — {c.phone}
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="form-group">
          <label className="form-label">Customer Name</label>
          <input className="form-control" value={customer.name} onChange={e=>setCustomer(c=>({...c,name:e.target.value}))} placeholder="Customer name" />
        </div>
        <div className="form-group">
          <label className="form-label">Delivery Address <span style={{ color:'var(--text-muted)', fontWeight:400, textTransform:'none', letterSpacing:0 }}>(optional)</span></label>
          <input className="form-control" value={customer.address} onChange={e=>setCustomer(c=>({...c,address:e.target.value}))} placeholder="Only if delivery required" />
        </div>
        <div className="form-group" style={{ marginBottom:20 }}>
          <label style={{ 
            display:'flex', 
            alignItems:'center', 
            gap:12, 
            padding:'14px', 
            background:'var(--bg-card2)', 
            borderRadius:'var(--radius-sm)', 
            border: isQuotation ? '1px solid var(--gold)' : '1px solid var(--border)',
            cursor:'pointer',
            transition: 'all 0.2s ease'
          }}>
            <div style={{ position:'relative', width:20, height:20 }}>
              <input 
                type="checkbox" 
                checked={isQuotation} 
                onChange={e=>setIsQuotation(e.target.checked)} 
                style={{ 
                  position:'absolute',
                  opacity:0,
                  cursor:'pointer',
                  width:'100%',
                  height:'100%',
                  zIndex:2
                }} 
              />
              <div style={{ 
                width:20, 
                height:20, 
                border:`2px solid ${isQuotation ? 'var(--gold)' : 'var(--text-muted)'}`,
                borderRadius:4,
                background: isQuotation ? 'var(--gold)' : 'transparent',
                display:'flex',
                alignItems:'center',
                justifyContent:'center',
                transition: 'all 0.15s'
              }}>
                {isQuotation && <div style={{ width:6, height:10, borderBottom:'2.5px solid #000', borderRight:'2.5px solid #000', transform:'rotate(45deg)', marginBottom:2 }}></div>}
              </div>
            </div>
            <span style={{ 
              fontSize:'0.8rem', 
              fontWeight: 700, 
              letterSpacing: '0.04em',
              color: isQuotation ? 'var(--gold)' : 'var(--text-secondary)'
            }}>
              MARK AS QUOTATION / ESTIMATE
            </span>
          </label>
        </div>
        <div className="flex gap-3">
          <button className="btn btn-outline" onClick={onBack}>← Back</button>
          <button className="btn btn-gold" style={{ flex:1, justifyContent:'center' }} onClick={()=>onNext({ ...customer, isQuotation })}>Start Billing →</button>
        </div>
      </div>
    </div>
  );
}

// ── Service Charge Dialog ──
function ServiceChargeDialog({ onAdd, onClose }) {
  const [type,   setType]   = useState('preset');
  const [preset, setPreset] = useState('Shipping Charges');
  const [custom, setCustom] = useState('');
  const [amount, setAmount] = useState('');

  const handleAdd = () => {
    const name = type==='preset' ? preset : custom.trim();
    if (!name) return alert('Please enter a charge name');
    if (!amount||parseFloat(amount)<=0) return alert('Please enter a valid amount');
    onAdd({ name, amount:parseFloat(amount) });
    onClose();
  };

  return (
    <Modal title="Add Service Charge" onClose={onClose} size="sm">
      <div className="modal-body">
        <div className="flex gap-2" style={{ marginBottom:16 }}>
          <button className={`btn btn-sm ${type==='preset'?'btn-gold':'btn-outline'}`} onClick={()=>setType('preset')}>Preset</button>
          <button className={`btn btn-sm ${type==='custom'?'btn-gold':'btn-outline'}`} onClick={()=>setType('custom')}>Custom</button>
        </div>
        {type==='preset' ? (
          <div className="form-group">
            <label className="form-label">Select Charge Type</label>
            <select className="form-control" value={preset} onChange={e=>setPreset(e.target.value)}>
              <option>Shipping Charges</option>
            </select>
          </div>
        ) : (
          <div className="form-group">
            <label className="form-label">Charge Name</label>
            <input className="form-control" value={custom} onChange={e=>setCustom(e.target.value)} placeholder="e.g. Packaging, Gift Wrapping..." autoFocus />
          </div>
        )}
        <div className="form-group">
          <label className="form-label">Amount (Rs.)</label>
          <input className="form-control" type="number" min="0" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0.00" />
        </div>
      </div>
      <div className="modal-footer">
        <button className="btn btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={handleAdd}>Add Charge</button>
      </div>
    </Modal>
  );
}

// ── Variant Selection Dialog ──
function VariantDialog({ product, onSelect, onClose }) {
  const [selected, setSelected] = useState(null);

  // Build full options list: 
  // If variants exist, we only show those (base info was promoted to Variant 1)
  // If NO variants, only then show the "Original" base info
  const options = product.variants && product.variants.length > 0
    ? product.variants.map(v => ({ ...v, isOriginal: false }))
    : [
        {
          id:          'original',
          label:       'Original',
          salePrice:   product.salePrice,
          costPrice:   product.costPrice,
          profitMargin:product.profitMargin,
          isOriginal:  true,
        }
      ];

  return (
    <Modal title={`Select Variant — ${product.name}`} onClose={onClose} size="sm">
      <div className="modal-body">
        <div style={{ fontSize:'0.82rem', color:'var(--text-secondary)', marginBottom:14 }}>
          Choose a variant to add to cart:
        </div>
        {options.map(opt => (
          <div key={String(opt.id)}
            onClick={()=>setSelected(opt)}
            style={{
              padding:'12px 16px', borderRadius:'var(--radius-sm)', cursor:'pointer', marginBottom:8,
              border:`1px solid ${selected?.id===opt.id?'var(--gold)':'var(--border)'}`,
              background: selected?.id===opt.id ? 'var(--gold-glow)' : 'var(--bg-card2)',
              transition:'all 0.15s',
            }}>
            <div style={{ fontWeight:700, color:selected?.id===opt.id?'var(--gold)':'var(--text-primary)', display:'flex', alignItems:'center', gap:8 }}>
              {opt.label || 'Variant'}
              {opt.isOriginal && <span style={{ fontSize:'0.65rem', color:'var(--text-muted)', fontWeight:400, background:'var(--border)', padding:'1px 6px', borderRadius:10 }}>Base</span>}
            </div>
            <div style={{ fontSize:'0.78rem', color:'var(--text-secondary)', marginTop:4 }}>
              Sale: <strong>{fmt(parseFloat(opt.salePrice)||0)}</strong>
              {opt.profitMargin && <span style={{ marginLeft:10, color:'var(--success)' }}>Margin: {opt.profitMargin}%</span>}
            </div>
          </div>
        ))}
      </div>
      <div className="modal-footer">
        <button className="btn btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" disabled={!selected} onClick={()=>selected&&onSelect(selected)}>Add to Cart</button>
      </div>
    </Modal>
  );
}

// ── Step 3: Main POS ──
function POSMain({ biller, customer, onNewBill }) {
  const products    = useStore(s=>s.products);
  const categories1 = useStore(s=>s.categories1);
  const settings    = useStore(s=>s.settings);
  const addBill     = useStore(s=>s.addBill);
  const setPage     = useStore(s=>s.setPage);

  const [search,         setSearch]         = useState('');
  const [filterCat1,     setFilterCat1]     = useState('');
  const [cart,           setCart]           = useState([]);
  const [serviceCharges, setServiceCharges] = useState([]);
  const [tax,            setTax]            = useState('');
  const [discountType,   setDiscountType]   = useState('percent');
  const [discount,       setDiscount]       = useState('');
  const [roundOff,       setRoundOff]       = useState('');
  const [showGstin,      setShowGstin]      = useState(settings.showGstin !== false);
  const [showPayment,    setShowPayment]    = useState(false);
  const [showService,    setShowService]    = useState(false);
  const [showSuccess,    /* setShowSuccess */]    = useState(null); // Stores the saved bill object
  const [variantProduct, setVariantProduct] = useState(null);
  const [payMethod,      setPayMethod]      = useState('Cash');
  const searchRef = useRef(null);

  useEffect(() => {
    if (searchRef.current) searchRef.current.focus();
  }, []);

  const filteredProducts = products.filter(p => {
    const q = search.toLowerCase().trim();
    if (!q) return p.qty > 0 && (!filterCat1 || p.category1 === filterCat1);
    
    const matches = 
      p.name?.toLowerCase().includes(q) || 
      p.sku?.toLowerCase().includes(q) ||
      p.category1?.toLowerCase().includes(q) || 
      p.category2?.toLowerCase().includes(q) ||
      (p.variants && p.variants.some(v => v.label?.toLowerCase().includes(q)));

    return p.qty > 0 && matches && (!filterCat1 || p.category1 === filterCat1);
  });

  const addToCart = (p) => {
    if (p.variants && p.variants.length > 0) {
      setVariantProduct(p);
    } else {
      doAddToCart(String(p.id), p.name, p.sku, p.salePrice, p.costPrice, p.image, p.qty);
    }
  };

  const handleVariantSelect = (variant) => {
    const p = variantProduct;
    if (variant.isOriginal) {
      doAddToCart(String(p.id), p.name, p.sku, p.salePrice, p.costPrice, p.image, p.qty);
    } else {
      doAddToCart(
        `${p.id}__${variant.id}`,
        `${p.name} (${variant.label})`,
        p.sku,
        parseFloat(variant.salePrice) || 0,
        parseFloat(variant.costPrice) || 0,
        p.image,
        p.qty,
      );
    }
    setVariantProduct(null);
  };

  const doAddToCart = (cartKey, name, sku, unitPrice, costPrice, image, maxQty) => {
    setCart(prev => {
      const existing = prev.find(i => i.cartKey === cartKey);
      if (existing) {
        if (existing.qty >= maxQty) return prev;
        return prev.map(i => i.cartKey === cartKey ? { ...i, qty: i.qty + 1 } : i);
      }
      return [...prev, { cartKey, name, sku, unitPrice, costPrice, image, qty: 1 }];
    });
  };

  const updateQty = (cartKey, delta) => {
    setCart(prev =>
      prev
        .map(i => i.cartKey === cartKey ? { ...i, qty: i.qty + delta } : i)
        .filter(i => i.qty > 0)
    );
  };

  const removeItem   = (cartKey) => setCart(prev => prev.filter(i => i.cartKey !== cartKey));
  const removeCharge = (idx)     => setServiceCharges(prev => prev.filter((_,i)=>i!==idx));

  const subtotal   = cart.reduce((s,i)=>s+i.unitPrice*i.qty, 0);
  const svcTotal   = serviceCharges.reduce((s,c)=>s+c.amount, 0);
  const discAmt    = discount ? (discountType==='percent' ? subtotal*parseFloat(discount)/100 : parseFloat(discount)) : 0;
  const taxAmt     = tax ? (subtotal+svcTotal-discAmt)*parseFloat(tax)/100 : 0;
  const roundOffAmt = parseFloat(roundOff) || 0;
  const grandTotal = subtotal + svcTotal - discAmt + taxAmt + roundOffAmt;

  const confirmBill = () => {
    if (cart.length===0) return alert('Add at least one item to the cart');
    const billData = {
      biller,
      customerName:    customer.name,
      customerPhone:   customer.phone,
      customerAddress: customer.address,
      items:           cart.map(i => {
        const parts = i.cartKey.toString().split('__');
        return {
          ...i,
          productId: parts[0],
          variantId: parts[1] || null,
          salePrice: i.unitPrice
        };
      }),
      serviceCharges,
      subtotal,
      serviceTotal:    svcTotal,
      discount:        discAmt,
      discountDisplay: discount,
      discountType,
      tax:             parseFloat(tax)||0,
      taxAmount:       taxAmt,
      roundOff:        roundOffAmt,
      showGstin:       showGstin,
      grandTotal,
      paymentMethod:   payMethod,
      isQuotation:     customer.isQuotation,
    };
    addBill(billData).then(saved => {
      setShowPayment(false);
      
      const name = saved.customerName || 'Customer';
      const link = window.location.origin + '/?inv=' + saved.invoiceNo;

      if (saved.customerPhone) {
        // Option 1: WhatsApp automated prompt
        const text = `✨ *Hello ${name}!*%0A%0A*Thank you* for shopping at *Shree Handicrafts*.%0A%0A📄 Invoice: *${saved.invoiceNo}*%0A💰 Total: *${fmt(saved.grandTotal)}*%0A%0AView your digital bill here:%0A${link}%0A%0AHave a great day! 🌸`;
        const waUrl = `https://wa.me/${saved.customerPhone.replace(/\D/g,'')}?text=${text}`;
        window.open(waUrl, '_blank');
      } else {
        // Option 2: Print automated prompt
        const blob = generatePDF(saved, settings);
        const url = URL.createObjectURL(blob);
        const printWin = window.open(url, '_blank');
        if (printWin) { 
          printWin.onload = () => printWin.print(); 
        }
      }
      
      // Automatically go to dashboard as requested
      setPage('dashboard');
    }).catch(err => {
      console.error(err);
      alert('Error saving bill: ' + err.message);
    });
  };

  const handleWhatsApp = () => {
    if (!showSuccess) return;
    const name = showSuccess.customerName || 'Customer';
    const link = window.location.origin + '/?inv=' + showSuccess.invoiceNo;
    const text = `✨ *Hello ${name}!*%0A%0A*Thank you* for shopping at *Shree Handicrafts*.%0A%0A📄 Invoice: *${showSuccess.invoiceNo}*%0A💰 Total: *${fmt(showSuccess.grandTotal)}*%0A%0AView your digital bill here:%0A${link}%0A%0AHave a great day! 🌸`;
    const waUrl = `https://wa.me/${showSuccess.customerPhone.replace(/\D/g,'')}?text=${text}`;
    window.open(waUrl, '_blank');
  };

  const handlePrint = () => {
    if (!showSuccess) return;
    const blob = generatePDF(showSuccess, settings);
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
  };

  return (
    <div>
      <div className="pos-header-bar flex items-center justify-between" style={{ marginBottom: 16, background: 'var(--bg-card2)', padding: '10px 16px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div className="flex items-center gap-1"><User size={14} color="var(--gold)" /> <span style={{ color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', fontSize: '0.65rem', letterSpacing: '0.05em' }}>Biller:</span> <strong style={{ color: 'var(--gold)' }}>{biller}</strong></div>
          <div style={{ width: 1, height: 12, background: 'var(--border)', margin: '0 4px' }} />
          <div className="flex items-center gap-1"><ShoppingCart size={14} color="var(--gold)" /> <span style={{ color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', fontSize: '0.65rem', letterSpacing: '0.05em' }}>Customer:</span> <strong>{customer.name || 'Walk-in'}</strong> {customer.phone && <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>({customer.phone})</span>}</div>
        </div>
        <button className="btn btn-outline btn-sm" onClick={onNewBill}>New Bill</button>
      </div>

      <div className="pos-layout">
        {/* LEFT — Products */}
        <div className="pos-left">
          <div className="flex gap-3 items-center" style={{ marginBottom: 4 }}>
            <div className="search-wrap" style={{ flex: 1, position: 'relative' }}>
              <span className="search-icon" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}><Search size={16} /></span>
              <input 
                ref={searchRef}
                className="form-control" 
                placeholder="Search by name, SKU, category..." 
                value={search} 
                onChange={e => setSearch(e.target.value)} 
                style={{ paddingLeft: '38px', height: '42px' }} 
              />
            </div>
            <div style={{ position: 'relative', width: 180 }}>
              <select className="form-control" style={{ height: '42px', paddingRight: '30px' }} value={filterCat1} onChange={e => setFilterCat1(e.target.value)}>
                <option value="">All Categories</option>
                {categories1.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>

          {filteredProducts.length===0 ? (
            <div className="empty-state"><div className="empty-state-icon"><Package size={48} /></div><div className="empty-state-text">No products match your search</div></div>
          ) : (
            <div className="product-grid">
              {filteredProducts.map(p=>(
                <div key={p.id} className="product-card" onClick={()=>addToCart(p)}>
                  <div className="product-card-img">
                    {p.image ? <img src={p.image} alt={p.name}/> : <Package size={40} style={{ opacity: 0.5 }} />}
                    {p.variants?.length>0 && (
                      <div style={{ position:'absolute', top:6, right:6, background:'var(--gold)', color:'#1A1408', fontSize:'0.6rem', fontWeight:700, padding:'2px 6px', borderRadius:10 }}>
                        {p.variants.length+1} var
                      </div>
                    )}
                  </div>
                  <div className="product-card-body">
                    <div className="product-card-name" title={p.name}>{p.name}</div>
                    <div className="product-card-sku">{p.sku}</div>
                    <div className="flex justify-between items-center">
                      <div className="product-card-price">{fmt(p.salePrice)}</div>
                      <div className="product-card-stock">{p.qty} left</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT — Cart */}
        <div className="pos-right">
          <div className="cart-header" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><ShoppingCart size={20} /> Cart ({cart.length} item{cart.length!==1?'s':''})</div>

          <div className="cart-items">
            {cart.length===0 && (
              <div className="empty-state" style={{ padding:'40px 20px' }}>
                <div className="empty-state-icon"><ShoppingCart size={48} /></div>
                <div className="empty-state-text">Click products to add them</div>
              </div>
            )}
            {cart.map(item=>(
              <div key={item.cartKey} className="cart-item">
                <div style={{ flex:1 }}>
                  <div className="cart-item-name">{item.name}</div>
                  <div className="cart-item-sku">{item.sku}</div>
                  <div style={{ fontSize:'0.75rem', color:'var(--text-secondary)' }}>{fmt(item.unitPrice)} × {item.qty}</div>
                </div>
                <div className="cart-qty">
                  <button
                    type="button"
                    className="qty-btn"
                    onPointerDown={e=>{ e.stopPropagation(); updateQty(item.cartKey, -1); }}>−</button>
                  <span className="qty-val">{item.qty}</span>
                  <button
                    type="button"
                    className="qty-btn"
                    onPointerDown={e=>{ e.stopPropagation(); updateQty(item.cartKey, 1); }}>+</button>
                  <button
                    type="button"
                    className="btn-icon"
                    style={{ fontSize:'0.75rem', padding:'4px 6px' }}
                    onPointerDown={e=>{ e.stopPropagation(); removeItem(item.cartKey); }}>✕</button>
                </div>
                <div className="cart-item-total">{fmt(item.unitPrice*item.qty)}</div>
              </div>
            ))}

            {/* Service Charges */}
            {serviceCharges.length>0 && (
              <div style={{ marginTop:8 }}>
                <div style={{ fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', letterSpacing:'0.1em', textTransform:'uppercase', marginBottom:6 }}>Service Charges</div>
                {serviceCharges.map((charge,idx)=>(
                  <div key={idx} className="cart-item" style={{ background:'rgba(201,168,76,0.05)' }}>
                    <div style={{ flex:1 }}><div className="cart-item-name">🔧 {charge.name}</div></div>
                    <button type="button" className="btn-icon" style={{ fontSize:'0.75rem', padding:'4px 6px' }}
                      onPointerDown={e=>{ e.stopPropagation(); removeCharge(idx); }}>✕</button>
                    <div className="cart-item-total">{fmt(charge.amount)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="cart-footer">
            <button className="btn btn-outline btn-sm" style={{ width:'100%', justifyContent:'center', marginBottom:12 }} onClick={()=>setShowService(true)}>
              + Add Service Charge
            </button>

            <div className="form-row" style={{ marginBottom:12 }}>
              <div>
                <label className="form-label">Discount</label>
                <div className="flex gap-2">
                  <select className="form-control" style={{ width:70 }} value={discountType} onChange={e=>setDiscountType(e.target.value)}>
                    <option value="percent">%</option>
                    <option value="inr">Rs.</option>
                  </select>
                  <input className="form-control" type="number" min="0" value={discount} onChange={e=>setDiscount(e.target.value)} placeholder="0" />
                </div>
              </div>
              <div>
                <label className="form-label">Tax (%)</label>
                <input className="form-control" type="number" min="0" value={tax} onChange={e=>setTax(e.target.value)} placeholder="Optional" />
              </div>
            </div>

            <label style={{ display:'flex', alignItems:'center', gap:8, cursor:'pointer', marginBottom:12, padding:'8px 12px', background:'var(--bg-card2)', borderRadius:'var(--radius-sm)', border:'1px solid var(--border)' }}>
              <input type="checkbox" checked={showGstin} onChange={e=>setShowGstin(e.target.checked)} style={{ width:18, height:18, cursor:'pointer' }} />
              <span style={{ fontSize:'0.75rem', fontWeight:600, color:'var(--text-secondary)' }}>Show GSTIN on this bill</span>
            </label>

            <div className="totals-row"><span>Subtotal</span><span>{fmt(subtotal)}</span></div>
            {svcTotal>0   && <div className="totals-row" style={{ color:'var(--gold)' }}><span>Service Charges</span><span>+ {fmt(svcTotal)}</span></div>}
            {discAmt>0    && <div className="totals-row" style={{ color:'var(--danger)' }}><span>Discount{discountType==='percent'?` (${discount}%)`:''}</span><span>− {fmt(discAmt)}</span></div>}
            {taxAmt>0     && <div className="totals-row" style={{ color:'var(--info)' }}><span>Tax ({tax}%)</span><span>+ {fmt(taxAmt)}</span></div>}
            {roundOffAmt>0 && <div className="totals-row" style={{ color:'var(--gold)' }}><span>Round Off</span><span>+ {fmt(roundOffAmt)}</span></div>}
            {roundOffAmt<0 && <div className="totals-row" style={{ color:'var(--danger)' }}><span>Round Off</span><span>− {fmt(Math.abs(roundOffAmt))}</span></div>}
            <div className="totals-grand"><span>Grand Total</span><span>{fmt(grandTotal)}</span></div>

            <div className="form-group" style={{ marginTop:12, marginBottom:8 }}>
              <label className="form-label" style={{ fontWeight:700, color:'var(--gold)', fontSize:'0.75rem', textTransform:'uppercase', letterSpacing:'0.05em' }}>
                Round Off (±)
              </label>
              <input className="form-control" type="number" value={roundOff} onChange={e=>setRoundOff(e.target.value)} placeholder="Enter round-off amount" style={{ textAlign:'center', fontWeight:700, fontSize:'1rem' }} />
            </div>

            <button className="btn btn-gold" style={{ width:'100%', justifyContent:'center', padding:'12px', marginTop:8, display: 'flex', alignItems: 'center', gap: '8px' }}
              onClick={()=>cart.length>0&&setShowPayment(true)}>
              Generate {customer.isQuotation ? 'Quote' : 'Bill'} <ReceiptText size={20} />
            </button>
          </div>
        </div>
      </div>

      {variantProduct && (
        <VariantDialog product={variantProduct} onSelect={handleVariantSelect} onClose={()=>setVariantProduct(null)} />
      )}
      {showService && <ServiceChargeDialog onAdd={c=>setServiceCharges(p=>[...p,c])} onClose={()=>setShowService(false)} />}

      {showPayment && (
        <Modal title="Select Payment Method" onClose={()=>setShowPayment(false)} size="sm">
          <div className="modal-body">
            <div className="flex gap-3" style={{ marginBottom:20 }}>
              {['Cash','UPI','Card'].map(m=>(
                <button key={m} className={`btn ${payMethod===m?'btn-gold':'btn-outline'}`}
                  style={{ flex:1, justifyContent:'center', display: 'flex', alignItems: 'center', gap: '6px' }} onClick={()=>setPayMethod(m)}>
                  {m==='Cash' ? <Banknote size={16} /> : m==='UPI' ? <Smartphone size={16} /> : <CreditCard size={16} />} {m}
                </button>
              ))}
            </div>
            <div style={{ textAlign:'center', padding:'12px 0' }}>
              <div style={{ fontSize:'0.8rem', color:'var(--text-muted)', marginBottom:4 }}>Grand Total</div>
              <div style={{ fontFamily:'Cinzel,serif', fontSize:'2rem', fontWeight:700, color:'var(--gold)' }}>{fmt(grandTotal)}</div>
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-outline" onClick={()=>setShowPayment(false)}>Cancel</button>
            <button className="btn btn-gold" onClick={confirmBill}>Confirm & Save {customer.isQuotation ? 'Quote' : 'Bill'}</button>
          </div>
        </Modal>
      )}

      {showSuccess && (
        <Modal title={`${showSuccess.isQuotation ? 'Quote' : 'Bill'} Generated Successfully`} onClose={onNewBill} size="sm">
          <div className="modal-body" style={{ textAlign:'center', padding:'20px 0' }}>
            <div style={{ color:'var(--success)', marginBottom:16 }}><CheckCircle size={64} style={{ margin:'0 auto' }} /></div>
            <div style={{ fontSize:'1.2rem', fontWeight:700, color:'var(--gold)', marginBottom:4 }}>{showSuccess.invoiceNo}</div>
            <div style={{ fontSize:'0.9rem', color:'var(--text-secondary)', marginBottom:20 }}>{showSuccess.isQuotation ? 'Quote' : 'Bill'} amount: <strong>{fmt(showSuccess.grandTotal)}</strong></div>
            
            <div className="flex flex-col gap-3">
              <button className="btn btn-gold w-full" style={{ justifyContent:'center' }} onClick={handlePrint}>
                <Printer size={18} style={{ marginRight:8 }} /> Print {showSuccess.isQuotation ? 'Quote' : 'Physical Bill'}
              </button>
              
              <button 
                className="btn w-full" 
                style={{ 
                  justifyContent:'center', 
                  background: showSuccess.customerPhone ? '#25D366' : 'var(--border)', 
                  color: showSuccess.customerPhone ? 'white' : 'var(--text-muted)', 
                  border:'none',
                  opacity: showSuccess.customerPhone ? 1 : 0.6,
                  cursor: showSuccess.customerPhone ? 'pointer' : 'not-allowed'
                }} 
                onClick={() => showSuccess.customerPhone && handleWhatsApp()}
                disabled={!showSuccess.customerPhone}
              >
                <Share2 size={18} style={{ marginRight:8 }} /> 
                {showSuccess.customerPhone ? 'Share to WhatsApp' : 'No Phone Number'}
              </button>

              <button className="btn btn-outline w-full" style={{ justifyContent:'center' }} onClick={onNewBill}>
                <PlusCircle size={18} style={{ marginRight:8 }} /> Start New {showSuccess.isQuotation ? 'Quote' : 'Bill'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function POS() {
  const [step,     setStep]     = useState('biller');
  const [biller,   setBiller]   = useState('');
  const [customer, setCustomer] = useState({ name:'', phone:'', address:'' });
  const reset = () => { setStep('biller'); setBiller(''); setCustomer({ name:'', phone:'', address:'' }); };
  if (step==='biller')   return <BillerStep   onNext={b=>{ setBiller(b); setStep('customer'); }} />;
  if (step==='customer') return <CustomerStep onNext={c=>{ setCustomer(c); setStep('pos'); }} onBack={()=>setStep('biller')} />;
  return <POSMain biller={biller} customer={customer} onNewBill={reset} />;
}
