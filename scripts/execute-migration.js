#!/usr/bin/env node

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function executeMigration() {
  try {
    console.log('🔧 Executing RLS policy migration...\n');
    
    // Read .env
    const envPath = join(__dirname, '..', '.env');
    const envContent = readFileSync(envPath, 'utf8');
    
    const url = envContent.match(/VITE_SUPABASE_URL=(.+)/)?.[1]?.trim();
    const serviceKey = envContent.match(/SUPABASE_SERVICE_ROLE_KEY=(.+)/)?.[1]?.trim();
    
    if (!url || !serviceKey) {
      console.error('❌ Could not read Supabase credentials from .env');
      process.exit(1);
    }
    
    // Extract project reference from URL
    const projectRef = url.match(/https:\/\/(.+)\.supabase\.co/)?.[1];
    if (!projectRef) {
      console.error('❌ Could not extract project reference from URL');
      process.exit(1);
    }
    
    console.log(`📍 Project: ${projectRef}`);
    console.log(`📍 Endpoint: ${url}\n`);
    
    // SQL queries to fix the RLS policy
    const sqlQueries = [
      `DROP POLICY IF EXISTS "Restrict links modifications" ON links;`,
      `CREATE POLICY "Restrict links modifications" ON links AS RESTRICTIVE FOR INSERT USING (false) WITH CHECK (false);`,
      `CREATE POLICY "Restrict links modifications update" ON links AS RESTRICTIVE FOR UPDATE USING (false) WITH CHECK (false);`,
      `CREATE POLICY "Restrict links modifications delete" ON links AS RESTRICTIVE FOR DELETE USING (false);`
    ];
    
    // Combine all queries into a single request
    const combinedSQL = sqlQueries.join('\n');
    
    console.log('🚀 Sending migration to Supabase...\n');
    
    // Use the Supabase REST API with PostgreSQL query
    // The endpoint is /rest/v1/ but for raw SQL we need the management API or direct connection
    // Since we have the service role key, we can authenticate directly
    
    const response = await fetch(`${url}/rest/v1/rpc/exec_sql`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${serviceKey}`,
        'apikey': serviceKey
      },
      body: JSON.stringify({ sql: combinedSQL })
    });
    
    // This might not work if the RPC doesn't exist, so try alternative approach
    if (!response.ok && response.status === 404) {
      console.warn('⚠️  RPC endpoint not available, trying direct connection approach...\n');
      
      // Alternative: Use the Supabase JS client to execute via the admin context
      const { createClient } = await import('@supabase/supabase-js');
      const admin = createClient(url, serviceKey, {
        auth: { persistSession: false }
      });
      
      // Try to execute each query via a stored procedure or direct query
      console.log('📝 Since direct SQL execution is not available via the public API,');
      console.log('   you must apply the migration manually:\n');
      console.log('📋 COPY & PASTE THIS INTO SUPABASE SQL EDITOR:');
      console.log('═'.repeat(70));
      console.log(combinedSQL);
      console.log('═'.repeat(70));
      console.log('\n📍 Steps:');
      console.log('   1. Open https://app.supabase.com/project/' + projectRef + '/sql/new');
      console.log('   2. Paste the SQL above');
      console.log('   3. Click "Run"');
      console.log('   4. Run: npm run verify-fix\n');
      
      process.exit(0);
    }
    
    if (response.ok) {
      console.log('✅ Migration applied successfully!\n');
      process.exit(0);
    } else {
      const error = await response.json();
      console.error('❌ Failed to apply migration:', error);
      console.log('\n📋 COPY & PASTE THIS INTO SUPABASE SQL EDITOR:');
      console.log('═'.repeat(70));
      console.log(combinedSQL);
      console.log('═'.repeat(70));
      process.exit(1);
    }
  } catch (err) {
    console.error('❌ Error:', err.message);
    
    // Fallback: show SQL for manual execution
    console.log('\n📋 Please execute this SQL manually in Supabase SQL Editor:');
    const sqlQueries = [
      `DROP POLICY IF EXISTS "Restrict links modifications" ON links;`,
      `CREATE POLICY "Restrict links modifications" ON links AS RESTRICTIVE FOR INSERT USING (false) WITH CHECK (false);`,
      `CREATE POLICY "Restrict links modifications update" ON links AS RESTRICTIVE FOR UPDATE USING (false) WITH CHECK (false);`,
      `CREATE POLICY "Restrict links modifications delete" ON links AS RESTRICTIVE FOR DELETE USING (false);`
    ];
    console.log(sqlQueries.join('\n'));
    process.exit(1);
  }
}

executeMigration();
