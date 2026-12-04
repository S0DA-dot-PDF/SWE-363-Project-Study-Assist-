// server/aiLogic/services/ai/index.js
// The only file the rest of the server should import from services/ai.

const { generateMcqQuestions, generateFlashcards } = require('./generators');
const { startExplainChat, continueChat, TUTOR_BUTTONS } = require('./tutor');
const { AiServiceError } = require('./errors');

module.exports = {
  generateMcqQuestions,
  generateFlashcards,
  startExplainChat,
  continueChat,
  TUTOR_BUTTONS,
  AiServiceError,
};
