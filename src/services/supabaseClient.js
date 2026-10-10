/**
 * Supabase Client & Cloud Synchronization
 */

import { createClient } from '@supabase/supabase-js';
import { API_KEYS } from '../config.js';

let supabaseClient = null;

export function getSupabase() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  
  console.log('🔧 getSupabase called');
  console.log('   URL:', url?.substring(0, 30) + '...' || '❌ missing');
  console.log('   Key:', anonKey?.substring(0, 20) + '...' || '❌ missing');
  
  if (!url || !anonKey) {
    console.error('❌ Supabase credentials missing');
    return null;
  }

  if (!supabaseClient) {
    try {
      console.log('📦 Creating Supabase client with createClient()...');
      supabaseClient = createClient(url, anonKey);
      console.log('✅ Supabase client created successfully');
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
  if (!client) {
    console.error('❌ Supabase client is NULL - connection failed');
    return null;
  }

  try {
    console.log('🔄 Fetching links from Supabase (no filters)...');
    const { data, error } = await client
      .from('links')
      .select('*')
      .order('display_order', { ascending: true });

    if (error) {
      console.error('❌ Supabase fetch error:', error.message, error.code, error.details);
      return null;
    }
    
    console.log('✅ Fetched', data?.length || 0, 'links:', data);
    
    // Filter for active=true in JavaScript if needed
    const activeLinks = data?.filter(link => link.active === true) || [];
    console.log('✅ Active links after JS filter:', activeLinks.length);
    
    return activeLinks;
  } catch (err) {
    console.error('❌ Supabase remote query failed:', err.message, err);
    return null;
  }
}

export async function syncLinkToRemote(link) {
  const client = getSupabase();
  if (!client) return false;

  try {
    const { error } = await client
      .from('links')
      .upsert({
        id: link.id,
        title: link.title,
        url: link.url,
        platform: link.platform,
        icon: link.icon,
        category: link.category,
        featured: link.featured,
        clicks: link.clicks,
        display_order: link.order,
        active: link.active
      });

    if (error) {
      console.warn('Supabase upsert error:', error.message);
      return false;
    }
    return true;
  } catch (e) {
    return false;
  }
}

export async function deleteRemoteLink(id) {
  const client = getSupabase();
  if (!client) return false;

  try {
    const { error } = await client.from('links').delete().eq('id', id);
    return !error;
  } catch (e) {
    return false;
  }
}

export async function fetchLiveStats() {
  const client = getSupabase();
  if (!client) return null;

  try {
    // Count active links
    const { count: activeLinkCount, error: activeError } = await client
      .from('links')
      .select('*', { count: 'exact', head: true })
      .eq('active', true);

    if (activeError) {
      console.warn('Failed to fetch active links count:', activeError.message);
      return null;
    }

    // Count total clicks from link_clicks table
    const { count: totalClicksCount, error: clicksError } = await client
      .from('link_clicks')
      .select('*', { count: 'exact', head: true });

    if (clicksError) {
      console.warn('Failed to fetch total clicks:', clicksError.message);
      return null;
    }

    // Count distinct platforms
    const { data: platformsData, error: platformsError } = await client
      .from('links')
      .select('platform')
      .eq('active', true);

    if (platformsError) {
      console.warn('Failed to fetch platforms:', platformsError.message);
      return null;
    }

    const uniquePlatforms = new Set(platformsData?.map(p => p.platform) || []).size;

    return {
      activeLinks: activeLinkCount || 0,
      totalClicks: totalClicksCount || 0,
      platformCount: uniquePlatforms
    };
  } catch (err) {
    console.warn('fetchLiveStats error:', err.message);
    return null;
  }
}

export async function insertClickEvent(linkId, country, city) {
  const client = getSupabase();
  if (!client) return false;

  try {
    const { error } = await client.from('link_clicks').insert({
      link_id: linkId,
      country: country || 'Unknown',
      city: city || 'Unknown',
      timestamp: new Date().toISOString()
    });

    if (error) {
      console.warn('Failed to insert click event:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('insertClickEvent error:', err.message);
    return false;
  }
}
