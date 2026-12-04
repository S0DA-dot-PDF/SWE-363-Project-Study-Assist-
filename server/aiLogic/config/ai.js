// server/aiLogic/config/ai.js
// All AI settings in one place. Values come from .env where it makes sense,
// so .env must be loaded (require('dotenv').config()) before this file is required.

module.exports = {
  // Which Gemini model each task uses. Change in .env without touching code.
  models: {
    generation: process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    judge: process.env.GEMINI_JUDGE_MODEL || 'gemini-3.1-flash-lite',
    tutor: process.env.GEMINI_TUTOR_MODEL || 'gemini-3.1-flash-lite',
  },

  // Tutor chat
  chat: {
    maxFollowUps: 5, // student messages/buttons after the first explanation
    historyWindow: 6, // how many recent messages are sent back to Gemini
    messageMaxChars: 300, // max length of a typed student question
  },

  judgeEnabled: process.env.AI_JUDGE !== 'off',
  logUsage: process.env.AI_LOG_USAGE !== 'off',

  // Material text sent for generation (characters)
  source: { minChars: 200, maxChars: 30000 },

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
