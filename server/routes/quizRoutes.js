import express from "express";

import {
  getMyQuizzes,
  createQuiz,
  getQuizForEdit,
  updateQuizSettings,
  saveQuestions,
  addAiQuestions,
  deleteQuiz,
  publishQuiz,
  unpublishQuiz,
  // Single-question routes, not used by the pages yet (see below)
  // addQuestion,
  // reorderQuestions,
  // updateQuestion,
  // deleteQuestion,
} from "../controllers/quizController.js";

import { getQuizAnalytics, exportQuizResultsCsv } from "../controllers/quizAnalyticsController.js";

import { protect, authorizeRoles } from "../middleware/authMiddleware.js";

const router = express.Router();

// Every quiz route needs a logged-in student or educator
router.use(protect, authorizeRoles("student", "educator"));

// Quizzes from the user's libraries (optionally ?libraryId=...)
router.get("/", getMyQuizzes);

// Create a draft quiz
router.post("/", createQuiz);

// Full quiz with correct answers, for the owner's editor
router.get("/:id/edit", getQuizForEdit);

// Update title, description and settings
router.patch("/:id", updateQuizSettings);

// Delete the quiz (archives it instead if it has results)
router.delete("/:id", deleteQuiz);

// Save draft: replace all questions with the editor's current list
// (covers adding, editing, deleting and reordering in one request)
router.put("/:id/questions", saveQuestions);

// Add the AI-generated questions the user kept
router.post("/:id/questions/ai", addAiQuestions);

// Publish (only when the quiz passes every check) and unpublish (back to draft)
router.post("/:id/publish", publishQuiz);
router.post("/:id/unpublish", unpublishQuiz);

// Analytics and CSV export of the results (quiz owner only)
router.get("/:id/analytics", getQuizAnalytics);
router.get("/:id/analytics/export", exportQuizResultsCsv);

// ----------------------------------------------------------------------
// Single-question routes: kept for later, in case a page needs to save
// one change at a time. The controller functions already exist and are tested;
// uncomment the matching import above together with the route.
// ----------------------------------------------------------------------
// router.post("/:id/questions", addQuestion);
// router.put("/:id/questions/order", reorderQuestions);
// router.patch("/:id/questions/:questionId", updateQuestion);
// router.delete("/:id/questions/:questionId", deleteQuestion);

export default router;
