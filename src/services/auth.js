/**
 * Authentication Service
 *
 * The password is checked inside the database by the `admin_login` function
 * (migrations/004_secure_admin_rpc.sql). The browser never sees password hashes;
 * it only receives a random session token, which the admin write functions verify.
 */

import { getSupabase } from './supabaseClient.js';
import { createToken, setToken, clearToken, verifyToken, getToken, getSessionToken } from './jwtService.js';

/**
 * Login with email and password
 * @param {string} email - Admin email
 * @param {string} password - Admin password
 * @returns {Promise<{success: boolean, token?: string, error?: string}>}
 */
export async function login(email, password) {
  try {
    if (!email || !password) {
      return { success: false, error: 'Email and password required' };
    }

    const client = getSupabase();
    if (!client) {
      return { success: false, error: 'Authentication service unavailable' };
    }

    const { data, error } = await client.rpc('admin_login', {
      p_email: email,
      p_password: password
    });

    if (error || !data?.token) {
      if (error && error.code !== '28P01') console.error('Login error:', error.message);
      return { success: false, error: 'Invalid email or password' };
    }

    const token = createToken(data);
    setToken(token);
    return { success: true, token };
  } catch (error) {
    console.error('Login error:', error);
    return { success: false, error: 'Authentication failed' };
  }
}

/**
 * Logout current admin (ends the session in the database too)
 */
export function logout() {
  const sessionToken = getSessionToken();
  clearToken();

  const client = getSupabase();
  if (client && sessionToken) {
    client.rpc('admin_logout', { p_token: sessionToken }).then(() => {}, () => {});
  }
  return { success: true };
}

/**
 * Check if user is authenticated (client-side check for showing the admin UI;
 * the database re-checks the session on every write)
 * @returns {boolean} True if authenticated
 */
export function isAuthenticated() {
  const token = getToken();
  return verifyToken(token) !== null;
}

/**
 * Get current admin info from token
 * @returns {object|null} Admin info or null
 */
export function getCurrentAdmin() {
  const token = getToken();
  const payload = verifyToken(token);

  if (!payload) {
    return null;
  }

  return {
    adminId: payload.adminId,
    email: payload.email,
    expiresAt: new Date(payload.exp * 1000)
  };
}
