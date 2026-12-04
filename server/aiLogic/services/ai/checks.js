// server/aiLogic/services/ai/checks.js
// Input checks (before calling Gemini) and output cleaning (after).

const aiConfig = require('../../config/ai');
const { AiServiceError, badOutput } = require('./errors');
const { KNOWLEDGE_TYPES, BLOOM_LEVELS, CARD_TYPES } = require('./schemas');
const { estimateTimeLimit } = require('./timing');
// ---------- Input checks ----------

function checkSource(sourceText) {
  const { minChars, maxChars } = aiConfig.source;
  if (typeof sourceText !== 'string' || sourceText.trim().length === 0) {
    throw new AiServiceError('Material text is required.', 400, 'SOURCE_MISSING');
  }
  const text = sourceText.trim();
  if (text.length < minChars) {
    throw new AiServiceError(
      `Material is too short to generate from (minimum ${minChars} characters).`,
      400,
      'SOURCE_TOO_SHORT'
    );
  }
  if (text.length > maxChars) { 
    throw new AiServiceError(`Your material is too long (maximum (maximum ${maxChars} characters, about 100 slides). Try fewer files or pages.`, 400, 'SOURCE_TOO_LONG');
  }
  return text;
}

function checkCount(count, limits) {
  if (count === undefined || count === null) return limits.default;
  const n = Number(count);
  if (!Number.isInteger(n) || n < limits.min || n > limits.max) {
    throw new AiServiceError(
      `Count must be a whole number between ${limits.min} and ${limits.max}.`,
      400,
      'INVALID_COUNT'
    );
  }
  return n;
}

function checkChoice(value, allowed, fallback, label) {
  if (value === undefined || value === null) return fallback;
  if (!allowed.includes(value)) {
    throw new AiServiceError(`${label} must be one of: ${allowed.join(', ')}.`, 400, 'INVALID_OPTION');
  }
  return value;
}

const DEFAULT_FOCUS_TEXT =
  'any of the four types that fit this material best (a natural mix; do not force a type the material does not really contain)';

// focus: array of knowledge types. Missing or empty = a natural mix chosen to fit the material.
// Returns the text that goes into the prompt.
function checkFocus(focus) {
  if (focus === undefined || focus === null || (Array.isArray(focus) && focus.length === 0)) {
    return DEFAULT_FOCUS_TEXT;
  }
  if (!Array.isArray(focus) || !focus.every((f) => KNOWLEDGE_TYPES.includes(f))) {
    throw new AiServiceError(
      `Focus must be a list of: ${KNOWLEDGE_TYPES.join(', ')}.`,
      400,
      'INVALID_FOCUS'
    );
  }
  return [...new Set(focus)].join(', ');
}

// note: optional short text such as "focus on chapter 3". Returns 'none' when empty.
function checkNote(note) {
  if (note === undefined || note === null || String(note).trim() === '') return 'none';
  if (typeof note !== 'string') {
    throw new AiServiceError('Note must be text.', 400, 'INVALID_NOTE');
  }
  const clean = note.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  if (clean.length > aiConfig.noteMaxChars) {
    throw new AiServiceError(
      `Note is too long (maximum ${aiConfig.noteMaxChars} characters).`,
      400,
      'NOTE_TOO_LONG'
    );
  }
  return clean || 'none';
}

function withExtra(count) {
  return count + Math.ceil(count * aiConfig.extraRatio);
}

// ---------- Source quote check (grounding) ----------

// Makes text comparable: lower case, no punctuation, single spaces,
// and Arabic diacritics / tatweel / letter variants unified.
function normalize(text) {
  return text
    .toLowerCase()
    .replace(/[ً-ْٰـ]/g, '')
    .replace(/[إأآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// True if the quote appears in the material. An exact match passes; otherwise most
// of the quote's word pairs must appear, which allows about one changed word.
function isGrounded(quote, normalizedSource) {
  if (typeof quote !== 'string') return false;
  const q = normalize(quote);
  const words = q.split(' ').filter(Boolean);
  if (words.length < aiConfig.grounding.minWords) return false;

  const source = ` ${normalizedSource} `;
  if (source.includes(` ${q} `)) return true;

  let found = 0;
  for (let i = 0; i < words.length - 1; i++) {
    if (source.includes(` ${words[i]} ${words[i + 1]} `)) found++;
  }
  return found / (words.length - 1) >= aiConfig.grounding.minMatch;
}

// ---------- Output cleaning ----------

function isText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function keepFirstOf(items, keyOf) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyOf(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Numeric options go in ascending order; other options are shuffled
// so the correct answer is not always in the same position.
function arrangeOptions(options, correctAnswer) {
  const correctText = options[correctAnswer];
  const allNumbers = options.every((o) => o !== '' && !Number.isNaN(Number(o)));

  let arranged;
  if (allNumbers) {
    arranged = [...options].sort((a, b) => Number(a) - Number(b));
  } else {
    arranged = [...options];
    for (let i = arranged.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arranged[i], arranged[j]] = [arranged[j], arranged[i]];
    }
  }
  return { options: arranged, correctAnswer: arranged.indexOf(correctText) };
}

function cleanNote(value) {
  return isText(value) ? value.trim() : '';
}

function cleanMcq(data, normalizedSource) {
  if (!data || !Array.isArray(data.questions)) throw badOutput();

  const valid = data.questions.filter(
    (q) =>
      q &&
      isText(q.question) &&
      Array.isArray(q.options) &&
      q.options.length === 4 &&
      q.options.every(isText) &&
      new Set(q.options.map((o) => o.trim().toLowerCase())).size === 4 &&
      Number.isInteger(q.correctAnswer) &&
      q.correctAnswer >= 0 &&
      q.correctAnswer <= 3 &&
      isGrounded(q.sourceQuote, normalizedSource)
  );

  const questions = keepFirstOf(valid, (q) => normalize(q.question)).map((q) => {
    const arranged = arrangeOptions(
      q.options.map((o) => o.trim()),
      q.correctAnswer
    );
    const cleaned = {      
      question: q.question.trim(),
      options: arranged.options,
      correctAnswer: arranged.correctAnswer,
      explanation: isText(q.explanation) ? q.explanation.trim() : '',
      knowledgeType: KNOWLEDGE_TYPES.includes(q.knowledgeType) ? q.knowledgeType : 'conceptual',
      bloomLevel: BLOOM_LEVELS.includes(q.bloomLevel) ? q.bloomLevel : 'understand',
      sourceQuote: q.sourceQuote.trim(),
    };
        return { ...cleaned, timeLimitSeconds: estimateTimeLimit(cleaned) };
  });

  if (questions.length === 0) throw badOutput();
  return { items: questions, coverageNote: cleanNote(data.coverageNote) };
}

function cleanFlashcards(data, normalizedSource) {
  if (!data || !Array.isArray(data.cards)) throw badOutput();

  const valid = data.cards.filter(
    (c) =>
      c &&
      CARD_TYPES.includes(c.type) &&
      isText(c.front) &&
      isText(c.back) &&
      (c.type !== 'cloze' || c.front.includes('___')) &&
      isGrounded(c.sourceQuote, normalizedSource)
  );

  const cards = keepFirstOf(valid, (c) => normalize(c.front)).map((c) => ({
    type: c.type,
    front: c.front.trim(),
    back: c.back.trim(),
    knowledgeType: KNOWLEDGE_TYPES.includes(c.knowledgeType) ? c.knowledgeType : 'conceptual',
    sourceQuote: c.sourceQuote.trim(),
  }));

  if (cards.length === 0) throw badOutput();
  return { items: cards, coverageNote: cleanNote(data.coverageNote) };
}

module.exports = {
  isText,
  arrangeOptions,
  checkSource,
  checkCount,
  checkChoice,
  checkFocus,
  checkNote,
  withExtra,
  normalize,
  isGrounded,
  cleanMcq,
  cleanFlashcards,
};
