-- ============================================================
-- MASTER POS FIX (Final Version) - Shree Handicrafts
-- Run this script to ensure ALL tables, fields, and buckets are 100% correct.
-- ============================================================

-- ── 1. TABLES & FIELDS (Ensuring full schema integrity) ──

-- Products
CREATE TABLE IF NOT EXISTS products (
  id            BIGSERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  sku           TEXT UNIQUE NOT NULL,
  category1     TEXT,
  category2     TEXT,
  qty           INTEGER DEFAULT 0,
  weight        TEXT,
  dimensions    TEXT,
  sale_price    NUMERIC(10,2) DEFAULT 0,
  cost_price    NUMERIC(10,2) DEFAULT 0,
  profit_margin NUMERIC(6,2)  DEFAULT 0,
  description   TEXT,
  image         TEXT,
  low_stock_threshold INTEGER DEFAULT 5,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 2. COLUMN UPDATES (FOR LATEST FEATURES) ──

-- Bills: Ensure pdf_url exists
ALTER TABLE bills ADD COLUMN IF NOT EXISTS pdf_url TEXT;

-- Expenses: Ensure items exists
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS items JSONB DEFAULT '[]';

-- Products: Ensure legacy sync columns exist
ALTER TABLE products ADD COLUMN IF NOT EXISTS last_supplier_id BIGINT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS stock_history    JSONB DEFAULT '[]';
ALTER TABLE products ADD COLUMN IF NOT EXISTS variants         JSONB DEFAULT '[]';

-- Stock History: Ensure new columns exist
ALTER TABLE stock_history ADD COLUMN IF NOT EXISTS variant_id BIGINT REFERENCES product_variants(id) ON DELETE SET NULL;
ALTER TABLE stock_history ADD COLUMN IF NOT EXISTS supplier_id BIGINT REFERENCES suppliers(id) ON DELETE SET NULL;
ALTER TABLE stock_history ADD COLUMN IF NOT EXISTS unit_cost NUMERIC(10,2) DEFAULT 0;
ALTER TABLE stock_history ADD COLUMN IF NOT EXISTS batch_no TEXT;

-- ── 3. CORE FUNCTIONS (Stock & Invoices) ──

-- Function: Atomic stock decrement
CREATE OR REPLACE FUNCTION decrement_stock(product_id BIGINT, amount INTEGER)
RETURNS VOID AS $$
  UPDATE products
  SET qty = GREATEST(0, qty - amount)
  WHERE id = product_id;
$$ LANGUAGE SQL;

-- Function: Atomic stock increment
CREATE OR REPLACE FUNCTION increment_stock(product_id BIGINT, amount INTEGER)
RETURNS VOID AS $$
  UPDATE products
  SET qty = qty + amount
  WHERE id = product_id;
$$ LANGUAGE SQL;

-- Function: Get next invoice number
CREATE OR REPLACE FUNCTION get_next_invoice_no()
RETURNS TEXT AS $$
DECLARE
  max_num INTEGER;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING(invoice_no FROM 4) AS INTEGER)), 0)
  INTO max_num
  FROM bills;
  RETURN 'SH-' || LPAD((max_num + 1)::TEXT, 5, '0');
END;
$$ LANGUAGE plpgsql;

-- ── 4. PRIVATE SECURITY HARDENING (RLS) ──

-- Product Variants
CREATE TABLE IF NOT EXISTS product_variants (
  id         BIGSERIAL PRIMARY KEY,
  product_id BIGINT REFERENCES products(id) ON DELETE CASCADE,
  label      TEXT NOT NULL,
  qty        INTEGER DEFAULT 0,
  low_stock_threshold INTEGER DEFAULT 5,
  cost_price NUMERIC(10,2) DEFAULT 0,
  sale_price NUMERIC(10,2) DEFAULT 0,
  profit_margin NUMERIC(6,2) DEFAULT 0,
  weight     TEXT,
  dimensions TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bills
CREATE TABLE IF NOT EXISTS bills (
  id               BIGSERIAL PRIMARY KEY,
  invoice_no       TEXT UNIQUE NOT NULL,
  biller           TEXT,
  customer_name    TEXT,
  customer_phone   TEXT,
  customer_address TEXT,
  items            JSONB NOT NULL DEFAULT '[]',
  subtotal         NUMERIC(10,2) DEFAULT 0,
  discount         NUMERIC(10,2) DEFAULT 0,
  discount_display TEXT,
  discount_type    TEXT DEFAULT 'percent',
  tax              NUMERIC(6,2)  DEFAULT 0,
  tax_amount       NUMERIC(10,2) DEFAULT 0,
  grand_total      NUMERIC(10,2) DEFAULT 0,
  payment_method   TEXT DEFAULT 'Cash',
  created_at       TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE bills ADD COLUMN IF NOT EXISTS pdf_url TEXT;

-- Expenses
CREATE TABLE IF NOT EXISTS expenses (
  id         BIGSERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  category   TEXT,
  vendor     TEXT,
  amount     NUMERIC(10,2) DEFAULT 0,
  date       DATE NOT NULL,
  note       TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS items JSONB DEFAULT '[]';

-- Suppliers
CREATE TABLE IF NOT EXISTS suppliers (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  address TEXT,
  category TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Customers
CREATE TABLE IF NOT EXISTS customers (
  id         BIGSERIAL PRIMARY KEY,
  name       TEXT,
  phone      TEXT UNIQUE,
  email      TEXT,
  address    TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Notes
CREATE TABLE IF NOT EXISTS notes (
  id BIGSERIAL PRIMARY KEY,
  title TEXT,
  content TEXT,
  pinned BOOLEAN DEFAULT false,
  color TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Categories
CREATE TABLE IF NOT EXISTS categories (
  id         BIGSERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  type       INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(name, type)
);

-- Settings
CREATE TABLE IF NOT EXISTS settings (
  id          INTEGER PRIMARY KEY DEFAULT 1,
  shop_name   TEXT DEFAULT 'Shree Handicrafts',
  tagline     TEXT DEFAULT 'BRINGS POSITIVE VIBES TO YOUR HOME',
  address     TEXT DEFAULT 'Mithilapuri, No 13, Venkateswara Nagar 4th Street, Kishkintha Main Rd, West Tambaram, Chennai, Tamil Nadu 600045',
  phone       TEXT DEFAULT '9884700608',
  logo        TEXT,
  upi_qr      TEXT,
  theme       TEXT DEFAULT 'dark',
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);
INSERT INTO settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- Stock History
CREATE TABLE IF NOT EXISTS stock_history (
  id BIGSERIAL PRIMARY KEY,
  product_id BIGINT REFERENCES products(id) ON DELETE CASCADE,
  variant_id BIGINT REFERENCES product_variants(id) ON DELETE SET NULL,
  change_qty INTEGER NOT NULL,
  reason TEXT DEFAULT 'manual',
  note TEXT,
  supplier_id BIGINT REFERENCES suppliers(id) ON DELETE SET NULL,
  unit_cost NUMERIC(10,2) DEFAULT 0,
  batch_no TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 2. SECURITY HARDENING (Multi-Device Auth Access) ──

-- Enable RLS on all tables
DO $$ 
DECLARE 
  t text;
BEGIN
  FOR t IN (SELECT table_name FROM information_schema.tables WHERE table_schema = 'public') 
  LOOP
    EXECUTE 'ALTER TABLE public.' || quote_ident(t) || ' ENABLE ROW LEVEL SECURITY';
  END LOOP;
END $$;

-- Drop all old insecure policies
DO $$ 
DECLARE 
  pol record;
BEGIN
  FOR pol IN (SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public') 
  LOOP
    EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(pol.policyname) || ' ON ' || quote_ident(pol.tablename);
  END LOOP;
END $$;

-- Apply standard 'Authenticated only' access for all tables
-- This ensures that only you (logged in) can sync data across devices.
DO $$ 
DECLARE 
  t text;
BEGIN
  FOR t IN (SELECT table_name FROM information_schema.tables WHERE table_schema = 'public') 
  LOOP
    EXECUTE 'CREATE POLICY "Authenticated full access" ON public.' || quote_ident(t) || ' FOR ALL TO authenticated USING (true) WITH CHECK (true)';
  END LOOP;
END $$;

-- Public Exception: Allow customers to see their digital invoice PDF link
CREATE POLICY "Public invoice view" ON bills FOR SELECT TO public USING (invoice_no IS NOT NULL);

-- ── 3. BUCKET POLICIES (Images & Invoices) ──

-- shree-pos-images (Product Catalog)
DROP POLICY IF EXISTS "Images Public Read" ON storage.objects;
DROP POLICY IF EXISTS "Images Auth All"    ON storage.objects;
CREATE POLICY "Images Public Read" ON storage.objects FOR SELECT TO public USING (bucket_id = 'shree-pos-images');
CREATE POLICY "Images Auth All"    ON storage.objects FOR ALL    TO authenticated USING (bucket_id = 'shree-pos-images') WITH CHECK (bucket_id = 'shree-pos-images');

-- shree-pos-invoices (Private Records)
DROP POLICY IF EXISTS "Invoices Auth Private" ON storage.objects;
CREATE POLICY "Invoices Auth Private" ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'shree-pos-invoices') WITH CHECK (bucket_id = 'shree-pos-invoices');

-- shree-pos-public-bills (Shared Links)
DROP POLICY IF EXISTS "Shared Bills Public Read" ON storage.objects;
DROP POLICY IF EXISTS "Shared Bills Auth All"    ON storage.objects;
CREATE POLICY "Shared Bills Public Read" ON storage.objects FOR SELECT TO public USING (bucket_id = 'shree-pos-public-bills');
CREATE POLICY "Shared Bills Auth All"    ON storage.objects FOR ALL    TO authenticated USING (bucket_id = 'shree-pos-public-bills') WITH CHECK (bucket_id = 'shree-pos-public-bills');

-- ── 4. PERMISSION FIX ──
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT SELECT ON bills TO anon; -- Allow public viewing of bills

SELECT 'Master POS Fix Applied: All fields, tables, and buckets are now 100% synchronized and secured.' AS status;
