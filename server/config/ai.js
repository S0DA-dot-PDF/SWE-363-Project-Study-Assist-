// server/config/ai.js
// All AI settings in one place. Values come from .env where it makes sense,
// so .env must be loaded before this file is imported (server.js does this first with "dotenv/config").

export default {
  // Which Gemini model each task uses. Change in .env without touching code.
  models: {
    generation: process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    judge: process.env.GEMINI_JUDGE_MODEL || 'gemini-3.1-flash-lite',
    tutor: process.env.GEMINI_TUTOR_MODEL || 'gemini-3.1-flash-lite',
    transcribe: process.env.GEMINI_TRANSCRIBE_MODEL || 'gemini-3.1-flash-lite',
  },

  // Tried in order when a model is overloaded (503), e.g. "gemini-3.5-flash-lite,gemini-3.5-flash"
  fallbackModels: (process.env.GEMINI_FALLBACK_MODELS || 'gemini-3.5-flash-lite')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean),
  busyRetryDelayMs: 3000,

  // Tutor chat
  chat: {
    maxFollowUps: 5, // student messages/buttons after the first explanation
    historyWindow: 6, // how many recent messages are sent back to Gemini
    messageMaxChars: 300, // max length of a typed student question
  },

  judgeEnabled: process.env.AI_JUDGE !== 'off',
  logUsage: process.env.AI_LOG_USAGE !== 'off',

  // Material text sent for generation (characters)
 // ~150,000 characters is roughly a 100-slide deck or 40-50 pages of dense text
  source: { minChars: 200, maxChars: 150000 },

   // Reading uploaded files (services/ai/extract.js)
  extraction: {
    // A PDF page with fewer characters than this on average is treated as scanned,
    // and the PDF is read by Gemini instead
    scannedCharsPerPage: 50,
  },

  // How many items a user can ask for in one request
  limits: {
    mcq: { min: 1, max: 20, default: 10 },
    flashcards: { min: 1, max: 30, default: 10 },
  },

  // Generate this much extra (30%) so filtering still leaves enough items
  extraRatio: 0.3,

  // Optional short note from the user, e.g. "focus on chapter 3"
  noteMaxChars: 150,

  // Source quote check: minimum quote length and how closely it must match the material
  grounding: { minWords: 4, minMatch: 0.75 },

  // Suggested time per question (timeLimitSeconds), based on how much there is to read
  timing: {
    baseSeconds: 10, // time to think and answer
    wordsPerSecond: 3, // careful reading speed for the question + all options
    bloomBonus: { remember: 0, understand: 0, apply: 10, analyze: 15 },
    arabicMultiplier: 1.2, // extra reading time for Arabic text
    roundTo: 5, // round up to the nearest 5 seconds
    min: 15,
    max: 90,
  },
};
