-- Add payment_mode support to expenses
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS payment_mode TEXT;
