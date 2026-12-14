-- ============================================================
--  MIGRATION 003 — CONDITIONAL RLS FIX
--  Run in: Supabase Dashboard → SQL Editor → New Query → Run
-- ============================================================

DO $$
DECLARE
    TabName TEXT;
    PolName RECORD;
BEGIN
    -- ── List of tables to fix ──
    FOR TabName IN (SELECT unnest(ARRAY[
        'products', 'customers', 'bills', 'expenses', 
        'categories', 'settings', 'notes', 'stock_history', 'product_variants'
    ]))
    LOOP
        -- Check if the table exists in the public schema
        IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = TabName) THEN
            
            -- 1. Ensure RLS is fully enabled
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', TabName);

            -- 2. Delete ALL existing policies for this table to prevent conflicts
            FOR PolName IN (SELECT policyname FROM pg_policies WHERE tablename = TabName AND schemaname = 'public')
            LOOP
                EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', PolName.policyname, TabName);
            END LOOP;

            -- 3. Create a clean "Master Access" policy for all roles
            EXECUTE format('CREATE POLICY "Master Access" ON public.%I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true)', TabName);
            
            RAISE NOTICE 'Fixed policies for table: %', TabName;
        ELSE
            RAISE NOTICE 'Skipping missing table: %', TabName;
        END IF;
    END LOOP;

    -- ── Check STORAGE BUCKET policies ──
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'storage' AND tablename = 'objects') THEN
        -- Clear storage policies for our bucket
        FOR PolName IN (SELECT policyname FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage' AND (policyname LIKE '%Authenticated%' OR policyname LIKE '%Public%'))
        LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', PolName.policyname);
        END LOOP;

        -- Add clean, robust storage policies
        EXECUTE 'CREATE POLICY "Storage read" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = ''shree-pos-images'')';
        EXECUTE 'CREATE POLICY "Storage upload" ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = ''shree-pos-images'')';
        EXECUTE 'CREATE POLICY "Storage delete" ON storage.objects FOR DELETE TO anon, authenticated USING (bucket_id = ''shree-pos-images'')';
    END IF;
END $$;
