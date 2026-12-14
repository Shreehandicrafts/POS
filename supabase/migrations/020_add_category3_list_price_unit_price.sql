-- Add Category 3 to products
ALTER TABLE products ADD COLUMN IF NOT EXISTS category_3 TEXT;
