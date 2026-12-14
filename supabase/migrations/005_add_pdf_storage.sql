-- ============================================================
--  005_ADD_PDF_STORAGE.SQL
--  Adds support for cloud-stored invoice PDFs and public links.
-- ============================================================

-- 1. Add pdf_url column to bills table
ALTER TABLE bills ADD COLUMN IF NOT EXISTS pdf_url TEXT;

-- 2. Create the Storage Bucket for Invoices (if it doesn't exist)
-- This usually requires Supabase UI, but we can attempt to insert into storage.buckets
INSERT INTO storage.buckets (id, name, public) 
VALUES ('shree-pos-invoices', 'shree-pos-invoices', true)
ON CONFLICT (id) DO NOTHING;

-- 3. Set up RLS Policies for the bucket
-- Allow public access to view the invoices
CREATE POLICY "Public Read Invoices" ON storage.objects
FOR SELECT TO anon
USING (bucket_id = 'shree-pos-invoices');

-- Allow the POS (anon) to upload invoices
CREATE POLICY "Allow Upload Invoices" ON storage.objects
FOR INSERT TO anon
WITH CHECK (bucket_id = 'shree-pos-invoices');

-- Allow the POS (anon) to delete invoices
CREATE POLICY "Allow Delete Invoices" ON storage.objects
FOR DELETE TO anon
USING (bucket_id = 'shree-pos-invoices');
