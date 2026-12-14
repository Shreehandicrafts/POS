import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval';
import { today } from '../utils/helpers';
import {
  fetchProducts, insertProduct, updateProductDB, deleteProductDB, decrementProductStock, incrementProductStock,
  fetchBills, insertBill, deleteBillDB, updateBillDB, uploadInvoice, deleteInvoice,
  fetchExpenses, insertExpense, updateExpenseDB, deleteExpenseDB,
  fetchCustomers, upsertCustomer,
  fetchSuppliers, insertSupplier, updateSupplierDB, deleteSupplierDB,
  fetchCategories, insertCategory, deleteCategoryDB,
  fetchSettings, saveSettings,
  subscribeToProducts, subscribeToBills, subscribeToExpenses, subscribeToSuppliers,
  updateVariantDB, insertStockHistory,
  fetchReturnLogs, insertReturnLog, updateReturnLogDB, subscribeToReturnLogs,
} from '../supabase/services';
import { generatePDF } from '../utils/pdf';
import { supabase } from '../supabase/client';

// Custom IndexedDB storage for Zustand
const idbStorage = {
  getItem: async (name) => (await idbGet(name)) || null,
  setItem: async (name, value) => await idbSet(name, value),
  removeItem: async (name) => await idbDel(name),
};

const DEFAULT_SETTINGS = {
  shopName: 'Shree Handicrafts',
  tagline:  'BRINGS POSITIVE VIBES TO YOUR HOME',
  address:  'Mithilapuri, No 13, Venkateswara Nagar 4th Street, Kishkintha Main Rd, West Tambaram, Chennai, Tamil Nadu 600045',
  phone:    '9884700608',
  gstin:    null,
  logo:     null,
  upiQr:    null,
  theme:    'dark',
  showGstin: true,
};

// Helper: map Supabase snake_case rows → camelCase for the app
function mapProduct(p) {
  // Parse legacy JSON variants
  let rawVariants = typeof p.variants === 'string' ? JSON.parse(p.variants || '[]') : (p.variants || []);
  
  // Merge relational variants over legacy variants if they exist
  if (p.product_variants && p.product_variants.length > 0) {
    const relationalMap = new Map(p.product_variants.map(v => [v.id, v]));
    rawVariants = rawVariants.map(v => relationalMap.has(v.id) ? { ...v, ...relationalMap.get(v.id) } : v);
    const legacyIds = new Set(rawVariants.map(v => v.id));
    p.product_variants.forEach(v => {
      if (!legacyIds.has(v.id)) rawVariants.push(v);
    });
  }
  const ret = {
    id:                 p.id,
    name:               p.name,
    sku:                p.sku,
    category1:          p.category1 || p.category_1,
    category2:          p.category2 || p.category_2,
    category3:          p.category3 || p.category_3,
    qty:                p.qty,
    weight:             p.weight,
    dimensions:         p.dimensions,
    salePrice:          parseFloat(p.sale_price  || p.salePrice  || 0),
    costPrice:          parseFloat(p.cost_price  || p.costPrice  || 0),
    profitMargin:       parseFloat(p.profit_margin || p.profitMargin || 0),
    unitPrice:          parseFloat(p.unitPrice || 0),
    description:        p.description,
    image:              p.image,
    lowStockThreshold:  p.low_stock_threshold || p.lowStockThreshold || 5,
    restockDate:        p.restock_date || p.restockDate,
    variants:           rawVariants.map(v => ({
      ...v,
      qty:               v.qty || v.qty === 0 ? v.qty : (v.stock || 0), // Handle both schema variants
      lowStockThreshold: v.low_stock_threshold || v.lowStockThreshold || 5,
      costPrice:         parseFloat(v.cost_price || v.costPrice || 0),
      salePrice:         parseFloat(v.sale_price || v.salePrice || 0),
      profitMargin:      parseFloat(v.profit_margin || v.profitMargin || 0),
      restockDate:       v.restock_date || v.restockDate,
    })),
    stockHistory:       typeof p.stock_history === 'string' ? JSON.parse(p.stock_history || '[]') : (p.stock_history || []),
    lastSupplierId:     p.last_supplier_id || p.lastSupplierId,
    createdAt:          p.created_at || p.createdAt,
  };

  // UI Fix: If product has variants, the total 'qty' is the sum of those variants
  if (ret.variants.length > 0) {
    ret.qty = ret.variants.reduce((sum, v) => sum + (v.qty || 0), 0);
  }

  return ret;
}

function mapBill(b) {
  return {
    id:              b.id,
    invoiceNo:       b.invoice_no       || b.invoiceNo,
    biller:          b.biller,
    customerName:    b.customer_name    || b.customerName,
    customerPhone:   b.customer_phone   || b.customerPhone,
    customerAddress: b.customer_address || b.customerAddress,
    items:           typeof b.items === 'string' ? JSON.parse(b.items) : (b.items || []),
    serviceCharges:  typeof b.service_charges === 'string' ? JSON.parse(b.service_charges) : (b.service_charges || []),
    subtotal:        parseFloat(b.subtotal    || 0),
    discount:        parseFloat(b.discount    || 0),
    discountDisplay: b.discount_display || b.discountDisplay,
    discountType:    b.discount_type    || b.discountType || 'percent',
    tax:             parseFloat(b.tax         || 0),
    taxAmount:       parseFloat(b.tax_amount  || b.taxAmount || 0),
    roundOff:        parseFloat(b.round_off   || b.roundOff || 0),
    grandTotal:      parseFloat(b.grand_total || b.grandTotal || 0),
    paymentMethod:   b.payment_method   || b.paymentMethod || 'Cash',
    pdfUrl:          b.pdf_url          || b.pdfUrl,
    isQuotation:     b.is_quotation ?? b.isQuotation ?? false,
    showGstin:       b.show_gstin ?? b.showGstin ?? true,
    createdAt:       b.created_at       || b.createdAt,
  };
}

function mapExpense(e) {
  return {
    id:        e.id,
    name:      e.name,
    category:  e.category,
    vendor:    e.vendor,
    amount:    parseFloat(e.amount || 0),
    date:      e.date,
    note:      e.note,
    attachment: e.attachment,
    paymentMode: e.payment_mode || e.paymentMode || 'Cash',
    items:     typeof e.items === 'string' ? JSON.parse(e.items || '[]') : (e.items || []),
    createdAt: e.created_at || e.createdAt,
  };
}

function mapSettings(s) {
  if (!s) return DEFAULT_SETTINGS;
  return {
    shopName: s.shop_name || s.shopName || DEFAULT_SETTINGS.shopName,
    tagline:  s.tagline   || DEFAULT_SETTINGS.tagline,
    address:  s.address   || DEFAULT_SETTINGS.address,
    phone:    s.phone     || DEFAULT_SETTINGS.phone,
    gstin:    s.gst_in    || s.gstin   || null,
    logo:     s.logo      || null,
    upiQr:    s.upi_qr    || s.upiQr || null,
    theme:       s.theme        || 'dark',
    showGstin: s.show_gstin !== undefined ? s.show_gstin : true,
  };
}

function mapReturnLog(l) {
  return {
    id: l.id,
    createdAt: l.created_at,
    billId: l.bill_id,
    invoiceNo: l.invoice_no,
    productId: l.product_id,
    productSnapshot: l.product_snapshot,
    qty: l.qty,
    actionType: l.action_type,
    inventoryAction: l.inventory_action,
    replacementItems: l.replacement_items,
    amountDiff: parseFloat(l.amount_diff || 0),
    status: l.status,
    notes: l.notes,
    inspectionRemarks: l.inspection_remarks,
    images: l.images || [],
    processedBy: l.processed_by,
    customerName: l.customer_name || l.customerName,
  };
}

export const useStore = create(persist((set, get) => ({
  // ── State ──
  products:    [],
  bills:       [],
  expenses:    [],
  returnLogs:  [],
  activeAction: null, // { type: 'EDIT_PRODUCT', payload: { id: 123 } }
  customers:   [],
  suppliers:   [],
  categories1: [],
  categories2: [],
  notes:       [],
  settings:    DEFAULT_SETTINGS,
  offlineQueue: [],
  page:        'dashboard',
  showcaseMode: false,
  session:     null,
  loading:     true,
  error:       null,

  // ── Navigation ──
  setPage: (p) => set({ page: p }),
  setActiveAction: (action) => set({ activeAction: action }),
  clearActiveAction: () => set({ activeAction: null }),
  setShowcaseMode: (showcaseMode) => set({ showcaseMode }),
  toggleShowcase: () => set((state) => ({ showcaseMode: !state.showcaseMode })),

  // ── Apply theme ──
  applyTheme: (theme) => {
    document.documentElement.setAttribute('data-theme', theme === 'light' ? 'light' : 'dark');
  },

  // ════════════════════════════════════════
  //  AUTH
  // ════════════════════════════════════════
  login: async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    set({ session: data.session });
    get().init(); // Load data after login
  },

  logout: async () => {
    await supabase.auth.signOut();
    set({ session: null });
  },

  // ════════════════════════════════════════
  //  INITIALISE — load all data from Supabase
  // ════════════════════════════════════════
  init: async () => {
    set({ loading: true, error: null });
    
    try {
      // 1. Get session (this works offline via Supabase's local storage)
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      set({ session });

      // Automatically handle session refresh
      supabase.auth.onAuthStateChange((_event, session) => {
        set({ session });
      });

      // 2. If no session, stop loading and show login (dashboard won't render)
      if (!session) {
        set({ loading: false });
        return;
      }

      // 3. If offline, stop here but keep the session (allows dashboard to render with persisted data)
      if (!navigator.onLine) {
        get().applyTheme(get().settings?.theme);
        set({ loading: false });
        return;
      }

      const [products, bills, expenses, customers, suppliers, categories, settings, notes, returns] = await Promise.all([
        fetchProducts(),
        fetchBills(),
        fetchExpenses(),
        fetchCustomers(),
        fetchSuppliers(),
        fetchCategories(),
        fetchSettings(),
        import('../supabase/services').then(m => m.fetchNotes()),
        fetchReturnLogs(),
      ]);

      const cat1 = categories.filter(c => c.type === 1).map(c => c.name);
      const cat2 = categories.filter(c => c.type === 2).map(c => c.name);
      const mappedSettings = mapSettings(settings);

      get().applyTheme(mappedSettings.theme);

      set({
        products:    products.map(mapProduct),
        bills:       bills.map(mapBill),
        expenses:    expenses.map(mapExpense),
        customers,
        suppliers,
        categories1: cat1.length ? cat1 : ['Figurines', 'Idols', 'Décor', 'Artefacts'],
        categories2: cat2.length ? cat2 : ['Small', 'Medium', 'Large', 'Antique', 'Modern'],
        notes:       notes || [],
        returnLogs:  (returns || []).map(mapReturnLog),
        settings:    mappedSettings,
        loading:     false,
      });

      // Set up real-time listeners
      get().setupRealtime();

    } catch (err) {
      console.error('Init error:', err);
      set({ error: err.message, loading: false });
    }
  },

  // ════════════════════════════════════════
  //  REAL-TIME SUBSCRIPTIONS
  // ════════════════════════════════════════
  setupRealtime: () => {
    subscribeToProducts(async () => {
      const data = await fetchProducts();
      set({ products: data.map(mapProduct) });
    });
    subscribeToBills(async () => {
      const data = await fetchBills();
      set({ bills: data.map(mapBill) });
    });
    subscribeToExpenses(async () => {
      const data = await fetchExpenses();
      set({ expenses: data.map(mapExpense) });
    });
    subscribeToSuppliers(async () => {
      const data = await fetchSuppliers();
      set({ suppliers: data });
    });
    import('../supabase/services').then(m => m.subscribeToNotes(async () => {
      const data = await m.fetchNotes();
      set({ notes: data });
    }));
    subscribeToReturnLogs(async () => {
      const data = await fetchReturnLogs();
      set({ returnLogs: data.map(mapReturnLog) });
    });
  },

  // ════════════════════════════════════════
  //  SETTINGS
  // ════════════════════════════════════════
  setSettings: async (settings) => {
    try {
      const saved = await saveSettings({
        shop_name: settings.shopName,
        tagline:   settings.tagline,
        address:   settings.address,
        phone:     settings.phone,
        gst_in:    settings.gstin,
        logo:      settings.logo,
        upi_qr:    settings.upiQr,
        theme:     settings.theme,
        show_gstin: settings.showGstin !== false,
      });
      const mapped = mapSettings(saved);
      get().applyTheme(mapped.theme);
      set({ settings: mapped });
    } catch (err) {
      console.error('saveSettings error:', err);
      // Fallback: apply locally
      get().applyTheme(settings.theme);
      set({ settings });
    }
  },

  // ════════════════════════════════════════
  //  PRODUCTS
  // ════════════════════════════════════════
  addProduct: async (product) => {
    try {
      const row = await insertProduct({
        name:               product.name,
        sku:                product.sku,
        category1:          product.category1,
        category2:          product.category2,
        category_3:         product.category3,
        qty:                Number(product.qty) || 0,
        weight:             product.weight,
        dimensions:         product.dimensions,
        sale_price:         parseFloat(product.salePrice)  || 0,
        cost_price:         parseFloat(product.costPrice)  || 0,
        profit_margin:      parseFloat(product.profitMargin) || 0,
        description:        product.description,
        image:              product.image || null,
        low_stock_threshold: Number(product.lowStockThreshold) || 5,
        last_supplier_id:   product.lastSupplierId ? Number(product.lastSupplierId) : null,
        restock_date:       product.restockDate || null,
        variants:            JSON.stringify(product.variants || []),
        stock_history:       JSON.stringify([{ date: new Date().toISOString(), change: Number(product.qty)||0, note: 'Initial stock', qty: Number(product.qty)||0 }]),
      });
      set((s) => ({ products: [mapProduct(row), ...s.products] }));
      return mapProduct(row);
    } catch (err) {
      console.error('addProduct error:', err);
      throw err;
    }
  },

  updateProduct: async (id, updates) => {
    try {
      const dbUpdates = {};
      if (updates.name              !== undefined) dbUpdates.name               = updates.name;
      if (updates.sku               !== undefined) dbUpdates.sku                = updates.sku;
      if (updates.category1         !== undefined) dbUpdates.category1          = updates.category1;
      if (updates.category2         !== undefined) dbUpdates.category2          = updates.category2;
      if (updates.category3         !== undefined) dbUpdates.category_3        = updates.category3;
      if (updates.qty               !== undefined) dbUpdates.qty                = Number(updates.qty);
      if (updates.weight            !== undefined) dbUpdates.weight             = updates.weight;
      if (updates.dimensions        !== undefined) dbUpdates.dimensions         = updates.dimensions;
      if (updates.salePrice         !== undefined) dbUpdates.sale_price         = parseFloat(updates.salePrice);
      if (updates.costPrice         !== undefined) dbUpdates.cost_price         = parseFloat(updates.costPrice);
      if (updates.profitMargin      !== undefined) dbUpdates.profit_margin      = parseFloat(updates.profitMargin);
      if (updates.description       !== undefined) dbUpdates.description        = updates.description;
      if (updates.image             !== undefined) dbUpdates.image              = updates.image;
      if (updates.lowStockThreshold !== undefined) dbUpdates.low_stock_threshold = Number(updates.lowStockThreshold);
      if (updates.lastSupplierId    !== undefined) dbUpdates.last_supplier_id    = updates.lastSupplierId ? Number(updates.lastSupplierId) : null;
      if (updates.restockDate       !== undefined) dbUpdates.restock_date       = updates.restockDate || null;
      if (updates.variants !== undefined) dbUpdates.variants = JSON.stringify(updates.variants);
      // Stock history: append if qty changed
      if (updates.qty !== undefined) {
        const existing = get().products.find(p => p.id === id);
        const oldQty = existing?.qty || 0;
        const newQty = Number(updates.qty);
        if (newQty !== oldQty) {
          const oldHistory = existing?.stockHistory || [];
          dbUpdates.stock_history = JSON.stringify([...oldHistory, { date: new Date().toISOString(), change: newQty - oldQty, note: updates.stockNote || 'Stock updated', qty: newQty }]);
        }
      }

      const row = await updateProductDB(id, dbUpdates);
      set((s) => ({ products: s.products.map((p) => p.id === id ? mapProduct(row) : p) }));
    } catch (err) {
      console.error('updateProduct error:', err);
      throw err;
    }
  },

  deleteProduct: async (id) => {
    try {
      await deleteProductDB(id);
      set((s) => ({ products: s.products.filter((p) => p.id !== id) }));
    } catch (err) {
      console.error('deleteProduct error:', err);
    }
  },

  bulkUpdatePrices: async (updates) => {
    // updates: { productIds: [], field: 'salePrice', type: 'percent'|'fixed', value: 10 }
    const { productIds, field, type, value } = updates;
    const products = get().products;
    const toUpdate = products.filter(p => productIds.includes(p.id));

    const updatedRows = toUpdate.map(p => {
      const calcNew = (oldVal) => {
        let newVal = parseFloat(oldVal) || 0;
        if (type === 'percent') newVal = newVal * (1 + (value / 100));
        else newVal = newVal + value;
        return Math.round(newVal * 100) / 100;
      };

      const dbField = field === 'salePrice' ? 'sale_price' : 'cost_price';
      const newPrice = calcNew(p[field]);

      // Recalculate profit margin with the new price
      const newSalePrice  = field === 'salePrice' ? newPrice  : (parseFloat(p.salePrice)  || 0);
      const newCostPrice  = field === 'costPrice'  ? newPrice  : (parseFloat(p.costPrice)  || 0);
      const newMargin     = newSalePrice > 0
        ? Math.round(((newSalePrice - newCostPrice) / newSalePrice) * 10000) / 100
        : 0;

      const updatesObj = {
        id: p.id,
        [dbField]: newPrice,
        profit_margin: newMargin
      };

      // Handle Variants
      if (p.variants && p.variants.length > 0) {
        updatesObj.variants = JSON.stringify(p.variants.map(v => ({
          ...v,
          [field]: calcNew(v[field])
        })));
      }

      return updatesObj;
    });

    try {
      const supabase = (await import('../supabase/client')).supabase;

      await Promise.all(updatedRows.map(row => {
        const { id, ...fields } = row;
        return supabase.from('products').update(fields).eq('id', id);
      }));
      
      const refreshed = await fetchProducts();
      set({ products: refreshed.map(mapProduct) });
      return true;
    } catch (err) {
      console.error('bulkUpdatePrices error:', err);
      throw err;
    }
  },

  // ════════════════════════════════════════
  //  BILLS
  // ════════════════════════════════════════
  addBill: async (billData) => {
    try {
      const { bills } = get();

      let invoiceNo;
      if (navigator.onLine) {
        const rpcName = billData.isQuotation ? 'get_next_quotation_no' : 'get_next_invoice_no';
        const { data: invoiceData } = await import('../supabase/client').then(m =>
          m.supabase.rpc(rpcName)
        );
        const prefix = billData.isQuotation ? 'QT-' : 'SH-';
        invoiceNo = invoiceData || (prefix + String(bills.length + 1).padStart(5, '0'));
      } else {
        invoiceNo = (billData.isQuotation ? 'Q-OFF-' : 'OFFLINE-') + Date.now().toString().slice(-4);
      }

      const bill = {
        invoice_no:       invoiceNo,
        is_quotation:     !!billData.isQuotation,
        biller:           billData.biller,
        customer_name:    billData.customerName,
        customer_phone:   billData.customerPhone,
        customer_address: billData.customerAddress,
        items:            // Use JSON.stringify for mapping directly to Supabase string types securely
                          typeof billData.items !== 'string' ? JSON.stringify(billData.items) : billData.items,
        service_charges:  typeof billData.serviceCharges !== 'string' ? JSON.stringify(billData.serviceCharges) : billData.serviceCharges,
        subtotal:         billData.subtotal,
        discount:         billData.discount,
        discount_display: billData.discountDisplay,
        discount_type:    billData.discountType,
        tax:              billData.tax,
        tax_amount:       billData.taxAmount,
        round_off:        billData.roundOff,
        grand_total:      billData.grandTotal,
        payment_method:   billData.paymentMethod,
        show_gstin:       billData.showGstin !== false,
      };

      const mapped = mapBill({ ...bill, id: Date.now(), created_at: new Date().toISOString() });

      if (!navigator.onLine) {
        // Optimistic Offline Queue Logic
        const updatedProducts = get().products.map(p => {
          const cartItem = billData.items.find(i => String(i.productId) === String(p.id));
          if (cartItem) {
            // Update base qty
            const newQty = Math.max(0, p.qty - cartItem.qty);
            
            // Update variant qty if present
            let updatedVariants = p.variants || [];
            if (cartItem.variantId) {
              updatedVariants = updatedVariants.map(v => 
                String(v.id) === String(cartItem.variantId) 
                  ? { ...v, qty: Math.max(0, (v.qty || 0) - cartItem.qty) } 
                  : v
              );
            }
            
            return { ...p, qty: newQty, variants: updatedVariants };
          }
          return p;
        });

        set((s) => ({
          bills: [mapped, ...s.bills],
          products: updatedProducts,
          offlineQueue: [...s.offlineQueue, { type: 'ADD_BILL', payload: billData }],
        }));
        return mapped;
      }

      // Online Save Logic
      const saved = await insertBill(bill);
      const mappedDb = mapBill(saved);

      if (!billData.isQuotation) {
        await Promise.all(
          billData.items.map((item) => decrementProductStock(item.productId, item.qty, item.variantId))
        );
      }

      if (billData.customerPhone) {
        await upsertCustomer({
          name:    billData.customerName,
          phone:   billData.customerPhone,
          address: billData.customerAddress || '',
        });
        const updatedCustomers = await fetchCustomers();
        set({ customers: updatedCustomers });
      }

      const updatedProducts = await fetchProducts();
      
      // ── PDF CLOUD SYNC ──
      const pdfBlob = generatePDF(mappedDb, get().settings);
      const pdfUrl = await uploadInvoice(pdfBlob, `${mappedDb.invoiceNo}.pdf`, true);
      
      let finalBill = mappedDb;
      if (pdfUrl) {
        // Correcting the update to include pdf_url
        await updateBillDB(mappedDb.id, { pdf_url: pdfUrl });
        finalBill = { ...mappedDb, pdfUrl };
      }

      set((s) => ({
        bills:    [finalBill, ...s.bills],
        products: updatedProducts.map(mapProduct),
      }));

      return finalBill;
    } catch (err) {
      console.error('addBill error:', err);
      throw err;
    }
  },
  processReturnReplace: async (billId, returnedItem, actionType, newItems = null, initialNotes = '') => {
    try {
      const bill = get().bills.find(b => b.id === billId);
      if (!bill) throw new Error('Bill not found');

      let updatedItems = [...(bill.items || [])];
      const itemIndex = updatedItems.findIndex(i => String(i.cartKey) === String(returnedItem.cartKey));
      if (itemIndex === -1) throw new Error('Item not found in bill');

      // ── Determine what to do with the returned (broken) item ──
      const isDefect = actionType.endsWith('_DEFECT');
      const returnToStock =
        actionType === 'RETURN_INV' ||
        actionType === 'REPLACE_SAME_INV' ||
        actionType === 'REPLACE_DIFF_INV';

      if (returnToStock) {
        await incrementProductStock(
          returnedItem.productId,
          1,
          returnedItem.variantId || null
        );
        // Optimistically update local state
        set(s => ({
          products: s.products.map(p =>
            String(p.id) === String(returnedItem.productId)
              ? { ...p, qty: (p.qty || 0) + 1 }
              : p
          )
        }));
      }

      // ── Determine what to do with the outgoing (new) replacement item ──
      const isReplace = actionType.startsWith('REPLACE');
      const isDiff    = actionType.startsWith('REPLACE_DIFF');

      if (isReplace) {
        // Deduct stock for each outgoing replacement item
        if (isDiff) {
          // newItems is an array of replacement products
          const newItemsArr = Array.isArray(newItems) ? newItems : [newItems];
          for (const outItem of newItemsArr) {
            await decrementProductStock(
              outItem.productId,
              outItem.qty || 1,
              outItem.variantId || null
            );
            set(s => ({
              products: s.products.map(p =>
                String(p.id) === String(outItem.productId)
                  ? { ...p, qty: Math.max(0, (p.qty || 0) - (outItem.qty || 1)) }
                  : p
              )
            }));
          }
        } else {
          // Same product replacement — deduct 1 of the same item
          await decrementProductStock(
            returnedItem.productId,
            1,
            returnedItem.variantId || null
          );
          set(s => ({
            products: s.products.map(p =>
              String(p.id) === String(returnedItem.productId)
                ? { ...p, qty: Math.max(0, (p.qty || 0) - 1) }
                : p
            )
          }));
        }
      }

      // ── Modify bill items ──
      const billChanged = !actionType.startsWith('REPLACE_SAME');
      let amountDiff = 0;

      if (isDiff && newItems) {
        // Splice out the returned item and insert all replacement items in its place
        const newItemsArr = Array.isArray(newItems) ? newItems : [newItems];
        updatedItems.splice(itemIndex, 1, ...newItemsArr);
      } else if (!isReplace) {
        // Pure return: remove item from bill
        if (updatedItems[itemIndex].qty > 1) {
          updatedItems[itemIndex] = { ...updatedItems[itemIndex], qty: updatedItems[itemIndex].qty - 1 };
        } else {
          updatedItems.splice(itemIndex, 1);
        }
      }
      // REPLACE_SAME: bill items unchanged (same product, same price)

      // ── Recalculate bill totals if items changed ──
      if (billChanged) {
        const newSubtotal = updatedItems.reduce((s, i) => s + (i.unitPrice * i.qty), 0);
        const svcTotal    = (bill.serviceCharges || []).reduce((s, c) => s + (parseFloat(c.amount) || 0), 0);

        let discAmt = 0;
        if (bill.discountType === 'percent') {
          discAmt = newSubtotal * ((parseFloat(bill.discountDisplay) || 0) / 100);
        } else {
          discAmt = parseFloat(bill.discountDisplay) || 0;
        }

        const taxRate     = parseFloat(bill.tax || 0);
        const taxAmt      = taxRate ? (newSubtotal + svcTotal - discAmt) * (taxRate / 100) : 0;
        const newGrandTotal = newSubtotal + svcTotal - discAmt + taxAmt;

        amountDiff = newGrandTotal - bill.grandTotal;

        await get().updateBill(billId, {
          items:      updatedItems,
          subtotal:   newSubtotal,
          discount:   discAmt,
          taxAmount:  taxAmt,
          grandTotal: newGrandTotal,
        });
      } else {
        // Still sync items in DB even if totals didn't change (REPLACE_SAME)
        await get().updateBill(billId, { items: updatedItems });
      }

      // ── LOGGING SYSTEM ──
      const sourceProduct = get().products.find(p => String(p.id) === String(returnedItem.productId));
      const user = get().session?.user?.email || 'System';

      await insertReturnLog({
        bill_id:           billId,
        invoice_no:        bill.invoiceNo,
        product_id:        returnedItem.productId,
        product_snapshot:  {
          name:       returnedItem.name,
          sku:        returnedItem.sku,
          qty:        returnedItem.qty,
          unitPrice:  returnedItem.unitPrice,
          costPrice:  sourceProduct?.costPrice || 0,
          weight:     sourceProduct?.weight    || '',
          dimensions: sourceProduct?.dimensions || '',
        },
        qty:               1,
        action_type:       actionType,
        inventory_action:  returnToStock ? 'RESTOCKED' : (isDefect ? 'DEFECT_RECORDED' : 'NONE'),
        replacement_items: isReplace ? (isDiff ? newItems : [returnedItem]) : [],
        amount_diff:       amountDiff,
        status:            isDefect ? 'Pending Inspection' : 'Processed',
        notes:             initialNotes,
        inspection_remarks: isDefect ? initialNotes : '',
        processed_by:      user,
        customer_name:     bill.customerName,
      });

      return true;
    } catch (err) {
      console.error('processReturnReplace error:', err);
      throw err;
    }
  },
  updateReturnLog: async (id, updates) => {
    try {
      const updated = await updateReturnLogDB(id, updates);
      set(s => ({
        returnLogs: s.returnLogs.map(l => l.id === id ? mapReturnLog(updated) : l)
      }));
      return true;
    } catch (err) {
      console.error('updateReturnLog error:', err);
      throw err;
    }
  },

  deleteBill: async (id) => {
    try {
      const bill = get().bills.find(b => b.id === id);
      if (bill && bill.items) {
        await Promise.all(
          bill.items.map((item) => incrementProductStock(item.productId, item.qty, item.variantId))
        );
        // Refresh products list to show true state
        const updatedProducts = await fetchProducts();
        set({ products: updatedProducts.map(mapProduct) });
      }
      if (bill && bill.pdfUrl) {
        await deleteInvoice(bill.pdfUrl);
      }
      await deleteBillDB(id);
      set((s) => ({ bills: s.bills.filter((b) => b.id !== id) }));
    } catch (err) {
      console.error('deleteBill error:', err);
    }
  },

  removeBillOnly: async (id) => {
    try {
      const bill = get().bills.find(b => b.id === id);
      if (bill && bill.pdfUrl) {
        await (await import('../supabase/services')).deleteInvoice(bill.pdfUrl);
      }
      await (await import('../supabase/services')).deleteBillDB(id);
      set((s) => ({ bills: s.bills.filter((b) => b.id !== id) }));
    } catch (err) {
      console.error('removeBillOnly error:', err);
    }
  },

  updateBill: async (id, updates) => {
    try {
      const currentBill = get().bills.find(b => b.id === id);
      if (!currentBill) throw new Error('Bill not found');

      // 1. Prepare the full object for PDF generation
      const fullBillForPdf = { ...currentBill, ...updates };
      
      // 2. Generate and Upload clean PDF (removes autoPrint if present)
      const pdfBlob = generatePDF(fullBillForPdf, get().settings);
      const pdfUrl = await uploadInvoice(pdfBlob, `${fullBillForPdf.invoiceNo}.pdf`, true);
      
      // 3. Perform a SINGLE database update with all fields including new pdf_url
      const finalUpdates = { ...updates, pdf_url: pdfUrl };
      const saved = await updateBillDB(id, finalUpdates);
      
      const mapped = mapBill(saved);
      set((s) => ({ bills: s.bills.map((b) => b.id === id ? mapped : b) }));
      return mapped;
    } catch (err) {
      console.error('updateBill error:', err);
      throw err;
    }
  },

  convertQuotationToBill: async (id) => {
    try {
      const q = get().bills.find(b => b.id === id);
      if (!q || !q.isQuotation) return;

      if (!window.confirm(`Convert quotation ${q.invoiceNo} to a formal Bill? This will deduct stock from inventory.`)) return;

      // 1. Get new SH- invoice number
      const { data: invoiceNo } = await import('../supabase/client').then(m =>
        m.supabase.rpc('get_next_invoice_no')
      );

      // 2. Decrement stock
      await Promise.all(
        q.items.map((item) => decrementProductStock(item.productId, item.qty, item.variantId))
      );

      // 3. Update the record
      const updates = {
        invoice_no:   invoiceNo,
        is_quotation: false,
        created_at:   new Date().toISOString()
      };
      
      const saved = await updateBillDB(id, updates);
      const mapped = mapBill(saved);

      // 4. Update PDF (Cloud Sync)
      const pdfBlob = generatePDF(mapped, get().settings);
      const pdfUrl = await uploadInvoice(pdfBlob, `${mapped.invoiceNo}.pdf`, true);
      await updateBillDB(id, { pdf_url: pdfUrl });
      
      const finalBill = { ...mapped, pdfUrl };
      const updatedProducts = await fetchProducts();

      set((s) => ({
        bills: s.bills.map((b) => b.id === id ? finalBill : b),
        products: updatedProducts.map(mapProduct),
      }));

      return finalBill;
    } catch (err) {
      console.error('convertQuotationToBill error:', err);
      alert('Failed to convert quotation. Please check your connection.');
    }
  },

  // ════════════════════════════════════════
  //  EXPENSES
  // ════════════════════════════════════════
  addExpense: async (expense) => {
    try {
      const { paymentMode, ...rest } = expense;
      const saved = await insertExpense({
        ...rest,
        payment_mode: paymentMode,
        items: expense.items || [],
        attachment: expense.attachment || null
      });
      const mapped = mapExpense(saved);
      set((s) => ({ expenses: [mapped, ...s.expenses] }));
      return mapped;
    } catch (err) {
      console.error('addExpense error:', err);
      throw err;
    }
  },

  deleteExpense: async (id) => {
    try {
      await deleteExpenseDB(id);
      set((s) => ({ expenses: s.expenses.filter((e) => e.id !== id) }));
    } catch (err) {
      console.error('deleteExpense error:', err);
    }
  },

  updateExpense: async (id, updates) => {
    try {
      const saved = await updateExpenseDB(id, updates);
      set((s) => ({
        expenses: s.expenses.map(e => e.id === id ? mapExpense(saved) : e)
      }));
      return mapExpense(saved);
    } catch (err) {
      console.error('updateExpense error:', err);
      throw err;
    }
  },

  // ════════════════════════════════════════
  //  SUPPLIERS
  // ════════════════════════════════════════
  addSupplier: async (supplier) => {
    try {
      // Check for duplicate supplier name (case-insensitive)
      const suppliers = get().suppliers;
      const lowerName = (supplier.name || '').toLowerCase().trim();
      const duplicateExists = suppliers.some(s => (s.name || '').toLowerCase().trim() === lowerName);
      if (duplicateExists) {
        throw new Error('A supplier with this name already exists. Supplier names must be unique.');
      }
      const saved = await insertSupplier(supplier);
      set((s) => ({ suppliers: [saved, ...s.suppliers] }));
      return saved;
    } catch (err) {
      console.error('addSupplier error:', err);
      throw err;
    }
  },

  updateSupplier: async (id, updates) => {
    try {
      // Check for duplicate supplier name (case-insensitive), excluding current supplier
      if (updates.name) {
        const suppliers = get().suppliers;
        const lowerName = (updates.name || '').toLowerCase().trim();
        const duplicateExists = suppliers.some(s => s.id !== id && (s.name || '').toLowerCase().trim() === lowerName);
        if (duplicateExists) {
          throw new Error('A supplier with this name already exists. Supplier names must be unique.');
        }
      }
      const saved = await updateSupplierDB(id, updates);
      set((s) => ({ suppliers: s.suppliers.map((sup) => sup.id === id ? saved : sup) }));
    } catch (err) {
      console.error('updateSupplier error:', err);
      throw err;
    }
  },

  deleteSupplier: async (id) => {
    try {
      await deleteSupplierDB(id);
      set((s) => ({ suppliers: s.suppliers.filter((sup) => sup.id !== id) }));
    } catch (err) {
      console.error('deleteSupplier error:', err);
    }
  },

  // ════════════════════════════════════════
  //  RESTOCK LOGIC
  // ════════════════════════════════════════
  restockProduct: async ({ productId, variantId, qty, unitCost, supplierId, batchNo, note, restockDate }) => {
    try {
      const product = get().products.find(p => p.id === productId);
      const supplier = get().suppliers.find(s => s.id === supplierId);
      const variant = variantId ? product.variants.find(v => String(v.id) === String(variantId)) : null;

      // 1. Update Variant Stock (if applicable)
      if (variantId) {
        await updateVariantDB(variantId, { 
          product_id: productId,
          label: variant?.label || 'Default', 
          qty: (variant?.qty || 0) + Number(qty),
          cost_price: parseFloat(unitCost),
          sale_price: variant?.salePrice || 0,
          weight: variant?.weight || null,
          dimensions: variant?.dimensions || null,
          low_stock_threshold: variant?.lowStockThreshold || 5,
          restock_date: restockDate || null
        });
      }

      // 2. Update Base Product Qty, Cost Price & Keep Legacy Variants synced
      const newQty = (product?.qty || 0) + Number(qty);
      
      const updatedVariants = product.variants.map(v => 
        (variantId && String(v.id) === String(variantId)) 
          ? { ...v, qty: (v.qty || 0) + Number(qty), costPrice: parseFloat(unitCost), restockDate: restockDate || null } 
          : v
      );

      // Recalculate profit margin after cost price change
      const currentSalePrice = product?.salePrice || 0;
      const newCostPrice     = parseFloat(unitCost) || 0;
      const newMargin        = currentSalePrice > 0
        ? Math.round(((currentSalePrice - newCostPrice) / currentSalePrice) * 10000) / 100
        : 0;

      await updateProductDB(productId, { 
        qty: newQty,
        variants: JSON.stringify(updatedVariants),
        cost_price: newCostPrice,
        profit_margin: newMargin,
        last_supplier_id: supplierId ? Number(supplierId) : null,
        restock_date: restockDate || null
      });

      // 3. Add Stock History
      await insertStockHistory({
        product_id:  productId,
        variant_id:  variantId ? Number(variantId) : null,
        change_qty:  Number(qty),
        reason:      'restock',
        note:        note || 'Supplier restock',
        supplier_id: supplierId ? Number(supplierId) : null,
        unit_cost:   parseFloat(unitCost),
        batch_no:    batchNo || null,
      });

      // 4. Grouped Expense Reconciliation
      // Find if we already have an inventory expense for this supplier TODAY
      const currentDate = today();
      const existingExpense = get().expenses.find(e => 
        e.vendor === (supplier?.name || 'Supplier') && 
        e.date === currentDate && 
        e.category === 'Inventory'
      );

      const newItem = {
        id: Date.now(),
        productId,
        productName: product?.name,
        variantId: variantId || null,
        variantLabel: variant?.label || 'Base',
        qty: Number(qty),
        unitCost: parseFloat(unitCost),
        batchNo: batchNo || null,
        total: parseFloat(unitCost) * Number(qty),
        note: note || ''
      };

      if (existingExpense) {
        // Update existing expense
        const updatedItems = [...(existingExpense.items || []), newItem];
        const updatedTotal = (existingExpense.amount || 0) + newItem.total;
        
        // Use the DB update service directly through addExpense-like logic or custom update
        const { data: updated, error: updateError } = await supabase
          .from('expenses')
          .update({ 
            amount: updatedTotal, 
            items: updatedItems,
            note: `Multiple items (${updatedItems.length}) from ${supplier?.name}`
          })
          .eq('id', existingExpense.id)
          .select()
          .maybeSingle(); // Switch to maybeSingle
          
        if (updated) {
          set(s => ({
            expenses: s.expenses.map(e => e.id === existingExpense.id ? { ...updated, amount: parseFloat(updated.amount) } : e)
          }));
        } else if (updateError) {
          throw updateError;
        }
      } else {
        // Create new grouped expense
        await get().addExpense({
          name: `Supplier Bill: ${supplier?.name || 'Restock'}`,
          category: 'Inventory',
          vendor: supplier?.name || 'Supplier',
          amount: newItem.total,
          date: currentDate,
          note: `Restock session started for ${supplier?.name}`,
          items: [newItem]
        });
      }

      // Refresh product list for state consistency
      const updatedProducts = await fetchProducts();
      set({ products: updatedProducts.map(mapProduct) });

    } catch (err) {
      console.error('restockProduct error:', err);
      throw err;
    }
  },

  updateVariant: async (id, updates) => {
    try {
      const saved = await updateVariantDB(id, updates);
      set((s) => ({
        products: s.products.map(p => ({
          ...p,
          variants: p.variants?.map(v => v.id === id ? { ...v, ...saved, qty: saved.qty || v.qty, lowStockThreshold: saved.low_stock_threshold || v.lowStockThreshold } : v)
        }))
      }));
    } catch (err) {
      console.error('updateVariant error:', err);
    }
  },


  // ════════════════════════════════════════
  //  CATEGORIES
  // ════════════════════════════════════════
  addCategory1: async (name) => {
    try {
      await insertCategory(name, 1);
      set((s) => ({ categories1: [...s.categories1, name] }));
    } catch (err) {
      console.error('addCategory1 error:', err);
    }
  },

  addCategory2: async (name) => {
    try {
      await insertCategory(name, 2);
      set((s) => ({ categories2: [...s.categories2, name] }));
    } catch (err) {
      console.error('addCategory2 error:', err);
    }
  },

  deleteCategory1: async (name) => {
    try {
      await deleteCategoryDB(name, 1);
      set((s) => ({ categories1: s.categories1.filter((c) => c !== name) }));
    } catch (err) {
      console.error('deleteCategory1 error:', err);
    }
  },

  deleteCategory2: async (name) => {
    try {
      await deleteCategoryDB(name, 2);
      set((s) => ({ categories2: s.categories2.filter((c) => c !== name) }));
    } catch (err) {
      console.error('deleteCategory2 error:', err);
    }
  },

  // ════════════════════════════════════════
  //  DASHBOARD COMPUTED DATA
  // ════════════════════════════════════════
  getDashData: () => {
    const { bills, expenses, products, suppliers } = get();
    // Exclude Quotations from financial analytics
    const actualBills = bills.filter(b => !b.isQuotation);
    
    const now = new Date();
    const sumSales  = (arr) => arr.reduce((s, b) => s + (b.grandTotal || 0), 0);
    const sumProfit = (arr) =>
      arr.reduce((s, b) =>
        s + (b.items || []).reduce((si, i) => si + ((i.salePrice || i.unitPrice) - (i.costPrice || 0)) * i.qty, 0) - (b.discount || 0), 0);

    // ── Local Day/Month Key Helpers (Avoid UTC shifts) ──
    const getLocalDayKey = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };
    const getLocalMonthKey = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      return `${year}-${month}`;
    };

    const todayStrFull = getLocalDayKey(now);
    const monthStrFull = getLocalMonthKey(now);

    const todayBills = actualBills.filter((b) => b.createdAt?.startsWith(todayStrFull));
    const monthBills = actualBills.filter((b) => b.createdAt?.startsWith(monthStrFull));
    const todayExp   = expenses.filter((e) => e.date === todayStrFull);
    const monthExp   = expenses.filter((e) => e.date?.startsWith(monthStrFull));

    const monthlyChart = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = getLocalMonthKey(d);
      const mb = actualBills.filter((b) => b.createdAt?.startsWith(key));
      monthlyChart.push({
        name:   d.toLocaleString('default', { month: 'short' }),
        Sales:  Math.round(sumSales(mb)),
        Profit: Math.round(sumProfit(mb)),
      });
    }

    const dailyChart = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = getLocalDayKey(d);
      const db = actualBills.filter((b) => b.createdAt?.startsWith(key));
      dailyChart.push({
        name:   d.toLocaleDateString('en-IN', { weekday: 'short' }),
        Sales:  Math.round(sumSales(db)),
        Profit: Math.round(sumProfit(db)),
      });
    }

    const expenseDistribution = [];
    const catMap = {};
    monthExp.forEach(e => {
      const name = e.category || 'Other';
      catMap[name] = (catMap[name] || 0) + (e.amount || 0);
    });
    Object.entries(catMap).forEach(([name, value]) => {
      if (value > 0) expenseDistribution.push({ name, value: Math.round(value) });
    });

    return {
      todaySales:     sumSales(todayBills),
      monthSales:     sumSales(monthBills),
      totalSales:     sumSales(actualBills),
      todayProfit:    sumProfit(todayBills),
      monthProfit:    sumProfit(monthBills),
      totalProfit:    sumProfit(actualBills),
      todayExpenses:  todayExp.reduce((s, e) => s + (e.amount || 0), 0),
      monthExpenses:  monthExp.reduce((s, e) => s + (e.amount || 0), 0),
      totalExpenses:  expenses.reduce((s, e) => s + (e.amount || 0), 0),
      todayBillCount: todayBills.length,
      monthBillCount: monthBills.length,
      monthlyChart,
      dailyChart,
      expenseDistribution,
      
      // ── ANALYTICS V2 DATA ──
      
      // 1. Financial Health (Revenue vs Expense)
      financialChart: monthlyChart.map(m => {
        const monthLabel = m.name;
        const monthExpenses = expenses.filter(e => {
          const d = new Date(e.date);
          return d.toLocaleString('default', { month: 'short' }) === monthLabel;
        }).reduce((sum, e) => sum + (e.amount || 0), 0);
        return { ...m, Expenses: Math.round(monthExpenses) };
      }),

      // 2. Top Selling Products
      topSellers: (() => {
        const productSales = {};
        actualBills.forEach(b => {
          (b.items || []).forEach(item => {
            const key = item.productId || item.id;
            if (!productSales[key]) {
              productSales[key] = { id: key, name: item.name, image: item.image, qty: 0, revenue: 0 };
            }
            productSales[key].qty += (item.qty || 0);
            productSales[key].revenue += (item.qty * (item.salePrice || item.unitPrice || 0));
          });
        });
        return Object.values(productSales).sort((a, b) => b.qty - a.qty).slice(0, 5);
      })(),

      // 3. Inventory Health
      inventoryWorth: products.reduce((sum, p) => sum + (p.qty * (p.costPrice || 0)), 0),
      totalItems: products.length,
      lowStockCount: products.filter(p => {
        if (p.qty <= (p.lowStockThreshold || 5)) return true;
        return p.variants?.some(v => v.qty <= (v.lowStockThreshold || 5));
      }).length,
      
      lowStock: products.flatMap((p) => {
        const alerts = [];
        const supplierName = suppliers.find(s => String(s.id) === String(p.lastSupplierId))?.name || '—';

        if (!p.variants || p.variants.length === 0) {
          if (p.qty <= (p.lowStockThreshold || 5)) {
            alerts.push({ 
              id: p.id, name: p.name, sku: p.sku, category1: p.category1, 
              qty: p.qty, threshold: p.lowStockThreshold || 5, 
              variant: null, supplier: supplierName 
            });
          }
        } else {
          p.variants.forEach(v => {
            if (v.qty <= (v.lowStockThreshold || 5)) {
              alerts.push({ 
                id: `${p.id}-${v.id}`, name: p.name, sku: p.sku, category1: p.category1, 
                qty: v.qty, threshold: v.lowStockThreshold || 5, 
                variant: v.label || 'Unnamed', supplier: supplierName 
              });
            }
          });
        }
        return alerts;
      }).slice(0, 10),

      recentBills: actualBills.slice(0, 5)
    };
  },

  // ════════════════════════════════════════
  //  NOTES
  // ════════════════════════════════════════
  addNote: async (note) => {
    try {
      if (!navigator.onLine) {
        const local = { ...note, id: 'temp-' + Date.now(), created_at: new Date().toISOString() };
        set(s => ({ 
          notes: [local, ...s.notes],
          offlineQueue: [...s.offlineQueue, { type: 'ADD_NOTE', payload: note }]
        }));
        return local;
      }
      const saved = await import('../supabase/services').then(m => m.insertNote(note));
      set(s => ({ notes: [saved, ...s.notes] }));
      return saved;
    } catch (err) {
      console.error('addNote error:', err);
      throw err;
    }
  },

  updateNote: async (id, updates) => {
    try {
      if (!navigator.onLine) {
        set(s => ({
          notes: s.notes.map(n => n.id === id ? { ...n, ...updates } : n),
          offlineQueue: [...s.offlineQueue, { type: 'UPDATE_NOTE', payload: { id, updates } }]
        }));
        return;
      }
      const updated = await import('../supabase/services').then(m => m.updateNoteDB(id, updates));
      set(s => ({ notes: s.notes.map(n => n.id === id ? updated : n) }));
      return updated;
    } catch (err) {
      console.error('updateNote error:', err);
      throw err;
    }
  },

  deleteNote: async (id) => {
    try {
      if (!navigator.onLine) {
        set(s => ({
          notes: s.notes.filter(n => n.id !== id),
          offlineQueue: [...s.offlineQueue, { type: 'DELETE_NOTE', payload: id }]
        }));
        return;
      }
      await import('../supabase/services').then(m => m.deleteNoteDB(id));
      set(s => ({ notes: s.notes.filter(n => n.id !== id) }));
    } catch (err) {
      console.error('deleteNote error:', err);
      throw err;
    }
  },

  // ════════════════════════════════════════
  //  SYNC ENGINE
  // ════════════════════════════════════════
  syncOfflineData: async () => {
    if (!navigator.onLine) return;
    const { offlineQueue } = get();
    if (offlineQueue.length === 0) return;

    console.log(`Syncing ${offlineQueue.length} offline items...`);
    
    // Process queue
    for (const item of offlineQueue) {
      if (item.type === 'ADD_BILL') {
        try {
          await get().addBill(item.payload);
        } catch (e) {
          console.error("Failed to sync offline bill:", item.payload, e);
        }
      }
      if (item.type === 'ADD_NOTE') {
        try {
          await get().addNote(item.payload);
        } catch (e) {
          console.error("Failed to sync offline note:", item.payload, e);
        }
      }
      if (item.type === 'UPDATE_NOTE') {
        try {
          await get().updateNote(item.payload.id, item.payload.updates);
        } catch (e) {
          console.error("Failed to sync offline note update:", item.payload, e);
        }
      }
      if (item.type === 'DELETE_NOTE') {
        try {
          await get().deleteNote(item.payload);
        } catch (e) {
          console.error("Failed to sync offline note deletion:", item.payload, e);
        }
      }
    }

    // Clean up offline queue
    set({ offlineQueue: [] });
    
    // IMPORTANT: Clear any remaining "OFFLINE-" placeholders from the local state
    // since addBill added the fresh cloud versions.
    set((s) => ({
      bills: s.bills.filter(b => !b.invoiceNo?.startsWith('OFFLINE-'))
    }));

    // Final refresh to ensure everything is in perfect sync
    await get().init();
  }
}), {
  name: 'shree-pos-storage',
  storage: createJSONStorage(() => idbStorage),
  partialize: (state) => ({
    products: state.products,
    bills: state.bills,
    expenses: state.expenses,
    customers: state.customers,
    suppliers: state.suppliers,
    categories1: state.categories1,
    categories2: state.categories2,
    settings: state.settings,
    offlineQueue: state.offlineQueue,
  }),
}));
