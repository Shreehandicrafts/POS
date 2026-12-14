-- Add customer_name to return_logs
ALTER TABLE public.return_logs ADD COLUMN IF NOT EXISTS customer_name TEXT;
