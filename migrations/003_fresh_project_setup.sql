-- Migration: Full schema for a fresh Supabase project
-- Created: 2026-12-17
-- Combines 001 + 002 and fixes the mismatches between the schema and the app:
--   * links.id and link_clicks.link_id are TEXT, because the app and seeds use
--     ids like 'link_01' / 'link_<timestamp>_<rand>' (not UUIDs).
--   * RLS policies are the same as 001 + 002 (public read of links,
--     public insert of click events, writes reserved for the service role).

-- ============================================================================
-- AUTH TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  last_login TIMESTAMP,
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES admin_users(id) ON DELETE CASCADE,
  action VARCHAR(50),
  link_id VARCHAR(255),
  changes JSONB,
  timestamp TIMESTAMP DEFAULT NOW(),
  ip_address INET,
  user_agent TEXT
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES admin_users(id) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  expires_at TIMESTAMP NOT NULL,
  ip_address INET
);

ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public login query" ON admin_users;
CREATE POLICY "Allow public login query" ON admin_users FOR SELECT USING (true);

DROP POLICY IF EXISTS "Restrict admin_users insert" ON admin_users;
DROP POLICY IF EXISTS "Restrict admin_users update" ON admin_users;
DROP POLICY IF EXISTS "Restrict admin_users delete" ON admin_users;
CREATE POLICY "Restrict admin_users insert" ON admin_users AS RESTRICTIVE FOR INSERT WITH CHECK (false);
CREATE POLICY "Restrict admin_users update" ON admin_users AS RESTRICTIVE FOR UPDATE USING (false);
CREATE POLICY "Restrict admin_users delete" ON admin_users AS RESTRICTIVE FOR DELETE USING (false);

DROP POLICY IF EXISTS "No public access to audit_logs" ON audit_logs;
CREATE POLICY "No public access to audit_logs" ON audit_logs AS RESTRICTIVE FOR ALL USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "No public access to admin_sessions" ON admin_sessions;
CREATE POLICY "No public access to admin_sessions" ON admin_sessions AS RESTRICTIVE FOR ALL USING (false) WITH CHECK (false);

CREATE INDEX IF NOT EXISTS admin_users_email_idx ON admin_users(email);
CREATE INDEX IF NOT EXISTS audit_logs_admin_id_idx ON audit_logs(admin_id);
CREATE INDEX IF NOT EXISTS audit_logs_timestamp_idx ON audit_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS admin_sessions_admin_id_idx ON admin_sessions(admin_id);
CREATE INDEX IF NOT EXISTS admin_sessions_expires_at_idx ON admin_sessions(expires_at);

-- ============================================================================
-- LINKTREE DATA TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS links (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  description TEXT,
  icon TEXT DEFAULT 'fa-solid fa-link',
  display_order INTEGER DEFAULT 0,
  active BOOLEAN DEFAULT true,
  featured BOOLEAN DEFAULT false,
  platform TEXT DEFAULT 'Website',
  category TEXT DEFAULT 'WEB',
  clicks INTEGER DEFAULT 0,
  admin_id UUID REFERENCES admin_users(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS link_clicks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id TEXT REFERENCES links(id) ON DELETE CASCADE,
  clicked_at TIMESTAMP DEFAULT NOW(),
  ip_address INET,
  country TEXT,
  city TEXT
);

CREATE TABLE IF NOT EXISTS admin_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES admin_users(id) ON DELETE CASCADE UNIQUE,
  total_clicks BIGINT DEFAULT 0,
  total_links INTEGER DEFAULT 0,
  last_updated TIMESTAMP DEFAULT NOW()
);

ALTER TABLE links ENABLE ROW LEVEL SECURITY;
ALTER TABLE link_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_stats ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read links" ON links;
CREATE POLICY "Allow public read links" ON links FOR SELECT USING (true);

DROP POLICY IF EXISTS "Restrict links modifications" ON links;
DROP POLICY IF EXISTS "Restrict links modifications update" ON links;
DROP POLICY IF EXISTS "Restrict links modifications delete" ON links;
CREATE POLICY "Restrict links modifications" ON links AS RESTRICTIVE FOR INSERT WITH CHECK (false);
CREATE POLICY "Restrict links modifications update" ON links AS RESTRICTIVE FOR UPDATE USING (false);
CREATE POLICY "Restrict links modifications delete" ON links AS RESTRICTIVE FOR DELETE USING (false);

DROP POLICY IF EXISTS "Allow public click tracking" ON link_clicks;
CREATE POLICY "Allow public click tracking" ON link_clicks FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Restrict link_clicks access" ON link_clicks;
CREATE POLICY "Restrict link_clicks access" ON link_clicks AS RESTRICTIVE FOR SELECT USING (false);

DROP POLICY IF EXISTS "No public access to admin_stats" ON admin_stats;
CREATE POLICY "No public access to admin_stats" ON admin_stats AS RESTRICTIVE FOR ALL USING (false) WITH CHECK (false);

CREATE INDEX IF NOT EXISTS links_admin_id_idx ON links(admin_id);
CREATE INDEX IF NOT EXISTS links_display_order_idx ON links(display_order);
CREATE INDEX IF NOT EXISTS link_clicks_link_id_idx ON link_clicks(link_id);
CREATE INDEX IF NOT EXISTS link_clicks_clicked_at_idx ON link_clicks(clicked_at DESC);
CREATE INDEX IF NOT EXISTS admin_stats_admin_id_idx ON admin_stats(admin_id);
