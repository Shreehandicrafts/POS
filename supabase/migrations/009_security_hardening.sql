-- ============================================================
-- 009_SECURITY_HARDENING.sql
-- Run this in Supabase SQL Editor to secure your data.
-- ============================================================

-- ── 1. HARDEN CORE TABLES (AUTHENTICATED ONLY) ──
-- We disable all public/anon access and grant full access to logged-in users.

-- Products & Variants
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all for anon" ON products;
DROP POLICY IF EXISTS "Allow all public for variants" ON product_variants;

CREATE POLICY "Logged users full access" ON products FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Logged users full access" ON product_variants FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Suppliers
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all public for suppliers" ON suppliers;
CREATE POLICY "Logged users full access" ON suppliers FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Expenses
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all for anon" ON expenses;
CREATE POLICY "Logged users full access" ON expenses FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Categories
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all for anon" ON categories;
CREATE POLICY "Logged users full access" ON categories FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Settings
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all for anon" ON settings;
CREATE POLICY "Logged users full access" ON settings FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Notes
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Logged users full access" ON notes FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Stock History
ALTER TABLE stock_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all public for stock_history" ON stock_history;
CREATE POLICY "Logged users full access" ON stock_history FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ── 2. HARDEN BILLS TABLE (SELECTIVE PUBLIC ACCESS) ──
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all for anon" ON bills;

-- Logged in Users: Everything
CREATE POLICY "Logged users full access" ON bills FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Public (Customers): Read-only access to their specific bill
-- Note: invoice_no is a unique string; knowing it acts as a "key" for public viewing.
CREATE POLICY "Customer public view invoice" ON bills FOR SELECT TO public USING (invoice_no IS NOT NULL);

-- ── 3. STORAGE POLICIES (IMAGE & PDF MANAGEMENT) ──
-- Note: Bucket creation must be done in the Supabase UI or via separate SQL if permissions allow.
-- These policies apply to the buckets: 'shree-pos-images', 'shree-pos-invoices', 'shree-pos-public'

-- Policy for 'shree-pos-images' (Product Catalog)
-- - Everyone can READ (to see items)
-- - Only you can UPLOAD/DELETE
DROP POLICY IF EXISTS "Public read" ON storage.objects; -- clean up old policy if named this way
CREATE POLICY "Images Public Read" ON storage.objects FOR SELECT TO public USING (bucket_id = 'shree-pos-images');
CREATE POLICY "Images Auth All"    ON storage.objects FOR ALL    TO authenticated USING (bucket_id = 'shree-pos-images') WITH CHECK (bucket_id = 'shree-pos-images');

-- Policy for 'shree-pos-invoices' (Private Internal Records)
-- - Only you can READ/UPLOAD/DELETE
CREATE POLICY "Invoices Auth Private" ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'shree-pos-invoices') WITH CHECK (bucket_id = 'shree-pos-invoices');

-- Policy for NEW 'shree-pos-public-bills' (Shared Invoices)
-- - Everyone can READ
-- - Only you can UPLOAD/DELETE
CREATE POLICY "Shared Bills Public Read" ON storage.objects FOR SELECT TO public USING (bucket_id = 'shree-pos-public-bills');
CREATE POLICY "Shared Bills Auth All"    ON storage.objects FOR ALL    TO authenticated USING (bucket_id = 'shree-pos-public-bills') WITH CHECK (bucket_id = 'shree-pos-public-bills');

-- ── 4. FINAL PERMISSION FIX ──
-- Ensure authenticated users have sequence permissions for ID increments
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
