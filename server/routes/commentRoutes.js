import express from "express";

import {
  getEligibleQuizzes,
  getComments,
  createComment,
  replyToComment,
  resolveComment,
} from "../controllers/commentController.js";

import {
  protect,
  authorizeRoles,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// All comment routes require authentication.
// Only students and educators can access this feature.
router.use(protect, authorizeRoles("student", "educator"));

// Retrieve eligible quizzes and questions for the student
router.get(
  "/eligible-quizzes",
  authorizeRoles("student"),
  getEligibleQuizzes
);

// Retrieve comments belonging to the current user
router.get("/", getComments);

// Post a new student comment
router.post(
  "/",
  authorizeRoles("student"),
  createComment
);

// Submit an educator reply
router.post(
  "/:id/reply",
  authorizeRoles("educator"),
  replyToComment
);

// Mark a comment as resolved
router.patch(
  "/:id/resolve",
  authorizeRoles("educator"),
  resolveComment
);

export default router;