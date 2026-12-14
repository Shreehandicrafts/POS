-- ============================================================
--  MIGRATION 002 — Stock History, Product Variants, Notes
--  Run in: Supabase Dashboard → SQL Editor → New Query → Run
-- ============================================================

-- ── NOTES ──
CREATE TABLE IF NOT EXISTS notes (
  id         BIGSERIAL PRIMARY KEY,
  title      TEXT,
  content    TEXT,
  size       TEXT DEFAULT 'Normal',
  pinned     BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all for anon" ON notes FOR ALL TO anon USING (true) WITH CHECK (true);

-- ── STOCK HISTORY ──
CREATE TABLE IF NOT EXISTS stock_history (
  id         BIGSERIAL PRIMARY KEY,
  product_id BIGINT REFERENCES products(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,  -- 'add', 'sale', 'manual'
  qty        INTEGER NOT NULL,
  note       TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE stock_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all for anon" ON stock_history FOR ALL TO anon USING (true) WITH CHECK (true);

-- ── PRODUCT VARIANTS ──
CREATE TABLE IF NOT EXISTS product_variants (
  id            BIGSERIAL PRIMARY KEY,
  product_id    BIGINT REFERENCES products(id) ON DELETE CASCADE,
  label         TEXT NOT NULL,  -- Size / Colour label
  cost_price    NUMERIC(10,2) DEFAULT 0,
  sale_price    NUMERIC(10,2) DEFAULT 0,
  profit_margin NUMERIC(6,2)  DEFAULT 0,
  qty           INTEGER DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all for anon" ON product_variants FOR ALL TO anon USING (true) WITH CHECK (true);

-- ── Add email field to settings ──
ALTER TABLE settings ADD COLUMN IF NOT EXISTS report_email TEXT;
