// server/aiLogic/services/ai/judge.js
// One extra (cheap) call that reviews all generated items at once and drops weak ones.
// Only the items and their quotes are sent, not the full material, to save tokens.
// If the judge fails for any reason, the code-checked items are used instead.

const aiConfig = require('../../../config/ai');
const { callGemini } = require('./geminiClient');
const { loadPrompt, fill } = require('./promptLoader');
const { JUDGE_SCHEMA } = require('./schemas');

/**
 * @param {object[]} items code-checked items
 * @param {string} promptName 'judge-mcq' or 'judge-flashcards'
 * @param {number} count how many items the user asked for
 * @returns {Promise<object[]>} at most `count` items
 */
async function judge(items, promptName, count) {
  if (!aiConfig.judgeEnabled) return items.slice(0, count);

  const prompt = loadPrompt(promptName);
  const numbered = items.map((item, index) => ({ index, ...item }));

  try {
    const data = await callGemini({
      label: promptName,
      modelKey: prompt.meta.model || 'judge',
      system: prompt.system,
      prompt: fill(prompt.task, { items: JSON.stringify(numbered, null, 2) }),
      schema: JUDGE_SCHEMA,
      thinkingLevel: prompt.meta.thinkingLevel,
    });

    if (!data || !Array.isArray(data.reviews)) throw new Error('Judge returned no reviews');

    const rejected = new Set(data.reviews.filter((r) => r && r.keep === false).map((r) => r.index));
    const kept = items.filter((_, index) => !rejected.has(index));

    if (aiConfig.logUsage) {
      const reasons = data.reviews
        .filter((r) => r && r.keep === false)
        .map((r) => `#${r.index}: ${r.reason}`)
        .join(' | ');
      console.log(`[AI] ${promptName} kept ${kept.length}/${items.length}${reasons ? ` | dropped ${reasons}` : ''}`);
    }

    // If the judge rejects everything, keep the code-checked items rather than returning nothing.
    return (kept.length > 0 ? kept : items).slice(0, count);
  } catch (err) {
    console.warn(`[AI] ${promptName} skipped: ${err.code || err.message}`);
    return items.slice(0, count);
  }
}

module.exports = { judge };
