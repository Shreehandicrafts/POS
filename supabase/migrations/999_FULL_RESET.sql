-- ============================================================
-- FULL RESET — Shree Handicrafts POS
-- WARNING: Permanently deletes ALL data and ensures schema is up-to-date.
-- Run in Supabase SQL Editor > New Query > Run
-- ============================================================

-- ── 1. SCHEMA UPDATES (Ensure latest columns/functions exist) ──

-- Support for Quotations
ALTER TABLE bills ADD COLUMN IF NOT EXISTS is_quotation BOOLEAN DEFAULT false;

-- Support for Round Off
ALTER TABLE bills ADD COLUMN IF NOT EXISTS round_off NUMERIC DEFAULT 0;

-- Support for Supplier Notes
ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS notes TEXT;

-- Support for Restock Date
ALTER TABLE products ADD COLUMN IF NOT EXISTS restock_date DATE;
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS restock_date DATE;

-- Support for Variant Dimensions & Weight
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS weight TEXT;
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS dimensions TEXT;

-- Support for Batch Numbers in Stock History
ALTER TABLE stock_history ADD COLUMN IF NOT EXISTS batch_no TEXT;

-- Support for Expense Attachments & Payment Mode
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS attachment TEXT;
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS payment_mode TEXT;

-- Support for Optional GSTIN Display (global default)
ALTER TABLE settings ADD COLUMN IF NOT EXISTS show_gstin BOOLEAN DEFAULT true;

-- Support for Optional GSTIN Display on individual bills
ALTER TABLE bills ADD COLUMN IF NOT EXISTS show_gstin BOOLEAN DEFAULT true;

-- Support for Category 3, List Price / MRP & Unit Price
ALTER TABLE products ADD COLUMN IF NOT EXISTS category_3 TEXT;


-- Function for Quotation Numbering
CREATE OR REPLACE FUNCTION get_next_quotation_no()
RETURNS TEXT AS $$
DECLARE
  max_num INTEGER;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING(invoice_no FROM 4) AS INTEGER)), 0)
  INTO max_num
  FROM bills
  WHERE is_quotation = true;
  RETURN 'QT-' || LPAD((max_num + 1)::TEXT, 5, '0');
END;
$$ LANGUAGE plpgsql;

-- Function: Atomic stock decrement
CREATE OR REPLACE FUNCTION decrement_stock(product_id BIGINT, amount INTEGER, v_id BIGINT DEFAULT NULL)
RETURNS VOID AS $$
BEGIN
  UPDATE products SET qty = GREATEST(0, qty - amount) WHERE id = product_id;
  IF v_id IS NOT NULL THEN
    UPDATE product_variants SET qty = GREATEST(0, qty - amount) WHERE id = v_id;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Function: Atomic stock increment
CREATE OR REPLACE FUNCTION increment_stock(product_id BIGINT, amount INTEGER, v_id BIGINT DEFAULT NULL)
RETURNS VOID AS $$
BEGIN
  UPDATE products SET qty = qty + amount WHERE id = product_id;
  IF v_id IS NOT NULL THEN
    UPDATE product_variants SET qty = qty + amount WHERE id = v_id;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- ── 2. DATA RESET (Clear all records) ──

-- Disable FK checks temporarily
SET session_replication_role = 'replica';

-- Clear all tables in dependency order
TRUNCATE TABLE return_logs      RESTART IDENTITY CASCADE;
TRUNCATE TABLE notes            RESTART IDENTITY CASCADE;
TRUNCATE TABLE stock_history    RESTART IDENTITY CASCADE;
TRUNCATE TABLE product_variants RESTART IDENTITY CASCADE;
TRUNCATE TABLE bills            RESTART IDENTITY CASCADE;
TRUNCATE TABLE expenses         RESTART IDENTITY CASCADE;
TRUNCATE TABLE customers        RESTART IDENTITY CASCADE;
TRUNCATE TABLE suppliers        RESTART IDENTITY CASCADE;
TRUNCATE TABLE products         RESTART IDENTITY CASCADE;
TRUNCATE TABLE categories       RESTART IDENTITY CASCADE;

-- Re-enable FK checks
SET session_replication_role = 'origin';

-- Confirm
SELECT 'Reset complete. Schema synchronized and ALL data (including Categories) cleared.' AS status;
