-- Migration: Server-side admin login and link writes
-- Created: 2026-12-17
--
-- Before: the browser read admin_users (including password_hash) to check the
-- password itself, and tried to write links directly, which RLS blocked.
-- After:  the browser only calls the functions below. They run inside the
-- database (SECURITY DEFINER), check the password / session there, and are the
-- only way to change data with the public anon key.
--
--   admin_login(email, password)        -> { token, admin_id, email, expires_at }
--   admin_logout(token)
--   admin_upsert_links(token, links[])  -> number of rows written
--   admin_delete_link(token, id)         -> true if a row was deleted
--   record_link_click(id, country, city) -> new click count (public)
--   public_stats()                       -> { activeLinks, totalClicks, platformCount } (public)
--
-- Passwords are bcrypt hashes checked with pgcrypto's crypt().
-- Session tokens are random; only their SHA-256 hash is stored.

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ----------------------------------------------------------------------------
-- Lock tables: no direct access with the anon / authenticated keys
-- ----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Allow public login query" ON admin_users;
DROP POLICY IF EXISTS "Allow public click tracking" ON link_clicks;

REVOKE ALL ON admin_users, admin_sessions, audit_logs, admin_stats, link_clicks FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON links FROM anon, authenticated;
GRANT SELECT ON links TO anon, authenticated;

ALTER TABLE admin_sessions ALTER COLUMN token_hash SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS admin_sessions_token_hash_idx ON admin_sessions(token_hash);

-- ----------------------------------------------------------------------------
-- Private helper (schema not exposed through the API)
-- ----------------------------------------------------------------------------

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.admin_from_token(p_token TEXT)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT admin_id
  FROM admin_sessions
  WHERE p_token IS NOT NULL
    AND token_hash = encode(digest(p_token, 'sha256'), 'hex')
    AND expires_at > (now() AT TIME ZONE 'utc')
  LIMIT 1;
$$;

-- ----------------------------------------------------------------------------
-- Auth
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_login(p_email TEXT, p_password TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user admin_users;
  v_token TEXT;
  v_expires TIMESTAMP;
BEGIN
  SELECT * INTO v_user FROM admin_users WHERE lower(email) = lower(trim(p_email));

  IF v_user.id IS NULL
     OR p_password IS NULL
     OR crypt(p_password, v_user.password_hash) <> v_user.password_hash THEN
    PERFORM pg_sleep(1); -- slow down password guessing
    RAISE EXCEPTION 'Invalid email or password' USING ERRCODE = '28P01';
  END IF;

  v_token := encode(gen_random_bytes(32), 'hex');
  v_expires := (now() AT TIME ZONE 'utc') + INTERVAL '24 hours';

  DELETE FROM admin_sessions WHERE expires_at < (now() AT TIME ZONE 'utc');
  INSERT INTO admin_sessions (admin_id, token_hash, expires_at)
  VALUES (v_user.id, encode(digest(v_token, 'sha256'), 'hex'), v_expires);

  UPDATE admin_users SET last_login = now() WHERE id = v_user.id;

  RETURN json_build_object(
    'token', v_token,
    'admin_id', v_user.id,
    'email', v_user.email,
    'expires_at', to_char(v_expires, 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_logout(p_token TEXT)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  DELETE FROM admin_sessions WHERE token_hash = encode(digest(p_token, 'sha256'), 'hex');
$$;

-- ----------------------------------------------------------------------------
-- Link writes (admin only)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_upsert_links(p_token TEXT, p_links JSONB)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin UUID := private.admin_from_token(p_token);
  v_count INTEGER;
BEGIN
  IF v_admin IS NULL THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;

  IF jsonb_typeof(p_links) <> 'array' THEN
    RAISE EXCEPTION 'p_links must be a JSON array' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_links) l
    WHERE coalesce(trim(l->>'title'), '') = ''
       OR coalesce(l->>'url', '') !~* '^(https?://|mailto:)'
  ) THEN
    RAISE EXCEPTION 'Each link needs a title and an http(s):// or mailto: URL' USING ERRCODE = '22023';
  END IF;

  INSERT INTO links (id, title, url, platform, icon, category, featured, display_order, active, admin_id, updated_at)
  SELECT
    coalesce(nullif(l->>'id', ''), gen_random_uuid()::text),
    trim(l->>'title'),
    l->>'url',
    coalesce(l->>'platform', 'Website'),
    coalesce(l->>'icon', 'fa-solid fa-link'),
    coalesce(l->>'category', 'WEB'),
    coalesce((l->>'featured')::boolean, false),
    coalesce((l->>'display_order')::integer, 0),
    coalesce((l->>'active')::boolean, true),
    v_admin,
    now()
  FROM jsonb_array_elements(p_links) l
  ON CONFLICT (id) DO UPDATE SET
    title = excluded.title,
    url = excluded.url,
    platform = excluded.platform,
    icon = excluded.icon,
    category = excluded.category,
    featured = excluded.featured,
    display_order = excluded.display_order,
    active = excluded.active,
    updated_at = now();

  GET DIAGNOSTICS v_count = ROW_COUNT;

  INSERT INTO audit_logs (admin_id, action, link_id, changes)
  SELECT v_admin, 'UPSERT', l->>'id', l FROM jsonb_array_elements(p_links) l;

  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_link(p_token TEXT, p_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin UUID := private.admin_from_token(p_token);
  v_title TEXT;
BEGIN
  IF v_admin IS NULL THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;

  DELETE FROM links WHERE id = p_id RETURNING title INTO v_title;
  IF v_title IS NULL THEN
    RETURN false;
  END IF;

  INSERT INTO audit_logs (admin_id, action, link_id, changes)
  VALUES (v_admin, 'DELETE', p_id, json_build_object('title', v_title));
  RETURN true;
END;
$$;

-- ----------------------------------------------------------------------------
-- Public: click tracking and stats
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.record_link_click(p_link_id TEXT, p_country TEXT DEFAULT NULL, p_city TEXT DEFAULT NULL)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_clicks INTEGER;
BEGIN
  UPDATE links SET clicks = coalesce(clicks, 0) + 1
  WHERE id = p_link_id AND active
  RETURNING clicks INTO v_clicks;

  IF v_clicks IS NULL THEN
    RETURN NULL;
  END IF;

  INSERT INTO link_clicks (link_id, country, city)
  VALUES (p_link_id, left(coalesce(nullif(p_country, ''), 'Unknown'), 100), left(coalesce(nullif(p_city, ''), 'Unknown'), 100));

  RETURN v_clicks;
END;
$$;

CREATE OR REPLACE FUNCTION public.public_stats()
RETURNS JSON
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT json_build_object(
    'activeLinks', (SELECT count(*) FROM links WHERE active),
    'totalClicks', (SELECT count(*) FROM link_clicks),
    'platformCount', (SELECT count(DISTINCT platform) FROM links WHERE active)
  );
$$;

-- ----------------------------------------------------------------------------
-- Who may call what
-- ----------------------------------------------------------------------------

REVOKE ALL ON FUNCTION private.admin_from_token(TEXT) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.admin_login(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_logout(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_upsert_links(TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_delete_link(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_link_click(TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.public_stats() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.admin_login(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_logout(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_links(TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_link(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_link_click(TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.public_stats() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
