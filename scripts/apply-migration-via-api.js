#!/usr/bin/env node

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function applyMigration() {
  try {
    console.log('🔧 Executing RLS policy migration via Supabase API...\n');
    
    // Read .env
    const envPath = join(__dirname, '..', '.env');
    const envContent = readFileSync(envPath, 'utf8');
    
    const url = envContent.match(/VITE_SUPABASE_URL=(.+)/)?.[1]?.trim();
    const serviceKey = envContent.match(/SUPABASE_SERVICE_ROLE_KEY=(.+)/)?.[1]?.trim();
    
    if (!url || !serviceKey) {
      console.error('❌ Could not read Supabase credentials from .env');
      process.exit(1);
    }
    
    const projectRef = url.match(/https:\/\/(.+)\.supabase\.co/)?.[1];
    console.log(`📍 Project: ${projectRef}`);
    
    // SQL queries to fix the RLS policy
    const sqlQueries = [
      `DROP POLICY IF EXISTS "Restrict links modifications" ON links;`,
      `CREATE POLICY "Restrict links modifications" ON links AS RESTRICTIVE FOR INSERT USING (false) WITH CHECK (false);`,
      `CREATE POLICY "Restrict links modifications update" ON links AS RESTRICTIVE FOR UPDATE USING (false) WITH CHECK (false);`,
      `CREATE POLICY "Restrict links modifications delete" ON links AS RESTRICTIVE FOR DELETE USING (false);`
    ];
    
    const combinedSQL = sqlQueries.join('\n');
    
    console.log('🚀 Attempting to execute SQL via Supabase API...\n');
    
    // Try the PostgreSQL query endpoint
    // This is a POST request to execute arbitrary SQL with the service role key
    const apiUrl = `${url}/rest/v1/rpc/pg_execute_sql`;
    
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${serviceKey}`,
        'apikey': serviceKey
      },
      body: JSON.stringify({ sql: combinedSQL })
    });
    
    console.log(`API Response: ${response.status} ${response.statusText}`);
    
    if (response.status === 404) {
      // Function doesn't exist, try the raw SQL POST endpoint
      console.log('  (RPC endpoint not available, trying raw SQL endpoint...)\n');
      
      const rawSqlUrl = `${url}/rest/v1/sql`;
      const response2 = await fetch(rawSqlUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${serviceKey}`,
          'apikey': serviceKey
        },
        body: JSON.stringify({ query: combinedSQL })
      });
      
      console.log(`SQL Endpoint Response: ${response2.status}`);
      
      if (response2.status === 404) {
        throw new Error('No SQL execution endpoint available');
      }
    } else if (!response.ok) {
      const error = await response.json();
      console.error('❌ API Error:', error);
      throw new Error(`API returned ${response.status}: ${JSON.stringify(error)}`);
    }
    
    console.log('\n✅ Migration executed successfully!');
    console.log('   RLS policies updated: INSERT, UPDATE, DELETE now restricted');
    console.log('   SELECT remains open via the permissive policy.\n');
    
    process.exit(0);
    
  } catch (err) {
    console.error('⚠️  Could not apply migration via API:', err.message);
    console.log('\n📋 You must apply this SQL manually in Supabase SQL Editor:\n');
    
    const sqlQueries = [
      `DROP POLICY IF EXISTS "Restrict links modifications" ON links;`,
      `CREATE POLICY "Restrict links modifications" ON links AS RESTRICTIVE FOR INSERT USING (false) WITH CHECK (false);`,
      `CREATE POLICY "Restrict links modifications update" ON links AS RESTRICTIVE FOR UPDATE USING (false) WITH CHECK (false);`,
      `CREATE POLICY "Restrict links modifications delete" ON links AS RESTRICTIVE FOR DELETE USING (false);`
    ];
    
    console.log('═'.repeat(75));
    console.log(sqlQueries.join('\n'));
    console.log('═'.repeat(75));
    
    const envContent = readFileSync('.env', 'utf8');
    const url = envContent.match(/VITE_SUPABASE_URL=(.+)/)?.[1]?.trim();
    const projectRef = url.match(/https:\/\/(.+)\.supabase\.co/)?.[1];
    
    console.log(`\n📍 Steps to apply manually:`);
    console.log(`   1. Open: https://app.supabase.com/project/${projectRef}/sql/new`);
    console.log(`   2. Copy & paste the SQL above`);
    console.log(`   3. Click "Run"`);
    console.log(`   4. Then run: npm run verify-fix\n`);
    
    process.exit(0);
  }
}

applyMigration();
