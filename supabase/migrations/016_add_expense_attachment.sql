-- Add attachment support to expenses
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS attachment TEXT;
