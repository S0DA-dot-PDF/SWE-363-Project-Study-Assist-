import express from "express";

import { generateQuiz, generateFlashcards } from "../controllers/aiController.js";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import { uploadMaterials } from "../middleware/uploadMaterials.js";
import { aiRateLimit } from "../middleware/aiRateLimit.js";

const router = express.Router();

// Every AI route needs a logged-in student or educator
router.use(protect, authorizeRoles("student", "educator"));

// Files are checked first, so a rejected upload does not use up the daily AI limit
router.post("/quiz", uploadMaterials, aiRateLimit, generateQuiz);
router.post("/flashcards", uploadMaterials, aiRateLimit, generateFlashcards);

// Tutor chat routes are added in step 7

export default router;
