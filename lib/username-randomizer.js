/**
 * username-randomizer.js — Demo mode: randomize display names & handles
 *
 * For screenshot/demo purposes. Replaces all visible display names
 * with random Japanese names and handles with random strings.
 */

/* global chrome */

window.SubjectSizer = window.SubjectSizer || {};

(function (SS) {
  'use strict';

  // ─── Name Pool ──────────────────────────────────────────────────────────────

  const DISPLAY_NAMES = [
    '田中太郎', '鈴木花子', '佐藤健一', '山田美咲', '高橋誠',
    '伊藤さくら', '渡辺大輝', '中村あおい', '小林和也', '加藤由美',
    '吉田拓海', '山口真理', '松本翔太', '井上美月', '木村直樹',
    '林めぐみ', '斎藤光', '清水はるか', '山崎浩二', '森本舞',
    '池田竜也', '橋本かなえ', '阿部隆', '石川さやか', '前田悠人',
    '藤田千尋', '後藤大地', '岡田なつみ', '長谷川歩', '近藤ひかり',
  ];

  const HANDLE_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789_';

  // ─── Helpers ────────────────────────────────────────────────────────────────

  function _randomFrom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function _randomHandle() {
    const len = 5 + Math.floor(Math.random() * 10); // 5–14 chars
    let handle = '';
    for (let i = 0; i < len; i++) {
      handle += HANDLE_CHARS[Math.floor(Math.random() * HANDLE_CHARS.length)];
    }
    return '@' + handle;
  }

  // Track which elements we've randomized to allow un-randomization
  const _originalNames = new WeakMap();

  // ─── Randomize ──────────────────────────────────────────────────────────────

  /**
   * Randomize all visible display names and @handles on the page.
   */
  function randomizeAllUsernames() {
    const userNameContainers = document.querySelectorAll(
      '[data-testid="User-Name"]'
    );

    for (const container of userNameContainers) {
      // Find display name spans and handle spans
      const allSpans = container.querySelectorAll('span');
      const processedInThisContainer = new Set();

      for (const span of allSpans) {
        // Skip already-processed nested spans
        if (processedInThisContainer.has(span)) continue;

        const text = span.textContent.trim();
        if (!text) continue;

        // Handle (@username)
        if (text.startsWith('@') && span.children.length === 0) {
          if (!_originalNames.has(span)) {
            _originalNames.set(span, text);
          }
          span.textContent = _randomHandle();
          processedInThisContainer.add(span);
          continue;
        }

        // Display name: non-@ text in a leaf span
        if (
          !text.startsWith('@') &&
          span.children.length === 0 &&
          text.length > 0 &&
          text.length < 30
        ) {
          // Heuristic: skip "·" separator, timestamps like "12h", etc.
          if (/^[\d\s·hms時間分秒日月年]+$/.test(text)) continue;
          if (text === '·' || text === '…') continue;

          if (!_originalNames.has(span)) {
            _originalNames.set(span, text);
          }
          span.textContent = _randomFrom(DISPLAY_NAMES);
          processedInThisContainer.add(span);
        }
      }
    }
  }

  /**
   * Restore all randomized usernames to their originals.
   */
  function restoreAllUsernames() {
    const userNameContainers = document.querySelectorAll(
      '[data-testid="User-Name"]'
    );

    for (const container of userNameContainers) {
      const allSpans = container.querySelectorAll('span');
      for (const span of allSpans) {
        const original = _originalNames.get(span);
        if (original) {
          span.textContent = original;
          _originalNames.delete(span);
        }
      }
    }
  }

  // ─── Export ─────────────────────────────────────────────────────────────────

  SS.randomizeAllUsernames = randomizeAllUsernames;
  SS.restoreAllUsernames = restoreAllUsernames;

})(window.SubjectSizer);
