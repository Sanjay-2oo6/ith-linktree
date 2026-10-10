/**
 * Storage Layer for Brutalist Linktree Clone
 * Handles localStorage persistence and provides clean APIs for state mutations.
 */

import { detectPlatformFromUrl } from './detector.js';

const STORAGE_KEYS = {
  PROFILE: 'ith_linktree_profile',
  LINKS: 'ith_linktree_links'
};

export const DEFAULT_PROFILE = {
  title: 'ALL OFFICIAL LINKS & SOCIAL CHANNELS',
  handle: '@INNOTECH_HUB',
  bio: 'Every project, social profile, community server, and documentation repo in one command center.'
};

// INITIAL_LINKS have been removed. Seeds are now managed via seeds.sql in the .agents/tasks/ directory.
// To populate the database, run seeds.sql using the Supabase SQL Editor.

export function getProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROFILE);
    if (!raw) {
      saveProfile(DEFAULT_PROFILE);
      return { ...DEFAULT_PROFILE };
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error('Error loading profile from localStorage:', e);
    return { ...DEFAULT_PROFILE };
  }
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
  } catch (e) {
    console.error('Error saving profile to localStorage:', e);
  }
}

export function getLinks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LINKS);
    if (!raw) {
      // Return empty array when localStorage is empty (Supabase is the source of truth)
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    // Sort by order ascending
    return parsed.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch (e) {
    console.error('Error loading links from localStorage:', e);
    return [];
  }
}

export function saveLinks(links) {
  try {
    // Normalise ordering
    const normalized = links.map((link, idx) => ({
      ...link,
      order: idx + 1
    }));
    localStorage.setItem(STORAGE_KEYS.LINKS, JSON.stringify(normalized));
    return normalized;
  } catch (e) {
    console.error('Error saving links to localStorage:', e);
    return links;
  }
}

export function addLink({ title, url, featured = false }) {
  const links = getLinks();
  const detection = detectPlatformFromUrl(url);

  const newLink = {
    id: `link_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    title: title.trim(),
    url: url.trim(),
    platform: detection.platform,
    icon: detection.icon,
    category: detection.category,
    featured: Boolean(featured),
    clicks: 0,
    order: links.length + 1,
    active: true
  };

  const updatedLinks = [...links, newLink];
  saveLinks(updatedLinks);
  return newLink;
}

export function updateLink(id, updateData) {
  const links = getLinks();
  const index = links.findIndex(l => l.id === id);
  if (index === -1) return null;

  const current = links[index];
  const urlChanged = updateData.url && updateData.url.trim() !== current.url;
  const detection = urlChanged ? detectPlatformFromUrl(updateData.url) : {};

  links[index] = {
    ...current,
    ...updateData,
    ...(urlChanged ? {
      platform: detection.platform,
      icon: detection.icon,
      category: detection.category
    } : {})
  };

  saveLinks(links);
  return links[index];
}

export function deleteLink(id) {
  const links = getLinks();
  const filtered = links.filter(l => l.id !== id);
  return saveLinks(filtered);
}

export function moveLink(id, direction) {
  const links = getLinks();
  const index = links.findIndex(l => l.id === id);
  if (index === -1) return links;

  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= links.length) {
    return links; // Cannot move beyond boundaries
  }

  // Swap
  const temp = links[index];
  links[index] = links[targetIndex];
  links[targetIndex] = temp;

  return saveLinks(links);
}

export function toggleFeatured(id) {
  const links = getLinks();
  const link = links.find(l => l.id === id);
  if (link) {
    link.featured = !link.featured;
    saveLinks(links);
  }
  return links;
}

export function incrementClicks(id) {
  const links = getLinks();
  const link = links.find(l => l.id === id);
  if (link) {
    link.clicks = (Number(link.clicks) || 0) + 1;
    saveLinks(links);
    return link.clicks;
  }
  return 0;
}
