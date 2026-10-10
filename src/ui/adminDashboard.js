/**
 * Admin Dashboard UI Factory
 * Builds and manages the admin console HTML and event listeners
 */

/**
 * Builds the complete admin dashboard HTML
 * @returns {string} The full admin page HTML structure
 */
export function buildAdminHTML() {
  return `
    <header class="ticker-bar" role="banner">
      <div class="ticker-stats-container">
        <div class="ticker-stat-item">
          <span class="ticker-label"><i class="fa-solid fa-link"></i> ACTIVE LINKS:</span>
          <span class="ticker-val" id="stat-active-links">0</span>
        </div>
        <div class="ticker-stat-item">
          <span class="ticker-label"><i class="fa-solid fa-arrow-pointer"></i> TOTAL CLICKS:</span>
          <span class="ticker-val" id="stat-total-clicks">0</span>
        </div>
        <div class="ticker-stat-item">
          <span class="ticker-label"><i class="fa-solid fa-cubes"></i> PLATFORMS:</span>
          <span class="ticker-val" id="stat-platforms">0</span>
        </div>
        <div class="ticker-stat-item" id="ticker-geo-item" title="Your visitor location detected via IPGeolocation API">
          <span class="ticker-label"><i class="fa-solid fa-location-dot"></i> VISITOR:</span>
          <span class="ticker-val" id="stat-visitor-geo">DETECTING...</span>
        </div>
      </div>

      <div class="ticker-controls">
        <button type="button" class="brutal-btn brutal-btn-white" id="btn-logout" title="Log out and return to public hub">
          <i class="fa-solid fa-sign-out-alt"></i> LOGOUT
        </button>
      </div>
    </header>

    <main class="app-wrapper" id="app-wrapper">
      <div class="admin-sidebar-wrapper" id="admin-sidebar-wrapper">
        <aside class="admin-sidebar" id="admin-sidebar" aria-label="Admin Console">
          
          <!-- Top Yellow Header Box -->
          <div class="admin-header-box">
            <h2 class="admin-header-title">
              <i class="fa-solid fa-screwdriver-wrench"></i> ADMIN STUDIO
            </h2>
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <span class="admin-status-indicator" title="Console Live"></span>
              <span style="font-size: 0.75rem; font-weight: 800;">LIVE</span>
            </div>
          </div>

          <!-- Studio Navigation Tabs Bar -->
          <div class="studio-tabs-row" id="studio-tabs" role="tablist">
            <button type="button" class="studio-tab-btn active" data-tab="links">
              <i class="fa-solid fa-list-check"></i> LINKS (<span id="admin-tab-links-count">0</span>)
            </button>
            <button type="button" class="studio-tab-btn" data-tab="geo">
              <i class="fa-solid fa-earth-americas"></i> GEO ANALYTICS
            </button>
            <button type="button" class="studio-tab-btn" data-tab="cloud">
              <i class="fa-solid fa-cloud"></i> SUPABASE
            </button>
          </div>

          <!-- TAB PANE 1: LINKS MANAGEMENT & CREATION -->
          <div class="studio-tab-pane active" id="pane-links">
            <!-- Add / Edit Link Form -->
            <section class="brutal-card admin-form-container no-hover">
              <div class="form-title-bar">
                <h3 class="form-legend" id="form-legend">
                  <i class="fa-solid fa-plus"></i> ADD NEW LINK
                </h3>
                <button type="button" class="cancel-edit-btn" id="btn-cancel-edit" style="display: none;">
                  CANCEL EDIT
                </button>
              </div>

              <form id="admin-link-form" autocomplete="off">
                <input type="hidden" id="edit-link-id" value="" />

                <div class="form-grid-row">
                  <!-- Link Title Input -->
                  <div class="form-group">
                    <label class="form-label" for="input-link-title">
                      <span>Link Title <span style="color:#EF4444;">*</span></span>
                      <span class="form-helper">Visible label</span>
                    </label>
                    <input
                      type="text"
                      id="input-link-title"
                      class="brutal-input"
                      placeholder="e.g. Official Discord Server"
                      required
                    />
                  </div>

                  <!-- Link URL Input with Auto-Fetch Metadata -->
                  <div class="form-group">
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.25rem;">
                      <label class="form-label" for="input-link-url" style="margin-bottom: 0;">
                        <span>Link URL <span style="color:#EF4444;">*</span></span>
                      </label>
                      <button type="button" class="brutal-btn brutal-btn-small brutal-btn-white" id="btn-fetch-metadata" title="Auto-fetch page title & preview with LinkPreview API">
                        <i class="fa-solid fa-bolt"></i> AUTO-FETCH
                      </button>
                    </div>
                    <input
                      type="text"
                      id="input-link-url"
                      class="brutal-input"
                      placeholder="https://github.com/... or discord.gg/..."
                      required
                    />
                  </div>
                </div>

                <!-- LinkPreview Rich Metadata Preview (Hidden until fetched) -->
                <div id="metadata-preview-box" class="metadata-preview-box" style="display: none;">
                  <img id="metadata-preview-img" src="" alt="Thumbnail" class="metadata-preview-img" style="display: none;" />
                  <div class="metadata-preview-info">
                    <div class="metadata-preview-title" id="metadata-preview-title"></div>
                    <div class="metadata-preview-desc" id="metadata-preview-desc"></div>
                  </div>
                </div>

                <div class="form-meta-row">
                  <!-- Live Automatic Detection Box -->
                  <div class="detection-live-box" id="detection-live-box">
                    <div class="detection-left">
                      <div class="detection-icon-badge" id="detected-icon-badge">
                        <i class="fa-solid fa-globe" id="detected-icon-preview"></i>
                      </div>
                      <div>
                        <div style="font-size: 0.65rem; color: var(--muted-gray); text-transform: uppercase;">Auto Detected</div>
                        <div class="detection-platform-name" id="detected-platform-name">Website</div>
                      </div>
                    </div>
                    <div class="detection-category-tag" id="detected-category-name">
                      WEB
                    </div>
                  </div>

                  <!-- Yellow Header Highlight (Featured) Toggle -->
                  <div class="form-group featured-toggle-group">
                    <label class="checkbox-toggle-wrapper" for="input-link-featured">
                      <input type="checkbox" id="input-link-featured" class="custom-checkbox" />
                      <div style="display: flex; flex-direction: column;">
                        <span class="checkbox-label-text">
                          <i class="fa-solid fa-star" style="color:#B45309;"></i> Highlight Link (Featured)
                        </span>
                        <span style="font-size: 0.68rem; color: var(--muted-gray); font-weight: 500;">
                          Yellow spotlight banner & priority emphasis
                        </span>
                      </div>
                    </label>
                  </div>
                </div>

                <!-- Submit / Publish Button -->
                <button type="submit" class="brutal-btn" id="btn-submit-link" style="width: 100%; margin-top: 0.25rem;">
                  <i class="fa-solid fa-cloud-arrow-up"></i>
                  <span id="btn-submit-text">PUBLISH LINK</span>
                </button>
              </form>
            </section>

            <!-- Existing Links Management List -->
            <section class="brutal-card admin-links-list-container no-hover">
              <div class="admin-list-header">
                <h3 class="admin-list-title">
                  <i class="fa-solid fa-list-check"></i> MANAGE LINKS (<span id="admin-links-count">0</span>)
                </h3>
                <span style="font-size: 0.7rem; color: var(--muted-gray); font-weight: 700;">REORDER / EDIT / DELETE</span>
              </div>

              <div class="admin-items-wrapper" id="admin-items-wrapper">
                <!-- Dynamically populated rows -->
              </div>
            </section>
          </div>

          <!-- TAB PANE 2: GEO ANALYTICS -->
          <div class="studio-tab-pane" id="pane-geo">
            <!-- Visitor & Geo Analytics (Powered by IPGeolocation API) -->
            <section class="brutal-card admin-geo-analytics-container no-hover" id="admin-geo-analytics">
              <div class="admin-list-header">
                <h3 class="admin-list-title">
                  <i class="fa-solid fa-earth-americas"></i> GEO ANALYTICS (<span id="geo-total-clicks">0</span> CLICKS)
                </h3>
                <span class="brutal-badge" style="font-size: 0.65rem; background-color: #FEF08A;">IPGEO LIVE</span>
              </div>
              <div class="geo-countries-list" id="geo-countries-list">
                <span style="font-size: 0.75rem; color: var(--muted-gray);">No click geography recorded yet.</span>
              </div>
              <div class="geo-recent-feed" id="geo-recent-feed">
                <!-- Dynamically populated recent click events -->
              </div>
            </section>
          </div>

          <!-- TAB PANE 3: SUPABASE CLOUD SYNC -->
          <div class="studio-tab-pane" id="pane-cloud">
            <!-- Cloud Database Sync (Powered by Supabase) -->
            <section class="brutal-card admin-supabase-container no-hover" id="admin-supabase-box">
              <div class="admin-list-header">
                <h3 class="admin-list-title">
                  <i class="fa-solid fa-cloud"></i> SUPABASE CLOUD
                </h3>
                <span class="brutal-badge" id="supabase-status-badge" style="font-size: 0.65rem; background-color: #E5E7EB;">LOCAL SYNC</span>
              </div>
              <div class="supabase-config-content">
                <div style="font-size: 0.75rem; color: var(--muted-gray); font-family: var(--font-mono);">
                  Key: <code style="background:#E5E7EB; padding: 2px 5px; font-weight:700; color:var(--dark-black);">sb_publishable_...</code> <i class="fa-solid fa-circle-check" style="color:#10B981;"></i>
                </div>
                <div class="form-group" style="margin-top: 0.25rem;">
                  <label class="form-label" for="input-supabase-url">
                    <span>Project URL</span>
                    <span class="form-helper">https://xyz.supabase.co</span>
                  </label>
                  <input
                    type="url"
                    id="input-supabase-url"
                    class="brutal-input"
                    placeholder="https://your-project.supabase.co"
                    style="font-size: 0.8rem; padding: 0.5rem 0.75rem;"
                  />
                </div>
                <button type="button" class="brutal-btn brutal-btn-small" id="btn-save-supabase" style="width: 100%;">
                  <i class="fa-solid fa-link"></i> CONNECT SUPABASE
                </button>
              </div>
            </section>
          </div>

        </aside>
      </div>

      <!-- MAIN STAGE — PUBLIC LINK HUB (for admin preview) -->
      <section class="main-stage" id="main-stage">
        <div class="public-content" id="public-content">

          <!-- BLOCK 1: BLACK HERO BOX -->
          <article class="hero-box" id="hero-box">
            <div class="linktree-avatar-badge" aria-hidden="true">
              <div class="avatar-circle">
                <i class="fa-solid fa-cube"></i>
              </div>
              <span class="avatar-verified-dot" title="Verified Organization">
                <i class="fa-solid fa-circle-check"></i>
              </span>
            </div>

            <div class="hero-top-row">
              <span class="hero-badge" id="hero-badge">
                <i class="fa-solid fa-shield-halved"></i> OFFICIAL LINK HUB
              </span>
              <span class="hero-handle" id="hero-handle">
                @INNOTECH_HUB
              </span>
            </div>

            <div>
              <h1 class="hero-headline" id="hero-title">
                ALL OFFICIAL LINKS &amp; SOCIAL CHANNELS
              </h1>
              <p class="hero-bio" id="hero-bio">
                Every project, social profile, community server, and documentation repo in one command center.
              </p>
            </div>

            <!-- Numbered progress bar: 01 — 02 — 03 — 04 -->
            <div class="hero-progress-bar" aria-hidden="true">
              <div class="progress-step active">
                <span class="progress-number">01</span>
                <div class="progress-line"></div>
              </div>
              <div class="progress-step active">
                <span class="progress-number">02</span>
                <div class="progress-line"></div>
              </div>
              <div class="progress-step active">
                <span class="progress-number">03</span>
                <div class="progress-line"></div>
              </div>
              <div class="progress-step active">
                <span class="progress-number">04</span>
              </div>
            </div>
          </article>

          <!-- BLOCK 2: SEARCH & CATEGORY FILTER ROW -->
          <section class="filter-section" aria-label="Search and filter links">
            
            <!-- Search Links Input -->
            <div class="search-bar-wrapper">
              <div class="search-icon-wrapper">
                <i class="fa-solid fa-magnifying-glass"></i>
              </div>
              <input
                type="search"
                class="search-input"
                id="search-input"
                placeholder="SEARCH LINKS..."
                aria-label="Search links by title, url, or platform"
              />
            </div>

            <!-- Category Filters -->
            <div class="category-tabs-row" id="category-tabs" role="tablist">
              <button type="button" class="category-filter-btn active" data-category="ALL">
                ALL LINKS
              </button>
              <button type="button" class="category-filter-btn" data-category="SOCIAL">
                SOCIALS
              </button>
              <button type="button" class="category-filter-btn" data-category="CODE">
                CODE
              </button>
              <button type="button" class="category-filter-btn" data-category="MEDIA">
                MEDIA
              </button>
              <button type="button" class="category-filter-btn" data-category="COMMUNITY">
                COMMUNITY
              </button>
              <button type="button" class="category-filter-btn" data-category="WEB">
                WEB
              </button>
            </div>
          </section>

          <!-- BLOCK 3: LINK CARDS GRID / STACK -->
          <section class="links-grid" id="links-grid" aria-label="Official Links">
            <!-- Dynamically rendered brutalist link cards -->
          </section>

          <!-- Empty / No Results State (Hidden by default) -->
          <div class="no-results-box" id="no-results-box" style="display: none;">
            <div class="no-results-icon">
              <i class="fa-solid fa-ghost"></i>
            </div>
            <h3 class="no-results-title">NO LINKS FOUND</h3>
            <p class="no-results-desc">
              No active links match your current search and category criteria. Try resetting or adjusting your query.
            </p>
            <button type="button" class="brutal-btn" id="btn-clear-search">
              <i class="fa-solid fa-arrows-rotate"></i> CLEAR SEARCH &amp; FILTERS
            </button>
          </div>

        </div>
      </section>

    </main>

    <!-- Neo-Brutalist Confirmation Modal -->
    <div class="brutal-modal-backdrop" id="brutal-modal-backdrop" style="display: none;" role="presentation">
      <div class="brutal-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal-header">
          <h3 class="modal-title" id="modal-title">CONFIRM ACTION</h3>
          <button type="button" class="modal-close-btn" id="modal-close-btn" aria-label="Close dialog">&times;</button>
        </div>
        <div class="modal-body">
          <p id="modal-message">Are you sure you want to proceed?</p>
        </div>
        <div class="modal-actions">
          <button type="button" class="brutal-btn brutal-btn-white" id="modal-cancel-btn">CANCEL</button>
          <button type="button" class="brutal-btn brutal-btn-danger" id="modal-confirm-btn">YES, PROCEED</button>
        </div>
      </div>
    </div>

    <!-- Toast Notification Container -->
    <div id="toast-container" role="status" aria-live="polite"></div>
  `;
}

/**
 * Attach all admin event listeners
 * @param {Object} state - Application state
 * @param {Object} elements - DOM element references
 * @param {Object} helpers - Helper functions
 */
export function attachAdminEventListeners({ state, elements, helpers }) {
  const {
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
  } = helpers;

  // Studio Tab Switching
  const studioBtns = document.querySelectorAll('.studio-tab-btn');
  studioBtns.forEach(tab => {
    tab.addEventListener('click', () => {
      const tabName = tab.getAttribute('data-tab');
      
      // Remove active from all tabs and panes
      studioBtns.forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.studio-tab-pane').forEach(pane => {
        pane.classList.remove('active');
      });
      
      // Add active to clicked tab and corresponding pane
      tab.classList.add('active');
      document.getElementById(`pane-${tabName}`)?.classList.add('active');
    });
  });

  // Admin Form Submit
  if (elements.adminForm) {
    elements.adminForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleAdminFormSubmit();
    });
  }

  // Cancel Edit Button
  if (elements.btnCancelEdit) {
    elements.btnCancelEdit.addEventListener('click', () => {
      resetAdminForm();
    });
  }

  // URL Input Live Detection
  if (elements.inputUrl) {
    elements.inputUrl.addEventListener('input', () => {
      handleUrlLiveDetection();
    });
  }

  // Auto-Fetch Metadata Button
  if (elements.btnFetchMetadata) {
    elements.btnFetchMetadata.addEventListener('click', (e) => {
      e.preventDefault();
      handleAutoFetchMetadata();
    });
  }

  // Save Supabase Button
  if (elements.btnSaveSupabase) {
    elements.btnSaveSupabase.addEventListener('click', () => {
      const url = elements.inputSupabaseUrl?.value || '';
      if (!url) {
        showToast('Please enter a valid Supabase URL', 'error');
        return;
      }
      // This will be handled by existing supabase logic in app.js
      // Just trigger the sync/save
      handleAdminAction({ action: 'saveSupabase', data: { url } });
    });
  }

  // Admin Items Delegation (edit, delete, reorder, star)
  if (elements.adminItemsWrapper) {
    elements.adminItemsWrapper.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      
      const action = btn.getAttribute('data-action');
      const linkId = btn.getAttribute('data-link-id');
      
      handleAdminAction({ action, linkId, targetEl: btn });
    });

    // Drag to Reorder
    elements.adminItemsWrapper.addEventListener('dragstart', (e) => {
      const item = e.target.closest('.admin-link-row');
      if (item) {
        e.dataTransfer.effectAllowed = 'move';
        item.style.opacity = '0.5';
      }
    });

    elements.adminItemsWrapper.addEventListener('dragend', (e) => {
      const item = e.target.closest('.admin-link-row');
      if (item) {
        item.style.opacity = '1';
      }
    });

    elements.adminItemsWrapper.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    });

    elements.adminItemsWrapper.addEventListener('drop', (e) => {
      e.preventDefault();
      // Reorder logic handled in handleAdminAction
    });
  }

  // Search Input (public hub search also works in admin)
  if (elements.searchInput) {
    elements.searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value.toLowerCase();
      renderPublicLinksGrid();
    });
  }

  // Clear Search Button
  if (elements.btnClearSearch) {
    elements.btnClearSearch.addEventListener('click', () => {
      state.searchQuery = '';
      state.selectedCategory = 'ALL';
      elements.searchInput.value = '';
      document.querySelectorAll('.category-filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-category') === 'ALL');
      });
      renderPublicLinksGrid();
    });
  }

  // Category Tab Filtering
  document.querySelectorAll('.category-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.category-filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.selectedCategory = btn.getAttribute('data-category');
      renderPublicLinksGrid();
    });
  });

  // Modal Buttons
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
    elements.modalCloseBtn.addEventListener('click', () => {
      hideConfirmModal();
    });
  }

  // Logout Button
  const logoutBtn = document.getElementById('btn-logout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      handleLogout();
    });
  }
}
