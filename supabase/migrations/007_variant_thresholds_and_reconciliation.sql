-- ============================================================
-- 007_variant_thresholds_and_reconciliation.sql
-- ============================================================

-- 1. Update Product Variants to include stock tracking
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS qty INTEGER DEFAULT 0;
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS low_stock_threshold INTEGER DEFAULT 5;

-- 2. Update Stock History to track specific variants
ALTER TABLE stock_history ADD COLUMN IF NOT EXISTS variant_id BIGINT REFERENCES product_variants(id) ON DELETE SET NULL;

-- 3. Update Expenses to store line items for grouped reconciliation
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS items JSONB DEFAULT '[]';

-- 4. Enable RLS and Policies (Ensure public access for development)
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all for anon" ON product_variants;
CREATE POLICY "Allow all public for variants" ON product_variants FOR ALL TO public USING (true) WITH CHECK (true);

-- Grant permissions for sequences
GRANT ALL ON SEQUENCE product_variants_id_seq TO anon, authenticated;
