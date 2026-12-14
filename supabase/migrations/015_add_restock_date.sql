-- Add restock_date to products and product_variants
ALTER TABLE products ADD COLUMN IF NOT EXISTS restock_date DATE;
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS restock_date DATE;
