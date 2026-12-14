import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://idjwdvugtzchvljacnyc.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlkandkdnVndHpjaHZsamFjbnljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIzNTQ3MTIsImV4cCI6MjA4NzkzMDcxMn0.KWKZNWey9OJkioNMovTHUI0cDONG8nX4MZk8i5beZek';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
