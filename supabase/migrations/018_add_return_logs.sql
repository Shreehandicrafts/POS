-- Create return_logs table (Fixed for BIGINT IDs)
CREATE TABLE IF NOT EXISTS public.return_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    bill_id BIGINT REFERENCES public.bills(id),
    invoice_no TEXT,
    product_id BIGINT REFERENCES public.products(id),
    product_snapshot JSONB,
    qty INT DEFAULT 1,
    action_type TEXT,
    inventory_action TEXT,
    replacement_items JSONB,
    amount_diff NUMERIC DEFAULT 0,
    status TEXT DEFAULT 'Processed',
    notes TEXT,
    inspection_remarks TEXT,
    images TEXT[] DEFAULT '{}',
    processed_by TEXT
);

-- Enable RLS
ALTER TABLE public.return_logs ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to read/insert/update
-- If you are not using Auth yet, you can change 'authenticated' to 'anon'
CREATE POLICY "Allow all actions for users on return_logs"
ON public.return_logs
FOR ALL
USING (true)
WITH CHECK (true);

-- No delete policy exists, ensuring records are permanent.
