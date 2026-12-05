import express from "express";

import {
  generateQuiz,
  generateFlashcards,
  startTutorChat,
  getTutorChat,
  continueTutorChat,
} from "../controllers/aiController.js";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import { uploadMaterials } from "../middleware/uploadMaterials.js";
import { aiRateLimit } from "../middleware/aiRateLimit.js";

const router = express.Router();

// Every AI route needs a logged-in student or educator
router.use(protect, authorizeRoles("student", "educator"));

// Files are checked first, so a rejected upload does not use up the daily AI limit
router.post("/quiz", uploadMaterials, aiRateLimit, generateQuiz);
router.post("/flashcards", uploadMaterials, aiRateLimit, generateFlashcards);

// Tutor chat about a wrongly answered question in a submitted attempt
// (each new explanation or reply is one AI request, so both count toward the daily limit)
router.post("/chat", aiRateLimit, startTutorChat);
router.get("/chat/:id", getTutorChat);
router.post("/chat/:id/messages", aiRateLimit, continueTutorChat);

export default router;
