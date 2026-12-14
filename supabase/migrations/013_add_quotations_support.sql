-- Add is_quotation column to bills
ALTER TABLE bills ADD COLUMN IF NOT EXISTS is_quotation BOOLEAN DEFAULT false;

-- Add function to get next quotation number
CREATE OR REPLACE FUNCTION get_next_quotation_no()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  next_no INT;
BEGIN
  -- We use a separate prefix QT- for quotations
  SELECT COALESCE(MAX(SUBSTRING(invoice_no FROM 4)::INT), 0) + 1 
  INTO next_no 
  FROM bills 
  WHERE is_quotation = true;
  
  RETURN 'QT-' || LPAD(next_no::TEXT, 5, '0');
END;
$$;
