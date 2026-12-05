// AI generation for quizzes and flashcards.
// Files arrive through the uploadMaterials middleware (req.files); options arrive as form fields.
// The AI logic itself lives in ../aiLogic (a separate module that uses require/CommonJS).
import mongoose from "mongoose";
import ai from "../aiLogic/services/ai/index.js";
import aiConfig from "../config/ai.js";
import ChatSession from "../models/ChatSession.js";
import Quiz from "../models/Quiz.js";
import QuizAttempt from "../models/QuizAttempt.js";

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

// ========================================
// Tutor chat
// Explains a question the student answered wrongly in a submitted attempt.
// The question details come from the saved attempt, never from the browser.
// ========================================

const isValidId = (id) => mongoose.isValidObjectId(id);

const remainingFollowUps = (chat) =>
  Math.max(aiConfig.chat.maxFollowUps - chat.followUpCount, 0);

const formatChat = (chat) => {
  const remaining = remainingFollowUps(chat);
  const lastTutor = [...chat.messages].reverse().find((message) => message.role === "tutor");

  return {
    id: chat._id,
    attemptId: chat.attemptId,
    quizId: chat.quizId,
    questionId: chat.questionId,
    context: {
      question: chat.context.question,
      options: chat.context.options,
      correctAnswer: chat.context.correctAnswer,
      studentAnswer: chat.context.studentAnswer,
    },
    messages: chat.messages.map((message) => ({
      role: message.role,
      mode: message.mode,
      text: message.text,
      data: message.data,
      createdAt: message.createdAt,
    })),
    followUps: remaining > 0 && lastTutor?.data?.followUps ? lastTutor.data.followUps : [],
    buttons: remaining > 0 ? ai.TUTOR_BUTTONS : [],
    remaining,
  };
};

// Finds the chat and checks it belongs to the logged-in user.
// Sends the error response and returns null if not.
const findOwnChat = async (req, res) => {
  const { id } = req.params;

  if (!isValidId(id)) {
    res.status(400).json({ success: false, message: "Invalid chat ID." });
    return null;
  }

  const chat = await ChatSession.findById(id);

  if (!chat) {
    res.status(404).json({ success: false, message: "Chat not found." });
    return null;
  }

  if (String(chat.ownerId) !== String(req.user._id)) {
    res.status(403).json({ success: false, message: "This chat belongs to another user." });
    return null;
  }

  return chat;
};

// ========================================
// POST /api/ai/chat
// Body: { attemptId, questionId }
// Starts a chat with the first (full) explanation
// ========================================
export const startTutorChat = async (req, res) => {
  try {
    const { attemptId, questionId } = req.body || {};

    if (!isValidId(attemptId) || !isValidId(questionId)) {
      return res.status(400).json({ success: false, message: "Invalid attempt or question ID." });
    }

    const attempt = await QuizAttempt.findById(attemptId);
    if (!attempt) {
      return res.status(404).json({ success: false, message: "Attempt not found." });
    }
    if (String(attempt.userId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "This attempt belongs to another user." });
    }
    if (attempt.status !== "submitted") {
      return res.status(409).json({ success: false, message: "Submit the quiz before asking for explanations." });
    }

    const answer = attempt.answers.find((item) => String(item.questionId) === String(questionId));
    if (!answer) {
      return res.status(404).json({ success: false, message: "Question not found in this attempt." });
    }
    if (answer.selected === null) {
      return res.status(400).json({ success: false, message: "This question was not answered." });
    }

    // The source quote lives on the quiz question (if the question still exists)
    const quiz = await Quiz.findById(attempt.quizId).select("questions");
    const quizQuestion = quiz ? quiz.questions.id(questionId) : null;

    const result = await ai.startExplainChat({
      question: answer.question,
      options: answer.options,
      correctAnswer: answer.correctAnswer,
      studentAnswer: answer.selected,
      sourceQuote: quizQuestion ? quizQuestion.sourceQuote : "",
      explanation: answer.explanation,
    });

    const chat = await ChatSession.create({
      ownerId: req.user._id,
      attemptId: attempt._id,
      quizId: attempt.quizId,
      questionId: answer.questionId,
      type: result.session.type,
      context: result.session.context,
      messages: result.session.messages,
      followUpCount: result.session.followUpCount,
    });

    return res.status(201).json({
      success: true,
      chat: formatChat(chat),
      explanation: result.explanation,
    });
  } catch (error) {
    return handleAiError(res, error, "Unable to start the explanation");
  }
};

// ========================================
// GET /api/ai/chat/:id
// Reloads a saved chat
// ========================================
export const getTutorChat = async (req, res) => {
  try {
    const chat = await findOwnChat(req, res);
    if (!chat) return;

    return res.json({ success: true, chat: formatChat(chat) });
  } catch (error) {
    return handleAiError(res, error, "Unable to load the chat");
  }
};

// ========================================
// POST /api/ai/chat/:id/messages
// Body: { mode, message? }
// mode: simpler | example | why-wrong | quiz-me | question (question needs message)
// ========================================
export const continueTutorChat = async (req, res) => {
  try {
    const chat = await findOwnChat(req, res);
    if (!chat) return;

    const body = req.body || {};
    const result = await ai.continueChat(chat.toObject(), {
      mode: body.mode,
      message: body.message,
    });

    chat.messages = result.session.messages;
    chat.followUpCount = result.session.followUpCount;
    await chat.save();

    return res.json({
      success: true,
      reply: result.reply,
      practice: result.practice,
      followUps: result.followUps,
      buttons: result.buttons,
      remaining: result.remaining,
    });
  } catch (error) {
    return handleAiError(res, error, "Unable to answer");
  }
};
