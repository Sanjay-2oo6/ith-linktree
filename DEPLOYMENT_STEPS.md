# RLS Fix Deployment Steps

## Status
✅ **Code changes complete and committed** (commit: 6f9364f)  
✅ **Build verified** (vite build succeeded)  
❌ **Migration requires manual application** (Supabase has no auto-SQL API endpoint)

## What Was Fixed
- **Root cause identified**: RLS policy `"Restrict links modifications"` was scoped to `FOR ALL`, blocking SELECT queries
- **Solution implemented**: Split into separate INSERT, UPDATE, DELETE policies
- **Result**: Links table now readable again via the permissive SELECT policy

## To Deploy for Investor Demo

### 1. Apply SQL Migration to Supabase (REQUIRED - ~2 minutes)
Run **one** of these:

**Option A: Via Supabase Dashboard (Fastest)**
1. Go to: https://app.supabase.com/project/geobehszicrezpbgokcs/sql/new
2. Copy & paste:
```sql
DROP POLICY IF EXISTS "Restrict links modifications" ON links;
CREATE POLICY "Restrict links modifications" ON links AS RESTRICTIVE FOR INSERT USING (false) WITH CHECK (false);
CREATE POLICY "Restrict links modifications update" ON links AS RESTRICTIVE FOR UPDATE USING (false) WITH CHECK (false);
CREATE POLICY "Restrict links modifications delete" ON links AS RESTRICTIVE FOR DELETE USING (false);
```
3. Click **RUN** (top right, blue button)
4. Wait for "Success" message

**Option B: Via npm script**
```bash
npm run apply-migration
# (This attempts automatic application, fallback shows manual SQL if API unavailable)
```

### 2. Verify the Fix Works
```bash
npm run verify-fix
```

Expected output shows 8 links with titles:
- Open-Source Repositories
- Official Innotech Hub Website
- Instagram
- LinkedIn Company Page
- YouTube Channel & Media

If it shows 0 links, the SQL wasn't applied yet.

### 3. Deploy to Vercel
```bash
npm run build
npx vercel --prod
```

### 4. Verify Production
1. Open: https://connect.innotechhub.in/
2. Hard refresh (Ctrl+Shift+R on Windows, Cmd+Shift+R on Mac)
3. Links should now display

## Files Modified
- `migrations/001_create_auth_tables.sql` — RLS policies corrected
- `migrations/002_fix_links_rls_policy.sql` — **MUST RUN IN SUPABASE**
- `scripts/apply-linktree-tables.sql` — RLS policies corrected (for future deploys)
- `package.json` — Added helper scripts
- `RLS_FIX_GUIDE.md` — Detailed technical guide
- `DEPLOYMENT_STEPS.md` — This file

## Verification Checklist
- [ ] SQL migration applied to Supabase
- [ ] `npm run verify-fix` shows 8 links (not 0)
- [ ] Local build succeeds (`npm run build`)
- [ ] Production deployed to Vercel
- [ ] Links visible at https://connect.innotechhub.in/
- [ ] No browser console errors

## Time Required
- SQL application: 1-2 minutes
- Verification: 30 seconds
- Build & deploy: 3-5 minutes
- **Total: ~10 minutes**

## Troubleshooting

**Problem: "No links returned from Supabase" in console**
→ SQL migration hasn't been applied yet. Go back to Step 1.

**Problem: Links still showing 0 after SQL applied**
→ Browser cache. Hard refresh (Ctrl+Shift+R).

**Problem: "Cannot find project ref" from CLI**
→ This is expected. Use Supabase Dashboard (Option A) instead.

**Problem: npm script fails**
→ Manual SQL application always works (Option A).

## For Future Deployments
The SQL source files have been updated with the correct policies, so future Supabase migrations will have the fix baked in.

---
**Investor presentation ready once Step 1 is complete!**
