-- Migration: Fix links RLS policy that blocks SELECT
-- Root cause: RESTRICTIVE FOR ALL policy intercepts SELECT and returns 0 rows
-- Fix: drop the ALL policy and recreate it scoped to INSERT, UPDATE, DELETE only

DROP POLICY IF EXISTS "Restrict links modifications" ON links;

CREATE POLICY "Restrict links modifications" ON links
  AS RESTRICTIVE
  FOR INSERT
  USING (false)
  WITH CHECK (false);

CREATE POLICY "Restrict links modifications update" ON links
  AS RESTRICTIVE
  FOR UPDATE
  USING (false)
  WITH CHECK (false);

CREATE POLICY "Restrict links modifications delete" ON links
  AS RESTRICTIVE
  FOR DELETE
  USING (false);
