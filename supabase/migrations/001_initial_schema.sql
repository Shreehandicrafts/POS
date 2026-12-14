-- ============================================================
--  SHREE HANDICRAFTS POS — SUPABASE DATABASE SETUP
--  Run this entire file in:
--  Supabase Dashboard → SQL Editor → New Query → Run
-- ============================================================

-- ── PRODUCTS ──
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
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── CUSTOMERS ──
CREATE TABLE IF NOT EXISTS customers (
  id         BIGSERIAL PRIMARY KEY,
  name       TEXT,
  phone      TEXT UNIQUE,
  address    TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── BILLS ──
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

-- ── EXPENSES ──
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

-- ── CATEGORIES ──
CREATE TABLE IF NOT EXISTS categories (
  id         BIGSERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  type       INTEGER NOT NULL, -- 1 = Category1, 2 = Category2
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(name, type)
);

-- ── SETTINGS ──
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

-- Insert default settings row
INSERT INTO settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- ── Seed default categories ──
INSERT INTO categories (name, type) VALUES
  ('Figurines', 1), ('Idols', 1), ('Décor', 1), ('Artefacts', 1),
  ('Small', 2), ('Medium', 2), ('Large', 2), ('Antique', 2), ('Modern', 2)
ON CONFLICT (name, type) DO NOTHING;

-- ── FUNCTION: atomic stock decrement ──
CREATE OR REPLACE FUNCTION decrement_stock(product_id BIGINT, amount INTEGER)
RETURNS VOID AS $$
  UPDATE products
  SET qty = GREATEST(0, qty - amount)
  WHERE id = product_id;
$$ LANGUAGE SQL;

-- ── FUNCTION: get next invoice number ──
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

-- ── ROW LEVEL SECURITY (open for now, lock down when adding Auth) ──
ALTER TABLE products   ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers  ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills      ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses   ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings   ENABLE ROW LEVEL SECURITY;

-- Allow all operations for anon key (single-user app, no auth yet)
CREATE POLICY "Allow all for anon" ON products   FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for anon" ON customers  FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for anon" ON bills      FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for anon" ON expenses   FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for anon" ON categories FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for anon" ON settings   FOR ALL TO anon USING (true) WITH CHECK (true);

-- ── STORAGE BUCKET ──
-- Run this separately if bucket doesn't exist:
-- INSERT INTO storage.buckets (id, name, public) VALUES ('shree-pos-images', 'shree-pos-images', true);
-- CREATE POLICY "Public read" ON storage.objects FOR SELECT TO anon USING (bucket_id = 'shree-pos-images');
-- CREATE POLICY "Allow upload" ON storage.objects FOR INSERT TO anon WITH CHECK (bucket_id = 'shree-pos-images');
-- CREATE POLICY "Allow delete" ON storage.objects FOR DELETE TO anon USING (bucket_id = 'shree-pos-images');
