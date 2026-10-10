# Implementation Plan: Remove Mock Data & Migrate to Real Supabase

**Goal**: Replace all hardcoded mock data (INITIAL_LINKS with 8 fake links and fake click counts) with real Supabase data as the primary source. The app will fetch from Supabase on load, fall back gracefully to localStorage, and sync all mutations bidirectionally.

**Key Outcome**: No more mock/fake data anywhere. All data flows from Supabase; localStorage is a cache only.

---

## Exploration Findings

- **Mock data root**: `src/storage.js` exports `INITIAL_LINKS` (8 hardcoded links) and `getLinks()` returns mock data when localStorage is empty.
- **Current flow**: App loads from localStorage first; if empty, falls back to INITIAL_LINKS. No mandatory Supabase sync on startup.
- **Missing functions**: `supabaseClient.js` has `fetchRemoteLinks()`, `syncLinkToRemote()`, `deleteRemoteLink()`, but no `fetchStats()` or `insertClickEvent()`.
- **Click tracking**: `geoAnalytics.js` logs clicks to localStorage only; never writes to Supabase `link_clicks` table.
- **Stats computation**: `app.js` `updateTickerStats()` derives stats from `state.links` array (all from localStorage).
- **Admin count badge**: `adminDashboard.js` hardcodes `'8'` in the LINKS tab count; should read dynamic count.
- **No loading state**: `initPublicView()` and `initAdminView()` render immediately without waiting for Supabase fetch.

---

## Implementation Plan

### 1. Update `src/storage.js` — Remove Mock Data Fallback
   - **What**: Remove `INITIAL_LINKS` export entirely. Replace `getLinks()` to return `[]` (empty array) when localStorage is empty instead of falling back to mock data. Remove `resetToDefault()` function since it restores mock data.
   - **Files**: `src/storage.js`
   - **Verify**: Run `npm run test` — no failures; check that `getLinks()` returns `[]` when localStorage is clear.

### 2. Add Stats & Click Recording Functions to `src/services/supabaseClient.js`
   - **What**: 
     - Add `fetchStats()` function: Query Supabase to return `{ activeLinks: number, totalClicks: number, platformCount: number }`. Since `admin_stats` is service-role only, derive these from the anon-accessible `links` table (COUNT active links, SUM clicks) and `link_clicks` table (COUNT rows).
     - Add `insertClickEvent(linkId, country, city)` function: Insert a row into `link_clicks` table with timestamp, link_id, country, and city.
   - **Reasoning**: These functions enable real-time stats from Supabase instead of computed in-memory stats from a cached array.
   - **Files**: `src/services/supabaseClient.js`
   - **Verify**: Write a small test that confirms both functions query/insert without error when Supabase is connected.

### 3. Update `src/services/geoAnalytics.js` — Sync Click Events to Supabase
   - **What**: Modify `recordClickEvent(link)` to also call the new `insertClickEvent()` from supabaseClient if Supabase is connected. Keep localStorage logging for offline/fallback support.
   - **Reasoning**: Clicks are persisted to Supabase immediately so stats are real.
   - **Files**: `src/services/geoAnalytics.js`
   - **Verify**: Trigger a click on the public hub and confirm a row appears in the Supabase `link_clicks` table.

### 4. Update `src/app.js` — Primary Supabase Load with Loading State & Graceful Fallback
   - **What**:
     - Modify `initPublicView()` to: 
       - Show a loading skeleton/spinner while fetching from Supabase.
       - Call `fetchRemoteLinks()` first (before rendering).
       - If Supabase returns data, save to localStorage and update `state.links`.
       - If Supabase fetch fails, use whatever is in localStorage (may be `[]` if first time); show a warning toast.
       - Then render the public hub UI.
     - Modify `initAdminView()` similarly: fetch Supabase data, fall back to localStorage, then render admin console.
     - Update `updateTickerStats()` to fetch real stats from Supabase (call new `fetchStats()`) instead of computing from local array. Display stats as soon as fetch completes.
     - Update the link card click handler to call `insertClickEvent()` via `recordClickEvent()`.
   - **Reasoning**: Supabase becomes the source of truth on page load. No mock data is ever loaded. If Supabase is offline, the app degrades to localStorage cache gracefully.
   - **Files**: `src/app.js`
   - **Verify**: 
     - Load public hub and confirm spinner appears briefly before links render from Supabase data (not mock data).
     - Disconnect Supabase and reload; confirm app falls back to localStorage without crashing.
     - Check that ticker stats (active links, total clicks, platforms) match Supabase data.

### 5. Update `src/ui/adminDashboard.js` — Use Dynamic Link Count
   - **What**: Remove hardcoded `'8'` in the LINKS tab count badge. The count badge element `id="admin-tab-links-count"` already exists in the HTML; it is updated by `app.js` via `updateTickerStats()`. Confirm the HTML uses the dynamic element (no inline text override).
   - **Reasoning**: Count reflects actual number of links from Supabase, not a fixed mock value.
   - **Files**: `src/ui/adminDashboard.js`
   - **Verify**: Add/delete a link in admin console and confirm the LINKS tab badge count increments/decrements in real time.

### 6. Create Loading Skeleton Component (HTML/CSS inline in `app.js`)
   - **What**: Define a minimal loading skeleton HTML (e.g., gray placeholder cards) that shows while Supabase is fetching. Insert it into `#links-grid` on `initPublicView()` start, replace with real cards once fetch completes.
   - **Reasoning**: UX clarity — users see "loading" state instead of blank screen.
   - **Files**: `src/app.js`
   - **Verify**: Reload public hub; confirm skeleton briefly appears before real cards render.

### 7. Update `src/app.js` — Admin Form Mutations Write to Supabase First
   - **What**: Ensure `handleAdminFormSubmit()` and delete logic in `handleAdminAction()` sync to Supabase BEFORE updating localStorage. On sync failure, show warning toast but allow localStorage mutation to proceed (graceful degradation).
   - **Reasoning**: Even if Supabase sync fails, local state is still valid and operations continue.
   - **Files**: `src/app.js` (already has `syncLinkToRemote()` and `deleteRemoteLink()` calls; verify they are awaited).
   - **Verify**: Edit/add/delete a link in admin console and confirm the change appears in Supabase table within a few seconds.

---

## Dependency Order

1. **First**: Remove mock data (`storage.js`) — unblock all subsequent changes.
2. **Second**: Add Supabase functions (`supabaseClient.js`, `geoAnalytics.js`) — enable data syncing.
3. **Third**: Update app.js initialization (`initPublicView`, `initAdminView`, `updateTickerStats`) — implement Supabase-first loading.
4. **Fourth**: Polish UI (`adminDashboard.js`, loading state, counts) — finalize user experience.

---

## Verification Checklist

- [ ] No `INITIAL_LINKS` constant appears anywhere in the codebase (grep for it).
- [ ] No `resetToDefault()` calls remain.
- [ ] `getLinks()` returns `[]` when localStorage is empty.
- [ ] Loading spinner appears on public hub and admin console on first load.
- [ ] Links and stats render from Supabase data after fetch completes.
- [ ] Graceful fallback to localStorage if Supabase fetch fails (warning toast shown).
- [ ] Click on a link records event to Supabase `link_clicks` table.
- [ ] Add/edit/delete link in admin console syncs to Supabase within 1 second.
- [ ] Ticker stats (active links, total clicks, platforms) match Supabase data.
- [ ] Admin LINKS tab badge shows dynamic count, not hardcoded '8'.
- [ ] `npm run test` passes all E2E and API tests.
- [ ] `npm run build` succeeds with no errors.

---

## Out of Scope (User Decision)

- Bulk import from CSV (not requested).
- Supabase real-time subscriptions (nice-to-have, not required for MVP).
- Advanced analytics dashboard (geo analytics already uses geoAnalytics.js).
- Caching strategy/TTL (localStorage is simple cache; Supabase data always fresh on page load).

