-- ============================================================
-- 012_FIX_STOCK_VARIANTS.sql
-- Fixes stock logic for bill creation/deletion by accounting for variants.
-- ============================================================

-- Function: Atomic stock decrement (updated to handle variants)
CREATE OR REPLACE FUNCTION decrement_stock(product_id BIGINT, amount INTEGER, v_id BIGINT DEFAULT NULL)
RETURNS VOID AS $$
BEGIN
  -- Update root product
  UPDATE products
  SET qty = GREATEST(0, qty - amount)
  WHERE id = product_id;

  -- Update variant if provided
  IF v_id IS NOT NULL THEN
    UPDATE product_variants
    SET qty = GREATEST(0, qty - amount)
    WHERE id = v_id;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Function: Atomic stock increment (updated to handle variants)
CREATE OR REPLACE FUNCTION increment_stock(product_id BIGINT, amount INTEGER, v_id BIGINT DEFAULT NULL)
RETURNS VOID AS $$
BEGIN
  -- Update root product
  UPDATE products
  SET qty = qty + amount
  WHERE id = product_id;

  -- Update variant if provided
  IF v_id IS NOT NULL THEN
    UPDATE product_variants
    SET qty = qty + amount
    WHERE id = v_id;
  END IF;
END;
$$ LANGUAGE plpgsql;
