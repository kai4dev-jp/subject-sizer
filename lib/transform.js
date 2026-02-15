/**
 * transform.js — 主語デカさ調節器 Transform Functions (STUBS)
 *
 * These are empty stubs with the correct signatures.
 * Actual LLM call logic will be implemented later.
 */

/* global chrome */

// ─── Size Level Definitions ──────────────────────────────────────────────────

const SS_SIZE_LEVELS = [
  { level: 1, label: '極小' },
  { level: 2, label: '小さめ' },
  { level: 3, label: '普通' },
  { level: 4, label: 'やや大きい' },
  { level: 5, label: 'デカい' },
  { level: 6, label: '巨大' },
  { level: 7, label: '宇宙' },
];

// ─── Slider Mode Transform ──────────────────────────────────────────────────

/**
 * Generate all size variations of a tweet for slider mode.
 *
 * @param {string} tweetText - Original tweet text
 * @param {object} options - { target: 'subject'|'predicate'|'both' }
 * @returns {Promise<Array<{ level: number, label: string, text: string }>>}
 *
 * Example return:
 * [
 *   { level: 1, label: "極小", text: "うちの田中が飯食った" },
 *   { level: 2, label: "小さめ", text: "知り合いの一人が飯食った" },
 *   { level: 3, label: "普通", text: "ある男性が飯を食べた" },
 *   { level: 4, label: "やや大きい", text: "男性は飯を食べるものだ" },
 *   { level: 5, label: "デカい", text: "男は飯を食う" },
 *   { level: 6, label: "巨大", text: "人類は食事を摂取する" },
 *   { level: 7, label: "宇宙", text: "全生命体は栄養を必要とする" },
 * ]
 */
async function transformSlider(tweetText, options) {
  // TODO: Call ChatGPT API to generate all variations
  // For now, return the original text at every level as placeholder
  return SS_SIZE_LEVELS.map(({ level, label }) => ({
    level,
    label,
    text: tweetText, // Placeholder — all levels return original
  }));
}

// ─── Single Mode Transform ──────────────────────────────────────────────────

/**
 * Transform a tweet in a single direction (enlarge / shrink / appropriate).
 *
 * @param {string} tweetText - Original tweet text
 * @param {object} options - { target: 'subject'|'predicate'|'both', mode: 'appropriate'|'enlarge'|'shrink' }
 * @returns {Promise<{ original: string, transformed: string, sizeChange: string }>}
 */
async function transformSingle(tweetText, options) {
  // TODO: Call ChatGPT API
  return {
    original: tweetText,
    transformed: tweetText, // Placeholder — returns original unchanged
    sizeChange: 'none',
  };
}

// ─── Subject Size Detection ─────────────────────────────────────────────────

/**
 * Detect the "size" of the subject in a given text.
 *
 * @param {string} text - Text to analyze
 * @returns {Promise<{ size: number, label: string, subject: string }>}
 *   size: 1-7, label: "極小"〜"宇宙", subject: detected subject string
 */
async function detectSubjectSize(text) {
  // TODO: Call ChatGPT API
  return {
    size: 4,
    label: '普通',
    subject: '',
  };
}

// ─── Exports (available to content scripts via shared global scope) ──────────

// In MV3 content scripts loaded via manifest, all files share one execution
// context, so these functions are directly callable from content.js.
// We also attach them to a namespace for clarity.

window.SubjectSizer = window.SubjectSizer || {};
Object.assign(window.SubjectSizer, {
  SS_SIZE_LEVELS,
  transformSlider,
  transformSingle,
  detectSubjectSize,
});
