import Library from "../models/Library.js";
import QuizAttempt from "../models/QuizAttempt.js";
import { findOwnedQuiz } from "./quizController.js";

const SORT_FIELDS = ["submittedAt", "score", "percentage", "student"];
const MAX_SEARCH_LENGTH = 100;

// ========================================
// Helpers
// ========================================

const round = (value, digits = 0) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

const rate = (part, whole) => (whole > 0 ? round((part / whole) * 100) : 0);

const inRange = (date, from, to) =>
  Boolean(date) && (!from || date >= from) && (!to || date <= to);

// Reads ?from, ?to, ?search, ?sort, ?order. Returns { error } or { filters }.
// A date-only "to" (e.g. 2026-12-05) includes that whole day.
const readFilters = (query) => {
  const parseDate = (value, endOfDay) => {
    if (value === undefined || value === "") return { date: null };
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return { error: true };
    if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(value)) date.setUTCHours(23, 59, 59, 999);
    return { date };
  };

  const from = parseDate(query.from, false);
  const to = parseDate(query.to, true);
  if (from.error || to.error) return { error: "Dates must be valid (for example 2026-12-05)." };
  if (from.date && to.date && from.date > to.date) {
    return { error: "The start date must be before the end date." };
  }

  const search = typeof query.search === "string" ? query.search.trim().toLowerCase() : "";
  if (search.length > MAX_SEARCH_LENGTH) {
    return { error: `Search cannot exceed ${MAX_SEARCH_LENGTH} characters.` };
  }

  const sort = query.sort === undefined ? "submittedAt" : query.sort;
  if (!SORT_FIELDS.includes(sort)) {
    return { error: `Sort must be one of: ${SORT_FIELDS.join(", ")}.` };
  }

  const order = query.order === undefined ? "desc" : query.order;
  if (order !== "asc" && order !== "desc") {
    return { error: "Order must be asc or desc." };
  }

  return { filters: { from: from.date, to: to.date, search, sort, order } };
};

const formatResultRow = (attempt) => {
  const user = attempt.userId; // populated: { _id, fullName, email } or null if the account was deleted

  return {
    attemptId: attempt._id,
    student: {
      id: user ? user._id : null,
      name: user ? user.fullName : "Deleted user",
      email: user ? user.email : "",
    },
    attemptNumber: attempt.attemptNumber,
    score: attempt.score,
    maxScore: attempt.maxScore,
    percentage: attempt.percentage,
    correctCount: attempt.correctCount,
    submittedAt: attempt.submittedAt,
  };
};

const sortRows = (rows, sort, order) => {
  const direction = order === "asc" ? 1 : -1;
  const value = (row) =>
    sort === "student" ? row.student.name.toLowerCase() : sort === "submittedAt" ? row.submittedAt.getTime() : row[sort];

  return rows.sort((a, b) => (value(a) > value(b) ? 1 : value(a) < value(b) ? -1 : 0) * direction);
};

// Per-question results from the answer snapshots saved on submit.
// Current questions come first in quiz order; questions removed since then follow, marked removed.
const analyseQuestions = (quiz, submitted) => {
  const stats = new Map();

  for (const attempt of submitted) {
    for (const answer of attempt.answers) {
      const key = String(answer.questionId);
      let entry = stats.get(key);

      if (!entry) {
        entry = {
          questionId: answer.questionId,
          question: answer.question,
          options: answer.options,
          correctAnswer: answer.correctAnswer,
          attempts: 0,
          correctCount: 0,
          unansweredCount: 0,
          optionCounts: answer.options.map(() => 0),
        };
        stats.set(key, entry);
      }

      entry.attempts += 1;
      if (answer.isCorrect) entry.correctCount += 1;
      if (answer.selected === null) {
        entry.unansweredCount += 1;
      } else if (answer.selected < entry.optionCounts.length) {
        entry.optionCounts[answer.selected] += 1;
      }
    }
  }

  const currentIds = quiz.questions.map((question) => String(question._id));
  const ordered = [
    ...currentIds.filter((id) => stats.has(id)).map((id) => ({ ...stats.get(id), removed: false })),
    ...[...stats.keys()]
      .filter((id) => !currentIds.includes(id))
      .map((id) => ({ ...stats.get(id), removed: true })),
  ];

  return ordered.map((entry) => ({ ...entry, correctRate: rate(entry.correctCount, entry.attempts) }));
};

// Loads the owner's quiz and its attempts, applies the filters and builds the analytics.
// The owner's own attempts are left out. Sends the error response and returns null on failure.
const buildAnalytics = async (req, res) => {
  const { error, filters } = readFilters(req.query);
  if (error) {
    res.status(400).json({ success: false, message: error });
    return null;
  }

  const quiz = await findOwnedQuiz(req, res);
  if (!quiz) return null;

  const [library, attempts] = await Promise.all([
    Library.findById(quiz.libraryId).select("memberIds"),
    QuizAttempt.find({ quizId: quiz._id, userId: { $ne: quiz.ownerId } }).populate("userId", "fullName email"),
  ]);

  // Date range: submitted attempts by submit date, unfinished ones by start date
  const submitted = attempts.filter(
    (attempt) => attempt.status === "submitted" && inRange(attempt.submittedAt, filters.from, filters.to)
  );
  const inProgress = attempts.filter(
    (attempt) => attempt.status === "in-progress" && inRange(attempt.startedAt, filters.from, filters.to)
  );

  const participants = new Set(submitted.map((attempt) => String(attempt.userId?._id ?? attempt.userId))).size;
  const members = library ? library.memberIds.length : 0;
  const percentages = submitted.map((attempt) => attempt.percentage);

  const summary = {
    participation: { members, participants, rate: rate(participants, members) },
    attempts: {
      submitted: submitted.length,
      inProgress: inProgress.length,
      averagePerParticipant: participants > 0 ? round(submitted.length / participants, 1) : 0,
    },
    completion: { rate: rate(submitted.length, submitted.length + inProgress.length) },
    scores: {
      averagePercentage: percentages.length
        ? round(percentages.reduce((sum, value) => sum + value, 0) / percentages.length, 1)
        : 0,
      highestPercentage: percentages.length ? Math.max(...percentages) : 0,
      lowestPercentage: percentages.length ? Math.min(...percentages) : 0,
    },
  };

  // Search and sort apply to the results list only
  let rows = submitted.map(formatResultRow);
  if (filters.search) {
    rows = rows.filter(
      (row) =>
        row.student.name.toLowerCase().includes(filters.search) ||
        row.student.email.toLowerCase().includes(filters.search)
    );
  }
  rows = sortRows(rows, filters.sort, filters.order);

  return { quiz, filters, summary, rows, questions: analyseQuestions(quiz, submitted) };
};

// CSV cell: quoted, with quotes doubled; cells starting with = + - @ are prefixed with '
// so spreadsheet programs do not run them as formulas
const csvCell = (value) => {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

const handleError = (res, error, message) => {
  console.error(`${message}:`, error.message);
  return res.status(500).json({ success: false, message: `${message}. Please try again.` });
};

// ========================================
// GET /api/quizzes/:id/analytics
// Query (all optional): from, to, search, sort (submittedAt|score|percentage|student), order (asc|desc)
// Quiz owner only
// ========================================

export const getQuizAnalytics = async (req, res) => {
  try {
    const analytics = await buildAnalytics(req, res);
    if (!analytics) return;

    const { quiz, filters, summary, rows, questions } = analytics;

    return res.status(200).json({
      success: true,
      quiz: {
        id: quiz._id,
        title: quiz.title,
        status: quiz.status,
        questionCount: quiz.questions.length,
        totalPoints: quiz.totalPoints,
      },
      filters,
      summary,
      results: rows,
      questions,
    });
  } catch (error) {
    return handleError(res, error, "Failed to load analytics");
  }
};

// ========================================
// GET /api/quizzes/:id/analytics/export
// Same filters as above; downloads the results list as CSV
// ========================================

export const exportQuizResultsCsv = async (req, res) => {
  try {
    const analytics = await buildAnalytics(req, res);
    if (!analytics) return;

    const header = ["Student", "Email", "Attempt", "Score", "Max score", "Percentage", "Correct answers", "Submitted at"];
    const lines = [
      header.map(csvCell).join(","),
      ...analytics.rows.map((row) =>
        [
          row.student.name,
          row.student.email,
          row.attemptNumber,
          row.score,
          row.maxScore,
          row.percentage,
          row.correctCount,
          row.submittedAt.toISOString(),
        ]
          .map(csvCell)
          .join(",")
      ),
    ];

    const fileName =
      (analytics.quiz.title.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "") || "quiz") + "-results.csv";

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    // Lets the browser read the file name (the site and the API are on different addresses)
    res.setHeader("Access-Control-Expose-Headers", "Content-Disposition");

    // The BOM makes Excel read Arabic names correctly
    return res.status(200).send("﻿" + lines.join("\r\n"));
  } catch (error) {
    return handleError(res, error, "Failed to export results");
  }
};
