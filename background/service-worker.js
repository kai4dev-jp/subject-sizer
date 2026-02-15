/**
 * service-worker.js — 主語デカさ調節器 Background Service Worker
 *
 * Handles:
 * - Badge text updates (ON/OFF)
 * - Message passing from content script (for future API calls)
 * - Storage change monitoring
 */

/* global chrome */

// ─── Badge Management ─────────────────────────────────────────────────────

function updateBadge(enabled) {
  const text = enabled ? 'ON' : 'OFF';
  const color = enabled ? '#00ba7c' : '#71767b';

  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color });
  chrome.action.setBadgeTextColor({ color: '#ffffff' });
}

// ─── Init: Set badge from stored state ────────────────────────────────────

chrome.runtime.onInstalled.addListener(() => {
  console.log('[SubjectSizer] Extension installed / updated');

  // Set default settings if not present
  chrome.storage.local.get(['ss_enabled'], (result) => {
    if (result.ss_enabled === undefined) {
      chrome.storage.local.set({
        ss_enabled: false,
        ss_apiKey: '',
        ss_target: 'subject',
        ss_mode: 'appropriate',
        ss_demoMode: false,
      });
    }
    updateBadge(result.ss_enabled ?? false);
  });
});

// Also set badge on startup (service worker restart)
chrome.storage.local.get(['ss_enabled'], (result) => {
  updateBadge(result.ss_enabled ?? false);
});

// ─── Storage Change Listener ──────────────────────────────────────────────

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;

  if (changes.ss_enabled !== undefined) {
    updateBadge(changes.ss_enabled.newValue);
  }
});

// ─── Message Handling ─────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'ss_transform_single': {
      // Future: proxy API calls through background worker
      // For now, just echo back the stub response
      sendResponse({
        original: message.text,
        transformed: message.text,
        sizeChange: 'none',
      });
      break;
    }

    case 'ss_transform_slider': {
      // Future: proxy API calls through background worker
      sendResponse({ variations: [] });
      break;
    }

    case 'ss_detect_size': {
      // Future: proxy API calls through background worker
      sendResponse({
        size: 4,
        label: '普通',
        subject: '',
      });
      break;
    }

    case 'ss_get_settings': {
      chrome.storage.local.get(
        ['ss_enabled', 'ss_apiKey', 'ss_target', 'ss_mode', 'ss_demoMode'],
        (result) => {
          sendResponse({
            enabled: result.ss_enabled ?? false,
            apiKey: result.ss_apiKey || '',
            target: result.ss_target || 'subject',
            mode: result.ss_mode || 'appropriate',
            demoMode: result.ss_demoMode ?? false,
          });
        }
      );
      return true; // async sendResponse
    }

    default:
      console.warn('[SubjectSizer] Unknown message type:', message.type);
      sendResponse({ error: 'Unknown message type' });
  }
});
