-- Product Variants
CREATE TABLE IF NOT EXISTS product_variants (
  id         BIGSERIAL PRIMARY KEY,
  product_id BIGINT REFERENCES products(id) ON DELETE CASCADE,
  label      TEXT NOT NULL,
  cost_price NUMERIC(10,2) DEFAULT 0,
  sale_price NUMERIC(10,2) DEFAULT 0,
  profit_margin NUMERIC(6,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all anon" ON product_variants FOR ALL TO anon USING (true) WITH CHECK (true);

-- Stock History
CREATE TABLE IF NOT EXISTS stock_history (
  id         BIGSERIAL PRIMARY KEY,
  product_id BIGINT REFERENCES products(id) ON DELETE CASCADE,
  change_qty INTEGER NOT NULL,
  reason     TEXT DEFAULT 'manual',
  note       TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE stock_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all anon" ON stock_history FOR ALL TO anon USING (true) WITH CHECK (true);

-- Add report_email to settings if not exists
ALTER TABLE settings ADD COLUMN IF NOT EXISTS report_email TEXT;
