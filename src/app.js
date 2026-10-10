/**
 * Neo-Brutalist Link Hub — Main Application Logic
 * Refactored for clean separation between public and admin views
 */

import { detectPlatformFromUrl } from './detector.js';
import {
  getProfile,
  getLinks,
  addLink,
  updateLink,
  deleteLink,
  moveLink,
  toggleFeatured,
  incrementClicks,
  saveLinks,
  INITIAL_LINKS
} from './storage.js';
import { fetchLinkPreview } from './services/linkPreview.js';
import { getVisitorLocation, recordClickEvent, getGeoStats } from './services/geoAnalytics.js';
import { getSupabaseUrl, setSupabaseUrl } from './config.js';
import { isSupabaseConnected, syncLinkToRemote, deleteRemoteLink, fetchRemoteLinks, fetchLiveStats, insertClickEvent } from './services/supabaseClient.js';
import { isAuthenticated, getCurrentAdmin, logout, logAuditEvent } from './services/auth.js';
import { createLoginPage, attachLoginHandlers } from './ui/loginPage.js';
import { buildAdminHTML, attachAdminEventListeners } from './ui/adminDashboard.js';

// Application State
const state = {
  profile: getProfile(),
  links: getLinks(),
  searchQuery: '',
  selectedCategory: 'ALL',
  editingLinkId: null,
  confirmCallback: null
};

export const elements = {};

/**
 * Initialize element references for public view
 */
export function initElements() {
  // Ticker Bar
  elements.tickerActiveLinks = document.getElementById('stat-active-links');
  elements.tickerTotalClicks = document.getElementById('stat-total-clicks');
  elements.tickerPlatforms = document.getElementById('stat-platforms');
  elements.statVisitorGeo = document.getElementById('stat-visitor-geo');

  // Hero Section
  elements.heroTitle = document.getElementById('hero-title');
  elements.heroHandle = document.getElementById('hero-handle');
  elements.heroBio = document.getElementById('hero-bio');

  // Public Hub Elements
  elements.searchInput = document.getElementById('search-input');
  elements.categoryTabs = document.getElementById('category-tabs');
  elements.linksGrid = document.getElementById('links-grid');
  elements.noResultsBox = document.getElementById('no-results-box');
  elements.btnClearSearch = document.getElementById('btn-clear-search');
  elements.toastContainer = document.getElementById('toast-container');

  // Confirmation Modal Elements
  elements.modalBackdrop = document.getElementById('brutal-modal-backdrop');
  elements.modalTitle = document.getElementById('modal-title');
  elements.modalMessage = document.getElementById('modal-message');
  elements.modalConfirmBtn = document.getElementById('modal-confirm-btn');
  elements.modalCancelBtn = document.getElementById('modal-cancel-btn');
  elements.modalCloseBtn = document.getElementById('modal-close-btn');

  // Admin-only elements (may not exist in public view)
  elements.adminForm = document.getElementById('admin-link-form');
  elements.formLegend = document.getElementById('form-legend');
  elements.editLinkId = document.getElementById('edit-link-id');
  elements.inputTitle = document.getElementById('input-link-title');
  elements.inputUrl = document.getElementById('input-link-url');
  elements.inputFeatured = document.getElementById('input-link-featured');
  elements.btnSubmitLink = document.getElementById('btn-submit-link');
  elements.btnSubmitText = document.getElementById('btn-submit-text');
  elements.btnCancelEdit = document.getElementById('btn-cancel-edit');
  elements.btnFetchMetadata = document.getElementById('btn-fetch-metadata');
  elements.metadataPreviewBox = document.getElementById('metadata-preview-box');
  elements.metadataPreviewImg = document.getElementById('metadata-preview-img');
  elements.metadataPreviewTitle = document.getElementById('metadata-preview-title');
  elements.metadataPreviewDesc = document.getElementById('metadata-preview-desc');
  elements.detectedIconPreview = document.getElementById('detected-icon-preview');
  elements.detectedPlatformName = document.getElementById('detected-platform-name');
  elements.detectedCategoryName = document.getElementById('detected-category-name');
  elements.adminLinksCount = document.getElementById('admin-links-count');
  elements.adminTabLinksCount = document.getElementById('admin-tab-links-count');
  elements.adminItemsWrapper = document.getElementById('admin-items-wrapper');
  elements.geoTotalClicks = document.getElementById('geo-total-clicks');
  elements.geoCountriesList = document.getElementById('geo-countries-list');
  elements.geoRecentFeed = document.getElementById('geo-recent-feed');
  elements.supabaseStatusBadge = document.getElementById('supabase-status-badge');
  elements.inputSupabaseUrl = document.getElementById('input-supabase-url');
  elements.btnSaveSupabase = document.getElementById('btn-save-supabase');
}

/**
 * Show Confirmation Modal
 */
export function showConfirmModal({ title, message, confirmText = 'CONFIRM', confirmColor = 'danger', onConfirm }) {
  if (!elements.modalBackdrop) {
    if (confirm(message)) onConfirm();
    return;
  }
  elements.modalTitle.textContent = title;
  elements.modalMessage.textContent = message;
  elements.modalConfirmBtn.textContent = confirmText;
  elements.modalConfirmBtn.className = `brutal-btn ${confirmColor === 'danger' ? 'brutal-btn-danger' : 'brutal-btn'}`;
  state.confirmCallback = onConfirm;
  elements.modalBackdrop.style.display = 'flex';
  elements.modalConfirmBtn.focus();
}

/**
 * Hide Confirmation Modal
 */
export function hideConfirmModal() {
  if (elements.modalBackdrop) {
    elements.modalBackdrop.style.display = 'none';
  }
  state.confirmCallback = null;
}

/**
 * Toast Notification System
 */
export function showToast(message, type = 'success', duration = 2800) {
  if (!elements.toastContainer) return;
  const toast = document.createElement('div');
  toast.className = `brutal-toast toast-${type}`;
  
  let iconHtml = '<i class="fa-solid fa-check"></i>';
  if (type === 'toast-error' || type === 'error') {
    toast.className = 'brutal-toast toast-error';
    iconHtml = '<i class="fa-solid fa-triangle-exclamation"></i>';
  } else if (type === 'toast-info' || type === 'info') {
    toast.className = 'brutal-toast toast-info';
    iconHtml = '<i class="fa-solid fa-circle-info"></i>';
  }

  toast.innerHTML = `${iconHtml} <span>${message}</span>`;
  elements.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(15px)';
    setTimeout(() => toast.remove(), 200);
  }, duration);
}

/**
 * Update Top Ticker Bar Statistics
 */
export function updateTickerStats() {
  // Local fallback stats (shown while async fetch is pending)
  const activeLinks = state.links.filter(l => l.active !== false);
  const totalClicks = state.links.reduce((acc, curr) => acc + (Number(curr.clicks) || 0), 0);
  const uniquePlatforms = new Set(state.links.map(l => l.platform)).size;

  if (elements.tickerActiveLinks) elements.tickerActiveLinks.textContent = activeLinks.length;
  if (elements.tickerTotalClicks) elements.tickerTotalClicks.textContent = totalClicks.toLocaleString();
  if (elements.tickerPlatforms) elements.tickerPlatforms.textContent = uniquePlatforms;
  if (elements.adminLinksCount) elements.adminLinksCount.textContent = state.links.length;
  if (elements.adminTabLinksCount) elements.adminTabLinksCount.textContent = state.links.length;

  // Fetch and update with live stats from Supabase
  if (isSupabaseConnected()) {
    fetchLiveStats().then(stats => {
      if (stats) {
        if (elements.tickerActiveLinks) elements.tickerActiveLinks.textContent = stats.activeLinks;
        if (elements.tickerTotalClicks) elements.tickerTotalClicks.textContent = stats.totalClicks.toLocaleString();
        if (elements.tickerPlatforms) elements.tickerPlatforms.textContent = stats.platformCount;
      }
    }).catch(err => {
      // Silently ignore errors; local stats already shown
    });
  }
}

/**
 * Handle URL Input Live Detection
 */
export function handleUrlLiveDetection(url = '') {
  const input = elements.inputUrl || {};
  const actualUrl = url || (input.value || '');
  const detection = detectPlatformFromUrl(actualUrl);

  if (elements.detectedIconPreview) {
    elements.detectedIconPreview.className = detection.icon;
  }
  if (elements.detectedPlatformName) {
    elements.detectedPlatformName.textContent = detection.platform;
  }
  if (elements.detectedCategoryName) {
    elements.detectedCategoryName.textContent = detection.category;
  }

  return detection;
}

/**
 * Render Admin Console Links Management List
 */
export function renderAdminLinksList() {
  if (!elements.adminItemsWrapper) return;
  elements.adminItemsWrapper.innerHTML = '';

  if (state.links.length === 0) {
    elements.adminItemsWrapper.innerHTML = `
      <div style="padding: 1rem; text-align: center; color: var(--muted-gray); font-size: 0.8rem; border: 2px dashed #D1D5DB;">
        No links created yet. Use the form above to add your first link!
      </div>
    `;
    return;
  }

  state.links.forEach((link, index) => {
    const row = document.createElement('div');
    row.className = `admin-link-row ${link.featured ? 'is-featured' : ''}`;
    row.dataset.id = link.id;

    const isFirst = index === 0;
    const isLast = index === state.links.length - 1;

    row.innerHTML = `
      <div class="admin-link-info">
        <span class="admin-order-badge">#${index + 1}</span>
        <div style="font-size: 1rem; width: 22px; text-align: center; color: var(--dark-black);">
          <i class="${link.icon}"></i>
        </div>
        <div class="admin-link-details">
          <span class="admin-link-title-text" title="${link.title}">${link.title}</span>
          <span class="admin-link-meta-text">${link.platform} • ${link.clicks || 0} clicks</span>
        </div>
      </div>
      <div class="admin-link-actions">
        <button type="button" class="admin-icon-btn btn-up" data-action="up" data-link-id="${link.id}" title="Move Up" ${isFirst ? 'disabled' : ''}>
          <i class="fa-solid fa-arrow-up"></i>
        </button>
        <button type="button" class="admin-icon-btn btn-down" data-action="down" data-link-id="${link.id}" title="Move Down" ${isLast ? 'disabled' : ''}>
          <i class="fa-solid fa-arrow-down"></i>
        </button>
        <button type="button" class="admin-icon-btn btn-star ${link.featured ? 'active' : ''}" data-action="star" data-link-id="${link.id}" title="${link.featured ? 'Remove Highlight' : 'Highlight Link'}">
          <i class="fa-solid fa-star"></i>
        </button>
        <button type="button" class="admin-icon-btn btn-edit" data-action="edit" data-link-id="${link.id}" title="Edit Link">
          <i class="fa-solid fa-pen-to-square"></i>
        </button>
        <button type="button" class="admin-icon-btn btn-del" data-action="delete" data-link-id="${link.id}" title="Delete Link">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
    `;

    elements.adminItemsWrapper.appendChild(row);
  });
}

/**
 * Filter Links based on Search and Selected Category
 */
export function getFilteredLinks() {
  const query = state.searchQuery.trim().toLowerCase();
  const selectedCat = state.selectedCategory.toUpperCase();

  return state.links.filter(link => {
    if (link.active === false) return false;

    // Category Filter
    if (selectedCat !== 'ALL') {
      const linkCat = (link.category || 'WEB').toUpperCase();
      if (selectedCat === 'SOCIALS' && linkCat !== 'SOCIAL') {
        return false;
      } else if (selectedCat !== 'SOCIALS' && linkCat !== selectedCat) {
        return false;
      }
    }

    // Search Query Filter
    if (query) {
      const matchTitle = (link.title || '').toLowerCase().includes(query);
      const matchUrl = (link.url || '').toLowerCase().includes(query);
      const matchPlatform = (link.platform || '').toLowerCase().includes(query);
      const matchCat = (link.category || '').toLowerCase().includes(query);
      return matchTitle || matchUrl || matchPlatform || matchCat;
    }

    return true;
  });
}

/**
 * Render Public Hub Link Cards Grid
 */
export function renderPublicLinksGrid() {
  if (!elements.linksGrid || !elements.noResultsBox) return;

  const filtered = getFilteredLinks();

  if (filtered.length === 0) {
    elements.linksGrid.style.display = 'none';
    elements.noResultsBox.style.display = 'flex';
    return;
  }

  elements.linksGrid.style.display = 'grid';
  elements.noResultsBox.style.display = 'none';
  elements.linksGrid.innerHTML = '';

  filtered.forEach(link => {
    const card = document.createElement('a');
    card.className = `link-card brutal-card ${link.featured ? 'is-featured' : ''}`;
    card.href = link.url;
    card.dataset.id = link.id;
    card.setAttribute('rel', 'noopener noreferrer');
    if (!link.url.toLowerCase().startsWith('mailto:')) {
      card.setAttribute('target', '_blank');
    }

    const featuredBannerHtml = link.featured
      ? `<div class="link-card-featured-header">
           <span><i class="fa-solid fa-star"></i> FEATURED SPOTLIGHT</span>
           <span>OFFICIAL</span>
         </div>`
      : '';

    card.innerHTML = `
      ${featuredBannerHtml}
      <div class="link-card-body">
        <div class="link-card-top">
          <div class="link-icon-box">
            <i class="${link.icon}"></i>
          </div>
          <div class="link-pills-row">
            <span class="platform-pill">${link.platform}</span>
            <span class="clicks-pill" id="card-clicks-${link.id}">
              <i class="fa-solid fa-arrow-pointer"></i> ${(link.clicks || 0).toLocaleString()}
            </span>
          </div>
        </div>
        <div class="link-card-content">
          <h3 class="link-card-title">${link.title}</h3>
          <span class="link-card-url">
            <i class="fa-solid fa-link" style="font-size: 0.75rem;"></i>
            ${link.url}
          </span>
        </div>
      </div>
      <div class="link-card-footer">
        <span class="brutal-badge" style="font-size: 0.7rem; background-color: #E5E7EB;">
          ${link.category || 'WEB'}
        </span>
        <span class="link-card-action-text">
          VISIT <i class="fa-solid fa-arrow-up-right-from-square"></i>
        </span>
      </div>
    `;

    card.addEventListener('click', (e) => {
      const updatedClicks = incrementClicks(link.id);
      link.clicks = updatedClicks;

      const pill = card.querySelector(`#card-clicks-${link.id}`);
      if (pill) {
        pill.innerHTML = `<i class="fa-solid fa-arrow-pointer"></i> ${updatedClicks.toLocaleString()}`;
      }

      updateTickerStats();

      recordClickEvent(link).then(() => {
        renderGeoAnalytics();
      });

      if (isSupabaseConnected()) {
        syncLinkToRemote(link);
      }

      renderAdminLinksList();
    });

    elements.linksGrid.appendChild(card);
  });
}

/**
 * Render IPGeolocation Analytics Section
 */
export function renderGeoAnalytics() {
  const stats = getGeoStats();
  
  // Fix 1: Display current visitor location in ticker
  if (stats.currentVisitor && elements.statVisitorGeo) {
    elements.statVisitorGeo.textContent = `${stats.currentVisitor.city}, ${stats.currentVisitor.country}`;
  } else if (elements.statVisitorGeo && !stats.currentVisitor) {
    elements.statVisitorGeo.textContent = 'Location Unavailable';
  }
  
  if (elements.geoTotalClicks) {
    elements.geoTotalClicks.textContent = stats.totalTracked;
  }

  if (elements.geoCountriesList) {
    if (stats.countries.length === 0) {
      elements.geoCountriesList.innerHTML = '<span style="font-size: 0.75rem; color: var(--muted-gray);">No click geography recorded yet.</span>';
    } else {
      elements.geoCountriesList.innerHTML = stats.countries.map(c => `
        <span class="geo-country-pill">
          <span>${c.country}</span>
          <span class="geo-country-count">${c.count}</span>
        </span>
      `).join('');
    }
  }

  if (elements.geoRecentFeed) {
    if (stats.recentEvents.length === 0) {
      elements.geoRecentFeed.innerHTML = '';
    } else {
      elements.geoRecentFeed.innerHTML = stats.recentEvents.map(ev => {
        const timeStr = new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return `
          <div class="geo-feed-item">
            <span style="font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:140px;">${ev.linkTitle}</span>
            <span style="color:var(--muted-gray); font-size:0.65rem;">📍 ${ev.city}, ${ev.country} • ${timeStr}</span>
          </div>
        `;
      }).join('');
    }
  }
}

/**
 * Handle Auto-Fetch Metadata
 */
export async function handleAutoFetchMetadata() {
  const url = elements.inputUrl?.value?.trim();
  if (!url) {
    showToast('Please enter a URL first to fetch metadata', 'error');
    if (elements.inputUrl) elements.inputUrl.focus();
    return;
  }

  if (!elements.btnFetchMetadata) return;

  const originalBtnHtml = elements.btnFetchMetadata.innerHTML;
  elements.btnFetchMetadata.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> FETCHING...';
  elements.btnFetchMetadata.disabled = true;

  try {
    const preview = await fetchLinkPreview(url);
    if (preview && preview.title) {
      if (!elements.inputTitle?.value?.trim()) {
        elements.inputTitle.value = preview.title;
      }

      if (elements.metadataPreviewBox) {
        elements.metadataPreviewBox.style.display = 'flex';
        if (elements.metadataPreviewTitle) elements.metadataPreviewTitle.textContent = preview.title;
        if (elements.metadataPreviewDesc) elements.metadataPreviewDesc.textContent = preview.description || 'Page metadata loaded';
        if (preview.image && elements.metadataPreviewImg) {
          elements.metadataPreviewImg.src = preview.image;
          elements.metadataPreviewImg.style.display = 'block';
        }
      }
      showToast(`Auto-fetched: "${preview.title.substring(0, 28)}..."`);
    } else {
      showToast('Could not fetch preview. Check URL.', 'info');
    }
  } catch (err) {
    showToast('Preview fetch error', 'error');
  } finally {
    elements.btnFetchMetadata.innerHTML = originalBtnHtml;
    elements.btnFetchMetadata.disabled = false;
  }
}

/**
 * Update Supabase Connection UI
 */
export function updateSupabaseStatusUI() {
  const url = getSupabaseUrl();
  if (elements.inputSupabaseUrl) elements.inputSupabaseUrl.value = url;
  if (elements.supabaseStatusBadge) {
    if (url) {
      elements.supabaseStatusBadge.textContent = 'CONNECTED';
      elements.supabaseStatusBadge.style.backgroundColor = '#10B981';
      elements.supabaseStatusBadge.style.color = '#FFFFFF';
    } else {
      elements.supabaseStatusBadge.textContent = 'LOCAL SYNC';
      elements.supabaseStatusBadge.style.backgroundColor = '#E5E7EB';
      elements.supabaseStatusBadge.style.color = '#0D0D0D';
    }
  }
}

/**
 * Refresh UI
 */
export function refreshUI() {
  updateTickerStats();
  renderAdminLinksList();
  renderPublicLinksGrid();
  renderGeoAnalytics();
  updateSupabaseStatusUI();
}

/**
 * Handle Admin Form Submit (Add or Edit)
 * Supabase-first CRUD: writes to Supabase first, then localStorage
 */
export async function handleAdminFormSubmit() {
  if (!elements.adminForm) return;

  if (!isAuthenticated()) {
    showToast('Session expired. Please login again.', 'error');
    window.location.href = '/admin';
    return;
  }

  const title = elements.inputTitle?.value?.trim() || '';
  let url = elements.inputUrl?.value?.trim() || '';
  const featured = elements.inputFeatured?.checked || false;
  const editId = elements.editLinkId?.value || '';

  if (!title) {
    showToast('Please enter a link title', 'error');
    if (elements.inputTitle) elements.inputTitle.focus();
    return;
  }

  if (!url) {
    showToast('Please enter a valid link URL', 'error');
    if (elements.inputUrl) elements.inputUrl.focus();
    return;
  }

  if (!/^https?:\/\//i.test(url) && !/^mailto:/i.test(url)) {
    url = `https://${url}`;
  }

  if (editId) {
    // Edit mode: try Supabase first
    const updated = updateLink(editId, { title, url, featured });
    
    if (isSupabaseConnected() && updated) {
      const supabaseSuccess = await syncLinkToRemote(updated);
      if (!supabaseSuccess) {
        showToast('Failed to sync to Supabase. Changes saved locally.', 'error');
        state.links = getLinks();
        refreshUI();
        resetAdminForm();
        return;
      }
    }
    
    state.links = getLinks();
    logAuditEvent('UPDATE', {
      linkId: editId,
      changes: { title, url, featured }
    });
    showToast(`Updated "${title}" successfully!`);
    resetAdminForm();
  } else {
    // Add mode: create link locally first to get ID, then sync to Supabase
    const newLink = addLink({ title, url, featured });
    
    if (isSupabaseConnected() && newLink) {
      const supabaseSuccess = await syncLinkToRemote(newLink);
      if (!supabaseSuccess) {
        showToast('Failed to sync to Supabase. Changes saved locally.', 'error');
        state.links = getLinks();
        refreshUI();
        resetAdminForm();
        return;
      }
    }
    
    state.links = getLinks();
    logAuditEvent('CREATE', {
      linkId: newLink.id,
      changes: { title, url, featured }
    });
    showToast(`Added "${newLink.title}" successfully!`);
    resetAdminForm();
  }

  refreshUI();
}

/**
 * Reset Admin Form State
 */
export function resetAdminForm() {
  if (!elements.adminForm) return;

  state.editingLinkId = null;
  elements.adminForm.reset();
  if (elements.editLinkId) elements.editLinkId.value = '';
  if (elements.formLegend) elements.formLegend.innerHTML = '<i class="fa-solid fa-plus"></i> ADD NEW LINK';
  if (elements.btnSubmitText) elements.btnSubmitText.textContent = 'PUBLISH LINK';
  if (elements.btnCancelEdit) elements.btnCancelEdit.style.display = 'none';
  if (elements.inputFeatured) elements.inputFeatured.checked = false;
  if (elements.metadataPreviewBox) elements.metadataPreviewBox.style.display = 'none';
  handleUrlLiveDetection('');
}

/**
 * Enter Edit Mode for a Link
 */
export function startEditLink(id) {
  const link = state.links.find(l => l.id === id);
  if (!link) return;

  state.editingLinkId = id;
  if (elements.editLinkId) elements.editLinkId.value = link.id;
  if (elements.inputTitle) elements.inputTitle.value = link.title;
  if (elements.inputUrl) elements.inputUrl.value = link.url;
  if (elements.inputFeatured) elements.inputFeatured.checked = Boolean(link.featured);

  if (elements.formLegend) elements.formLegend.innerHTML = `<i class="fa-solid fa-pen-to-square"></i> EDIT: ${link.title}`;
  if (elements.btnSubmitText) elements.btnSubmitText.textContent = 'SAVE CHANGES';
  if (elements.btnCancelEdit) elements.btnCancelEdit.style.display = 'inline-block';

  handleUrlLiveDetection(link.url);
  if (elements.inputTitle) elements.inputTitle.focus();

  if (elements.adminForm && typeof elements.adminForm.scrollIntoView === 'function') {
    elements.adminForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

/**
 * Handle Admin Item Actions (Reorder, Star, Edit, Delete)
 * Supabase-first CRUD: writes to Supabase first before updating state
 */
export async function handleAdminAction({ action, linkId }) {
  switch (action) {
    case 'up': {
      const movedLinks = moveLink(linkId, 'up');
      state.links = movedLinks;
      
      // Sync all affected links to Supabase
      if (isSupabaseConnected()) {
        const movedLink = movedLinks.find(l => l.id === linkId);
        if (movedLink) {
          const success = await syncLinkToRemote(movedLink);
          if (!success) {
            showToast('Failed to sync reorder to Supabase', 'error');
            break;
          }
        }
      }
      refreshUI();
      break;
    }

    case 'down': {
      const movedLinks = moveLink(linkId, 'down');
      state.links = movedLinks;
      
      // Sync all affected links to Supabase
      if (isSupabaseConnected()) {
        const movedLink = movedLinks.find(l => l.id === linkId);
        if (movedLink) {
          const success = await syncLinkToRemote(movedLink);
          if (!success) {
            showToast('Failed to sync reorder to Supabase', 'error');
            break;
          }
        }
      }
      refreshUI();
      break;
    }

    case 'star': {
      toggleFeatured(linkId);
      state.links = getLinks();
      const updated = state.links.find(l => l.id === linkId);
      
      if (isSupabaseConnected() && updated) {
        const success = await syncLinkToRemote(updated);
        if (!success) {
          showToast('Failed to sync featured toggle to Supabase', 'error');
          break;
        }
      }
      
      refreshUI();
      showToast(updated?.featured ? 'Link featured!' : 'Link highlight removed');
      break;
    }

    case 'edit':
      startEditLink(linkId);
      break;

    case 'delete': {
      const target = state.links.find(l => l.id === linkId);
      const targetTitle = target ? target.title : 'Link';
      showConfirmModal({
        title: 'DELETE LINK',
        message: `Are you sure you want to delete "${targetTitle}"?`,
        confirmText: 'YES, DELETE',
        confirmColor: 'danger',
        onConfirm: async () => {
          // Delete from Supabase first
          if (isSupabaseConnected()) {
            const supabaseSuccess = await deleteRemoteLink(linkId);
            if (!supabaseSuccess) {
              showToast('Failed to delete from Supabase', 'error');
              return;
            }
          }
          
          // Then delete from localStorage
          deleteLink(linkId);
          state.links = getLinks();
          logAuditEvent('DELETE', {
            linkId,
            changes: { title: targetTitle }
          });
          if (state.editingLinkId === linkId) {
            resetAdminForm();
          }
          showToast(`Deleted "${targetTitle}"`, 'info');
          refreshUI();
        }
      });
      break;
    }
  }
}

/**
 * Handle Logout
 */
export function handleLogout() {
  logout();
  window.location.href = '/';
}

/**
 * Initialize Public View
 */
export function initPublicView() {
  initElements();
  
  // Show loading state in ticker stats
  if (elements.tickerActiveLinks) elements.tickerActiveLinks.textContent = '...';
  if (elements.tickerTotalClicks) elements.tickerTotalClicks.textContent = '...';
  if (elements.tickerPlatforms) elements.tickerPlatforms.textContent = '...';
  
  // Fetch from Supabase first (primary source of truth)
  if (isSupabaseConnected()) {
    fetchRemoteLinks().then(remoteData => {
      if (remoteData && Array.isArray(remoteData) && remoteData.length > 0) {
        // Save to localStorage and update state
        getProfile(); // Ensure profile is initialized
        const savedLinks = saveLinks(remoteData);
        state.links = savedLinks;
      } else {
        // No links in Supabase, use default initial links
        const seeds = getLinks(); // returns INITIAL_LINKS when localStorage is empty
        state.links = seeds;
        // Fix 3: Seed Supabase with INITIAL_LINKS
        if (isSupabaseConnected()) {
          Promise.all(seeds.map(link => syncLinkToRemote(link))).catch(err => {
            console.error('Error seeding Supabase:', err);
          });
        }
      }
      attachPublicViewListeners();
      updateTickerStats();
      renderPublicLinksGrid();
      getVisitorLocation().then(() => {
        renderGeoAnalytics();
      });
    }).catch(err => {
      // Error fetching from Supabase - use default links
      console.error('Supabase fetch error:', err);
      const seeds = getLinks();
      state.links = seeds;
      // Attempt to seed Supabase even on error
      if (isSupabaseConnected()) {
        Promise.all(seeds.map(link => syncLinkToRemote(link))).catch(err => {
          console.error('Error seeding Supabase:', err);
        });
      }
      attachPublicViewListeners();
      updateTickerStats();
      renderPublicLinksGrid();
      getVisitorLocation().then(() => {
        renderGeoAnalytics();
      });
    });
  } else {
    // Supabase not connected - use default links
    console.warn('Supabase not connected');
    state.links = getLinks();
    attachPublicViewListeners();
    updateTickerStats();
    renderPublicLinksGrid();
    getVisitorLocation().then(() => {
      renderGeoAnalytics();
    });
  }
}

/**
 * Attach public view event listeners (extracted for reuse)
 */
function attachPublicViewListeners() {
  // Set up public-only event listeners
  if (elements.searchInput) {
    elements.searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value.toLowerCase();
      renderPublicLinksGrid();
    });
  }

  if (elements.btnClearSearch) {
    elements.btnClearSearch.addEventListener('click', () => {
      state.searchQuery = '';
      state.selectedCategory = 'ALL';
      if (elements.searchInput) elements.searchInput.value = '';
      document.querySelectorAll('.category-filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-category') === 'ALL');
      });
      renderPublicLinksGrid();
    });
  }

  document.querySelectorAll('.category-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.category-filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.selectedCategory = btn.getAttribute('data-category');
      renderPublicLinksGrid();
    });
  });

  // Modal buttons
  if (elements.modalConfirmBtn) {
    elements.modalConfirmBtn.addEventListener('click', () => {
      if (state.confirmCallback) {
        state.confirmCallback(true);
        state.confirmCallback = null;
      }
      hideConfirmModal();
    });
  }

  if (elements.modalCancelBtn) {
    elements.modalCancelBtn.addEventListener('click', () => {
      if (state.confirmCallback) {
        state.confirmCallback(false);
        state.confirmCallback = null;
      }
      hideConfirmModal();
    });
  }

  if (elements.modalCloseBtn) {
    elements.modalCloseBtn.addEventListener('click', hideConfirmModal);
  }
}

/**
 * Initialize Admin View
 */
export function initAdminView() {
  // Inject admin HTML
  document.body.innerHTML = buildAdminHTML();

  // Re-initialize element references with full set
  initElements();

  // Show loading state in ticker stats
  if (elements.tickerActiveLinks) elements.tickerActiveLinks.textContent = '...';
  if (elements.tickerTotalClicks) elements.tickerTotalClicks.textContent = '...';
  if (elements.tickerPlatforms) elements.tickerPlatforms.textContent = '...';

  // Fetch from Supabase (primary source of truth)
  if (isSupabaseConnected()) {
    fetchRemoteLinks().then(remoteData => {
      if (remoteData && Array.isArray(remoteData) && remoteData.length > 0) {
        const savedLinks = saveLinks(remoteData);
        state.links = savedLinks;
      } else {
        // No links in Supabase, use default initial links
        const seeds = getLinks(); // returns INITIAL_LINKS when localStorage is empty
        state.links = seeds;
        // Fix 3: Seed Supabase with INITIAL_LINKS
        if (isSupabaseConnected()) {
          Promise.all(seeds.map(link => syncLinkToRemote(link))).catch(err => {
            console.error('Error seeding Supabase:', err);
          });
        }
      }
      attachAdminViewListeners();
    }).catch(err => {
      console.error('Supabase fetch error:', err);
      const seeds = getLinks();
      state.links = seeds;
      // Attempt to seed Supabase even on error
      if (isSupabaseConnected()) {
        Promise.all(seeds.map(link => syncLinkToRemote(link))).catch(err => {
          console.error('Error seeding Supabase:', err);
        });
      }
      attachAdminViewListeners();
    });
  } else {
    // Supabase not connected - use default links
    state.links = getLinks();
    attachAdminViewListeners();
  }
}

/**
 * Attach admin view event listeners and render (extracted for reuse)
 */
function attachAdminViewListeners() {
  // Attach admin event listeners
  const helpers = {
    showToast,
    showConfirmModal,
    hideConfirmModal,
    handleUrlLiveDetection,
    handleAutoFetchMetadata,
    handleAdminFormSubmit,
    resetAdminForm,
    handleAdminAction,
    handleLogout,
    refreshUI,
    renderPublicLinksGrid
  };

  attachAdminEventListeners({ state, elements, helpers });

  // Update UI
  updateTickerStats();
  renderAdminLinksList();
  renderPublicLinksGrid();
  renderGeoAnalytics();
  updateSupabaseStatusUI();

  // Fetch visitor geo
  getVisitorLocation().then(() => {
    renderGeoAnalytics();
  });
}

/**
 * Show Login Page
 */
export function showLoginPage() {
  const loginHTML = createLoginPage();
  document.body.innerHTML = loginHTML;
  attachLoginHandlers();
}

/**
 * Route Handler
 */
export function handleRouting() {
  const path = window.location.pathname;

  if (path.startsWith('/admin')) {
    if (!isAuthenticated()) {
      showLoginPage();
    } else {
      initAdminView();
    }
  } else {
    initPublicView();
  }
}

// Bootstrap
document.addEventListener('DOMContentLoaded', () => {
  handleRouting();
});
