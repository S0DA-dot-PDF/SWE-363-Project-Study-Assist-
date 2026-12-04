// AI generation for quizzes and flashcards.
// Files arrive through the uploadMaterials middleware (req.files); options arrive as form fields.
// The AI logic itself lives in ../aiLogic (a separate module that uses require/CommonJS).
import ai from "../aiLogic/services/ai/index.js";

const { AiServiceError } = ai;

// ========================================
// Helpers
// ========================================

// Form fields are always text, so numbers and lists need converting.
// Returns undefined when the field was not sent, so the AI module uses its default.
const toNumber = (value) => (value === undefined || value === "" ? undefined : Number(value));

// focus can arrive as: ["factual","conceptual"] (repeated field), '["factual"]' (JSON) or "factual,conceptual"
const toList = (value) => {
  if (value === undefined || value === "") return undefined;
  if (Array.isArray(value)) return value;
  const text = String(value).trim();
  if (text.startsWith("[")) {
    try {
      return JSON.parse(text);
    } catch {
      return [text];
    }
  }
  return text.split(",").map((item) => item.trim()).filter(Boolean);
};

// Sends AI errors with their status and code (e.g. 400 SOURCE_TOO_LONG, 503 AI_BUSY)
const handleAiError = (res, error, message) => {
  if (error instanceof AiServiceError) {
    return res.status(error.status).json({
      success: false,
      code: error.code,
      message: error.message,
    });
  }

  console.error(`${message}:`, error.message);
  return res.status(500).json({ success: false, message: `${message}. Please try again.` });
};

// ========================================
// POST /api/ai/quiz
// Generate multiple-choice questions from uploaded files, for the review screen.
// Form fields: files (PDF/DOCX), count, difficulty, focus, note
// Nothing is saved here: the kept questions are saved with POST /api/quizzes/:id/questions/ai
// ========================================
export const generateQuiz = async (req, res) => {
  try {
    const material = await ai.extractMaterialText(req.files);
    const body = req.body || {};

    const result = await ai.generateMcqQuestions(material.text, {
      count: toNumber(body.count),
      difficulty: body.difficulty || undefined,
      focus: toList(body.focus),
      note: body.note,
    });

    return res.json({
      success: true,
      questions: result.questions,
      coverageNote: result.coverageNote,
      promptVersion: result.promptVersion,
      files: material.files,
    });
  } catch (error) {
    return handleAiError(res, error, "Unable to generate questions");
  }
};

// ========================================
// POST /api/ai/flashcards
// Generate flashcards from uploaded files, for the review screen.
// Form fields: files (PDF/DOCX), count, difficulty, focus, note
// ========================================
export const generateFlashcards = async (req, res) => {
  try {
    const material = await ai.extractMaterialText(req.files);
    const body = req.body || {};

    const result = await ai.generateFlashcards(material.text, {
      count: toNumber(body.count),
      difficulty: body.difficulty || undefined,
      focus: toList(body.focus),
      note: body.note,
    });

    return res.json({
      success: true,
      cards: result.cards,
      coverageNote: result.coverageNote,
      promptVersion: result.promptVersion,
      files: material.files,
    });
  } catch (error) {
    return handleAiError(res, error, "Unable to generate flashcards");
  }
};
