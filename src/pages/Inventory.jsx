import { useState, useRef, useEffect } from 'react';
import { useStore } from '../store/useStore';
import Modal from '../components/Modal';
import { fmt, cropImageToSquare } from '../utils/helpers';
import { generateCatalogPDF } from '../utils/catalogPdf';
import { Package, Search, AlertTriangle, FileText, Shuffle, TrendingUp, CheckCircle, Trash2, Edit2, Download, Banknote, Monitor, Calendar, Settings2, Percent, Image as ImageIcon } from 'lucide-react';
import { generateInventoryZip } from '../utils/inventoryZip';
import * as XLSX from 'xlsx';

// ── CSV / Import helpers ──
const CSV_HEADERS = [
  'Category','Category 2','Category 3','Product Name','Quantity','Weight','Dimension',
  'Unit Price','Purchase Price','Sales Price','Vendor Name','PURCHASE DATE'
];

// Map various header names to system field names (case-insensitive)
const COLUMN_ALIASES = {
  'product name': 'name', 'name': 'name', 'product': 'name', 'item': 'name',
  'sku code': 'sku', 'sku': 'sku', 'code': 'sku',
  'quantity': 'qty', 'qty': 'qty', 'stock': 'qty',
  'category': 'category1', 'category1': 'category1', 'category 1': 'category1', 'cat1': 'category1',
  'category2': 'category2', 'category 2': 'category2', 'cat2': 'category2',
  'category3': 'category3', 'category 3': 'category3', 'cat3': 'category3',
  'low stock threshold': 'lowStockThreshold', 'threshold': 'lowStockThreshold',
  'unit price': 'unitPrice',
  'sale price': 'salePrice', 'sales price': 'salePrice', 'selling price': 'salePrice', 'price': 'salePrice',
  'cost price': 'costPrice', 'purchase price': 'costPrice', 'cost': 'costPrice',
  'profit margin': 'profitMargin', 'margin': 'profitMargin', 'profit margin %': 'profitMargin',
  'weight': 'weight',
  'dimension': 'dimensions', 'dimensions': 'dimensions', 'size': 'dimensions',
  'description': 'description', 'desc': 'description',
  'vendor name': 'vendor', 'vendor': 'vendor', 'supplier': 'vendor', 'supplier name': 'vendor',
  'purchase date': 'restockDate', 'restock date': 'restockDate', 'date': 'restockDate',
};

function toCSVRow(vals) {
  return vals.map(v => { const s=String(v??''); return (s.includes(',')||s.includes('"')||s.includes('\n'))?`"${s.replace(/"/g,'""')}"`:s; }).join(',');
}

function parseCSVLine(line) {
  const cols=[]; let cur='',inQ=false;
  for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){inQ=!inQ;}else if(c===','&&!inQ){cols.push(cur.trim());cur='';}else cur+=c;}
  cols.push(cur.trim());
  return cols;
}

function downloadCSV(filename, rows) {
  const blob=new Blob([rows.join('\n')],{type:'text/csv'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
}

// Build a column index map from a header row
function buildColumnMap(headers) {
  const map = {};
  headers.forEach((h, i) => {
    const key = String(h).trim().toLowerCase();
    const field = COLUMN_ALIASES[key];
    if (field) map[field] = i;
  });
  return map;
}

// Detect if a header row looks like known column names
function hasKnownHeaders(headers) {
  const known = headers.some(h => COLUMN_ALIASES[String(h).trim().toLowerCase()]);
  return known && headers.length >= 3;
}

// Convert Excel serial date number to YYYY-MM-DD
function excelDateToStr(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'number' && v > 1000 && v < 200000) {
    const d = new Date(Date.UTC(1899, 11, 30 + Math.floor(v)));
    return d.toISOString().split('T')[0];
  }
  return String(v).trim();
}

// Convert a row of values to a preview object using a column map
function rowToPreview(cols, colMap, rowNum) {
  const str = (v) => v !== undefined && v !== null ? String(v) : '';
  const num = (field) => { const i = colMap[field]; return i !== undefined ? parseFloat(cols[i])||0 : 0; };
  const txt = (field) => { const i = colMap[field]; return i !== undefined ? str(cols[i]).trim() : ''; };

  let sp = num('salePrice');
  let cp = num('costPrice');
  let qty = parseInt(colMap.qty !== undefined ? cols[colMap.qty] : 0) || 0;

  // Normalize: if qty > 1, divide costs by qty (keep original qty)
  if (qty > 1) {
    sp = sp / qty;
    cp = cp / qty;
  }

  // Auto-generate SKU if missing
  let sku = txt('sku');
  if (!sku) {
    sku = 'IMP-' + Date.now().toString().slice(-4) + '-' + String(rowNum).padStart(3, '0');
  }

  return {
    _row: rowNum,
    name: txt('name'),
    sku,
    qty,
    category1: txt('category1'),
    category2: txt('category2'),
    category3: txt('category3'),
    lowStockThreshold: parseInt(colMap.lowStockThreshold !== undefined ? cols[colMap.lowStockThreshold] : 5) || 5,
    unitPrice: num('unitPrice'),
    salePrice: sp,
    costPrice: cp,
    profitMargin: sp > 0 && cp > 0 ? ((sp - cp) / sp * 100).toFixed(1) : '',
    weight: txt('weight'),
    dimensions: txt('dimensions'),
    description: txt('description'),
    vendor: txt('vendor'),
    restockDate: (() => { const i = colMap.restockDate; return i !== undefined ? excelDateToStr(cols[i]) : ''; })(),
  };
}

// Convert raw rows to preview using column map (fallback to fixed order if no known headers)
function rowsToPreview(rows, headers) {
  let colMap;
  if (headers && hasKnownHeaders(headers)) {
    colMap = buildColumnMap(headers);
  } else {
    // Fallback: fixed column order (old format)
    colMap = { name:0, sku:1, qty:2, category1:3, category2:4, lowStockThreshold:5, salePrice:6, costPrice:7, profitMargin:8, weight:9, dimensions:10, description:11 };
  }
  return rows.map((cols, i) => rowToPreview(cols, colMap, i + 2));
}

export default function Inventory() {
  const products          = useStore((s) => s.products);
  const suppliers         = useStore((s) => s.suppliers);
  const categories1       = useStore((s) => s.categories1);
  const bulkUpdatePrices  = useStore((s) => s.bulkUpdatePrices);
  const categories2     = useStore((s) => s.categories2);
  const addCategory1    = useStore((s) => s.addCategory1);
  const addCategory2    = useStore((s) => s.addCategory2);
  const deleteCategory1 = useStore((s) => s.deleteCategory1);
  const deleteCategory2 = useStore((s) => s.deleteCategory2);
  const addProduct      = useStore((s) => s.addProduct);
  const updateProduct   = useStore((s) => s.updateProduct);
  const restockProduct  = useStore((s) => s.restockProduct);
  const settings        = useStore((s) => s.settings);
  const activeAction      = useStore((s) => s.activeAction);
  const clearActiveAction = useStore((s) => s.clearActiveAction);
  const showcaseMode      = useStore((s) => s.showcaseMode);
  const toggleShowcase    = useStore((s) => s.toggleShowcase);

  const [showBulkUpdate, setShowBulkUpdate] = useState(false);
  const [search,      setSearch]      = useState('');
  const [filterCat1,  setFilterCat1]  = useState('');
  const [showAdd,     setShowAdd]     = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [restockItem, setRestockItem] = useState(null);
  const [showCat1,    setShowCat1]    = useState(false);
  const [showCat2,    setShowCat2]    = useState(false);
  const [newCat,      setNewCat]      = useState('');
  const [showImport,  setShowImport]  = useState(false);
  const [importData,  setImportData]  = useState([]);
  const [importError, setImportError] = useState('');
  const [importing,   setImporting]   = useState(false);
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [catalogTitle, setCatalogTitle] = useState('');
  const [minPrice,     setMinPrice]    = useState('');
  const [maxPrice,     setMaxPrice]    = useState('');
  const [initialQty,   setInitialQty]  = useState('');
  const [isZipping, setIsZipping] = useState(false);
  const fileRef = useRef();

  // Smart Restock/Edit Link
  useEffect(() => {
    if (activeAction?.type === 'RESTOCK' && products.length > 0) {
      const p = products.find(prod => String(prod.id) === String(activeAction.payload.productId));
      if (p) {
        setRestockItem(p);
        setInitialQty(activeAction.payload.qty);
        clearActiveAction();
      }
    }
    if (activeAction?.type === 'EDIT_PRODUCT' && products.length > 0) {
      const p = products.find(prod => String(prod.id) === String(activeAction.payload.id));
      if (p) {
        setEditProduct(p);
        clearActiveAction();
      }
    }
  }, [activeAction, products, clearActiveAction]);

  const filtered = products.filter((p) => {
    const q = search.toLowerCase();
    const price = p.salePrice || 0;
    const min = parseFloat(minPrice) || 0;
    const max = parseFloat(maxPrice) || Infinity;

    return (!q || p.name?.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q) || 
           p.category1?.toLowerCase().includes(q) || p.category2?.toLowerCase().includes(q)) &&
           (!filterCat1 || p.category1 === filterCat1) &&
           (price >= min && price <= max);
  });


  const exportStock = () => {
    const rows = [
      toCSVRow(CSV_HEADERS),
      ...products.map(p => {
        const vendor = suppliers.find(s => String(s.id) === String(p.lastSupplierId))?.name || '';
        return toCSVRow([
          p.category1||'', p.category2||'', p.category3||'', p.name, p.qty,
          p.weight||'', p.dimensions||'', p.unitPrice||0, p.costPrice||0, p.salePrice||0,
          vendor, p.restockDate||'',
        ]);
      }),
    ];
    downloadCSV(`shree-handicrafts-stock-${new Date().toISOString().split('T')[0]}.csv`, rows);
  };

  const handleFileChange = (e) => {
    setImportError(''); setImportData([]);
    const file = e.target.files[0];
    if (!file) return;
    const fileName = file.name.toLowerCase();

    const processRows = (rawRows, headers) => {
      try {
        if (!rawRows.length) { setImportError('No data rows found in file.'); return; }
        const preview = rowsToPreview(rawRows, headers);
        const missing = preview.filter(r => !r.name);
        if (missing.length) { setImportError(`Row(s) ${missing.map(r=>r._row).join(', ')}: Product Name is required`); return; }
        setImportData(preview); setShowImport(true);
      } catch(err) { setImportError('Error parsing file: '+err.message); }
    };

    if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
      // ── Excel file: read as binary, use SheetJS ──
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = new Uint8Array(ev.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheet = workbook.Sheets[workbook.SheetNames[0]];
          const json = XLSX.utils.sheet_to_json(sheet, { header: 1 });
          // Header-aware: first non-empty row is the header
          const headerRow = json.find(r => r.some(c => c !== undefined && c !== null && String(c).trim() !== ''));
          if (!headerRow) { setImportError('File appears empty.'); return; }
          const headerIdx = json.indexOf(headerRow);
          const headers = headerRow.map(c => String(c).trim());
          const rows = json.slice(headerIdx + 1).filter(r => r[0] !== undefined && r[0] !== null && String(r[0]).trim() !== '');
          processRows(rows, headers);
        } catch(err) { setImportError('Error parsing Excel file: '+err.message); }
      };
      reader.readAsArrayBuffer(file);
    } else {
      // ── CSV file: read as text ──
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const lines = ev.target.result.trim().split('\n').filter(Boolean);
          if (lines.length < 2) { setImportError('File has no data rows.'); return; }
          const headers = parseCSVLine(lines[0]);
          const rows = lines.slice(1).map(parseCSVLine).filter(c => c[0] && String(c[0]).trim());
          processRows(rows, hasKnownHeaders(headers) ? headers : null);
        } catch(err) { setImportError('Error parsing CSV: '+err.message); }
      };
      reader.readAsText(file);
    }
    e.target.value='';
  };

  const confirmImport = async () => {
    setImporting(true);
    try {
      // 0. Build vendor name → supplier ID map
      const vendorMap = {};
      suppliers.forEach(s => { vendorMap[s.name.toLowerCase()] = s.id; });

      // 1. Group imported data by SKU (summing up quantities in the CSV itself)
      const clubbed = {};
      for (const row of importData) {
        // Resolve vendor name to supplier ID
        let supplierId = null;
        if (row.vendor) {
          const key = row.vendor.toLowerCase().trim();
          if (vendorMap[key]) {
            supplierId = vendorMap[key];
          } else {
            // Create new supplier on the fly
            try {
              const newSupplier = await useStore.getState().addSupplier({ name: row.vendor.trim() });
              supplierId = newSupplier.id;
              vendorMap[key] = supplierId;
            } catch {}
          }
        }

        const enriched = { ...row, lastSupplierId: supplierId, restockDate: row.restockDate || new Date().toISOString().split('T')[0] };

        if (!clubbed[row.sku]) {
          clubbed[row.sku] = enriched;
        } else {
          clubbed[row.sku].qty += row.qty;
        }
      }

      // 2. Iterate through clubbed data
      for (const sku in clubbed) {
        const item = clubbed[sku];
        const existing = products.find(p => p.sku === sku);
        if (existing) {
          await updateProduct(existing.id, { 
            qty: existing.qty + item.qty,
            note: 'Stock clubbed via Import'
          });
        } else {
          const { _row, vendor, ...p } = item;
          await addProduct(p);
        }
      }
      setShowImport(false); setImportData([]);
    } catch(err) { setImportError('Import error: '+err.message); }
    finally { setImporting(false); }
  };

  const handleAddCat = async (type) => {
    if (!newCat.trim()) return;
    type===1 ? await addCategory1(newCat.trim()) : await addCategory2(newCat.trim());
    setNewCat(''); type===1 ? setShowCat1(false) : setShowCat2(false);
  };

  const handleDeleteCat = async (name, type) => {
    if (!window.confirm(`Delete category "${name}"?`)) return;
    type===1 ? await deleteCategory1(name) : await deleteCategory2(name);
  };

  return (
    <div>
      {/* Row 1: Title & Secondary Actions */}
      <div className="flex justify-between items-center" style={{ marginBottom: 16 }}>
         <div className="page-title" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Package size={26} color="var(--gold)" /> Product Inventory
         </div>
         
         {!showcaseMode && (
           <div className="flex gap-1">
             <button className="btn btn-outline btn-sm" onClick={()=>setShowCat1(true)} title="Manage Categories 1">C1</button>
             <button className="btn btn-outline btn-sm" onClick={()=>setShowCat2(true)} title="Manage Categories 2">C2</button>
             <button className="btn btn-outline btn-sm" onClick={()=>fileRef.current?.click()} title="Import from CSV"><Download size={14} /></button>
             <button className="btn btn-outline btn-sm" onClick={exportStock} title="Export to CSV"><Download size={14} style={{transform:'rotate(180deg)'}} /></button>
           </div>
         )}
      </div>

      {/* Row 2: Search & Filters */}
      <div className="flex gap-3 items-center" style={{ marginBottom: 20, flexWrap: 'wrap' }}>
        <div className="search-wrap" style={{ flex: 1, minWidth: 300 }}>
          <Search className="search-icon" size={18} />
          <input 
            className="form-control" 
            placeholder="Search by name, SKU, or category..." 
            value={search} 
            onChange={e=>setSearch(e.target.value)} 
            style={{ height: 44, fontSize: '0.95rem' }}
          />
        </div>

        <select 
          className="form-control" 
          style={{ width: 180, height: 44 }} 
          value={filterCat1} 
          onChange={e=>setFilterCat1(e.target.value)}
        >
          <option value="">All Categories</option>
          {categories1.map(c=><option key={c}>{c}</option>)}
        </select>

        <div className="flex items-center gap-2" style={{ background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '0 12px', height: 44 }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>PRICE: ₹</span>
          <input className="form-control" style={{ width: 70, border: 'none', padding: '4px', background: 'transparent', textAlign: 'center' }} placeholder="Min" type="number" value={minPrice} onChange={e => setMinPrice(e.target.value)} />
          <span style={{ color: 'var(--border)' }}>—</span>
          <input className="form-control" style={{ width: 70, border: 'none', padding: '4px', background: 'transparent', textAlign: 'center' }} placeholder="Max" type="number" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} />
        </div>
      </div>

      {/* Row 3: Primary Action Toolbar */}
      <div className="flex justify-between items-center" style={{ marginBottom: 28, padding: '12px 16px', background: 'var(--bg-card2)', borderRadius: 12, border: '1px solid var(--border)', boxShadow: 'inset 0 0 20px rgba(0,0,0,0.2)' }}>
         <div className="flex gap-2">
            <button className={`btn ${showcaseMode ? 'btn-gold' : 'btn-outline'}`} onClick={toggleShowcase} style={{ minWidth: 160 }}>
              <Monitor size={18} /> {showcaseMode ? 'Exit Showcase' : 'Showcase Mode'}
            </button>
            {showcaseMode && (
              <button className="btn btn-gold" onClick={() => setShowCatalogModal(true)}>
                <FileText size={18} /> Generate Catalogue
              </button>
            )}
         </div>

         {!showcaseMode && (
           <div className="flex gap-2">
              <button className="btn btn-outline" onClick={async () => {
                setIsZipping(true);
                try { await generateInventoryZip(filtered, settings); }
                finally { setIsZipping(false); }
              }} disabled={isZipping}>
                {isZipping ? <Shuffle className="animate-spin" size={18} /> : <ImageIcon size={18} />}
                {isZipping ? 'Processing...' : 'Export Images ZIP'}
              </button>
              
              <button className="btn btn-outline" onClick={() => setShowBulkUpdate(true)}>
                <Settings2 size={18} /> Bulk Update
              </button>
              <button className="btn btn-gold" style={{ padding: '0 24px', fontWeight: 700 }} onClick={()=>setShowAdd(true)}>
                 + Add New Product
               </button>
            </div>
          )}
       </div>

       <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/plain" style={{display:'none'}} onChange={handleFileChange} />

       {importError && (
         <div className="alert alert-danger" style={{ marginBottom: 16, display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} /> 
            <div style={{ whiteSpace: 'pre-line' }}>{importError}</div>
         </div>
       )}

       {filtered.length===0 ? (
         <div className="empty-state">
            <div className="empty-state-icon"><Package size={48} /></div>
            <div className="empty-state-text">No products found.</div>
         </div>
       ) : (
        <div className="product-grid">
          {filtered.map(p=>(
            <div key={p.id} 
              className={`product-card ${showcaseMode ? 'showcase-card' : ''}`} 
              onClick={() => !showcaseMode && setEditProduct(p)}
              style={showcaseMode ? { cursor: 'default' } : {}}
            >
              <div className={`product-card-img ${showcaseMode ? 'showcase-img' : ''}`}>
                {p.image ? <img src={p.image} alt={p.name}/> : <Package size={40} />}
                {!showcaseMode && p.variants?.length>0 && (
                  <div style={{position:'absolute',top:6,right:6,background:'var(--gold)',color:'#1A1408',fontSize:'0.6rem',fontWeight:700,padding:'2px 6px',borderRadius:10}}>
                    {p.variants.length} var
                  </div>
                )}
              </div>
              <div className="product-card-body">
                <div className="product-card-name" title={p.name} style={showcaseMode ? { fontSize: '1.2rem', textAlign: 'center' } : {}}>{p.name}</div>
                {!showcaseMode && <div className="product-card-sku">{p.sku}</div>}

                {p.category1 && !showcaseMode && (
                  <div style={{ marginBottom: 12, textAlign: showcaseMode ? 'center' : 'left' }}>
                    <span className="badge badge-gold" style={{ fontSize: '0.65rem', padding: '2px 8px' }}>{p.category1}</span>
                    {p.category2 && <span className="badge badge-gold" style={{ fontSize: '0.65rem', padding: '2px 8px', marginLeft: 4 }}>{p.category2}</span>}
                  </div>
                )}

                {p.restockDate && !showcaseMode && (
                  <div style={{ fontSize: '0.72rem', color: 'var(--gold)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Calendar size={14} /> Date: {new Date(p.restockDate).toLocaleDateString('en-IN', { day:'2-digit', month:'short' })}
                  </div>
                )}

                <div className="flex justify-between items-start" style={{ marginTop: 'auto', justifyContent: showcaseMode ? 'center' : 'space-between' }}>
                  {!showcaseMode && <div className="product-card-price">{fmt(p.salePrice)}</div>}
                  
                  {!showcaseMode && (
                    <div className="flex flex-col items-end">
                      {(!p.variants || p.variants.length === 0) ? (
                        <div className={p.qty <= (p.lowStockThreshold || 5) ? 'text-danger' : 'text-primary'} style={{ fontWeight: 700, fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          {p.qty <= (p.lowStockThreshold || 5) && <AlertTriangle size={14} />} {p.qty} left
                        </div>
                      ) : (
                        <div className="flex flex-col items-end gap-1">
                          {p.variants.some(v => v.qty <= (v.lowStockThreshold || 5)) && (
                            <div className="text-danger flex items-center gap-1" style={{ fontSize: '0.65rem', fontWeight: 800, textTransform: 'uppercase' }}>
                              <AlertTriangle size={10} /> Low Stock
                            </div>
                          )}
                          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                            Total: {p.qty}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                
                {!showcaseMode && (
                  <div className="product-card-actions">
                    <button className="btn btn-gold btn-sm" style={{ flex: 1, justifyContent: 'center' }} 
                      onClick={(e) => { e.stopPropagation(); setRestockItem(p); }}>
                      Restock
                    </button>
                    <button className="btn btn-outline btn-sm" 
                      onClick={(e) => { e.stopPropagation(); setEditProduct(p); }}>
                      <Edit2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showAdd     && <ProductForm onClose={()=>setShowAdd(false)} />}
      {editProduct && <ProductForm product={editProduct} onClose={()=>setEditProduct(null)} />}
      {restockItem && (
        <RestockModal 
          product={restockItem} 
          suppliers={suppliers}
          initialQty={initialQty}
          onClose={() => { setRestockItem(null); setInitialQty(''); }} 
          onRestock={restockProduct}
        />
      )}

      {showBulkUpdate && (
        <BulkUpdateModal 
          onClose={() => setShowBulkUpdate(false)} 
          categories1={categories1}
          suppliers={suppliers}
          products={products}
          bulkUpdatePrices={bulkUpdatePrices}
        />
      )}

      {/* Category 1 */}
      {showCat1 && (
        <Modal title="Manage Category 1" onClose={()=>{setShowCat1(false);setNewCat('');}} size="sm">
          <div className="modal-body">
            <div className="section-title" style={{marginBottom:8}}>Existing</div>
            <div style={{display:'flex',flexWrap:'wrap',gap:8,marginBottom:16}}>
              {categories1.map(c=>(
                <div key={c} style={{display:'flex',alignItems:'center',gap:4}}>
                  <span className="badge badge-gold">{c}</span>
                  <button className="btn-icon" style={{padding:'2px 6px',fontSize:'0.65rem',color:'var(--danger)',borderColor:'rgba(224,82,82,0.3)'}}
                    onClick={()=>handleDeleteCat(c,1)}><Trash2 size={12} /></button>
                </div>
              ))}
            </div>
            <div className="form-group">
              <label className="form-label">New Category Name</label>
              <input className="form-control" value={newCat} onChange={e=>setNewCat(e.target.value)} placeholder="e.g. Lamps" />
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-outline" onClick={()=>{setShowCat1(false);setNewCat('');}}>Close</button>
            <button className="btn btn-gold" onClick={()=>handleAddCat(1)}>Add</button>
          </div>
        </Modal>
      )}

      {/* Category 2 */}
      {showCat2 && (
        <Modal title="Manage Category 2" onClose={()=>{setShowCat2(false);setNewCat('');}} size="sm">
          <div className="modal-body">
            <div className="section-title" style={{marginBottom:8}}>Existing</div>
            <div style={{display:'flex',flexWrap:'wrap',gap:8,marginBottom:16}}>
              {categories2.map(c=>(
                <div key={c} style={{display:'flex',alignItems:'center',gap:4}}>
                  <span className="badge badge-gold">{c}</span>
                  <button className="btn-icon" style={{padding:'2px 6px',fontSize:'0.65rem',color:'var(--danger)',borderColor:'rgba(224,82,82,0.3)'}}
                    onClick={()=>handleDeleteCat(c,2)}><Trash2 size={12} /></button>
                </div>
              ))}
            </div>
            <div className="form-group">
              <label className="form-label">New Category Name</label>
              <input className="form-control" value={newCat} onChange={e=>setNewCat(e.target.value)} placeholder="e.g. Premium" />
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-outline" onClick={()=>{setShowCat2(false);setNewCat('');}}>Close</button>
            <button className="btn btn-gold" onClick={()=>handleAddCat(2)}>Add</button>
          </div>
        </Modal>
      )}

      {/* Import Preview */}
      {showImport && (() => {
        // Group preview rows by SKU
        const grouped = {};
        importData.forEach(row => {
          if (!grouped[row.sku]) {
            grouped[row.sku] = { ...row };
          } else {
            grouped[row.sku].qty += row.qty;
          }
        });
        const groupedArr = Object.values(grouped);
        return (
        <Modal title={`Import Preview — ${groupedArr.length} product(s) from ${importData.length} row(s)`} onClose={()=>{setShowImport(false);setImportData([]);}} size="lg">
          <div className="modal-body" style={{padding:'16px 24px'}}>
            <div className="alert alert-warn" style={{marginBottom:12, display:'flex', alignItems:'center', gap:'8px'}}>
               <AlertTriangle size={16} /> Rows with the same SKU are grouped together. Review before importing.
            </div>
            <div className="table-wrap" style={{maxHeight:400,overflowY:'auto', width:'100%'}}>
              <table style={{minWidth:900}}>
                <thead><tr>
                  <th>#</th><th>Name</th><th>SKU</th><th>Qty</th>
                  <th>Cat 1</th><th>Cat 2</th><th>Cat 3</th>
                  <th>Unit Price</th><th>Sale</th><th>Cost</th><th>Margin</th>
                  <th>Wt.</th><th>Dim.</th><th>Vendor</th><th>Date</th>
                </tr></thead>
                <tbody>
                  {groupedArr.map((row,i)=>(
                    <tr key={i}>
                      <td style={{color:'var(--text-muted)'}}>{i+1}</td>
                      <td style={{fontWeight:700}}>{row.name}</td>
                      <td><span className="badge badge-gold">{row.sku}</span></td>
                      <td>{row.qty}</td>
                      <td>{row.category1||'—'}</td>
                      <td>{row.category2||'—'}</td>
                      <td>{row.category3||'—'}</td>
                      <td>{fmt(row.unitPrice)}</td>
                      <td>{fmt(row.salePrice)}</td>
                      <td>{fmt(row.costPrice)}</td>
                      <td style={{color:'var(--success)'}}>{row.profitMargin?row.profitMargin+'%':'—'}</td>
                      <td style={{fontSize:'0.72rem'}}>{row.weight||'—'}</td>
                      <td style={{fontSize:'0.72rem'}}>{row.dimensions||'—'}</td>
                      <td style={{fontSize:'0.72rem'}}>{row.vendor||'—'}</td>
                      <td style={{fontSize:'0.72rem'}}>{row.restockDate||'—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-outline" onClick={()=>{setShowImport(false);setImportData([]);}}>Cancel</button>
            <button className="btn btn-gold" onClick={confirmImport} disabled={importing}>{importing?'Importing...':`Import ${groupedArr.length} Products`}</button>
          </div>
        </Modal>
        );
      })()}

      {showCatalogModal && (
        <Modal title="Generate PDF Catalogue" onClose={() => { setShowCatalogModal(false); setCatalogTitle(''); }} size="sm">
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Catalogue Title (Header & Filename) *</label>
              <input 
                className="form-control" 
                value={catalogTitle} 
                onChange={e => setCatalogTitle(e.target.value)} 
                placeholder="e.g. Summer Collection 2024"
                autoFocus
              />
              <div style={{ marginTop: 8, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                This name will appear as the main header inside the PDF and will also be the filename.
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-outline" onClick={() => { setShowCatalogModal(false); setCatalogTitle(''); }}>Cancel</button>
            <button 
              className="btn btn-gold" 
              disabled={!catalogTitle.trim()} 
              onClick={() => {
                generateCatalogPDF(filtered, settings, catalogTitle.trim());
                setShowCatalogModal(false);
                setCatalogTitle('');
              }}
            >
              Download PDF
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════
//  PRODUCT FORM MODAL
// ══════════════════════════════════════════════════════════
function ProductForm({ product, onClose }) {
  const addProduct    = useStore((s) => s.addProduct);
  const updateProduct = useStore((s) => s.updateProduct);
  const categories1   = useStore((s) => s.categories1);
  const categories2   = useStore((s) => s.categories2);
  const suppliers     = useStore((s) => s.suppliers);
  const [saving, setSaving] = useState(false);
  const [tab, setTab]       = useState('details'); // 'details' | 'variants' | 'history'

  const [form, setForm] = useState({
    name:              product?.name              || '',
    sku:               product?.sku               || '',
    category1:         product?.category1         || '',
    category2:         product?.category2         || '',
    category3:         product?.category3         || '',
    unitPrice:         product?.unitPrice         || '',
    qty:               product?.qty               || 0,
    addQty:            0,
    weight:            product?.weight            || '',
    dimensions:        product?.dimensions        || '',
    salePrice:         product?.salePrice         || '',
    costPrice:         product?.costPrice         || '',
    profitMargin:      product?.profitMargin      || '',
    description:       product?.description       || '',
    lowStockThreshold: product?.lowStockThreshold || 5,
    lastSupplierId:    product?.lastSupplierId    || '',
    image:             product?.image             || null,
    restockDate:       product?.restockDate       || '',
    variants:          product?.variants          || [],
  });

  const setField = (key, value) => {
    setForm(prev => {
      const next = { ...prev, [key]: value };
      if (key==='salePrice'||key==='costPrice') {
        const sp=parseFloat(key==='salePrice'?value:next.salePrice)||0;
        const cp=parseFloat(key==='costPrice'?value:next.costPrice)||0;
        next.profitMargin = sp>0&&cp>0 ? ((sp-cp)/sp*100).toFixed(1) : '';
      }
      return next;
    });
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    const dataUrl = await cropImageToSquare(file);
    setField('image', dataUrl);
  };

  // ── Variant helpers ──
  const addVariant = () => {
    setForm(f => {
      // First variant? Promote the Details tab data into it
      if (f.variants.length === 0) {
        return {
          ...f,
          variants: [{
            id: Date.now(),
            label: 'Default',
            costPrice: f.costPrice,
            salePrice: f.salePrice,
            profitMargin: f.profitMargin,
            weight: f.weight,
            dimensions: f.dimensions,
            qty: Number(f.qty) || 0,
            lowStockThreshold: f.lowStockThreshold || 5,
          }]
        };
      }
      return {
        ...f,
        variants: [...f.variants, { id: Date.now(), label:'', costPrice:'', salePrice:'', profitMargin:'', weight:'', dimensions:'', qty: 0, lowStockThreshold: 5 }]
      };
    });
  };

  const updateVariant = (id, key, value) => {
    setForm(f => ({
      ...f,
      variants: f.variants.map(v => {
        if (String(v.id) !== String(id)) return v;
        const next = { ...v, [key]: value };
        if (key==='salePrice' || key==='costPrice') {
          const sp = parseFloat(next.salePrice)||0;
          const cp = parseFloat(next.costPrice)||0;
          next.profitMargin = sp > 0 ? Math.round((sp - cp) / sp * 100) : 0;
        }
        return next;
      })
    }));
  };

  const removeVariant = (id) => setForm(f => ({ ...f, variants: f.variants.filter(v => v.id !== id) }));

  const handleSave = async () => {
    if (!form.name.trim()) return alert('Product name is required');
    if (!form.sku.trim())  return alert('SKU code is required');
    setSaving(true);
    try {
      // Calculate final total qty (sum of variants if they exist)
      let finalQty = Number(form.qty) + Number(form.addQty || 0);
      if (form.variants.length > 0) {
        finalQty = form.variants.reduce((sum, v) => sum + Number(v.qty || 0), 0);
      }

      if (product) {
        await updateProduct(product.id, {
          ...form,
          qty: finalQty,
          addQty: undefined,
          unitPrice: parseFloat(form.unitPrice) || 0,
        });
      } else {
        await addProduct({ ...form, qty: finalQty, addQty: undefined, unitPrice: parseFloat(form.unitPrice) || 0 });
      }
      onClose();
    } catch(err) { alert('Error saving product: '+err.message); }
    finally { setSaving(false); }
  };

  const stockHistory = product?.stockHistory || [];

  return (
    <Modal title={product ? 'Edit Product' : 'Add New Product'} onClose={onClose} size="lg">
      {/* Tabs */}
      <div className="modal-header" style={{ padding: '0 24px', borderBottom: '1px solid var(--border)' }}>
        <div className="flex gap-4">
          {[['details', <><FileText size={16} /> Details</>], ['variants', <><Shuffle size={16} /> Variants</>], product && ['history', <><TrendingUp size={16} /> Stock History</>]].filter(Boolean).map(([id, label]) => (
            <button key={id} className={`nav-link ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}
              style={{ borderRadius: 0, borderBottom: tab === id ? '2px solid var(--gold)' : '2px solid transparent', padding: '16px 4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>{label}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="modal-body">
        {/* ── DETAILS TAB ── */}
        {tab==='details' && (
          <>
            {form.variants.length > 0 && (
              <div className="alert alert-info" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
                <Shuffle size={16} /> This product is managed via Variants. Base pricing and stock are disabled here.
              </div>
            )}
            <div style={{ display:'grid', gridTemplateColumns:'150px 1fr', gap:24 }}>
              <div>
                <div className="form-label">Product Image</div>
                <label style={{ cursor:'pointer', display:'block' }}>
                  {form.image ? (
                    <img src={form.image} alt="Preview" style={{ width:150, height:150, objectFit:'cover', borderRadius:'var(--radius-sm)', border:'2px solid var(--border)' }} />
                  ) : (
                    <div className="image-upload-area" style={{ height:150, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center' }}>
                      <Package size={40} style={{opacity:0.5}} />
                      <span style={{ fontSize:'0.72rem', color:'var(--text-muted)', marginTop:8 }}>Click to upload</span>
                    </div>
                  )}
                  <input type="file" accept="image/*" style={{ display:'none' }} onChange={handleImageUpload} />
                </label>
                {form.image && (
                  <button className="btn btn-danger btn-sm" style={{ width:'100%', marginTop:8, justifyContent:'center' }} onClick={()=>setField('image',null)}><Trash2 size={14} /></button>
                )}
              </div>
              <div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Product Name *</label>
                    <input className="form-control" value={form.name} onChange={e=>setField('name',e.target.value)} placeholder="e.g. Brass Ganesha Idol" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">SKU Code *</label>
                    <input className="form-control" value={form.sku} onChange={e=>setField('sku',e.target.value)} placeholder="e.g. SH-001" />
                  </div>
                </div>
                <div className="form-row-3">
                  <div className="form-group">
                    <label className="form-label">Category 1</label>
                    <select className="form-control" value={form.category1} onChange={e=>setField('category1',e.target.value)}>
                      <option value="">— Select —</option>
                      {categories1.map(c=><option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Category 2</label>
                    <select className="form-control" value={form.category2} onChange={e=>setField('category2',e.target.value)}>
                      <option value="">— Select —</option>
                      {categories2.map(c=><option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Category 3</label>
                    <input className="form-control" value={form.category3} onChange={e=>setField('category3',e.target.value)} placeholder="e.g. Festival" />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Supplier / Vendor</label>
                  <select className="form-control" value={form.lastSupplierId} onChange={e=>setField('lastSupplierId',e.target.value)}>
                    <option value="">— Select Supplier —</option>
                    {suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ marginTop: 12 }}>
                  <label className="form-label">Date</label>
                  <input className="form-control" type="date" value={form.restockDate} onChange={e=>setField('restockDate',e.target.value)} />
                </div>
              </div>
            </div>
            <hr className="divider" />
            <div className="form-row-3">
              <div className="form-group">
                <label className="form-label">{product?'Current Stock':'Quantity'}</label>
                <input className="form-control" type="number" value={form.qty} onChange={e=>setField('qty',e.target.value)} disabled={!!product || form.variants.length > 0} />
              </div>
              {product && (
                <div className="form-group">
                  <label className="form-label">Add More Stock</label>
                  <input className="form-control" type="number" min="0" value={form.addQty} onChange={e=>setField('addQty',e.target.value)} placeholder="0" />
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Low Stock Threshold</label>
                <input className="form-control" type="number" value={form.lowStockThreshold} onChange={e=>setField('lowStockThreshold',e.target.value)} disabled={form.variants.length > 0} />
              </div>
            </div>
            <div className="form-row-3">
              <div className="form-group">
                <label className="form-label">Unit Price (Rs.)</label>
                <input className="form-control" type="number" value={form.unitPrice} onChange={e=>setField('unitPrice',e.target.value)} placeholder="0.00" />
              </div>
              <div className="form-group">
                <label className="form-label">Sale Price (Rs.)</label>
                <input className="form-control" type="number" value={form.salePrice} onChange={e=>setField('salePrice',e.target.value)} placeholder="0.00" disabled={form.variants.length > 0} />
              </div>
              <div className="form-group">
                <label className="form-label">Cost Price (Rs.)</label>
                <input className="form-control" type="number" value={form.costPrice} onChange={e=>setField('costPrice',e.target.value)} placeholder="0.00" disabled={form.variants.length > 0} />
              </div>
            </div>
            <div className="form-row-3">
              <div className="form-group">
                <label className="form-label">Profit Margin</label>
                <input className="form-control" value={form.profitMargin?form.profitMargin+'%':''} readOnly style={{opacity:0.7}} placeholder="Auto-calculated" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Weight</label>
                <input className="form-control" value={form.weight} onChange={e=>setField('weight',e.target.value)} placeholder="e.g. 500g" />
              </div>
              <div className="form-group">
                <label className="form-label">Dimensions</label>
                <input className="form-control" value={form.dimensions} onChange={e=>setField('dimensions',e.target.value)} placeholder="e.g. 10×8×5 cm" />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-control" rows={3} value={form.description} onChange={e=>setField('description',e.target.value)} placeholder="Product description, material, finish..." />
            </div>
          </>
        )}

        {/* ── VARIANTS TAB ── */}
        {tab==='variants' && (
          <div>
            <div style={{ fontSize:'0.8rem', color:'var(--text-secondary)', marginBottom:16 }}>
              Add size, colour or other variants. <strong style={{color:'var(--gold)'}}>Tip:</strong> Clicking "+ New Variant" the first time will automatically copy your Details tab data into Variant 1.
            </div>
            {form.variants.length===0 && (
              <div className="empty-state" style={{ padding:'32px 0' }}>
                <div className="empty-state-icon"><Shuffle size={48} /></div>
                <div className="empty-state-text">No variants yet. Click "+ New Variant" to add one.</div>
              </div>
            )}
            {form.variants.map((v, idx) => (
              <div key={v.id} style={{ background:'var(--bg-card2)', border:'1px solid var(--border)', borderRadius:'var(--radius-sm)', padding:'14px 16px', marginBottom:12, position:'relative' }}>
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
                  <div style={{ fontWeight:700, color:'var(--gold)', fontSize:'0.75rem', letterSpacing:'0.1em' }}>
                    VARIANT {idx+1} {idx === 0 && form.variants.length > 1 ? <span style={{color:'var(--text-muted)', fontWeight:400, marginLeft:4}}>(from Details)</span> : ''}
                  </div>
                  <button onClick={()=>removeVariant(v.id)}
                    style={{ background:'none', border:'none', cursor:'pointer', color:'var(--danger)', fontSize:'1rem' }}><Trash2 size={16} /></button>
                </div>
                <div className="form-row-3">
                  <div className="form-group" style={{margin:0}}>
                    <label className="form-label">Variant Name *</label>
                    <input className="form-control" value={v.label} onChange={e=>updateVariant(v.id,'label',e.target.value)} placeholder="Size / Color..." />
                  </div>
                  <div className="form-group" style={{margin:0}}>
                    <label className="form-label">Weight</label>
                    <input className="form-control" value={v.weight} onChange={e=>updateVariant(v.id,'weight',e.target.value)} placeholder="e.g. 500g" />
                  </div>
                  <div className="form-group" style={{margin:0}}>
                    <label className="form-label">Dimensions</label>
                    <input className="form-control" value={v.dimensions} onChange={e=>updateVariant(v.id,'dimensions',e.target.value)} placeholder="e.g. 10x8x5 cm" />
                  </div>
                </div>
                <div className="form-row-3" style={{marginTop:12}}>
                  <div className="form-group" style={{margin:0}}>
                    <label className="form-label">Cost Price (Rs.)</label>
                    <input className="form-control" type="number" value={v.costPrice} onChange={e=>updateVariant(v.id,'costPrice',e.target.value)} placeholder="0.00" />
                  </div>
                  <div className="form-group" style={{margin:0}}>
                    <label className="form-label">Sale Price (Rs.)</label>
                    <input className="form-control" type="number" value={v.salePrice} onChange={e=>updateVariant(v.id,'salePrice',e.target.value)} placeholder="0.00" />
                  </div>
                  <div className="form-group" style={{margin:0}}>
                    <label className="form-label">Min. Stock Alert</label>
                    <input className="form-control" type="number" value={v.lowStockThreshold} onChange={e=>updateVariant(v.id,'lowStockThreshold',e.target.value)} placeholder="5" />
                  </div>
                  <div className="form-group" style={{margin:0}}>
                    <label className="form-label">Date</label>
                    <input className="form-control" type="date" value={v.restockDate} onChange={e=>updateVariant(v.id,'restockDate',e.target.value)} />
                  </div>
                </div>
                {(() => {
                  const cp = parseFloat(v.costPrice || 0);
                  const sp2 = parseFloat(v.salePrice || 0);
                  const margin = sp2 > 0 ? Math.round(((sp2 - cp) / sp2) * 100) : 0;
                  if (margin === 0 && cp === 0) return null;
                  return (
                    <div style={{ fontSize: '0.8rem', color: margin >= 0 ? 'var(--success)' : 'var(--danger)', marginTop: 4, display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <CheckCircle size={14} /> Profit Margin: <strong>{margin}%</strong>
                    </div>
                  );
                })()}
                {/* Stock for this variant */}
                <div style={{ marginTop:12, paddingTop:12, borderTop:'1px solid var(--border)' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                    <div>
                      <label className="form-label" style={{marginBottom:4}}>Current Stock</label>
                      <div style={{ fontFamily:'Cinzel,serif', fontSize:'1.1rem', fontWeight:700, color:'var(--gold)' }}>
                        {v.qty !== undefined ? v.qty : (v.stock || 0)}
                      </div>
                    </div>
                    <div style={{ flex:1 }}>
                      <label className="form-label" style={{marginBottom:4}}>Add Stock</label>
                      <div className="flex gap-2">
                        <input className="form-control" type="number" min="0"
                          value={v.addStock || ''}
                          onChange={e=>updateVariant(v.id,'addStock',e.target.value)}
                          placeholder="0" style={{ width:80 }} />
                        <button className="btn btn-outline btn-sm"
                          onClick={()=>{
                            const add = parseInt(v.addStock)||0;
                            if(add<=0) return;
                            const currentQty = v.qty !== undefined ? v.qty : (v.stock || 0);
                            const newStock = currentQty + add;
                            const history  = [...(v.stockHistory||[]), { date:new Date().toISOString(), change:add, qty:newStock, note:`Added ${add} units` }];
                            updateVariant(v.id,'qty',newStock);
                            updateVariant(v.id,'stock',newStock); // Keep for legacy JSON variants
                            updateVariant(v.id,'stockHistory',history);
                            updateVariant(v.id,'addStock','');
                          }}>
                          + Add
                        </button>
                      </div>
                    </div>
                  </div>
                  {/* Variant stock history */}
                  {(v.stockHistory||[]).length>0 && (
                    <div style={{ marginTop:12 }}>
                      <div style={{ fontSize:'0.72rem', fontWeight:700, color:'var(--text-muted)', letterSpacing:'0.08em', textTransform:'uppercase', marginBottom:6 }}>Stock History</div>
                      <div style={{ maxHeight:120, overflowY:'auto' }}>
                        {[...(v.stockHistory||[])].reverse().map((h,i)=>(
                          <div key={i} style={{ display:'flex', justifyContent:'space-between', fontSize:'0.72rem', color:'var(--text-secondary)', padding:'3px 0', borderBottom:'1px solid var(--border)' }}>
                            <span>{new Date(h.date).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})}</span>
                            <span style={{ color:h.change>0?'var(--success)':'var(--danger)', fontWeight:700 }}>{h.change>0?'+':''}{h.change}</span>
                            <span>Stock: {h.qty}</span>
                            <span style={{ color:'var(--text-muted)' }}>{h.note}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            <button className="btn btn-outline" style={{ width:'100%', justifyContent:'center', marginTop:8 }} onClick={addVariant}>
              + New Variant
            </button>
          </div>
        )}

        {/* ── STOCK HISTORY TAB ── */}
        {tab==='history' && (
          <div>
            <div style={{ fontSize:'0.8rem', color:'var(--text-secondary)', marginBottom:16 }}>
              Full history of stock changes for this product.
            </div>
            {stockHistory.length===0 ? (
              <div className="empty-state" style={{padding:'32px 0'}}>
                <div className="empty-state-icon"><TrendingUp size={48} /></div>
                <div className="empty-state-text">No stock history recorded yet.</div>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Date & Time</th><th>Batch</th><th>Change</th><th>Stock After</th><th>Note</th></tr>
                  </thead>
                  <tbody>
                    {[...stockHistory].reverse().map((h, i) => (
                      <tr key={i}>
                        <td style={{ fontSize:'0.78rem', color:'var(--text-secondary)' }}>
                          {new Date(h.date).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})}
                          <br/>
                          <span style={{color:'var(--text-muted)'}}>{new Date(h.date).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}</span>
                        </td>
                        <td>
                          <span style={{ fontWeight:700, color: h.change>0?'var(--success)':'var(--danger)' }}>
                            {h.change>0?'+':''}{h.change}
                          </span>
                        </td>
                        <td style={{ fontSize:'0.75rem', fontWeight:600 }}>{h.batch_no || h.batchNo || '—'}</td>
                        <td>{h.qty}</td>
                        <td style={{ fontSize:'0.78rem', color:'var(--text-secondary)' }}>{h.note||'—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="modal-footer">
        <button className="btn btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold" onClick={handleSave} disabled={saving}>
          {saving?'Saving...':product?'Save Changes':'Add Product'}
        </button>
      </div>
    </Modal>
  );
}
// ══════════════════════════════════════════════════════════
//  RESTOCK MODAL
// ══════════════════════════════════════════════════════════
function RestockModal({ product, suppliers, onClose, onRestock, initialQty }) {
  const [variantId, setVariantId] = useState('');
  const [qty, setQty] = useState(initialQty || '');
  const [unitCost, setUnitCost] = useState(product.costPrice || '');
  const [supplierId, setSupplierId] = useState('');
  const [batchNo, setBatchNo] = useState('');
  const [note, setNote] = useState('');
  const [restockDate, setRestockDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);

  // When variant changes, update unit cost to that variant's cost
  useEffect(() => {
    if (variantId) {
      const v = product.variants.find(v => String(v.id) === String(variantId));
      if (v) setUnitCost(v.costPrice || '');
    } else {
      setUnitCost(product.costPrice || '');
    }
  }, [variantId, product]);

  const handleRestock = async (e) => {
    e.preventDefault();
    if (!qty || !unitCost || !supplierId) return alert('Please fill all required fields');
    
    setLoading(true);
    try {
      await onRestock({
        productId: product.id,
        variantId: variantId ? Number(variantId) : null,
        qty: Number(qty),
        unitCost: parseFloat(unitCost),
        supplierId: Number(supplierId),
        batchNo,
        note,
        restockDate
      });
      onClose();
    } catch (err) {
      alert('Restock failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title={`Restock — ${product.name}`} onClose={onClose} size="sm">
      <form onSubmit={handleRestock}>
        <div className="modal-body">
          {product.variants && product.variants.length > 0 && (
            <div className="form-group">
              <label className="form-label">Select Variation *</label>
              <select className="form-control" required value={variantId} onChange={e => setVariantId(e.target.value)}>
                <option value="">— Base Product (No Variation) —</option>
                {product.variants.map(v => (
                  <option key={v.id} value={v.id}>{v.label} (Current: {v.qty})</option>
                ))}
              </select>
            </div>
          )}

          {/* Product/Variant Metrics Summary */}
          {(() => {
            const selected = variantId 
              ? product.variants.find(v => String(v.id) === String(variantId))
              : product;
              
            return (
              <div style={{ 
                background: 'rgba(212, 175, 55, 0.05)', 
                borderRadius: 'var(--radius-sm)', 
                padding: '16px', 
                marginBottom: 20,
                border: '1px solid rgba(212, 175, 55, 0.2)',
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Dimensions</span>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>{selected?.dimensions || 'N/A'}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Weight</span>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>{selected?.weight || 'N/A'}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Selling Price</span>
                  <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--gold)' }}>{fmt(selected?.salePrice || 0)}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Current Margin</span>
                  <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--success)' }}>{selected?.profitMargin || 0}%</span>
                </div>
              </div>
            );
          })()}

          <div className="form-group">
            <label className="form-label">Select Supplier *</label>
            <select className="form-control" required value={supplierId} onChange={e => setSupplierId(e.target.value)}>
              <option value="">— Select Supplier —</option>
              {suppliers.map(s => <option key={s.id} value={s.id}>{s.name} ({s.category})</option>)}
            </select>
          </div>
          
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Quantity Received *</label>
              <input className="form-control" type="number" min="1" required value={qty} onChange={e => setQty(e.target.value)} placeholder="0" />
            </div>
            <div className="form-group">
              <label className="form-label">Unit Purchase Cost *</label>
              <input className="form-control" type="number" step="0.01" required value={unitCost} onChange={e => setUnitCost(e.target.value)} placeholder="0.00" />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Batch Number</label>
              <input className="form-control" value={batchNo} onChange={e => setBatchNo(e.target.value)} placeholder="e.g. BATCH-001" />
            </div>
            <div className="form-group">
              <label className="form-label">Date *</label>
              <input className="form-control" type="date" required value={restockDate} onChange={e => setRestockDate(e.target.value)} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Notes</label>
            <input className="form-control" value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Festival Batch..." />
          </div>

          <div className="alert alert-warn" style={{ marginTop: 12, padding: '10px 12px' }}>
            <Banknote size={16} />
            <div style={{ fontSize: '0.78rem' }}>
              <strong>Reconciliation Note:</strong> This will be automatically added to your today's **Supplier Bill** for this vendor. All restocks today will be clubbed together.
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-gold" disabled={loading}>
            {loading ? 'Processing...' : 'Confirm Restock'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function BulkUpdateModal({ onClose, categories1, suppliers, products, bulkUpdatePrices }) {
  const [targetCat, setTargetCat] = useState('all');
  const [targetSup, setTargetSup] = useState('all');
  const [field, setField] = useState('salePrice'); // 'salePrice' or 'costPrice'
  const [type, setType] = useState('percent'); // 'percent' or 'fixed'
  const [value, setValue] = useState('');
  const [updating, setUpdating] = useState(false);

  const affected = products.filter(p => {
    const matchCat = targetCat === 'all' || p.category1 === targetCat;
    const matchSup = targetSup === 'all' || String(p.lastSupplierId) === String(targetSup);
    return matchCat && matchSup;
  });

  const handleApply = async () => {
    if (!value || isNaN(value)) return alert('Please enter a valid number');
    if (affected.length === 0) return alert('No products match these filters');
    
    const count = affected.length;
    const msg = `This will update the ${field === 'salePrice' ? 'Sale Price' : 'Cost Price'} for ${count} products. Continue?`;
    if (!window.confirm(msg)) return;

    setUpdating(true);
    try {
      await bulkUpdatePrices({
        productIds: affected.map(p => p.id),
        field,
        type,
        value: parseFloat(value)
      });
      alert(`Successfully updated ${count} products!`);
      onClose();
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <Modal title="Bulk Price Updater" onClose={onClose} size="md">
      <div className="modal-body" style={{ padding: '0 24px 24px' }}>
        <div className="alert alert-info" style={{ marginBottom: 20, fontSize: '0.85rem' }}>
          <Settings2 size={16} /> <strong>Tip:</strong> Use this tool to quickly adjust prices during sales or supplier cost increases.
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
          <div className="form-group">
            <label className="form-label">Filter by Category</label>
            <select className="form-control" value={targetCat} onChange={e => setTargetCat(e.target.value)}>
              <option value="all">All Categories</option>
              {categories1.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Filter by Supplier</label>
            <select className="form-control" value={targetSup} onChange={e => setTargetSup(e.target.value)}>
              <option value="all">All Suppliers</option>
              {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        </div>

        <div style={{ padding: 16, background: 'var(--bg-card2)', borderRadius: 12, border: '1px solid var(--border)', marginBottom: 20 }}>
          <div className="form-row" style={{ marginBottom: 12 }}>
             <div className="form-group">
                <label className="form-label">Which Price?</label>
                <div className="flex gap-2">
                  <button className={`btn btn-sm flex-1 ${field === 'salePrice' ? 'btn-gold' : 'btn-outline'}`} onClick={() => setField('salePrice')}>Sale Price</button>
                  <button className={`btn btn-sm flex-1 ${field === 'costPrice' ? 'btn-gold' : 'btn-outline'}`} onClick={() => setField('costPrice')}>Cost Price</button>
                </div>
             </div>
             <div className="form-group">
                <label className="form-label">Adjustment Type</label>
                <div className="flex gap-2">
                  <button className={`btn btn-sm flex-1 ${type === 'percent' ? 'btn-gold' : 'btn-outline'}`} onClick={() => setType('percent')}><Percent size={14} /> Percentage</button>
                  <button className={`btn btn-sm flex-1 ${type === 'fixed' ? 'btn-gold' : 'btn-outline'}`} onClick={() => setType('fixed')}>Fixed Amount</button>
                </div>
             </div>
          </div>
          
          <div className="form-group">
            <label className="form-label">Change Value (Use minus '-' for discounts)</label>
            <div style={{ position: 'relative' }}>
              <input 
                className="form-control" 
                type="number" 
                value={value} 
                onChange={e => setValue(e.target.value)} 
                placeholder={type === 'percent' ? "e.g. 10 for 10% increase" : "e.g. 50 for ₹50 increase"}
                style={{ fontSize: '1.1rem', fontWeight: 700 }}
              />
              <div style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--gold)', fontWeight: 800 }}>
                {type === 'percent' ? '%' : '₹'}
              </div>
            </div>
          </div>
        </div>

        <div style={{ padding: 12, background: 'var(--bg-card2)', borderRadius: 12, border: '1px solid rgba(212,175,55,0.2)', marginBottom: 20 }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--gold)', fontWeight: 700, textAlign: 'center', marginBottom: 12 }}>IMPACT PREVIEW ({affected.length} Items)</div>
          
          <div style={{ maxHeight: '200px', overflowY: 'auto', borderRadius: 8, border: '1px solid var(--border)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem', background: 'transparent' }}>
              <thead style={{ position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 1, boxShadow: '0 1px 0 var(--border)' }}>
                <tr style={{ textAlign: 'left' }}>
                  <th style={{ padding: '8px 12px' }}>Product</th>
                  <th style={{ padding: '8px 12px' }}>Current {field === 'salePrice' ? 'Sale' : 'Cost'}</th>
                  <th style={{ padding: '8px 12px' }}>Variant</th>
                  <th style={{ padding: '8px 12px' }}>Stock</th>
                  <th style={{ padding: '8px 12px' }}>Vendor</th>
                </tr>
              </thead>
              <tbody>
                {affected.length > 0 ? (
                  affected.map(p => {
                    const vendor = suppliers.find(s => String(s.id) === String(p.lastSupplierId))?.name || '—';
                    return (
                      <tr key={p.id} style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '8px 12px', fontWeight: 600 }}>{p.name}</td>
                        <td style={{ padding: '8px 12px', fontWeight: 700, color: 'var(--gold)' }}>{fmt(p[field])}</td>
                        <td style={{ padding: '8px 12px' }}>{p.variants?.length ? <span className="badge badge-gold" style={{ fontSize: '0.65rem' }}>{p.variants.length} Variants</span> : '—'}</td>
                        <td style={{ padding: '8px 12px' }}>{p.qty}</td>
                        <td style={{ padding: '8px 12px', opacity: 0.8 }}>{vendor}</td>
                      </tr>
                    );
                  })
                ) : (
                  <tr><td colSpan="4" style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>No products match these filters</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <div className="modal-footer">
        <button className="btn btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn btn-gold flex-1" onClick={handleApply} disabled={updating || !value}>
          {updating ? 'Updating...' : `Apply Update to ${affected.length} Items`}
        </button>
      </div>
    </Modal>
  );
}
