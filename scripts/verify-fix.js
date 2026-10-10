import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function verify() {
  try {
    // Read .env from project root
    const envPath = join(__dirname, '..', '.env');
    const envContent = readFileSync(envPath, 'utf8');
    
    const url = envContent.match(/VITE_SUPABASE_URL=(.+)/)?.[1]?.trim();
    const anonKey = envContent.match(/VITE_SUPABASE_ANON_KEY=(.+)/)?.[1]?.trim();
    
    if (!url || !anonKey) {
      console.error('❌ Could not read Supabase credentials from .env');
      process.exit(1);
    }
    
    console.log('🔍 Verifying RLS fix...');
    console.log('   URL:', url);
    
    const client = createClient(url, anonKey);
    const { data, error } = await client
      .from('links')
      .select('*')
      .order('display_order');
    
    if (error) {
      console.error('❌ Error fetching links:', error.message);
      process.exit(1);
    }
    
    const count = data?.length || 0;
    console.log(`\n📊 Links fetched with anon key: ${count} rows`);
    
    if (count > 0) {
      console.log('\n✅ FIX VERIFIED — links are now readable with anon key!\n');
      data.forEach((l, i) => console.log(`   ${i + 1}. ${l.title} (${l.platform})`));
      process.exit(0);
    } else {
      console.error('\n❌ FIX NOT APPLIED — still returning 0 rows');
      console.error('   The RLS policy fix has not been applied to the database yet.');
      console.error('   Apply migrations/002_fix_links_rls_policy.sql in Supabase SQL Editor.');
      process.exit(1);
    }
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

verify();
