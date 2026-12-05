// server/aiLogic/services/ai/generators.js
// Pipeline for MCQs and flashcards:
//   1. Check the input (material, count, focus, note)
//   2. Generator writes ~30% extra items, each with a quote from the material
//   3. Code checks: format, duplicates, quote really in the material (retry once if nothing usable)
//   4. Judge keeps only items that follow the rules
//   5. Return the requested number of items for the user to review

const aiConfig = require('../../../config/ai');
const { callGemini } = require('./geminiClient');
const { loadPrompt, fill } = require('./promptLoader');
const { MCQ_SCHEMA, FLASHCARD_SCHEMA } = require('./schemas');
const checks = require('./checks');
const { judge } = require('./judge');

const DIFFICULTY_TO_BLOOM = {
  easy: ['remember', 'understand'],
  medium: ['understand', 'apply'],
  hard: ['apply', 'analyze'],
};

const DIFFICULTY_TO_CARD_TYPES = {
  easy: ['definition', 'reverse', 'cloze'],
  medium: ['why', 'example', 'definition'],
  hard: ['example', 'compare', 'why'],
};

// Calls the generator and cleans the result. Retries once if the output is unusable.
async function generate(promptName, values, schema, clean) {
  const prompt = loadPrompt(promptName);
  const request = {
    label: promptName,
    modelKey: prompt.meta.model || 'generation',
    system: prompt.system,
    prompt: fill(prompt.task, values),
    schema,
    thinkingLevel: prompt.meta.thinkingLevel,
  };

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const data = await callGemini(request);
      const result = clean(data);
      if (aiConfig.logUsage) {
        const generated = (data && (data.questions || data.cards) || []).length;
        console.log(`[AI] ${promptName} checks kept ${result.items.length}/${generated}`);
      }
            return { ...result, promptVersion: `${promptName}@${prompt.meta.version || '1'}` };
    } catch (err) {
      if (err.code !== 'AI_BAD_OUTPUT' || attempt === 2) throw err;
    }
  }
}

/**
 * Generates multiple-choice questions from material text.
 * May return fewer than `count` questions if many fail the checks.
 * @param {string} sourceText
 * @param {{ count?: number, difficulty?: 'easy'|'medium'|'hard',
 *           focus?: string[], note?: string }} [options]
 * @returns {Promise<{ questions: object[], coverageNote: string, promptVersion: string }>}
 */
async function generateMcqQuestions(sourceText, options = {}) {
  const material = checks.checkSource(sourceText);
  const count = checks.checkCount(options.count, aiConfig.limits.mcq);
  const difficulty = checks.checkChoice(
    options.difficulty,
    Object.keys(DIFFICULTY_TO_BLOOM),
    'medium',
    'Difficulty'
  );
  const focus = checks.checkFocus(options.focus);
  const note = checks.checkNote(options.note);
  const normalizedSource = checks.normalize(material);

  const result = await generate(
    'mcq',
    {
      material,
      note,
      count: checks.withExtra(count),
      focus,
      levels: DIFFICULTY_TO_BLOOM[difficulty].join(', '),
    },
    MCQ_SCHEMA,
    (data) => checks.cleanMcq(data, normalizedSource)
  );

  return {
    questions: await judge(result.items, 'judge-mcq', count),
    coverageNote: result.coverageNote,
    promptVersion: result.promptVersion,
  };
}

/**
 * Generates flashcards (front/back with a card type) from material text.
 * May return fewer than `count` cards if many fail the checks.
 * @param {string} sourceText
 * @param {{ count?: number, focus?: string[], note?: string, difficulty?: 'easy'|'medium'|'hard' }} [options]
 * @returns {Promise<{ cards: object[], coverageNote: string, promptVersion: string }>}
 */
async function generateFlashcards(sourceText, options = {}) {
  const material = checks.checkSource(sourceText);
  const count = checks.checkCount(options.count, aiConfig.limits.flashcards);
  const focus = checks.checkFocus(options.focus);
  const note = checks.checkNote(options.note);
  const normalizedSource = checks.normalize(material);
  const difficulty = checks.checkChoice(
    options.difficulty,
    Object.keys(DIFFICULTY_TO_CARD_TYPES),
    'medium',
    'Difficulty'
  );
  
  const result = await generate(
    'flashcards',
    {
      material,
      note,
      count: checks.withExtra(count),
      focus,
      difficulty,
      cardTypes: DIFFICULTY_TO_CARD_TYPES[difficulty].join(', '),
      levels: DIFFICULTY_TO_BLOOM[difficulty].join(', '),
    },
    FLASHCARD_SCHEMA,
    (data) => checks.cleanFlashcards(data, normalizedSource)
  );

  return {
    cards: await judge(result.items, 'judge-flashcards', count),
    coverageNote: result.coverageNote,
    promptVersion: result.promptVersion,
  };
}

module.exports = { generateMcqQuestions, generateFlashcards };
