-- ============================================================
--  MIGRATION 004 — STOCK REPLENISHMENT
--  Run in: Supabase Dashboard → SQL Editor → New Query → Run
-- ============================================================

-- ── FUNCTION: Safe Stock Increment ──
-- Increment stock by a specific amount.
CREATE OR REPLACE FUNCTION increment_stock(product_id BIGINT, amount INTEGER)
RETURNS VOID AS $$
  UPDATE products
  SET qty = qty + amount
  WHERE id = product_id;
$$ LANGUAGE SQL;

-- ── Ensure RLS allows the 'authenticated' role to call RPCs ──
-- (This should already be covered by the Master Access policy if tables are correctly configured)

-- ── NOTE ON RESETTING BILL COUNTER ──
-- To reset your invoice numbering to SH-00001, run the following command separately:
-- TRUNCATE TABLE bills RESTART IDENTITY;
