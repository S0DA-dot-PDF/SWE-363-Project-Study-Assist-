// server/aiLogic/services/ai/timing.js
// Suggests how many seconds a question should get, so longer or harder questions get more time.
// Calculated in code (no AI call): free, predictable and the same for every player.

const aiConfig = require('../../../config/ai');

function countWords(text) {
  return text.split(/\s+/).filter(Boolean).length;
}

// True if most letters are Arabic.
function isMostlyArabic(text) {
  const letters = text.match(/\p{L}/gu) || [];
  if (letters.length === 0) return false;
  const arabic = text.match(/[\u0600-\u06FF]/g) || [];
  return arabic.length / letters.length > 0.5;
}

/**
 * @param {{ question: string, options: string[], bloomLevel?: string }} q
 * @returns {number} seconds, rounded up to `roundTo` and kept between `min` and `max`
 */
function estimateTimeLimit(q) {
  const t = aiConfig.timing;
  const text = [q.question, ...q.options].join(' ');

  let readingSeconds = countWords(text) / t.wordsPerSecond;
  if (isMostlyArabic(text)) readingSeconds *= t.arabicMultiplier;

  const bonus = t.bloomBonus[q.bloomLevel] || 0;
  const total = t.baseSeconds + readingSeconds + bonus;
  const rounded = Math.ceil(total / t.roundTo) * t.roundTo;

  return Math.min(t.max, Math.max(t.min, rounded));
}

module.exports = { estimateTimeLimit };