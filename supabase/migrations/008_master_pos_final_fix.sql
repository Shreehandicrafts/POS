-- ============================================================
-- 008_MASTER_POS_FINAL_FIX.sql
-- Run this in Supabase SQL Editor to fix ALL schema and permission errors.
-- ============================================================

-- 1. Create 'product_variants' Table (if missing)
CREATE TABLE IF NOT EXISTS product_variants (
  id         BIGSERIAL PRIMARY KEY,
  product_id BIGINT REFERENCES products(id) ON DELETE CASCADE,
  label      TEXT NOT NULL,
  qty        INTEGER DEFAULT 0,
  low_stock_threshold INTEGER DEFAULT 5,
  cost_price NUMERIC(10,2) DEFAULT 0,
  sale_price NUMERIC(10,2) DEFAULT 0,
  profit_margin NUMERIC(6,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create 'suppliers' Table (if missing)
CREATE TABLE IF NOT EXISTS suppliers (
  id         BIGSERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  phone      TEXT,
  email      TEXT,
  address    TEXT,
  category   TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Sync 'stock_history' Table
ALTER TABLE stock_history ADD COLUMN IF NOT EXISTS variant_id BIGINT REFERENCES product_variants(id) ON DELETE SET NULL;
ALTER TABLE stock_history ADD COLUMN IF NOT EXISTS supplier_id BIGINT REFERENCES suppliers(id) ON DELETE SET NULL;
ALTER TABLE stock_history ADD COLUMN IF NOT EXISTS unit_cost NUMERIC(10,2) DEFAULT 0;

-- 4. Sync 'expenses' Table
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS items JSONB DEFAULT '[]';

-- 5. Sync 'products' Table
ALTER TABLE products ADD COLUMN IF NOT EXISTS last_supplier_id BIGINT REFERENCES suppliers(id) ON DELETE SET NULL;

-- 6. PERMISSIONS REPAIR (CRITICAL for fixing 'Schema Cache' and ID errors)
-- Enable RLS on all relevant tables
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_history ENABLE ROW LEVEL SECURITY;

-- Drop and Recreate Policies (Universal Access for Development)
DROP POLICY IF EXISTS "Allow all public for variants" ON product_variants;
CREATE POLICY "Allow all public for variants" ON product_variants FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all public for suppliers" ON suppliers;
CREATE POLICY "Allow all public for suppliers" ON suppliers FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all public for stock_history" ON stock_history;
CREATE POLICY "Allow all public for stock_history" ON stock_history FOR ALL TO public USING (true) WITH CHECK (true);

-- Grant All Permissions to Anon/Authenticated for Tables
GRANT ALL ON TABLE product_variants TO anon, authenticated;
GRANT ALL ON TABLE suppliers TO anon, authenticated;
GRANT ALL ON TABLE stock_history TO anon, authenticated;
GRANT ALL ON TABLE expenses TO anon, authenticated;

-- CRITICAL: Grant sequence permissions so ID increments work
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- Refresh Schema Cache Hint (dummy select)
SELECT * FROM product_variants LIMIT 1;
