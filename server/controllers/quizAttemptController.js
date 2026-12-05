import mongoose from "mongoose";
import Library from "../models/Library.js";
import Quiz from "../models/Quiz.js";
import QuizAttempt from "../models/QuizAttempt.js";
import scoreAttempt from "../utils/scoreAttempt.js";
import { getAvailability } from "./quizController.js";

// ========================================
// Helpers
// ========================================

const isValidId = (id) => mongoose.isValidObjectId(id);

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

// The library owner and its members can play the library's quizzes
const hasLibraryAccess = (libraryId, userId) =>
  Library.exists({
    _id: libraryId,
    $or: [{ ownerId: userId }, { memberIds: userId }],
  });

// The quiz as the player sees it: no correct answers or explanations
const formatQuizForPlay = (quiz) => ({
  id: quiz._id,
  title: quiz.title,
  description: quiz.description,
  totalTimeSeconds: quiz.totalTimeSeconds,
  totalPoints: quiz.totalPoints,
  questions: quiz.questions.map((question) => ({
    id: question._id,
    question: question.question,
    options: question.options,
    timeLimitSeconds: question.timeLimitSeconds,
    points: question.points,
  })),
});

// An unfinished attempt: one saved answer per current quiz question, in quiz order
const formatOpenAttempt = (attempt, quiz) => {
  const selectedById = new Map(
    attempt.answers.map((answer) => [String(answer.questionId), answer.selected])
  );

  return {
    id: attempt._id,
    quizId: attempt.quizId,
    attemptNumber: attempt.attemptNumber,
    status: attempt.status,
    startedAt: attempt.startedAt,
    lastSavedAt: attempt.lastSavedAt,
    // Where to continue after a refresh; the page works out the time left on the current
    // question from questionStartedAt and serverTime (so the device clock does not matter)
    currentQuestionIndex: Math.min(attempt.currentQuestionIndex, Math.max(quiz.questions.length - 1, 0)),
    questionStartedAt: attempt.questionStartedAt,
    serverTime: new Date(),
    answers: quiz.questions.map((question) => ({
      questionId: question._id,
      selected: selectedById.get(String(question._id)) ?? null,
    })),
  };
};

// A submitted attempt, from its saved snapshots.
// questions + answers follow the shape the QuizResults page already reads.
// quiz (optional) adds the current title for the page heading.
const formatResult = (attempt, quiz) => {
  const unansweredCount = attempt.answers.filter((answer) => answer.selected === null).length;

  return {
    id: attempt._id,
    quizId: attempt.quizId,
    quizTitle: quiz ? quiz.title : "",
    libraryId: attempt.libraryId,
    attemptNumber: attempt.attemptNumber,
    status: attempt.status,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    score: attempt.score,
    maxScore: attempt.maxScore,
    percentage: attempt.percentage,
    correctCount: attempt.correctCount,
    incorrectCount: attempt.answers.length - attempt.correctCount - unansweredCount,
    unansweredCount,
    questions: attempt.answers.map((answer) => ({
      id: answer.questionId,
      question: answer.question,
      options: answer.options,
      correctAnswer: answer.correctAnswer,
      explanation: answer.explanation,
      isCorrect: answer.isCorrect,
      pointsEarned: answer.pointsEarned,
      points: answer.pointsPossible,
    })),
    answers: attempt.answers.map((answer) => answer.selected),
  };
};

// Finds the attempt and checks it belongs to the logged-in user.
// Sends the error response and returns null if not.
const findOwnAttempt = async (req, res) => {
  const { id } = req.params;

  if (!isValidId(id)) {
    res.status(400).json({ success: false, message: "Invalid attempt ID." });
    return null;
  }

  const attempt = await QuizAttempt.findById(id);

  if (!attempt) {
    res.status(404).json({ success: false, message: "Attempt not found." });
    return null;
  }

  if (String(attempt.userId) !== String(req.user._id)) {
    res.status(403).json({ success: false, message: "This attempt belongs to another user." });
    return null;
  }

  return attempt;
};

// Checks a list of answer changes against the quiz's current questions.
// Each change: { questionId, selected } where selected is an option index or null.
// Play is forward only, so questions before the current one can no longer be changed.
// Returns { error } or { changes }.
const validateAnswerChanges = (list, quiz, currentQuestionIndex) => {
  if (!Array.isArray(list)) {
    return { error: "Answers must be a list." };
  }

  const questionsById = new Map(
    quiz.questions.map((question) => [String(question._id), question])
  );
  const positionById = new Map(
    quiz.questions.map((question, position) => [String(question._id), position])
  );

  const changes = [];
  for (let index = 0; index < list.length; index++) {
    const item = list[index] || {};
    const question = questionsById.get(String(item.questionId));

    if (!question) {
      return { error: `Answer ${index + 1}: this question is not in the quiz.` };
    }

    if (positionById.get(String(question._id)) < currentQuestionIndex) {
      return { error: `Answer ${index + 1}: this question is closed.` };
    }

    const selected = item.selected === undefined ? null : item.selected;
    if (
      selected !== null &&
      (!Number.isInteger(selected) || selected < 0 || selected >= question.options.length)
    ) {
      return { error: `Answer ${index + 1}: choose one of the options.` };
    }

    changes.push({ questionId: question._id, selected });
  }

  return { changes };
};

// Writes the changes into the attempt's saved answers
const applyAnswerChanges = (attempt, changes, now) => {
  for (const change of changes) {
    const answeredAt = change.selected === null ? null : now;
    const saved = attempt.answers.find(
      (answer) => String(answer.questionId) === String(change.questionId)
    );

    if (saved) {
      saved.selected = change.selected;
      saved.answeredAt = answeredAt;
    } else {
      attempt.answers.push({ ...change, answeredAt });
    }
  }
  attempt.lastSavedAt = now;
};

// ========================================
// POST /api/attempts
// Starts a new attempt, or resumes the student's unfinished one
// ========================================

export const startAttempt = async (req, res) => {
  try {
    const { quizId } = req.body;
    const userId = req.user._id;

    if (!isValidId(quizId)) {
      return res.status(400).json({ success: false, message: "Invalid quiz ID." });
    }

    const quiz = await Quiz.findById(quizId);
    if (!quiz) {
      return res.status(404).json({ success: false, message: "Quiz not found." });
    }

    if (!(await hasLibraryAccess(quiz.libraryId, userId))) {
      return res.status(403).json({ success: false, message: "You do not have access to this quiz." });
    }

    // Resume the unfinished attempt if there is one
    const open = await QuizAttempt.findOne({ quizId, userId, status: "in-progress" });
    if (open) {
      return res.status(200).json({
        success: true,
        resumed: true,
        attempt: formatOpenAttempt(open, quiz),
        quiz: formatQuizForPlay(quiz),
      });
    }

    // New attempts need a published quiz inside its availability window
    if (quiz.status !== "published") {
      return res.status(409).json({ success: false, message: "This quiz is not available to play." });
    }

    const availability = getAvailability(quiz, new Date());
    if (availability === "upcoming") {
      return res.status(403).json({ success: false, message: "This quiz has not opened yet." });
    }
    if (availability === "closed") {
      return res.status(403).json({ success: false, message: "This quiz is closed." });
    }

    const previous = await QuizAttempt.countDocuments({ quizId, userId });

    let attempt;
    try {
      attempt = await QuizAttempt.create({
        quizId,
        userId,
        libraryId: quiz.libraryId,
        attemptNumber: previous + 1,
        answers: quiz.questions.map((question) => ({ questionId: question._id })),
      });
    } catch (error) {
      // Two start requests at once: the other one created the attempt, so resume it
      if (error.code !== 11000) throw error;
      attempt = await QuizAttempt.findOne({ quizId, userId, status: "in-progress" });
      if (!attempt) throw error;
    }

    return res.status(201).json({
      success: true,
      resumed: false,
      attempt: formatOpenAttempt(attempt, quiz),
      quiz: formatQuizForPlay(quiz),
    });
  } catch (error) {
    return handleError(res, error, "Failed to start the quiz");
  }
};

// ========================================
// PATCH /api/attempts/:id/answers
// Auto-save: saves the answers changed since the last save.
// Body: { answers: [{ questionId, selected }], currentQuestionIndex? }
// currentQuestionIndex moves the student forward and restarts the question timer.
// ========================================

export const saveAnswers = async (req, res) => {
  try {
    const attempt = await findOwnAttempt(req, res);
    if (!attempt) return;

    if (attempt.status !== "in-progress") {
      return res.status(409).json({ success: false, message: "This attempt was already submitted." });
    }

    const quiz = await Quiz.findById(attempt.quizId);
    if (!quiz) {
      return res.status(404).json({ success: false, message: "Quiz not found." });
    }

    const { error, changes } = validateAnswerChanges(
      req.body.answers,
      quiz,
      attempt.currentQuestionIndex
    );
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    // Optional move to a later question (Next, or the question's time ran out)
    const nextIndex = req.body.currentQuestionIndex;
    if (nextIndex !== undefined) {
      if (
        !Number.isInteger(nextIndex) ||
        nextIndex < attempt.currentQuestionIndex ||
        nextIndex >= quiz.questions.length
      ) {
        return res.status(400).json({ success: false, message: "Invalid question position." });
      }
    }

    const now = new Date();
    applyAnswerChanges(attempt, changes, now);

    if (nextIndex !== undefined && nextIndex > attempt.currentQuestionIndex) {
      attempt.currentQuestionIndex = nextIndex;
      attempt.questionStartedAt = now;
    }

    await attempt.save();

    return res.status(200).json({
      success: true,
      lastSavedAt: attempt.lastSavedAt,
      currentQuestionIndex: attempt.currentQuestionIndex,
      questionStartedAt: attempt.questionStartedAt,
    });
  } catch (error) {
    return handleError(res, error, "Failed to save answers");
  }
};

// ========================================
// POST /api/attempts/:id/submit
// Saves any final answers, scores the attempt on the server and returns the results
// ========================================

export const submitAttempt = async (req, res) => {
  try {
    const attempt = await findOwnAttempt(req, res);
    if (!attempt) return;

    if (attempt.status !== "in-progress") {
      return res.status(409).json({ success: false, message: "This attempt was already submitted." });
    }

    const quiz = await Quiz.findById(attempt.quizId);
    if (!quiz) {
      return res.status(404).json({ success: false, message: "Quiz not found." });
    }

    const now = new Date();

    if (req.body.answers !== undefined) {
      const { error, changes } = validateAnswerChanges(
        req.body.answers,
        quiz,
        attempt.currentQuestionIndex
      );
      if (error) {
        return res.status(400).json({ success: false, message: error });
      }
      applyAnswerChanges(attempt, changes, now);
    }

    const result = scoreAttempt(quiz.questions, attempt.answers);

    attempt.answers = result.answers;
    attempt.score = result.score;
    attempt.maxScore = result.maxScore;
    attempt.correctCount = result.correctCount;
    attempt.percentage = result.percentage;
    attempt.status = "submitted";
    attempt.submittedAt = now;
    attempt.lastSavedAt = now;

    await attempt.save();

    return res.status(200).json({ success: true, result: formatResult(attempt, quiz) });
  } catch (error) {
    return handleError(res, error, "Failed to submit the quiz");
  }
};

// ========================================
// GET /api/attempts/:id
// An unfinished attempt (to continue playing) or a submitted one (its results)
// ========================================

export const getAttempt = async (req, res) => {
  try {
    const attempt = await findOwnAttempt(req, res);
    if (!attempt) return;

    if (attempt.status === "submitted") {
      const quiz = await Quiz.findById(attempt.quizId).select("title");
      return res.status(200).json({ success: true, result: formatResult(attempt, quiz) });
    }

    const quiz = await Quiz.findById(attempt.quizId);
    if (!quiz) {
      return res.status(404).json({ success: false, message: "Quiz not found." });
    }

    return res.status(200).json({
      success: true,
      attempt: formatOpenAttempt(attempt, quiz),
      quiz: formatQuizForPlay(quiz),
    });
  } catch (error) {
    return handleError(res, error, "Failed to load the attempt");
  }
};

// ========================================
// GET /api/attempts?quizId=...
// The logged-in user's submitted attempts on one quiz, newest first
// ========================================

export const getMyAttempts = async (req, res) => {
  try {
    const { quizId } = req.query;

    if (!isValidId(quizId)) {
      return res.status(400).json({ success: false, message: "Invalid quiz ID." });
    }

    const attempts = await QuizAttempt.find({
      quizId,
      userId: req.user._id,
      status: "submitted",
    })
      .sort({ attemptNumber: -1 })
      .select("quizId attemptNumber score maxScore percentage correctCount startedAt submittedAt");

    return res.status(200).json({
      success: true,
      attempts: attempts.map((attempt) => ({
        id: attempt._id,
        quizId: attempt.quizId,
        attemptNumber: attempt.attemptNumber,
        score: attempt.score,
        maxScore: attempt.maxScore,
        percentage: attempt.percentage,
        correctCount: attempt.correctCount,
        startedAt: attempt.startedAt,
        submittedAt: attempt.submittedAt,
      })),
    });
  } catch (error) {
    return handleError(res, error, "Failed to load attempts");
  }
};


// ========================================
// GET /api/attempts/summary
// For the dashboard: total quiz points earned and the 5 most recent results
// ========================================

export const getMyScoreSummary = async (req, res) => {
  try {
    const userId = req.user._id;

    const [totals] = await QuizAttempt.aggregate([
      { $match: { userId, status: "submitted" } },
      { $group: { _id: null, totalPoints: { $sum: "$score" }, quizzesTaken: { $sum: 1 } } },
    ]);

    const recent = await QuizAttempt.find({ userId, status: "submitted" })
      .sort({ submittedAt: -1 })
      .limit(5)
      .populate("quizId", "title")
      .select("quizId score maxScore percentage submittedAt");

    return res.status(200).json({
      success: true,
      totalPoints: totals ? totals.totalPoints : 0,
      quizzesTaken: totals ? totals.quizzesTaken : 0,
      recentScores: recent.map((attempt) => ({
        attemptId: attempt._id,
        quizId: attempt.quizId ? attempt.quizId._id : null,
        quizTitle: attempt.quizId ? attempt.quizId.title : "Deleted quiz",
        score: attempt.score,
        maxScore: attempt.maxScore,
        percentage: attempt.percentage,
        submittedAt: attempt.submittedAt,
      })),
    });
  } catch (error) {
    return handleError(res, error, "Failed to load your scores");
  }
};
