# Implementation Plan: Make Supabase the Single Source of Truth for Links

## Overview
This plan migrates the linktree app from a hardcoded + localStorage model to **Supabase as the only source of truth**. All admin CRUD operations will write to Supabase first; localStorage is reduced to a session-only cache. The steps are ordered by dependency and leave the codebase in a buildable state after each step.

---

## Key Design Decisions

1. **Remove INITIAL_LINKS fallback**: Currently, `storage.js` returns INITIAL_LINKS whenever localStorage is empty. After this work, `getLinks()` returns `[]` if no data exists. Empty states are shown cleanly rather than auto-populating with default data.

2. **Field name fix: 'order' → 'display_order'**: The Supabase schema uses `display_order` but `syncLinkToRemote()` sends `order`. This is corrected to match the database.

3. **Supabase-first writes**: All admin operations (add, edit, delete, reorder, star) attempt Supabase writes first. If Supabase is unavailable, the user sees an error and the operation does not proceed locally. This ensures consistency.

4. **Empty state behavior**: When Supabase has no data or cannot be reached, both public and admin views show an empty state with instructions, not fallback data.

5. **Seeding via SQL**: A `seeds.sql` file is provided for users to manually seed the database with the original 8 links using the Supabase SQL Editor.

---

## Plan Items

- [ ] 1. **Fix field name mismatch in supabaseClient.js: 'order' → 'display_order'**
      The `syncLinkToRemote()` function sends `order` but the Supabase schema column is `display_order`. Update the upsert payload.
      Files: `src/services/supabaseClient.js`
      Verify: `npm run build` completes without errors; grep the file and confirm the upsert sends `display_order` not `order`.

- [ ] 2. **Update getLinks() in storage.js to return empty array instead of falling back to INITIAL_LINKS**
      Change the function to return `[]` when localStorage is empty, removing the fallback to hardcoded defaults. Keep only helper functions (getProfile, saveProfile, etc.) for session use.
      Files: `src/storage.js`
      Verify: `npm run build` succeeds; no TypeScript/linting errors.

- [ ] 3. **Modify initPublicView() in app.js to enforce Supabase as primary source, show empty state on no data**
      Update the logic: fetch from Supabase first; if it returns empty or errors, render an empty state with a message (e.g., "No links configured yet"). Never fall back to INITIAL_LINKS.
      Files: `src/app.js`
      Verify: `npm run build` succeeds; manually test public view when no Supabase data exists — confirm empty state displays.

- [ ] 4. **Modify initAdminView() in app.js to fetch from Supabase first, show empty state if no data**
      Update the logic to mirror initPublicView(): fetch from Supabase, show empty state if no data. Remove the seeding fallback that populates INITIAL_LINKS into Supabase automatically.
      Files: `src/app.js`
      Verify: `npm run build` succeeds; manually test admin view when no Supabase data exists — confirm empty state displays.

- [ ] 5. **Ensure all admin CRUD operations write to Supabase first in app.js**
      Review `handleAdminFormSubmit()` and `handleAdminAction()`: confirm they always attempt Supabase writes before updating localStorage. If Supabase fails, show an error toast and do not proceed locally.
      Files: `src/app.js`
      Verify: `npm run build` succeeds; code review: grep for "syncLinkToRemote" and confirm it is called in add, edit, delete, reorder, and star flows before any localStorage updates.

- [ ] 6. **Generate seeds.sql file with INSERT statements for all 8 INITIAL_LINKS**
      Create a file `d:\ITHub\ITH_LINKTREE\.agents\tasks\seeds.sql` containing SQL INSERT statements for all 8 original links (GitHub, Website, Instagram, LinkedIn, YouTube, X, Discord, Email). Use UUIDs for ids and include all required columns matching the Supabase schema (display_order not order).
      Files: `d:\ITHub\ITH_LINKTREE\.agents\tasks\seeds.sql` (new file)
      Verify: File exists and contains exactly 8 valid INSERT statements; manual SQL syntax check.

- [ ] 7. **Verify integration: full build and manual testing**
      Run the full build, deploy to local environment, and test end-to-end:
      - Test public view shows empty state when Supabase has no data
      - Test admin view shows empty state when Supabase has no data
      - Add a link via admin form and confirm it syncs to Supabase (check via Supabase Dashboard or API)
      - Edit and delete a link, confirm Supabase is updated
      - Verify localStorage no longer contains the hardcoded INITIAL_LINKS
      Files: All modified files
      Verify: `npm run build && npm run dev` — manually test all flows; confirm no INITIAL_LINKS in localStorage; check Supabase Dashboard to confirm link operations write to the database.

---

## Implementation Notes

- **localStorage as cache only**: After this work, localStorage only stores the current user's session profile and a temporary cache of links fetched from Supabase. It is never the source of truth.
- **Error messaging**: When Supabase operations fail, users see clear error toasts (e.g., "Failed to sync to Supabase"). This is intentional—it prevents silent data loss.
- **Seed data**: Users can seed the database by opening `seeds.sql` in the Supabase SQL Editor and running the INSERT statements. No automatic seeding occurs.
- **GPS/Location**: The plan assumes GPS location updates (step 11 of the original request) are handled by a separate task. This plan addresses only the Supabase source-of-truth migration.

---

## Acceptance Criteria

- All INITIAL_LINKS are removed from `storage.js` and replaced with a comment explaining the seeding process
- `getLinks()` returns `[]` instead of INITIAL_LINKS
- Both initPublicView() and initAdminView() show a clean empty state when Supabase has no data
- All admin CRUD operations (add, edit, delete, reorder, star) attempt Supabase writes and error cleanly if Supabase is unavailable
- The field name mismatch ('order' vs 'display_order') is resolved
- A working `seeds.sql` file exists with all 8 links
- Full build succeeds without errors
- Manual testing confirms the flow works end-to-end

