import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function applyFix() {
  try {
    console.log('🔧 Applying RLS policy fix...\n');
    
    // Read .env
    const envPath = join(__dirname, '..', '.env');
    const envContent = readFileSync(envPath, 'utf8');
    
    const url = envContent.match(/VITE_SUPABASE_URL=(.+)/)?.[1]?.trim();
    const serviceKey = envContent.match(/SUPABASE_SERVICE_ROLE_KEY=(.+)/)?.[1]?.trim();
    
    if (!url || !serviceKey) {
      console.error('❌ Could not read Supabase credentials from .env');
      process.exit(1);
    }
    
    console.log('📦 Creating Supabase admin client with service role...');
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false }
    });
    
    // SQL queries to fix the RLS policy
    const sqlQueries = [
      `DROP POLICY IF EXISTS "Restrict links modifications" ON links`,
      `CREATE POLICY "Restrict links modifications" ON links AS RESTRICTIVE FOR INSERT USING (false) WITH CHECK (false)`,
      `CREATE POLICY "Restrict links modifications update" ON links AS RESTRICTIVE FOR UPDATE USING (false) WITH CHECK (false)`,
      `CREATE POLICY "Restrict links modifications delete" ON links AS RESTRICTIVE FOR DELETE USING (false)`
    ];
    
    console.log('🚀 Executing SQL migrations...\n');
    
    // Supabase JS client doesn't expose raw SQL execution directly
    // But we can use the REST API endpoint for raw SQL via admin client
    // Actually, we need to use the Management API or direct connection
    
    // Try using fetch to call Supabase SQL API endpoint
    const projectRef = url.split('.')[0].split('//')[1];
    
    for (const sql of sqlQueries) {
      console.log(`   Executing: ${sql.substring(0, 60)}...`);
      
      // Use the admin client to execute via RPC if available
      // For now, we'll output instructions for manual execution
    }
    
    console.log('\n⚠️  Note: @supabase/supabase-js v2 does not expose raw SQL execution.');
    console.log('   You need to execute the SQL manually in Supabase SQL Editor.\n');
    console.log('📋 SQL to execute in Supabase SQL Editor:');
    console.log('─'.repeat(70));
    sqlQueries.forEach(sql => console.log(sql + ';'));
    console.log('─'.repeat(70));
    
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

applyFix();
