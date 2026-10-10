# RLS Policy Fix Guide

## Problem
The Linktree application was returning 0 links even though 8 links exist in the Supabase `links` table. The root cause is a **Row Level Security (RLS) policy bug**.

### Root Cause
The `links` table has two RLS policies:
1. `"Allow public read links"` (PERMISSIVE, FOR SELECT, USING true) — should allow reads
2. `"Restrict links modifications"` (RESTRICTIVE, FOR **ALL**, USING false) — **BUG**

A RESTRICTIVE policy scoped to `FOR ALL` intercepts **all operations**, including SELECT. Since it has `USING (false)`, it rejects all rows, overriding the permissive policy. Result: zero rows returned to the frontend.

## Solution
Split the RESTRICTIVE policy from `FOR ALL` into separate policies for INSERT, UPDATE, DELETE only. This leaves SELECT unrestricted (allowed by the permissive policy).

### Before (Broken)
```sql
CREATE POLICY "Restrict links modifications" ON links 
  AS RESTRICTIVE FOR ALL 
  USING (false) WITH CHECK (false);
```

### After (Fixed)
```sql
DROP POLICY IF EXISTS "Restrict links modifications" ON links;
CREATE POLICY "Restrict links modifications" ON links 
  AS RESTRICTIVE FOR INSERT 
  USING (false) WITH CHECK (false);
CREATE POLICY "Restrict links modifications update" ON links 
  AS RESTRICTIVE FOR UPDATE 
  USING (false) WITH CHECK (false);
CREATE POLICY "Restrict links modifications delete" ON links 
  AS RESTRICTIVE FOR DELETE 
  USING (false);
```

## How to Apply the Fix

### Step 1: Apply SQL Migration to Supabase

**Option A: Via Supabase Dashboard (Recommended - Fastest)**
1. Open: https://app.supabase.com/project/geobehszicrezpbgokcs/sql/new
2. Copy & paste the following SQL:
```sql
DROP POLICY IF EXISTS "Restrict links modifications" ON links;
CREATE POLICY "Restrict links modifications" ON links AS RESTRICTIVE FOR INSERT USING (false) WITH CHECK (false);
CREATE POLICY "Restrict links modifications update" ON links AS RESTRICTIVE FOR UPDATE USING (false) WITH CHECK (false);
CREATE POLICY "Restrict links modifications delete" ON links AS RESTRICTIVE FOR DELETE USING (false);
```
3. Click **RUN**
4. Wait for success confirmation

**Option B: Via npm script** (for automated deployments)
```bash
npm run apply-migration
```

### Step 2: Verify the Fix

Run the verification script to confirm links are now readable:
```bash
npm run verify-fix
```

Expected output:
```
✅ FIX VERIFIED — links are now readable with anon key!
   1. Open-Source Repositories (GitHub)
   2. Official Innotech Hub Website (Website)
   3. Instagram (Instagram)
   4. LinkedIn Company Page (LinkedIn)
   5. YouTube Channel & Media (YouTube)
```

### Step 3: Rebuild and Deploy

```bash
npm run build
npx vercel --prod
```

## Files Changed

1. **migrations/001_create_auth_tables.sql** — Updated RLS policy definition
2. **migrations/002_fix_links_rls_policy.sql** — New migration file (apply to Supabase)
3. **scripts/apply-linktree-tables.sql** — Updated RLS policy definition
4. **scripts/verify-fix.js** — New verification script
5. **scripts/apply-migration-via-api.js** — New automated migration script
6. **package.json** — Added helper npm scripts

## Troubleshooting

### Links still showing 0 after applying SQL?
- Ensure you ran the SQL in the **correct project** (geobehszicrezpbgokcs)
- Check Supabase SQL Editor shows no errors after running
- Run `npm run verify-fix` to debug
- Check RLS policies in Supabase Dashboard > Authentication > Policies > links

### Getting permission denied errors?
- Verify the SERVICE_ROLE_KEY in .env is correct
- Service role key should start with `eyJhbGciOiJIUzI1NiIs...` and end with `...In0.`
- The key must have `"role":"service_role"` in it

### Verifier script not finding links?
- Make sure you applied the SQL to the remote Supabase (not local)
- Wait a few seconds after applying SQL — sometimes there's a brief cache
- Try refreshing the browser (hard refresh: Ctrl+Shift+R)

## Deployment Timeline

**Recommended order:**
1. Apply SQL fix to Supabase (step 1 above)
2. Wait 10 seconds for propagation
3. Run verification (step 2)
4. Deploy to Vercel (step 3)
5. Clear browser cache and reload https://connect.innotechhub.in/

For the investor presentation, the links should now appear correctly.
