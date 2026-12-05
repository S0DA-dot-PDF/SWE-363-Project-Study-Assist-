import express from "express";

import {
  startAttempt,
  saveAnswers,
  submitAttempt,
  getAttempt,
  getMyAttempts,
  getMyScoreSummary,
} from "../controllers/quizAttemptController.js";

import { protect, authorizeRoles } from "../middleware/authMiddleware.js";

const router = express.Router();

// Every attempt route needs a logged-in student or educator
router.use(protect, authorizeRoles("student", "educator"));

// Start a quiz, or resume the unfinished attempt
router.post("/", startAttempt);

// The user's submitted attempts on one quiz (?quizId=...)
router.get("/", getMyAttempts);

// Dashboard: total points and recent scores (before /:id so "summary" is not read as an ID)
router.get("/summary", getMyScoreSummary);

// One attempt: continue playing, or view its results
router.get("/:id", getAttempt);

// Auto-save the answers changed since the last save
router.patch("/:id/answers", saveAnswers);

// Submit: scored on the server, returns the results
router.post("/:id/submit", submitAttempt);

export default router;

