-- ============================================================
--  006 — SUPPLIERS & STOCK-IN MANAGEMENT
-- ============================================================

-- ── 1. SUPPLIERS TABLE ──
CREATE TABLE IF NOT EXISTS suppliers (
  id              BIGSERIAL PRIMARY KEY,
  name            TEXT NOT NULL,
  contact_person  TEXT,
  phone           TEXT,
  email           TEXT,
  address         TEXT,
  category        TEXT, -- Artisan, Wholesaler, etc.
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS and add basic policies
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all anon" ON suppliers FOR ALL TO anon USING (true) WITH CHECK (true);

-- ── 2. UPDATE STOCK_HISTORY ──
-- Add supplier_id (FK) and unit_cost to stock_history
ALTER TABLE stock_history ADD COLUMN IF NOT EXISTS supplier_id BIGINT REFERENCES suppliers(id) ON DELETE SET NULL;
ALTER TABLE stock_history ADD COLUMN IF NOT EXISTS unit_cost NUMERIC(10,2);

-- ── 3. UPDATE PRODUCTS ──
-- Optionally add last_supplier_id if you want to track who most recently supplied an item
ALTER TABLE products ADD COLUMN IF NOT EXISTS last_supplier_id BIGINT REFERENCES suppliers(id) ON DELETE SET NULL;

-- ── Seed initial suppliers ──
INSERT INTO suppliers (name, category) VALUES
  ('Artisan Ravi', 'Woodwork'),
  ('Brass Creations', 'Metalwork'),
  ('Local Handicraft Co', 'General')
ON CONFLICT (id) DO NOTHING;
