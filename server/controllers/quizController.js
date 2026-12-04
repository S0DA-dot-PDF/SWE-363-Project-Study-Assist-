import mongoose from "mongoose";
import Library from "../models/Library.js";
import Quiz from "../models/Quiz.js";
import QuizAttempt from "../models/QuizAttempt.js";
import validateQuizQuestion from "../utils/validateQuizQuestion.js";
import validateQuizForPublish from "../utils/validateQuizForPublish.js";

const MAX_QUESTIONS = 100;
const MAX_AI_QUESTIONS_AT_ONCE = 30;

// ========================================
// Helpers
// ========================================

const isValidId = (id) => mongoose.isValidObjectId(id);

// Format one question for the frontend (id instead of _id).
// Correct answers are only included for the quiz owner (editor), never for players.
const formatQuestion = (question, includeAnswers) => {
  const formatted = {
    id: question._id,
    question: question.question,
    options: question.options,
    timeLimitSeconds: question.timeLimitSeconds,
    points: question.points,
    source: question.source,
  };

  if (includeAnswers) {
    formatted.correctAnswer = question.correctAnswer;
    formatted.explanation = question.explanation;
    formatted.knowledgeType = question.knowledgeType;
    formatted.bloomLevel = question.bloomLevel;
    formatted.sourceQuote = question.sourceQuote;
  }

  return formatted;
};

// Format a quiz for the frontend
const formatQuiz = (quiz, { includeQuestions = false, includeAnswers = false } = {}) => {
  const formatted = {
    id: quiz._id,
    title: quiz.title,
    description: quiz.description,
    libraryId: quiz.libraryId,
    ownerId: quiz.ownerId,
    status: quiz.status,
    publishedAt: quiz.publishedAt,
    archivedAt: quiz.archivedAt,
    availableFrom: quiz.availableFrom,
    availableUntil: quiz.availableUntil,
    maxAttempts: quiz.maxAttempts,
    showAnswersAfterSubmit: quiz.showAnswersAfterSubmit,
    questionCount: quiz.questions.length,
    totalTimeSeconds: quiz.totalTimeSeconds,
    totalPoints: quiz.totalPoints,
    createdAt: quiz.createdAt,
    updatedAt: quiz.updatedAt,
  };

  if (includeQuestions) {
    formatted.questions = quiz.questions.map((question) => formatQuestion(question, includeAnswers));
  }

  return formatted;
};

// Finds the quiz and checks the logged-in user owns it.
// Sends the error response and returns null if not.
const findOwnedQuiz = async (req, res) => {
  const { id } = req.params;

  if (!isValidId(id)) {
    res.status(400).json({ success: false, message: "Invalid quiz ID." });
    return null;
  }

  const quiz = await Quiz.findById(id);

  if (!quiz) {
    res.status(404).json({ success: false, message: "Quiz not found." });
    return null;
  }

  if (String(quiz.ownerId) !== String(req.user._id)) {
    res.status(403).json({ success: false, message: "Only the quiz owner can do this." });
    return null;
  }

  return quiz;
};

// Questions can only be changed while the quiz is a draft.
// Sends the error response and returns false if not.
const ensureDraft = (quiz, res) => {
  if (quiz.status === "draft") return true;

  res.status(409).json({
    success: false,
    message:
      quiz.status === "archived"
        ? "Archived quizzes cannot be edited."
        : "Unpublish the quiz before changing its questions.",
  });
  return false;
};

// Validates a list of questions. Returns { error } or { questions }.
const validateQuestionList = (list, source) => {
  if (!Array.isArray(list)) {
    return { error: "Questions must be a list." };
  }

  const questions = [];
  for (let index = 0; index < list.length; index++) {
    const { error, value } = validateQuizQuestion(list[index], { source });
    if (error) {
      return { error: `Question ${index + 1}: ${error}` };
    }
    questions.push(value);
  }
  return { questions };
};

// Checks the quiz settings that can be sent when creating or updating a quiz.
// Returns { error } or { settings } with only the fields that were sent.
const validateSettings = (body, userRole) => {
  const settings = {};

  if (body.title !== undefined) {
    if (typeof body.title !== "string" || body.title.trim() === "") {
      return { error: "Quiz title is required." };
    }
    if (body.title.trim().length > 100) {
      return { error: "Quiz title cannot exceed 100 characters." };
    }
    settings.title = body.title.trim();
  }

  if (body.description !== undefined) {
    if (typeof body.description !== "string") return { error: "Description must be text." };
    if (body.description.trim().length > 1000) {
      return { error: "Description cannot exceed 1000 characters." };
    }
    settings.description = body.description.trim();
  }

  for (const field of ["availableFrom", "availableUntil"]) {
    if (body[field] !== undefined) {
      if (body[field] === null || body[field] === "") {
        settings[field] = null;
      } else {
        const date = new Date(body[field]);
        if (Number.isNaN(date.getTime())) return { error: "Please enter a valid date." };
        settings[field] = date;
      }
    }
  }

  if (body.maxAttempts !== undefined) {
    if (body.maxAttempts !== null && (!Number.isInteger(body.maxAttempts) || body.maxAttempts < 1)) {
      return { error: "Attempts must be a whole number of at least 1, or unlimited." };
    }
    settings.maxAttempts = body.maxAttempts;
  }

  // Student-owned quizzes always allow unlimited attempts
  if (userRole === "student" && "maxAttempts" in settings) {
    settings.maxAttempts = null;
  }

  if (body.showAnswersAfterSubmit !== undefined) {
    if (typeof body.showAnswersAfterSubmit !== "boolean") {
      return { error: "Show answers setting must be true or false." };
    }
    settings.showAnswersAfterSubmit = body.showAnswersAfterSubmit;
  }

  return { settings };
};

// Sends a clear message for database validation errors, or a general error
const handleError = (res, error, message) => {
  if (error.name === "ValidationError") {
    const first = Object.values(error.errors)[0];
    return res.status(400).json({ success: false, message: first.message });
  }
  if (error.name === "CastError") {
    return res.status(400).json({ success: false, message: "Invalid value." });
  }

  console.error(`${message}:`, error.message);
  return res.status(500).json({ success: false, message: `${message}. Please try again.` });
};

const tooManyQuestions = (res) =>
  res.status(400).json({
    success: false,
    message: `A quiz can have at most ${MAX_QUESTIONS} questions.`,
  });

// ========================================
// POST /api/quizzes
// Create a draft quiz (optionally with questions)
// ========================================
export const createQuiz = async (req, res) => {
  try {
    const body = req.body || {};
    const { libraryId } = body;

    if (body.title === undefined) {
      return res.status(400).json({ success: false, message: "Quiz title is required." });
    }

    if (!isValidId(libraryId)) {
      return res.status(400).json({ success: false, message: "Invalid library ID." });
    }

    // Only the library owner can create quizzes in it (same rule as managing the library)
    const library = await Library.findOne({
      _id: libraryId,
      $or: [{ ownerId: req.user._id }, { memberIds: req.user._id }],
    });

    if (!library) {
      return res.status(404).json({ success: false, message: "Library not found." });
    }

    if (String(library.ownerId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "Only the library owner can create quizzes in this library.",
      });
    }

    const { error, settings } = validateSettings(body, req.user.role);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    let questions = [];
    if (body.questions !== undefined) {
      const result = validateQuestionList(body.questions, "manual");
      if (result.error) {
        return res.status(400).json({ success: false, message: result.error });
      }
      questions = result.questions;
    }
    if (questions.length > MAX_QUESTIONS) return tooManyQuestions(res);

    const quiz = await Quiz.create({
      ...settings,
      libraryId,
      ownerId: req.user._id,
      status: "draft",
      questions,
      // Student-owned quizzes are always unlimited
      maxAttempts: req.user.role === "student" ? null : settings.maxAttempts ?? null,
    });

    return res.status(201).json({
      success: true,
      message: "Quiz draft created.",
      quiz: formatQuiz(quiz, { includeQuestions: true, includeAnswers: true }),
    });
  } catch (error) {
    return handleError(res, error, "Unable to create the quiz");
  }
};

// ========================================
// GET /api/quizzes/:id/edit
// Full quiz with correct answers, for the owner's editor
// ========================================
export const getQuizForEdit = async (req, res) => {
  try {
    const quiz = await findOwnedQuiz(req, res);
    if (!quiz) return;

    return res.json({
      success: true,
      quiz: formatQuiz(quiz, { includeQuestions: true, includeAnswers: true }),
    });
  } catch (error) {
    return handleError(res, error, "Unable to load the quiz");
  }
};

// ========================================
// PATCH /api/quizzes/:id
// Update title, description and settings
// ========================================
export const updateQuizSettings = async (req, res) => {
  try {
    const quiz = await findOwnedQuiz(req, res);
    if (!quiz) return;

    if (quiz.status === "archived") {
      return res.status(409).json({ success: false, message: "Archived quizzes cannot be edited." });
    }

    const { error, settings } = validateSettings(req.body || {}, req.user.role);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    quiz.set(settings);
    await quiz.save();

    return res.json({
      success: true,
      message: "Quiz updated.",
      quiz: formatQuiz(quiz, { includeQuestions: true, includeAnswers: true }),
    });
  } catch (error) {
    return handleError(res, error, "Unable to update the quiz");
  }
};

// ========================================
// PUT /api/quizzes/:id/questions
// Save draft: replace all questions with the editor's current list.
// Questions sent with an existing id keep that id (so later links stay valid).
// ========================================
export const saveQuestions = async (req, res) => {
  try {
    const quiz = await findOwnedQuiz(req, res);
    if (!quiz) return;
    if (!ensureDraft(quiz, res)) return;

    const list = (req.body || {}).questions;
    if (!Array.isArray(list)) {
      return res.status(400).json({ success: false, message: "Questions must be a list." });
    }
    if (list.length > MAX_QUESTIONS) return tooManyQuestions(res);

    const existing = new Map(quiz.questions.map((question) => [String(question._id), question]));
    const questions = [];

    for (let index = 0; index < list.length; index++) {
      const item = list[index] || {};
      const previous = item.id ? existing.get(String(item.id)) : null;
      const source = previous ? previous.source : "manual";

      // Keep the AI details of an existing AI question when it is edited
      const input = previous && source === "ai"
        ? { knowledgeType: previous.knowledgeType, bloomLevel: previous.bloomLevel, sourceQuote: previous.sourceQuote, ...item }
        : item;

      const { error, value } = validateQuizQuestion(input, { source });
      if (error) {
        return res.status(400).json({ success: false, message: `Question ${index + 1}: ${error}` });
      }

      questions.push(previous ? { _id: previous._id, ...value } : value);
    }

    quiz.questions = questions;
    await quiz.save();

    return res.json({
      success: true,
      message: "Draft saved.",
      quiz: formatQuiz(quiz, { includeQuestions: true, includeAnswers: true }),
    });
  } catch (error) {
    return handleError(res, error, "Unable to save the questions");
  }
};

// ========================================
// POST /api/quizzes/:id/questions
// Add one manual question
// ========================================
export const addQuestion = async (req, res) => {
  try {
    const quiz = await findOwnedQuiz(req, res);
    if (!quiz) return;
    if (!ensureDraft(quiz, res)) return;
    if (quiz.questions.length >= MAX_QUESTIONS) return tooManyQuestions(res);

    const { error, value } = validateQuizQuestion(req.body, { source: "manual" });
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    quiz.questions.push(value);
    await quiz.save();

    const added = quiz.questions[quiz.questions.length - 1];

    return res.status(201).json({
      success: true,
      message: "Question added.",
      question: formatQuestion(added, true),
      quiz: formatQuiz(quiz),
    });
  } catch (error) {
    return handleError(res, error, "Unable to add the question");
  }
};

// ========================================
// POST /api/quizzes/:id/questions/ai
// Add the AI-generated questions the user kept on the review screen
// ========================================
export const addAiQuestions = async (req, res) => {
  try {
    const quiz = await findOwnedQuiz(req, res);
    if (!quiz) return;
    if (!ensureDraft(quiz, res)) return;

    const list = (req.body || {}).questions;
    if (!Array.isArray(list) || list.length === 0) {
      return res.status(400).json({ success: false, message: "Select at least one question to add." });
    }
    if (list.length > MAX_AI_QUESTIONS_AT_ONCE) {
      return res.status(400).json({
        success: false,
        message: `You can add at most ${MAX_AI_QUESTIONS_AT_ONCE} AI questions at once.`,
      });
    }
    if (quiz.questions.length + list.length > MAX_QUESTIONS) return tooManyQuestions(res);

    const { error, questions } = validateQuestionList(list, "ai");
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    quiz.questions.push(...questions);
    await quiz.save();

    return res.status(201).json({
      success: true,
      message: `${questions.length} AI question${questions.length === 1 ? "" : "s"} added.`,
      quiz: formatQuiz(quiz, { includeQuestions: true, includeAnswers: true }),
    });
  } catch (error) {
    return handleError(res, error, "Unable to add the AI questions");
  }
};

// ========================================
// PUT /api/quizzes/:id/questions/order
// Reorder questions: body { questionIds: [...] } in the new order
// ========================================
export const reorderQuestions = async (req, res) => {
  try {
    const quiz = await findOwnedQuiz(req, res);
    if (!quiz) return;
    if (!ensureDraft(quiz, res)) return;

    const ids = (req.body || {}).questionIds;
    const current = quiz.questions.map((question) => String(question._id));

    const sameQuestions =
      Array.isArray(ids) &&
      ids.length === current.length &&
      new Set(ids.map(String)).size === ids.length &&
      ids.every((id) => current.includes(String(id)));

    if (!sameQuestions) {
      return res.status(400).json({
        success: false,
        message: "Send every question ID of this quiz exactly once, in the new order.",
      });
    }

    const byId = new Map(quiz.questions.map((question) => [String(question._id), question]));
    quiz.questions = ids.map((id) => byId.get(String(id)));
    await quiz.save();

    return res.json({
      success: true,
      message: "Questions reordered.",
      quiz: formatQuiz(quiz, { includeQuestions: true, includeAnswers: true }),
    });
  } catch (error) {
    return handleError(res, error, "Unable to reorder the questions");
  }
};

// ========================================
// PATCH /api/quizzes/:id/questions/:questionId
// Edit one question (send only the fields that changed)
// ========================================
export const updateQuestion = async (req, res) => {
  try {
    const quiz = await findOwnedQuiz(req, res);
    if (!quiz) return;
    if (!ensureDraft(quiz, res)) return;

    const question = isValidId(req.params.questionId) ? quiz.questions.id(req.params.questionId) : null;
    if (!question) {
      return res.status(404).json({ success: false, message: "Question not found." });
    }

    // Merge the changes into the current question, then check the whole question
    const merged = {
      question: question.question,
      options: question.options,
      correctAnswer: question.correctAnswer,
      explanation: question.explanation,
      timeLimitSeconds: question.timeLimitSeconds,
      points: question.points,
      knowledgeType: question.knowledgeType,
      bloomLevel: question.bloomLevel,
      sourceQuote: question.sourceQuote,
      ...(req.body || {}),
    };

    const { error, value } = validateQuizQuestion(merged, { source: question.source });
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    question.set(value);
    await quiz.save();

    return res.json({
      success: true,
      message: "Question updated.",
      question: formatQuestion(question, true),
    });
  } catch (error) {
    return handleError(res, error, "Unable to update the question");
  }
};

// ========================================
// DELETE /api/quizzes/:id/questions/:questionId
// ========================================
export const deleteQuestion = async (req, res) => {
  try {
    const quiz = await findOwnedQuiz(req, res);
    if (!quiz) return;
    if (!ensureDraft(quiz, res)) return;

    const question = isValidId(req.params.questionId) ? quiz.questions.id(req.params.questionId) : null;
    if (!question) {
      return res.status(404).json({ success: false, message: "Question not found." });
    }

    question.deleteOne();
    await quiz.save();

    return res.json({ success: true, message: "Question deleted.", quiz: formatQuiz(quiz) });
  } catch (error) {
    return handleError(res, error, "Unable to delete the question");
  }
};

// ========================================
// DELETE /api/quizzes/:id
// Deletes the quiz if nobody has attempted it.
// Otherwise archives it, so recorded results are kept.
// ========================================
export const deleteQuiz = async (req, res) => {
  try {
    const quiz = await findOwnedQuiz(req, res);
    if (!quiz) return;

    const hasAttempts = await QuizAttempt.exists({ quizId: quiz._id });

    if (hasAttempts) {
      if (quiz.status !== "archived") {
        quiz.status = "archived";
        quiz.archivedAt = new Date();
        await quiz.save();
      }
      return res.json({
        success: true,
        archived: true,
        message: "This quiz has results, so it was archived instead of deleted. Its results are kept.",
      });
    }

    await quiz.deleteOne();

    return res.json({ success: true, deleted: true, message: "Quiz deleted." });
  } catch (error) {
    return handleError(res, error, "Unable to delete the quiz");
  }
};


// ========================================
// POST /api/quizzes/:id/publish
// Publish a draft so students in the library can play it.
// Only the owner, and only when every validity check passes.
// ========================================
export const publishQuiz = async (req, res) => {
  try {
    const quiz = await findOwnedQuiz(req, res);
    if (!quiz) return;

    if (quiz.status === "archived") {
      return res.status(409).json({ success: false, message: "Archived quizzes cannot be published." });
    }

    if (quiz.status === "published") {
      return res.json({
        success: true,
        message: "Quiz is already published.",
        quiz: formatQuiz(quiz, { includeQuestions: true, includeAnswers: true }),
      });
    }

    const error = validateQuizForPublish(quiz);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    quiz.status = "published";
    quiz.publishedAt = new Date();
    await quiz.save();

    return res.json({
      success: true,
      message: "Quiz published.",
      quiz: formatQuiz(quiz, { includeQuestions: true, includeAnswers: true }),
    });
  } catch (error) {
    return handleError(res, error, "Unable to publish the quiz");
  }
};

// ========================================
// POST /api/quizzes/:id/unpublish
// Move a published quiz back to draft so it can be edited.
// Students can no longer start it. Recorded results are not touched.
// ========================================
export const unpublishQuiz = async (req, res) => {
  try {
    const quiz = await findOwnedQuiz(req, res);
    if (!quiz) return;

    if (quiz.status === "archived") {
      return res.status(409).json({ success: false, message: "Archived quizzes cannot be changed." });
    }

    if (quiz.status === "draft") {
      return res.json({
        success: true,
        message: "Quiz is already a draft.",
        quiz: formatQuiz(quiz, { includeQuestions: true, includeAnswers: true }),
      });
    }

    quiz.status = "draft";
    quiz.publishedAt = null;
    await quiz.save();

    return res.json({
      success: true,
      message: "Quiz unpublished. Existing results are kept.",
      quiz: formatQuiz(quiz, { includeQuestions: true, includeAnswers: true }),
    });
  } catch (error) {
    return handleError(res, error, "Unable to unpublish the quiz");
  }
};

// ========================================
// Quiz list helpers
// ========================================

// "open", "upcoming" or "closed", based on the availability dates
const getAvailability = (quiz, now) => {
  if (quiz.availableFrom && now < quiz.availableFrom) return "upcoming";
  if (quiz.availableUntil && now > quiz.availableUntil) return "closed";
  return "open";
};

// One quiz in a list: no questions or answers, plus library and attempt details
const formatQuizListItem = (quiz, library, userId, attemptsUsed, now) => {
  const isOwner = String(quiz.ownerId) === String(userId);
  const attemptsLeft =
    quiz.maxAttempts === null ? null : Math.max(quiz.maxAttempts - attemptsUsed, 0);

  return {
    id: quiz._id,
    libraryId: quiz.libraryId,
    libraryName: library ? library.name : "",
    courseCode: library ? library.courseCode : "",
    title: quiz.title,
    description: quiz.description,
    questionCount: quiz.questions.length,
    status: quiz.status,
    isOwner,
    totalTimeSeconds: quiz.totalTimeSeconds,
    totalPoints: quiz.totalPoints,
    availableFrom: quiz.availableFrom,
    availableUntil: quiz.availableUntil,
    availability: getAvailability(quiz, now),
    maxAttempts: quiz.maxAttempts,
    attemptsUsed,
    attemptsLeft,
    publishedAt: quiz.publishedAt,
    updatedAt: quiz.updatedAt,
  };
};

// ========================================
// GET /api/quizzes
// GET /api/quizzes?libraryId=...
// Quizzes from every library the user owns or joined:
//   - their own quizzes in any status (draft, published, archived)
//   - other people's quizzes only when published
// No questions or answers are included.
// ========================================
export const getMyQuizzes = async (req, res) => {
  try {
    const userId = req.user._id;
    const { libraryId } = req.query;

    // Libraries the user can see (same rule as the library routes)
    const libraryFilter = { $or: [{ ownerId: userId }, { memberIds: userId }] };

    if (libraryId !== undefined) {
      if (!isValidId(libraryId)) {
        return res.status(400).json({ success: false, message: "Invalid library ID." });
      }
      libraryFilter._id = libraryId;
    }

    const libraries = await Library.find(libraryFilter).select("name courseCode");

    if (libraryId !== undefined && libraries.length === 0) {
      return res.status(404).json({ success: false, message: "Library not found." });
    }

    const libraryById = new Map(libraries.map((library) => [String(library._id), library]));

    const quizzes = await Quiz.find({
      libraryId: { $in: libraries.map((library) => library._id) },
      $or: [{ ownerId: userId }, { status: "published" }],
    }).sort({ updatedAt: -1 });

    // How many submitted attempts the user has on each quiz
    const counts = await QuizAttempt.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(String(userId)),
          quizId: { $in: quizzes.map((quiz) => quiz._id) },
          status: "submitted",
        },
      },
      { $group: { _id: "$quizId", count: { $sum: 1 } } },
    ]);
    const attemptsByQuiz = new Map(counts.map((item) => [String(item._id), item.count]));

    const now = new Date();

    return res.json({
      success: true,
      quizzes: quizzes.map((quiz) =>
        formatQuizListItem(
          quiz,
          libraryById.get(String(quiz.libraryId)),
          userId,
          attemptsByQuiz.get(String(quiz._id)) || 0,
          now
        )
      ),
    });
  } catch (error) {
    return handleError(res, error, "Unable to load quizzes");
  }
};
