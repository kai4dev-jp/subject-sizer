/**
 * popup.js — 主語デカさ調節器 Popup Controller
 *
 * Manages settings UI and syncs with chrome.storage.local.
 */

/* global chrome */

(function () {
  'use strict';

  // ─── DOM Elements ───────────────────────────────────────────────────────

  const elEnabled = document.getElementById('ss-enabled');
  const elStatus = document.getElementById('ss-status');
  const elApiKey = document.getElementById('ss-api-key');
  const elApiToggle = document.getElementById('ss-api-toggle');
  const elApiStatus = document.getElementById('ss-api-status');
  const elDemo = document.getElementById('ss-demo');
  const elTargets = document.querySelectorAll('input[name="ss-target"]');
  const elModes = document.querySelectorAll('input[name="ss-mode"]');

  // ─── Load Settings ──────────────────────────────────────────────────────

  function loadSettings() {
    chrome.storage.local.get(
      ['ss_enabled', 'ss_apiKey', 'ss_target', 'ss_mode', 'ss_demoMode'],
      (result) => {
        // Enabled toggle
        elEnabled.checked = result.ss_enabled ?? false;
        updateStatusDisplay(elEnabled.checked);

        // API Key
        elApiKey.value = result.ss_apiKey || '';
        updateApiStatus(result.ss_apiKey);

        // Target
        const target = result.ss_target || 'subject';
        for (const radio of elTargets) {
          radio.checked = radio.value === target;
        }

        // Mode
        const mode = result.ss_mode || 'appropriate';
        for (const radio of elModes) {
          radio.checked = radio.value === mode;
        }

        // Demo mode
        elDemo.checked = result.ss_demoMode ?? false;
      }
    );
  }

  // ─── Status Display ─────────────────────────────────────────────────────

  function updateStatusDisplay(enabled) {
    const statusText = elStatus.querySelector('.ss-status-text');
    if (enabled) {
      elStatus.classList.add('ss-active');
      statusText.textContent = '有効 — ツイートを監視中';
    } else {
      elStatus.classList.remove('ss-active');
      statusText.textContent = '無効';
    }
  }

  function updateApiStatus(apiKey) {
    if (apiKey && apiKey.trim().length > 0) {
      elApiStatus.textContent = '✓ 設定済み';
      elApiStatus.className = 'ss-api-status ss-set';
    } else {
      elApiStatus.textContent = '✗ 未設定';
      elApiStatus.className = 'ss-api-status ss-unset';
    }
  }

  // ─── Event Handlers ─────────────────────────────────────────────────────

  // Master toggle
  elEnabled.addEventListener('change', () => {
    const enabled = elEnabled.checked;
    chrome.storage.local.set({ ss_enabled: enabled });
    updateStatusDisplay(enabled);
  });

  // API Key — save on blur (or Enter)
  let apiKeyTimer = null;
  elApiKey.addEventListener('input', () => {
    clearTimeout(apiKeyTimer);
    apiKeyTimer = setTimeout(() => {
      const key = elApiKey.value.trim();
      chrome.storage.local.set({ ss_apiKey: key });
      updateApiStatus(key);
    }, 500);
  });

  elApiKey.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      clearTimeout(apiKeyTimer);
      const key = elApiKey.value.trim();
      chrome.storage.local.set({ ss_apiKey: key });
      updateApiStatus(key);
    }
  });

  // API Key visibility toggle
  elApiToggle.addEventListener('click', () => {
    if (elApiKey.type === 'password') {
      elApiKey.type = 'text';
      elApiToggle.textContent = '🙈';
    } else {
      elApiKey.type = 'password';
      elApiToggle.textContent = '👁️';
    }
  });

  // Target radio buttons
  for (const radio of elTargets) {
    radio.addEventListener('change', () => {
      if (radio.checked) {
        chrome.storage.local.set({ ss_target: radio.value });
      }
    });
  }

  // Mode radio buttons
  for (const radio of elModes) {
    radio.addEventListener('change', () => {
      if (radio.checked) {
        chrome.storage.local.set({ ss_mode: radio.value });
      }
    });
  }

  // Demo mode toggle
  elDemo.addEventListener('change', () => {
    chrome.storage.local.set({ ss_demoMode: elDemo.checked });
  });

  // ─── Init ───────────────────────────────────────────────────────────────

  loadSettings();
})();
