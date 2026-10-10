/**
 * IPGeolocation Analytics Service
 * Tracks geographic location of link clicks and maintains anonymous visitor insights.
 * Prefers GPS geolocation over GeoIP when available.
 */

import { API_KEYS } from '../config.js';
import { insertClickEvent } from './supabaseClient.js';

const STORAGE_KEY = 'ith_geo_click_events';
const SESSION_GEO_KEY = 'ith_session_visitor_geo';
const GPS_PERMISSION_KEY = 'ith_gps_permission_checked';

export let cachedLocation = null;

/**
 * Reverse geocode GPS coordinates to city/country using Nominatim (OpenStreetMap)
 */
async function reverseGeocodeGPS(latitude, longitude) {
  try {
    const endpoint = `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`;
    const response = await fetch(endpoint);
    if (!response.ok) {
      console.warn('Nominatim reverse geocoding failed:', response.status);
      return null;
    }
    const data = await response.json();
    const city = data.address?.city || data.address?.town || data.address?.village || 'Unknown';
    const country = data.address?.country || 'Unknown';
    const countryCode = data.address?.country_code?.toUpperCase() || 'UN';
    return {
      country,
      countryCode,
      city,
      flag: '',
      source: 'GPS'
    };
  } catch (err) {
    console.error('Reverse geocoding error:', err.message);
    return null;
  }
}

/**
 * Try to get user's actual GPS location with browser permission
 */
async function getGPSLocation() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      console.warn('Geolocation not supported by browser');
      resolve(null);
      return;
    }

    // Check if we've already asked for permission
    const permissionChecked = sessionStorage.getItem(GPS_PERMISSION_KEY);
    if (permissionChecked === 'denied') {
      resolve(null);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        console.log(`GPS location obtained: ${latitude}, ${longitude}`);
        
        sessionStorage.setItem(GPS_PERMISSION_KEY, 'granted');
        const geocoded = await reverseGeocodeGPS(latitude, longitude);
        resolve(geocoded);
      },
      (error) => {
        console.warn('GPS permission denied or unavailable:', error.message);
        sessionStorage.setItem(GPS_PERMISSION_KEY, 'denied');
        resolve(null);
      },
      {
        enableHighAccuracy: false,
        timeout: 5000,
        maximumAge: 300000 // Cache GPS result for 5 minutes
      }
    );
  });
}

/**
 * Fallback to GeoIP-based location
 */
async function getGeoIPLocation() {
  try {
    const endpoint = `https://api.ipgeolocation.io/ipgeo?apiKey=${API_KEYS.IP_GEOLOCATION}`;
    const response = await fetch(endpoint);
    if (!response.ok) {
      console.warn('IPGeolocation status:', response.status);
      return null;
    }
    const data = await response.json();
    return {
      country: data.country_name || 'Unknown',
      countryCode: data.country_code2 || 'UN',
      city: data.city || 'Unknown',
      flag: data.country_flag || '',
      source: 'GeoIP'
    };
  } catch (err) {
    console.error('IPGeolocation fetch error:', err.message);
    return null;
  }
}

export async function getVisitorLocation() {
  if (cachedLocation) return cachedLocation;

  try {
    const sessionSaved = sessionStorage.getItem(SESSION_GEO_KEY);
    if (sessionSaved) {
      cachedLocation = JSON.parse(sessionSaved);
      return cachedLocation;
    }
  } catch (e) {
    // sessionStorage unavailable
  }

  // Try GPS first (preferred: actual user location)
  console.log('Attempting GPS geolocation...');
  const gpsLocation = await getGPSLocation();
  if (gpsLocation) {
    cachedLocation = gpsLocation;
    try {
      sessionStorage.setItem(SESSION_GEO_KEY, JSON.stringify(cachedLocation));
    } catch (e) {}
    return cachedLocation;
  }

  // Fallback to GeoIP
  console.log('GPS unavailable, falling back to GeoIP...');
  const geoipLocation = await getGeoIPLocation();
  if (geoipLocation) {
    cachedLocation = geoipLocation;
    try {
      sessionStorage.setItem(SESSION_GEO_KEY, JSON.stringify(cachedLocation));
    } catch (e) {}
    return cachedLocation;
  }

  return null;
}

export async function recordClickEvent(link) {
  const geo = await getVisitorLocation();
  const event = {
    id: `clk_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    timestamp: new Date().toISOString(),
    linkId: link.id,
    linkTitle: link.title,
    platform: link.platform,
    country: geo?.country || 'Local/Unknown',
    countryCode: geo?.countryCode || '??',
    city: geo?.city || 'Local'
  };

  try {
    if (typeof localStorage !== 'undefined') {
      const events = getClickEvents();
      events.unshift(event);
      // Keep last 50 events
      const trimmed = events.slice(0, 50);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    }
  } catch (e) {
    console.error('Failed to record click event:', e);
  }

  // Persist click to Supabase (fire and forget)
  insertClickEvent(link.id, geo?.country, geo?.city).catch(err => {
    // Silently ignore Supabase sync errors
  });

  return event;
}

export function getClickEvents() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) || [];
  } catch (e) {
    return [];
  }
}

export function getGeoStats() {
  const events = getClickEvents();
  const countryCounts = {};

  events.forEach(ev => {
    const key = ev.country || 'Unknown';
    countryCounts[key] = (countryCounts[key] || 0) + 1;
  });

  const sortedCountries = Object.entries(countryCounts)
    .map(([country, count]) => ({ country, count }))
    .sort((a, b) => b.count - a.count);

  return {
    totalTracked: events.length,
    countries: sortedCountries,
    recentEvents: events.slice(0, 8),
    currentVisitor: cachedLocation
  };
}
