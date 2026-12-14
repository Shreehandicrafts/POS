-- Add batch_no to stock_history
ALTER TABLE stock_history ADD COLUMN IF NOT EXISTS batch_no TEXT;
