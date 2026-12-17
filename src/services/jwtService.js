/**
 * Admin Session Token Service
 *
 * Stored token format: `<base64 JSON payload>.<session token>`
 *   - payload: { adminId, email, exp } — used by the UI to decide whether to
 *     show the admin view. It is not trusted for anything else.
 *   - session token: random value issued by the database `admin_login`
 *     function; the database checks it on every admin write.
 */

const STORAGE_KEY = 'admin_token';

/**
 * Build the stored token from an `admin_login` result
 * @param {{token: string, admin_id: string, email: string, expires_at: string}} session
 * @returns {string} Token to store
 */
export function createToken(session) {
  if (!session?.token || !session?.admin_id || !session?.email) {
    throw new Error('Invalid session');
  }

  const expiresMs = Date.parse(session.expires_at);
  const payload = {
    adminId: session.admin_id,
    email: session.email,
    exp: Math.floor((Number.isFinite(expiresMs) ? expiresMs : Date.now() + 24 * 3600 * 1000) / 1000)
  };

  return `${btoa(JSON.stringify(payload))}.${session.token}`;
}

/**
 * Decode a stored token and check it has not expired
 * @param {string} token - Token to verify
 * @returns {object|null} Payload if usable, null otherwise
 */
export function verifyToken(token) {
  try {
    if (!token || typeof token !== 'string') {
      return null;
    }

    const parts = token.split('.');
    if (parts.length !== 2 || !parts[1]) {
      return null;
    }

    const payload = JSON.parse(atob(parts[0]));
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < now) {
      return null;
    }

    return payload;
  } catch (error) {
    return null;
  }
}

/**
 * Get stored token
 * @returns {string|null} Token or null
 */
export function getToken() {
  try {
    if (typeof sessionStorage === 'undefined') {
      return null;
    }
    return sessionStorage.getItem(STORAGE_KEY);
  } catch (error) {
    return null;
  }
}

/**
 * Get the database session token (sent with admin writes)
 * @returns {string|null}
 */
export function getSessionToken() {
  const token = getToken();
  if (!verifyToken(token)) return null;
  return token.split('.')[1];
}

/**
 * Store token in session storage
 * @param {string} token - Token to store
 */
export function setToken(token) {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(STORAGE_KEY, token);
    }
  } catch (error) {
    console.error('Token storage error:', error);
  }
}

/**
 * Clear token from session storage
 */
export function clearToken() {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch (error) {
    console.error('Token clear error:', error);
  }
}

/**
 * Check if current token is valid
 * @returns {boolean} True if valid token exists
 */
export function isTokenValid() {
  return verifyToken(getToken()) !== null;
}
