-- Add weight and dimensions to product_variants table
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS weight TEXT;
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS dimensions TEXT;
