/**
 * Device Detector Service
 * Detects current device type based on viewport width and notifies listeners of changes
 */

const BREAKPOINTS = {
  MOBILE: 768,    // < 768px: mobile
  TABLET: 1024,   // 768px - 1023px: tablet
  DESKTOP: 1024   // >= 1024px: desktop
};

let currentDevice = null;
let deviceChangeListeners = [];

/**
 * Get current viewport width in pixels
 * @returns {number} Current viewport width
 */
export function getViewportWidth() {
  return window.innerWidth;
}

/**
 * Get current device type based on viewport width
 * @returns {'desktop' | 'tablet' | 'mobile'} Device type
 */
export function getCurrentDevice() {
  const width = getViewportWidth();
  
  if (width < BREAKPOINTS.MOBILE) {
    return 'mobile';
  } else if (width < BREAKPOINTS.TABLET) {
    return 'tablet';
  } else {
    return 'desktop';
  }
}

/**
 * Register a callback to be called when device type changes
 * @param {Function} callback - Function to call with device type when it changes
 * @returns {Function} Unsubscribe function
 */
export function onDeviceChange(callback) {
  deviceChangeListeners.push(callback);
  
  // Return unsubscribe function
  return () => {
    deviceChangeListeners = deviceChangeListeners.filter(listener => listener !== callback);
  };
}

/**
 * Trigger device change event with new device type
 */
function notifyDeviceChange() {
  const newDevice = getCurrentDevice();
  
  if (newDevice !== currentDevice) {
    currentDevice = newDevice;
    deviceChangeListeners.forEach(listener => {
      try {
        listener(currentDevice);
      } catch (err) {
        console.error('Error in device change listener:', err);
      }
    });
  }
}

/**
 * Initialize device detector with resize listeners
 */
export function initDeviceDetector() {
  // Set initial device
  currentDevice = getCurrentDevice();
  
  // Listen for window resize events
  window.addEventListener('resize', notifyDeviceChange);
  window.addEventListener('orientationchange', notifyDeviceChange);
  
  // Return cleanup function
  return () => {
    window.removeEventListener('resize', notifyDeviceChange);
    window.removeEventListener('orientationchange', notifyDeviceChange);
  };
}

/**
 * Get current device type (alternative direct access)
 */
export const deviceDetector = {
  getCurrentDevice,
  getViewportWidth,
  onDeviceChange,
  initDeviceDetector,
  BREAKPOINTS
};

export default deviceDetector;
