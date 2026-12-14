// ============================================================
//  SUPABASE SERVICE LAYER
//  All database (Postgres) + Storage operations
// ============================================================
import { supabase } from './client';

// ── Storage bucket name ──
const BUCKET = 'shree-pos-images';

// ============================================================
//  IMAGE STORAGE
// ============================================================

// Upload a base64 image to Supabase Storage, return public URL
export async function uploadImage(base64DataUrl, folder = 'products') {
  try {
    // Convert base64 to blob
    const res       = await fetch(base64DataUrl);
    const blob      = await res.blob();
    const ext       = blob.type.includes('png') ? 'png' : 'jpg';
    const fileName  = `${folder}/${Date.now()}.${ext}`;

    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(fileName, blob, { contentType: blob.type, upsert: true });

    if (error) throw error;

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(fileName);
    return data.publicUrl;
  } catch (err) {
    console.error('uploadImage error:', err);
    return base64DataUrl; // fallback — keep base64 if upload fails
  }
}

// Delete an image from storage by its public URL
export async function deleteImage(publicUrl) {
  try {
    const path = publicUrl.split(`/${BUCKET}/`)[1];
    if (!path) return;
    await supabase.storage.from(BUCKET).remove([path]);
  } catch (err) {
    console.error('deleteImage error:', err);
  }
}

// ── INVOICE STORAGE ──
const INVOICES_BUCKET = 'shree-pos-invoices';      // Private internal records
const PUBLIC_BUCKET   = 'shree-pos-public-bills'; // Publicly shared bills

// Upload an invoice PDF blob to Supabase Storage
// If 'isPublic' is true, it uploads to the public sharing bucket
export async function uploadInvoice(pdfBlob, fileName, isPublic = false) {
  try {
    const bucket = isPublic ? PUBLIC_BUCKET : INVOICES_BUCKET;
    const { error } = await supabase.storage
      .from(bucket)
      .upload(fileName, pdfBlob, { contentType: 'application/pdf', upsert: true });

    if (error) throw error;

    const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
    return data.publicUrl;
  } catch (err) {
    console.error('uploadInvoice error:', err);
    return null;
  }
}

// Delete an invoice from storage by its public URL
export async function deleteInvoice(publicUrl) {
  try {
    if (!publicUrl) return;
    // Determine bucket from URL
    const bucket = publicUrl.includes(PUBLIC_BUCKET) ? PUBLIC_BUCKET : INVOICES_BUCKET;
    const path = publicUrl.split(`/${bucket}/`)[1];
    if (!path) return;
    await supabase.storage.from(bucket).remove([path]);
  } catch (err) {
    console.error('deleteInvoice error:', err);
  }
}

// ============================================================
//  PRODUCTS
// ============================================================
export async function fetchProducts() {
  const { data, error } = await supabase
    .from('products')
    .select('*, product_variants(*)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function insertProduct(product) {
  // Upload image to Storage if it's base64
  let image = product.image || null;
  if (image && image.startsWith('data:')) {
    image = await uploadImage(image, 'products');
  }

  const { data, error } = await supabase
    .from('products')
    .insert([{ ...product, image }])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateProductDB(id, updates) {
  // Upload image if base64
  if (updates.image && updates.image.startsWith('data:')) {
    updates.image = await uploadImage(updates.image, 'products');
  }

  const { data, error } = await supabase
    .from('products')
    .update(updates)
    .eq('id', id)
    .select()
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function deleteProductDB(id) {
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) throw error;
}

export async function decrementProductStock(id, qty, variantId = null) {
  // Use RPC for atomic decrement
  const { data, error } = await supabase.rpc('decrement_stock', {
    product_id: id,
    amount: qty,
    v_id: variantId,
  });
  if (error) {
    // Fallback: fetch then update (simplified fallback, only root qty)
    const { data: p } = await supabase.from('products').select('qty').eq('id', id).single();
    await supabase.from('products').update({ qty: Math.max(0, (p?.qty || 0) - qty) }).eq('id', id);
    if (variantId) {
      const { data: v } = await supabase.from('product_variants').select('qty').eq('id', variantId).single();
      await supabase.from('product_variants').update({ qty: Math.max(0, (v?.qty || 0) - qty) }).eq('id', variantId);
    }
  }
  return data;
}

export async function incrementProductStock(id, qty, variantId = null) {
  // Use RPC for atomic increment
  const { data, error } = await supabase.rpc('increment_stock', {
    product_id: id,
    amount: qty,
    v_id: variantId,
  });
  if (error) {
    // Fallback: fetch then update (simplified fallback, only root qty)
    const { data: p } = await supabase.from('products').select('qty').eq('id', id).single();
    await supabase.from('products').update({ qty: (p?.qty || 0) + qty }).eq('id', id);
    if (variantId) {
      const { data: v } = await supabase.from('product_variants').select('qty').eq('id', variantId).single();
      await supabase.from('product_variants').update({ qty: (v?.qty || 0) + qty }).eq('id', variantId);
    }
  }
  return data;
}

// ============================================================
//  BILLS
// ============================================================
export async function fetchBills() {
  const { data, error } = await supabase
    .from('bills')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function insertBill(bill) {
  const { data, error } = await supabase
    .from('bills')
    .insert([bill])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteBillDB(id) {
  const { error } = await supabase.from('bills').delete().eq('id', id);
  if (error) throw error;
}

export async function updateBillDB(id, updates) {
  const dbUpdates = {};
  if (updates.customerName    !== undefined) dbUpdates.customer_name    = updates.customerName;
  if (updates.customerPhone   !== undefined) dbUpdates.customer_phone   = updates.customerPhone;
  if (updates.customerAddress !== undefined) dbUpdates.customer_address = updates.customerAddress;
  if (updates.paymentMethod   !== undefined) dbUpdates.payment_method   = updates.paymentMethod;
  if (updates.items           !== undefined) dbUpdates.items            = typeof updates.items === 'string' ? updates.items : JSON.stringify(updates.items);
  if (updates.subtotal        !== undefined) dbUpdates.subtotal         = updates.subtotal;
  if (updates.discount        !== undefined) dbUpdates.discount         = updates.discount;
  if (updates.discountDisplay !== undefined) dbUpdates.discount_display = updates.discountDisplay;
  if (updates.discountType    !== undefined) dbUpdates.discount_type    = updates.discountType;
  if (updates.tax             !== undefined) dbUpdates.tax             = updates.tax;
  if (updates.taxAmount       !== undefined) dbUpdates.tax_amount       = updates.taxAmount;
  if (updates.roundOff        !== undefined) dbUpdates.round_off        = updates.roundOff;
  if (updates.round_off       !== undefined) dbUpdates.round_off        = updates.round_off;
  if (updates.grandTotal      !== undefined) dbUpdates.grand_total      = updates.grandTotal;
  if (updates.pdf_url         !== undefined) dbUpdates.pdf_url         = updates.pdf_url;
  if (updates.pdfUrl          !== undefined) dbUpdates.pdf_url         = updates.pdfUrl;
  if (updates.invoiceNo       !== undefined) dbUpdates.invoice_no      = updates.invoiceNo;
  if (updates.invoice_no      !== undefined) dbUpdates.invoice_no      = updates.invoice_no;
  if (updates.isQuotation     !== undefined) dbUpdates.is_quotation    = updates.isQuotation;
  if (updates.is_quotation    !== undefined) dbUpdates.is_quotation    = updates.is_quotation;
  if (updates.showGstin       !== undefined) dbUpdates.show_gstin       = updates.showGstin;
  if (updates.show_gstin      !== undefined) dbUpdates.show_gstin       = updates.show_gstin;
  if (updates.created_at      !== undefined) dbUpdates.created_at      = updates.created_at;
  if (updates.createdAt       !== undefined) dbUpdates.created_at      = updates.createdAt;

  const { data, error } = await supabase
    .from('bills')
    .update(dbUpdates)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ============================================================
//  EXPENSES
// ============================================================
export async function fetchExpenses() {
  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .order('date', { ascending: false });
  if (error) throw error;
  return data;
}

export async function insertExpense(expense) {
  // Upload attachment if base64
  let attachment = expense.attachment || null;
  if (attachment && attachment.startsWith('data:')) {
    attachment = await uploadImage(attachment, 'expenses');
  }

  const { data, error } = await supabase
    .from('expenses')
    .insert([{ ...expense, attachment }])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateExpenseDB(id, updates) {
  // Upload attachment if base64
  let attachment = updates.attachment;
  if (attachment && attachment.startsWith('data:')) {
    attachment = await uploadImage(attachment, 'expenses');
  }

  const { data, error } = await supabase
    .from('expenses')
    .update({ ...updates, attachment })
    .eq('id', id)
    .select()
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function deleteExpenseDB(id) {
  const { error } = await supabase.from('expenses').delete().eq('id', id);
  if (error) throw error;
}

// ============================================================
//  CUSTOMERS
// ============================================================
export async function fetchCustomers() {
  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function upsertCustomer(customer) {
  const { data, error } = await supabase
    .from('customers')
    .upsert([customer], { onConflict: 'phone' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ============================================================
//  CATEGORIES
// ============================================================
export async function fetchCategories() {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('type', { ascending: true });
  if (error) throw error;
  return data;
}

export async function insertCategory(name, type) {
  const { data, error } = await supabase
    .from('categories')
    .insert([{ name, type }])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteCategoryDB(name, type) {
  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('name', name)
    .eq('type', type);
  if (error) throw error;
}

// ============================================================
//  SETTINGS
// ============================================================
export async function fetchSettings() {
  const { data, error } = await supabase
    .from('settings')
    .select('*')
    .eq('id', 1)
    .single();
  if (error && error.code !== 'PGRST116') throw error; // PGRST116 = not found
  return data;
}

export async function saveSettings(settings) {
  // Upload logo if base64
  let logo  = settings.logo  || null;
  let upiQr = settings.upiQr || null;

  if (logo  && logo.startsWith('data:'))  logo  = await uploadImage(logo,  'settings');
  if (upiQr && upiQr.startsWith('data:')) upiQr = await uploadImage(upiQr, 'settings');

  const { data, error } = await supabase
    .from('settings')
    .upsert([{ id: 1, ...settings, logo, upiQr }])
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ============================================================
//  REAL-TIME SUBSCRIPTIONS
// ============================================================
export function subscribeToProducts(callback) {
  return supabase
    .channel('products-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, callback)
    .subscribe();
}

export function subscribeToBills(callback) {
  return supabase
    .channel('bills-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'bills' }, callback)
    .subscribe();
}

export function subscribeToExpenses(callback) {
  return supabase
    .channel('expenses-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, callback)
    .subscribe();
}

// ============================================================
//  NOTES
// ============================================================
export async function fetchNotes() {
  const { data, error } = await supabase
    .from('notes')
    .select('*')
    .order('pinned', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function insertNote(note) {
  const { data, error } = await supabase
    .from('notes')
    .insert([note])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateNoteDB(id, updates) {
  const { data, error } = await supabase
    .from('notes')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteNoteDB(id) {
  const { error } = await supabase.from('notes').delete().eq('id', id);
  if (error) throw error;
}

export function subscribeToNotes(callback) {
  return supabase
    .channel('notes-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'notes' }, callback)
    .subscribe();
}

// ============================================================
//  STOCK HISTORY
// ============================================================
export async function fetchStockHistory(productId) {
  const { data, error } = await supabase
    .from('stock_history')
    .select('*, suppliers(name), product_variants(label)')
    .eq('product_id', productId)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) throw error;
  return data;
}

export async function insertStockHistory(entry) {
  const { data, error } = await supabase
    .from('stock_history')
    .insert([{
      product_id:  entry.product_id,
      variant_id:  entry.variant_id  || null,
      change_qty:  entry.change_qty,
      reason:      entry.reason      || 'manual',
      note:        entry.note        || null,
      supplier_id: entry.supplier_id ? Number(entry.supplier_id) : null,
      unit_cost:   entry.unit_cost   || 0,
      batch_no:    entry.batch_no    || null,
    }])
    .select()
    .maybeSingle(); // Avoid crash on empty result
  if (error) throw error;
  return data;
}

// ============================================================
//  SUPPLIERS
// ============================================================
export async function fetchSuppliers() {
  const { data, error } = await supabase
    .from('suppliers')
    .select('*')
    .order('name', { ascending: true });
  if (error) throw error;
  return data;
}

export async function insertSupplier(supplier) {
  const { data, error } = await supabase
    .from('suppliers')
    .insert([supplier])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateSupplierDB(id, updates) {
  const { data, error } = await supabase
    .from('suppliers')
    .update(updates)
    .eq('id', id)
    .select()
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function deleteSupplierDB(id) {
  const { error } = await supabase.from('suppliers').delete().eq('id', id);
  if (error) throw error;
}

export function subscribeToSuppliers(callback) {
  return supabase
    .channel('suppliers-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'suppliers' }, callback)
    .subscribe();
}

// ============================================================
//  VARIANTS
// ============================================================
export async function fetchVariants(productId) {
  const { data, error } = await supabase
    .from('product_variants')
    .select('*')
    .eq('product_id', productId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data;
}

export async function insertVariant(variant) {
  const { data, error } = await supabase
    .from('product_variants')
    .insert([variant])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateVariantDB(id, updates) {
  // Use 'upsert' instead of update to handle legacy JSON variations 
  // that haven't been moved to the relational table yet.
  const { data, error } = await supabase
    .from('product_variants')
    .upsert({ id, ...updates }, { onConflict: 'id' }) 
    .select()
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function deleteVariantDB(id) {
  const { error } = await supabase.from('product_variants').delete().eq('id', id);
  if (error) throw error;
}

// ============================================================
//  RETURN LOGS (Returns & Defects)
// ============================================================
export async function fetchReturnLogs() {
  const { data, error } = await supabase
    .from('return_logs')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function insertReturnLog(log) {
  // Handle multiple image uploads if they are base64
  const processedImages = [];
  if (log.images && Array.isArray(log.images)) {
    for (const img of log.images) {
      if (img.startsWith('data:')) {
        const url = await uploadImage(img, 'defects');
        processedImages.push(url);
      } else {
        processedImages.push(img);
      }
    }
  }

  const { data, error } = await supabase
    .from('return_logs')
    .insert([{ ...log, images: processedImages }])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateReturnLogDB(id, updates) {
  const dbUpdates = {};
  
  if (updates.status !== undefined) dbUpdates.status = updates.status;
  if (updates.notes  !== undefined) dbUpdates.notes  = updates.notes;
  if (updates.inspectionRemarks !== undefined) dbUpdates.inspection_remarks = updates.inspectionRemarks;
  if (updates.customerName !== undefined) dbUpdates.customer_name = updates.customerName;

  // Handle image uploads in updates
  if (updates.images && Array.isArray(updates.images)) {
    const processedImages = [];
    for (const img of updates.images) {
      if (img.startsWith('data:')) {
        const url = await uploadImage(img, 'defects');
        processedImages.push(url);
      } else {
        processedImages.push(img);
      }
    }
    dbUpdates.images = processedImages;
  }

  const { data, error } = await supabase
    .from('return_logs')
    .update(dbUpdates)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}
export function subscribeToReturnLogs(callback) {
  return supabase
    .channel('return-logs-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'return_logs' }, callback)
    .subscribe();
}
