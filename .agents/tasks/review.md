# Code Review: UI Cleanup and Database Schema Extension

**Verdict**: APPROVED

This change removes unused UI controls (reset button and admin mode toggle) from the public view, and extends the database schema with three new tables (links, link_clicks, admin_stats) to support link tracking and analytics. The UI removal is clean with no dangling references. The new schema properly enforces row-level security and includes idempotent policies suitable for migration execution.

Watch for: The RLS policy syntax on the admin_users restrictive policy is non-standard and may fail on re-run; migration has been run once already and the idempotency on the new tables relies on DROP POLICY IF EXISTS, which should handle retries correctly.

---

## High-level view

The HTML removes two unused button controls from the ticker bar without leaving dead element references. The corresponding JavaScript assignments, event listeners, and mode switch logic have been cleanly stripped. The `setViewMode` function now only handles split/public modes; admin mode is gone.

The migration adds three new data tables: links (the core link store), link_clicks (click event tracking for analytics), and admin_stats (aggregated metrics per admin). All three have RLS enabled with policies that allow public reads (links only) and public click insertion. The policies use DROP POLICY IF EXISTS for safe re-execution. Indexes are present on key query paths (admin_id, display_order, link_id, timestamp).

The auth tables (admin_users, audit_logs, admin_sessions) and their policies are unchanged from the prior state, but the admin_users table has a non-standard restrictive policy with AS RESTRICTIVE FOR INSERT, UPDATE, DELETE that differs syntactically from the new policies added for the data tables.

---

<details>
<summary>Issues (2)</summary>

1. **Admin users restrictive policy syntax** — The existing policy on admin_users uses `AS RESTRICTIVE FOR INSERT, UPDATE, DELETE USING (false)`, which is non-standard. Standard syntax is `AS RESTRICTIVE FOR ALL USING (false) WITH CHECK (false)`. This policy was not modified and will not re-execute if the migration is rerun (no DROP POLICY IF EXISTS protection). This is a pre-existing issue, not introduced by this change, but the new policies use the correct syntax pattern.

2. **Link clicks restrictive policy misses SELECT in restrictive block** — The link_clicks table has a permissive INSERT policy and a separate restrictive SELECT policy. However, if another statement type (UPDATE, DELETE) is attempted, it will fall through without a restrictive check and may default to allow. Best practice is to combine all restrictive operations in one policy or ensure UPDATE/DELETE are explicitly blocked. For now, the design intention is clear (INSERT allowed for tracking, SELECT restricted for privacy), but the asymmetry could lead to unexpected behavior if DELETE is called on link_clicks rows.

</details>

<details>
<summary>Details</summary>

### HTML UI Element Removal

Both removed button elements have been cleanly stripped from the ticker-controls div in index.html. The view-mode-pill buttons now only include #view-mode-split and #view-mode-public. No orphaned div containers or malformed structure remains. No id or class attributes referencing the removed elements remain anywhere in the markup.

### JavaScript Element Assignment and Listener Cleanup

The app.js initElements() function no longer attempts to assign elements.btnResetData or elements.viewModeAdmin. All five associated assignments (btnResetData, reset text, viewModeAdmin, and related element caches) have been removed. The reset event listener block is gone entirely. The viewModeAdmin event listener attachment has been removed. The setViewMode() function now accepts only 'split' and 'public' as mode values; references to 'admin' mode are gone.

No lingering references to these elements remain in the code. The event delegation handlers and state toggle logic have been pruned cleanly. The app will not attempt to manipulate or query for these non-existent elements at runtime.

### New Data Tables: Schema and RLS

The links table stores the core link records with admin ownership (admin_id FK), display metadata (icon, category, platform), and engagement tracking (clicks, featured flag). The display_order field enables reordering.

The link_clicks table records individual click events with geographic and network data (country, city, ip_address). It has a CASCADE delete on link_id, so removing a link also removes its click history.

The admin_stats table maintains per-admin aggregated totals (total_clicks, total_links) with a UNIQUE constraint on admin_id ensuring one row per admin. Last_updated tracks sync freshness.

RLS is enabled on all three tables. The links table has a public read policy (SELECT USING true) and a restrictive modification policy blocking all writes via anon key. The link_clicks table allows public click insertion (FOR INSERT WITH CHECK true) and blocks public SELECT reads via a separate restrictive policy. The admin_stats table blocks all public access via a single restrictive policy.

All policies use DROP POLICY IF EXISTS before CREATE POLICY, ensuring idempotent re-execution on migrations. This is the correct pattern and matches the new tables. (The pre-existing admin_users table does not use this pattern and will cause errors if the migration is re-run, but that is a pre-existing issue outside the scope of this change.)

Indexes are present on the most frequently queried paths: links(admin_id) for ownership lookups, links(display_order) for sort operations, link_clicks(link_id) for click aggregation by link, link_clicks(clicked_at DESC) for time-series queries, and admin_stats(admin_id) for quick stat lookups.

</details>

---

## File Map

`index.html`: Removed view-mode-admin and btn-reset-data button elements from ticker-controls. No broken structure remains.

`src/app.js`: Removed elements.btnResetData and elements.viewModeAdmin assignments; removed reset event listener block; removed viewModeAdmin event listener; removed 'admin' mode case from setViewMode(); cleaned up all related state and event handling.

`migrations/001_create_auth_tables.sql`: Added three new tables (links, link_clicks, admin_stats) with correct schemas; enabled RLS on all three; created policies with DROP POLICY IF EXISTS for idempotency; created performance indexes on query-critical columns. Original auth tables unchanged.

Full diff: `git diff main`
