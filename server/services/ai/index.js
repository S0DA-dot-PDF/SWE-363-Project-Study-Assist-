// server/services/ai/index.js
// The only file the rest of the server should import from services/ai.

import { generateMcqQuestions, generateFlashcards } from './generators.js';
import { startExplainChat, continueChat, TUTOR_BUTTONS } from './tutor.js';
import { extractMaterialText } from './extract.js';
import { AiServiceError } from './errors.js';

export {
  extractMaterialText,
  generateMcqQuestions,
  generateFlashcards,
  startExplainChat,
  continueChat,
  TUTOR_BUTTONS,
  AiServiceError,
};