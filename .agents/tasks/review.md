# Migration to Supabase as Source of Truth

Hardcoded link data removed, Supabase established as primary source, localStorage syncing corrected, and database seeding prepared.

The change eliminates all 8 default links hardcoded in `INITIAL_LINKS` and ensures the application always fetches from Supabase when connected. The app now shows a clean empty state when no data exists in the database, rather than auto-populating with defaults. Field-level mappings fixed (`display_order` vs `order`), and a SQL seed file provided for database initialization.

**Watch for:** (confirmed) Database seeding responsibility now falls entirely on the operator — the app no longer auto-seeds itself. The SQL file must be manually executed in the Supabase SQL Editor before the first use.

**Verdict**: APPROVED

## High-level view

The application no longer carries hardcoded link data. All 8 default links were removed from `storage.js`, and `getLinks()` now returns an empty array when localStorage is empty instead of falling back to `INITIAL_LINKS`. Both public and admin views now treat Supabase as the source of truth: when connected, they fetch remote data first; when that returns empty or errors, they display an empty state (state.links = []) rather than seeding with defaults. The field-level mapping bug is fixed — the upsert in `syncLinkToRemote()` now correctly writes to `display_order` instead of `order`. The corresponding seed data (all 8 links with correct schema including `display_order`) is provided in `seeds.sql` for manual execution.

## Issues

<details>
<summary>Issues (2)</summary>

1. **Manual database seeding required** — The seeds.sql file must be manually executed in the Supabase SQL Editor before links appear. The app no longer auto-seeds itself. If a user skips this step, they see an empty dashboard until manually adding a link or running the seed.

2. **No auto-migration from localStorage to Supabase** — Existing users with links already stored in localStorage will not see them in the admin or public view if Supabase is empty. If Supabase is populated, localStorage is refreshed from it (overwriting any stale local data). The user must either manually re-enter links in admin view or ensure seeds.sql is executed.

</details>

<details>
<summary>Details</summary>

### Removal of INITIAL_LINKS and hardcoded fallback

The 8 default links were previously exported from `src/storage.js` and returned by `getLinks()` whenever localStorage was empty, masking Supabase as the true source. The `INITIAL_LINKS` array is now completely removed. `getLinks()` returns an empty array when localStorage is empty, with no fallback. The function still reads from localStorage when data exists (for performance), but never manufactures data. This ensures Supabase is the single source of truth and localStorage is purely a cache.

### Supabase-first initialization in public and admin views

Both `initPublicView()` and `initAdminView()` now fetch from Supabase first when connected. If it returns data, that's saved to localStorage and used to populate state.links. If it returns empty or errors, state.links = [] is set. If Supabase is not connected, state.links = [] immediately, preventing the app from accidentally using stale localStorage data when Supabase is the intended source.

### Field-level correctness: display_order in upsert

The `syncLinkToRemote()` function in `supabaseClient.js` now correctly maps the local `link.order` field to the Supabase `display_order` column in the upsert payload:

```javascript
display_order: link.order,
```

The read side (fetchRemoteLinks) already queries with `.order('display_order', { ascending: true })`, so the read and write paths are now aligned. This fixes a schema mismatch that would have caused new or updated links to write a null `display_order` value.

### Seeds.sql with correct schema

The seeds file provides 8 INSERT statements for all original links, each with `id`, `title`, `url`, `platform`, `icon`, `category`, `featured`, `display_order` (1–8), `clicks` (initialized to 0), and `active` (true). GitHub and Website are marked featured. The `ON CONFLICT (id) DO NOTHING` clause makes the script idempotent.

### localStorage as cache, not source

After fetching from Supabase, the data is persisted to localStorage. This allows the public view to render on a second visit even if Supabase becomes temporarily unavailable. But localStorage is never used to bootstrap state when Supabase is connected—remote data always takes precedence.

### Deployment workflow change

Deployment now requires manual Supabase seeding: configure the connection URL, then run seeds.sql in the Supabase SQL Editor to populate the 8 default links. If seeding is skipped, users see an empty dashboard and must manually add links via the admin form. The app no longer auto-populates the database.

</details>

## File map

<details>
<summary>Files changed</summary>

- **src/storage.js** — Removed INITIAL_LINKS array and export; getLinks() now returns [] instead of INITIAL_LINKS fallback; added comment explaining seeds.sql.
- **src/services/supabaseClient.js** — Fixed syncLinkToRemote() upsert payload: 'order' → 'display_order'.
- **src/app.js** — Removed INITIAL_LINKS import; both initPublicView() and initAdminView() now enforce Supabase-first fetch with empty-state fallback (state.links = []) instead of INITIAL_LINKS seeding.
- **.agents/tasks/seeds.sql** (new) — SQL INSERT statements for 8 seed links with correct Supabase schema.

[Full diff](./build-result.txt)

</details>
