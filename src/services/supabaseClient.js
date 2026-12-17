/**
 * Supabase Client & Cloud Synchronization
 *
 * Reads of `links` go straight to the table (public read).
 * Every write goes through database functions (migrations/004_secure_admin_rpc.sql):
 * admin writes need the session token from login, clicks and stats are public.
 */

import { createClient } from '@supabase/supabase-js';
import { getSessionToken, clearToken } from './jwtService.js';

let supabaseClient = null;

export function getSupabase() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    console.error('❌ Supabase credentials missing');
    return null;
  }

  if (!supabaseClient) {
    try {
      supabaseClient = createClient(url, anonKey);
    } catch (e) {
      console.error('❌ Failed to create Supabase client:', e.message);
      return null;
    }
  }
  return supabaseClient;
}

export function isSupabaseConnected() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  return Boolean(url && anonKey);
}

export async function fetchRemoteLinks() {
  const client = getSupabase();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from('links')
      .select('*')
      .order('display_order', { ascending: true });

    if (error) {
      console.error('❌ Supabase fetch error:', error.message);
      return null;
    }

    return data?.filter(link => link.active === true) || [];
  } catch (err) {
    console.error('❌ Supabase remote query failed:', err.message);
    return null;
  }
}

/**
 * The database rejected the admin session (expired, logged out elsewhere):
 * drop the local token so the next admin action shows the login page.
 */
function handleAdminError(error) {
  if (error?.code === '42501' || /not authorized/i.test(error?.message || '')) {
    console.warn('⚠️ Admin session expired, please log in again');
    clearToken();
  } else {
    console.error('❌ Supabase admin write error:', error?.code, error?.message);
  }
}

function toRow(link) {
  return {
    id: link.id,
    title: link.title,
    url: link.url,
    platform: link.platform,
    icon: link.icon,
    category: link.category,
    featured: Boolean(link.featured),
    display_order: link.order ?? link.display_order ?? 0,
    active: link.active !== false
  };
}

/**
 * Create or update several links in one call (admin only)
 */
export async function syncLinksToRemote(links) {
  const client = getSupabase();
  const token = getSessionToken();
  if (!client || !token || !links?.length) return false;

  try {
    const { error } = await client.rpc('admin_upsert_links', {
      p_token: token,
      p_links: links.map(toRow)
    });
    if (error) {
      handleAdminError(error);
      return false;
    }
    return true;
  } catch (e) {
    console.error('❌ Sync exception:', e.message);
    return false;
  }
}

/**
 * Create or update one link (admin only)
 */
export function syncLinkToRemote(link) {
  return syncLinksToRemote(link ? [link] : []);
}

/**
 * Delete a link (admin only)
 */
export async function deleteRemoteLink(id) {
  const client = getSupabase();
  const token = getSessionToken();
  if (!client || !token) return false;

  try {
    const { error } = await client.rpc('admin_delete_link', { p_token: token, p_id: id });
    if (error) {
      handleAdminError(error);
      return false;
    }
    return true;
  } catch (e) {
    return false;
  }
}

export async function fetchLiveStats() {
  const client = getSupabase();
  if (!client) return null;

  try {
    const { data, error } = await client.rpc('public_stats');
    if (error || !data) {
      console.warn('Failed to fetch live stats:', error?.message);
      return null;
    }
    return {
      activeLinks: data.activeLinks || 0,
      totalClicks: data.totalClicks || 0,
      platformCount: data.platformCount || 0
    };
  } catch (err) {
    console.warn('fetchLiveStats error:', err.message);
    return null;
  }
}

/**
 * Record a visitor click: adds a click event and bumps the link's click count
 */
export async function insertClickEvent(linkId, country, city) {
  const client = getSupabase();
  if (!client) return false;

  try {
    const { error } = await client.rpc('record_link_click', {
      p_link_id: linkId,
      p_country: country || 'Unknown',
      p_city: city || 'Unknown'
    });

    if (error) {
      console.warn('Failed to record click:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('insertClickEvent error:', err.message);
    return false;
  }
}
