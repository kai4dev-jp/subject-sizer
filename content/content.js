/**
 * content.js — 主語デカさ調節器 Main Content Script
 *
 * Orchestrates tweet processing, slider panel, and composer integration.
 * Depends on: transform.js, twitter-dom.js, username-randomizer.js
 */

/* global chrome */

(function () {
  'use strict';

  const SS = window.SubjectSizer;
  if (!SS) {
    console.error('[SubjectSizer] Library not loaded');
    return;
  }

  // ─── State ────────────────────────────────────────────────────────────────

  let settings = {
    enabled: false,
    apiKey: '',
    target: 'subject',   // 'subject' | 'predicate' | 'both'
    mode: 'appropriate',  // 'appropriate' | 'enlarge' | 'shrink' | 'slider'
    demoMode: false,
  };

  let sliderPanel = null;
  let composerIndicator = null;
  let composerCleanup = null;
  let processedTweets = new WeakSet();
  // Slider cache: tweetElement → { variations: Array, currentLevel: number }
  let sliderCache = new Map();

  // ─── Settings ─────────────────────────────────────────────────────────────

  function loadSettings() {
    return new Promise((resolve) => {
      chrome.storage.local.get(
        ['ss_enabled', 'ss_apiKey', 'ss_target', 'ss_mode', 'ss_demoMode'],
        (result) => {
          settings.enabled = result.ss_enabled ?? false;
          settings.apiKey = result.ss_apiKey || '';
          settings.target = result.ss_target || 'subject';
          settings.mode = result.ss_mode || 'appropriate';
          settings.demoMode = result.ss_demoMode ?? false;
          resolve(settings);
        }
      );
    });
  }

  // Listen for settings changes from popup
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;

    if (changes.ss_enabled) settings.enabled = changes.ss_enabled.newValue;
    if (changes.ss_apiKey) settings.apiKey = changes.ss_apiKey.newValue;
    if (changes.ss_target) settings.target = changes.ss_target.newValue;
    if (changes.ss_mode) settings.mode = changes.ss_mode.newValue;
    if (changes.ss_demoMode) settings.demoMode = changes.ss_demoMode.newValue;

    // React to changes
    onSettingsChanged();
  });

  function onSettingsChanged() {
    if (!settings.enabled) {
      cleanup();
      return;
    }

    // Handle demo mode
    if (settings.demoMode) {
      SS.randomizeAllUsernames();
    } else {
      SS.restoreAllUsernames();
    }

    // Handle slider mode toggle
    if (settings.mode === 'slider') {
      showSliderPanel();
    } else {
      hideSliderPanel();
    }

    // Re-process tweets
    processTweets();
  }

  // ─── Tweet Processing ─────────────────────────────────────────────────────

  async function processTweets() {
    if (!settings.enabled) return;

    const tweets = SS.getAllVisibleTweets();

    for (const tweet of tweets) {
      // Skip already-processed tweets (unless in slider mode where we might need to re-apply)
      if (processedTweets.has(tweet.element) && settings.mode !== 'slider') {
        continue;
      }

      const originalText = SS.getCachedOriginalText(tweet.element) || tweet.text;

      if (settings.mode === 'slider') {
        await processSliderTweet(tweet, originalText);
      } else {
        await processSingleTweet(tweet, originalText);
      }

      processedTweets.add(tweet.element);
    }

    // Handle demo mode username randomization on new tweets
    if (settings.demoMode) {
      SS.randomizeAllUsernames();
    }
  }

  async function processSingleTweet(tweet, originalText) {
    try {
      const result = await SS.transformSingle(originalText, {
        target: settings.target,
        mode: settings.mode,
      });

      if (result.transformed !== originalText) {
        SS.replaceTweetText(tweet.element, result.transformed);
      }
    } catch (err) {
      console.warn('[SubjectSizer] Transform failed for tweet:', err);
    }
  }

  async function processSliderTweet(tweet, originalText) {
    try {
      // Check cache
      if (!sliderCache.has(tweet.element)) {
        const variations = await SS.transformSlider(originalText, {
          target: settings.target,
        });
        sliderCache.set(tweet.element, {
          variations,
          currentLevel: 4, // Default to "普通"
        });
      }

      // Apply current slider level
      const cached = sliderCache.get(tweet.element);
      const variation = cached.variations.find((v) => v.level === cached.currentLevel);
      if (variation && variation.text !== tweet.element.textContent) {
        SS.replaceTweetText(tweet.element, variation.text);
      }
    } catch (err) {
      console.warn('[SubjectSizer] Slider transform failed:', err);
    }
  }

  // ─── Slider Panel ────────────────────────────────────────────────────────

  function showSliderPanel() {
    if (sliderPanel) return;

    sliderPanel = document.createElement('div');
    sliderPanel.className = 'ss-slider-panel';
    sliderPanel.innerHTML = `
      <div class="ss-slider-header">
        <span class="ss-slider-title">🎚️ 主語デカさ調節器</span>
        <button class="ss-slider-close" title="閉じる">✕</button>
      </div>
      <div class="ss-slider-level">
        <span class="ss-slider-level-number ss-level-4">Lv.4</span>
        <span class="ss-slider-level-label">やや大きい</span>
      </div>
      <input type="range" class="ss-slider-input" min="1" max="7" value="4" step="1">
      <div class="ss-slider-labels">
        <span>極小</span>
        <span>普通</span>
        <span>宇宙</span>
      </div>
    `;

    document.body.appendChild(sliderPanel);

    // ── Slider interaction ──
    const slider = sliderPanel.querySelector('.ss-slider-input');
    const levelNumber = sliderPanel.querySelector('.ss-slider-level-number');
    const levelLabel = sliderPanel.querySelector('.ss-slider-level-label');
    const closeBtn = sliderPanel.querySelector('.ss-slider-close');

    slider.addEventListener('input', (e) => {
      const level = parseInt(e.target.value, 10);
      const info = SS.SS_SIZE_LEVELS.find((l) => l.level === level);
      if (!info) return;

      levelNumber.textContent = `Lv.${level}`;
      levelNumber.className = `ss-slider-level-number ss-level-${level}`;
      levelLabel.textContent = info.label;

      // Update all cached tweets to this level
      applySliderLevel(level);
    });

    closeBtn.addEventListener('click', () => {
      hideSliderPanel();
    });

    // ── Make draggable ──
    makeDraggable(sliderPanel, sliderPanel.querySelector('.ss-slider-header'));
  }

  function hideSliderPanel() {
    if (sliderPanel) {
      sliderPanel.remove();
      sliderPanel = null;
    }
  }

  function applySliderLevel(level) {
    for (const [element, cached] of sliderCache.entries()) {
      cached.currentLevel = level;
      const variation = cached.variations.find((v) => v.level === level);
      if (variation) {
        SS.replaceTweetText(element, variation.text);
      }
    }
  }

  // ─── Composer Integration ─────────────────────────────────────────────────

  function setupComposerIntegration() {
    let lastComposerParent = null;

    composerCleanup = SS.observeComposer(async (text) => {
      if (!settings.enabled) {
        removeComposerIndicator();
        return;
      }

      if (!text.trim()) {
        removeComposerIndicator();
        return;
      }

      // Detect subject size
      const sizeInfo = await SS.detectSubjectSize(text);
      showComposerIndicator(sizeInfo);
    });

    // Also poll for composer appearance to position the indicator
    setInterval(() => {
      const composer = SS.getComposerElement();
      if (composer && settings.enabled) {
        positionComposerIndicator(composer);
      } else {
        removeComposerIndicator();
      }
    }, 1000);
  }

  function showComposerIndicator(sizeInfo) {
    if (!composerIndicator) {
      composerIndicator = document.createElement('div');
      composerIndicator.className = 'ss-composer-indicator';
      composerIndicator.innerHTML = `
        <div class="ss-composer-gauge">
          <div class="ss-composer-gauge-circle ss-level-4">4</div>
        </div>
        <div>
          <span class="ss-composer-label">普通</span>
          <span class="ss-composer-subject"></span>
        </div>
        <div class="ss-composer-buttons">
          <button class="ss-composer-btn ss-btn-shrink" title="主語を小さく">🔽</button>
          <button class="ss-composer-btn ss-btn-enlarge" title="主語をデカく">🔼</button>
        </div>
      `;

      // Button handlers (stubs)
      composerIndicator.querySelector('.ss-btn-shrink').addEventListener('click', async () => {
        const text = SS.getComposerText();
        if (!text) return;
        const result = await SS.transformSingle(text, {
          target: settings.target,
          mode: 'shrink',
        });
        showToast(`🔽 ${result.sizeChange}`);
        // TODO: Replace composer text with result.transformed
      });

      composerIndicator.querySelector('.ss-btn-enlarge').addEventListener('click', async () => {
        const text = SS.getComposerText();
        if (!text) return;
        const result = await SS.transformSingle(text, {
          target: settings.target,
          mode: 'enlarge',
        });
        showToast(`🔼 ${result.sizeChange}`);
        // TODO: Replace composer text with result.transformed
      });
    }

    // Update values
    const gauge = composerIndicator.querySelector('.ss-composer-gauge-circle');
    const label = composerIndicator.querySelector('.ss-composer-label');
    const subject = composerIndicator.querySelector('.ss-composer-subject');

    const prevSize = parseInt(gauge.textContent, 10);

    gauge.textContent = sizeInfo.size;
    gauge.className = `ss-composer-gauge-circle ss-level-${sizeInfo.size}`;
    label.textContent = sizeInfo.label;
    subject.textContent = sizeInfo.subject ? `「${sizeInfo.subject}」` : '';

    // Pulse animation on size change
    if (prevSize !== sizeInfo.size) {
      gauge.classList.add('ss-pulse');
      setTimeout(() => gauge.classList.remove('ss-pulse'), 400);
    }
  }

  function positionComposerIndicator(composerEl) {
    if (!composerIndicator) return;

    // Find a good parent to attach to
    const composerContainer = composerEl.closest('[data-testid="toolBar"]')?.parentElement
      || composerEl.parentElement?.parentElement;

    if (composerContainer && !composerContainer.contains(composerIndicator)) {
      composerContainer.style.position = 'relative';
      composerContainer.appendChild(composerIndicator);
    }
  }

  function removeComposerIndicator() {
    if (composerIndicator) {
      composerIndicator.remove();
      composerIndicator = null;
    }
  }

  // ─── Toast ────────────────────────────────────────────────────────────────

  function showToast(message, durationMs = 2000) {
    const toast = document.createElement('div');
    toast.className = 'ss-toast';
    toast.textContent = message;
    document.body.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add('ss-visible');
    });

    setTimeout(() => {
      toast.classList.remove('ss-visible');
      setTimeout(() => toast.remove(), 300);
    }, durationMs);
  }

  // ─── Draggable ────────────────────────────────────────────────────────────

  function makeDraggable(panel, handle) {
    let isDragging = false;
    let startX, startY, startLeft, startBottom;

    handle.addEventListener('mousedown', (e) => {
      if (e.target.closest('.ss-slider-close')) return; // Don't drag when clicking close
      isDragging = true;
      panel.classList.add('ss-dragging');

      const rect = panel.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      startLeft = rect.left;
      startBottom = window.innerHeight - rect.bottom;

      e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;

      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
      panel.style.left = (startLeft + dx) + 'px';
      panel.style.top = (startY - (window.innerHeight - startBottom - panel.offsetHeight) + dy) + 'px';

      // Actually, let's use left/top directly from the initial rect
      const newLeft = startLeft + dx;
      const newTop = (window.innerHeight - startBottom - panel.offsetHeight) + dy;

      panel.style.left = Math.max(0, Math.min(newLeft, window.innerWidth - panel.offsetWidth)) + 'px';
      panel.style.top = Math.max(0, Math.min(newTop, window.innerHeight - panel.offsetHeight)) + 'px';
    });

    document.addEventListener('mouseup', () => {
      if (isDragging) {
        isDragging = false;
        panel.classList.remove('ss-dragging');
      }
    });
  }

  // ─── Cleanup ──────────────────────────────────────────────────────────────

  function cleanup() {
    hideSliderPanel();
    removeComposerIndicator();
    SS.restoreAllUsernames();
    SS.stopObservingTweets();

    if (composerCleanup) {
      composerCleanup();
      composerCleanup = null;
    }

    // Restore original tweet texts
    const tweets = SS.getAllVisibleTweets();
    for (const tweet of tweets) {
      const original = SS.getCachedOriginalText(tweet.element);
      if (original && tweet.element.getAttribute('data-ss-transformed')) {
        SS.replaceTweetText(tweet.element, original);
        tweet.element.removeAttribute('data-ss-transformed');
      }
    }

    processedTweets = new WeakSet();
    sliderCache.clear();
  }

  // ─── Init ─────────────────────────────────────────────────────────────────

  async function init() {
    console.log('[SubjectSizer] 🎚️ 主語デカさ調節器 initialized');

    await loadSettings();

    if (!settings.enabled) {
      console.log('[SubjectSizer] Extension is disabled');
      // Still set up listener for when it gets enabled
      return;
    }

    // Process existing tweets
    processTweets();

    // Watch for new tweets
    SS.observeNewTweets(() => {
      processTweets();
    });

    // Set up composer integration
    setupComposerIntegration();

    // Show slider panel if in slider mode
    if (settings.mode === 'slider') {
      showSliderPanel();
    }

    // Handle demo mode
    if (settings.demoMode) {
      SS.randomizeAllUsernames();
    }
  }

  // Listen for enable/disable even before init completes
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.ss_enabled?.newValue === true) {
      // Re-init
      processTweets();
      SS.observeNewTweets(() => processTweets());
      setupComposerIntegration();
      if (settings.mode === 'slider') showSliderPanel();
      if (settings.demoMode) SS.randomizeAllUsernames();
    }
  });

  // Start
  init();
})();
