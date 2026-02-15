/**
 * twitter-dom.js — Twitter/X DOM reading & writing utilities
 *
 * Uses Twitter/X's actual DOM structure with data-testid selectors.
 */

/* global chrome */

window.SubjectSizer = window.SubjectSizer || {};

(function (SS) {
  'use strict';

  // ─── Selectors ──────────────────────────────────────────────────────────────

  const SEL = {
    tweetText: '[data-testid="tweetText"]',
    userName: '[data-testid="User-Name"]',
    tweet: 'article[data-testid="tweet"]',
    timeline: '[data-testid="primaryColumn"]',
    composer: '[data-testid="tweetTextarea_0"]',
    composerRich: '[data-testid="tweetTextarea_0RichTextInputContent"]',
  };

  SS.SEL = SEL;

  // ─── Tweet Cache (original text storage) ────────────────────────────────────

  // Maps tweet element → original text (before any transformation)
  const _tweetCache = new WeakMap();

  /**
   * Store the original text for a tweet element.
   * Only stores on first call — won't overwrite.
   */
  function cacheOriginalText(element, text) {
    if (!_tweetCache.has(element)) {
      _tweetCache.set(element, text);
    }
  }

  /**
   * Get the cached original text for a tweet element.
   * @returns {string|null}
   */
  function getCachedOriginalText(element) {
    return _tweetCache.get(element) || null;
  }

  SS.cacheOriginalText = cacheOriginalText;
  SS.getCachedOriginalText = getCachedOriginalText;

  // ─── Tweet Reading ──────────────────────────────────────────────────────────

  /**
   * Extract a unique-ish ID from a tweet article element.
   * Uses the tweet's status link href if available, or a generated key.
   */
  function _extractTweetId(articleEl) {
    // Look for status link: /username/status/1234567890
    const statusLink = articleEl.querySelector('a[href*="/status/"]');
    if (statusLink) {
      const match = statusLink.href.match(/\/status\/(\d+)/);
      if (match) return match[1];
    }
    // Fallback: use time element text + index
    const timeEl = articleEl.querySelector('time');
    if (timeEl) {
      return 'tweet-' + (timeEl.getAttribute('datetime') || '').replace(/\W/g, '');
    }
    return 'tweet-' + Math.random().toString(36).slice(2, 10);
  }

  /**
   * Extract author display name from a tweet article.
   */
  function _extractAuthor(articleEl) {
    const userNameContainer = articleEl.querySelector(SEL.userName);
    if (!userNameContainer) return { name: '', element: null };

    // The display name is typically in the first span with dir="auto" inside User-Name
    // Twitter structure: User-Name > div > div > a > div > span
    const spans = userNameContainer.querySelectorAll('span');
    for (const span of spans) {
      const text = span.textContent.trim();
      // Skip @ handles and empty spans
      if (text && !text.startsWith('@') && text.length > 0) {
        return { name: text, element: span };
      }
    }
    return { name: '', element: userNameContainer };
  }

  /**
   * Get all visible tweets on the page.
   *
   * @returns {Array<{ element: HTMLElement, id: string, text: string, author: string, authorElement: HTMLElement }>}
   */
  function getAllVisibleTweets() {
    const articles = document.querySelectorAll(SEL.tweet);
    const tweets = [];

    for (const article of articles) {
      const tweetTextEl = article.querySelector(SEL.tweetText);
      if (!tweetTextEl) continue;

      const text = tweetTextEl.textContent || '';
      if (!text.trim()) continue;

      const { name: author, element: authorElement } = _extractAuthor(article);
      const id = _extractTweetId(article);

      // Cache original text
      cacheOriginalText(tweetTextEl, text);

      tweets.push({
        element: tweetTextEl,
        id,
        text,
        author,
        authorElement,
      });
    }

    return tweets;
  }

  SS.getAllVisibleTweets = getAllVisibleTweets;

  // ─── Tweet Writing ──────────────────────────────────────────────────────────

  /**
   * Replace the visible text content of a tweet element.
   *
   * Twitter uses a complex span-based structure for tweet text.
   * This function tries to preserve links/emoji by only replacing
   * the text nodes, falling back to full innerHTML replacement.
   *
   * @param {HTMLElement} element - The [data-testid="tweetText"] element
   * @param {string} newText - New text to display
   */
  function replaceTweetText(element, newText) {
    if (!element) return;

    // Mark as transformed
    element.setAttribute('data-ss-transformed', 'true');

    // Strategy: Walk text nodes and replace content
    // For simple cases, we can replace all text node content proportionally.
    // For now, use a simpler approach: replace the first span's text content.

    const spans = element.querySelectorAll('span');
    if (spans.length === 0) {
      // Simple text node — just replace
      element.textContent = newText;
      return;
    }

    // Collect all text-bearing spans (skip emoji images, links with only images, etc.)
    const textSpans = Array.from(spans).filter((s) => {
      // Has direct text content and is not just a container of other spans
      return s.childNodes.length > 0 &&
        Array.from(s.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
    });

    if (textSpans.length === 0) {
      // Fallback: just set the whole thing
      element.textContent = newText;
      return;
    }

    // Simple approach: put all new text in first text span, clear the rest
    // This is destructive to formatting but keeps it simple for the stub.
    if (textSpans.length === 1) {
      textSpans[0].textContent = newText;
    } else {
      // Distribute: first span gets new text, rest get emptied
      textSpans[0].textContent = newText;
      for (let i = 1; i < textSpans.length; i++) {
        // Only clear if it's purely text (preserve emoji/media spans)
        const hasOnlyText = Array.from(textSpans[i].childNodes).every(
          (n) => n.nodeType === Node.TEXT_NODE
        );
        if (hasOnlyText) {
          textSpans[i].textContent = '';
        }
      }
    }
  }

  SS.replaceTweetText = replaceTweetText;

  // ─── Tweet Observer ─────────────────────────────────────────────────────────

  let _observer = null;

  /**
   * Observe for new tweets appearing in the timeline (infinite scroll, navigation).
   *
   * @param {function} callback - Called with no arguments when new tweets are detected.
   *   The callback should call getAllVisibleTweets() to get the current set.
   */
  function observeNewTweets(callback) {
    // Disconnect previous observer if any
    if (_observer) {
      _observer.disconnect();
    }

    // We observe the body for subtree changes since Twitter's SPA
    // dynamically replaces large sections of the DOM.
    const target = document.body;
    if (!target) return;

    let debounceTimer = null;
    const DEBOUNCE_MS = 300;

    _observer = new MutationObserver((mutations) => {
      // Check if any mutation added tweet-like elements
      let hasTweetChanges = false;

      for (const mutation of mutations) {
        if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) {
              // Check if the added node contains a tweet or is inside the timeline
              if (
                node.querySelector?.(SEL.tweetText) ||
                node.matches?.(SEL.tweet) ||
                node.querySelector?.(SEL.tweet)
              ) {
                hasTweetChanges = true;
                break;
              }
            }
          }
        }
        if (hasTweetChanges) break;
      }

      if (hasTweetChanges) {
        // Debounce to avoid excessive callbacks during rapid DOM updates
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          callback();
        }, DEBOUNCE_MS);
      }
    });

    _observer.observe(target, {
      childList: true,
      subtree: true,
    });
  }

  /**
   * Stop observing for new tweets.
   */
  function stopObservingTweets() {
    if (_observer) {
      _observer.disconnect();
      _observer = null;
    }
  }

  SS.observeNewTweets = observeNewTweets;
  SS.stopObservingTweets = stopObservingTweets;

  // ─── Composer Detection ─────────────────────────────────────────────────────

  /**
   * Get the current composer element if it exists.
   * @returns {HTMLElement|null}
   */
  function getComposerElement() {
    return document.querySelector(SEL.composer) ||
           document.querySelector(SEL.composerRich);
  }

  /**
   * Get the text currently in the composer.
   * @returns {string}
   */
  function getComposerText() {
    const el = getComposerElement();
    if (!el) return '';
    return el.textContent || '';
  }

  /**
   * Observe the composer for text changes.
   * @param {function} callback - Called with the current composer text
   */
  function observeComposer(callback) {
    let composerObserver = null;
    let lastText = '';

    // Poll for composer appearance (it's dynamically added)
    const pollInterval = setInterval(() => {
      const composer = getComposerElement();
      if (composer && !composerObserver) {
        composerObserver = new MutationObserver(() => {
          const text = getComposerText();
          if (text !== lastText) {
            lastText = text;
            callback(text);
          }
        });
        composerObserver.observe(composer, {
          childList: true,
          subtree: true,
          characterData: true,
        });
      } else if (!composer && composerObserver) {
        composerObserver.disconnect();
        composerObserver = null;
        lastText = '';
      }
    }, 1000);

    // Return cleanup function
    return () => {
      clearInterval(pollInterval);
      if (composerObserver) composerObserver.disconnect();
    };
  }

  SS.getComposerElement = getComposerElement;
  SS.getComposerText = getComposerText;
  SS.observeComposer = observeComposer;

})(window.SubjectSizer);
