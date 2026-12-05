
import express from "express";

import {
  getFlashcardSetsForUser,
  getFlashcardSetById,
  updateFlashcardSet,
  deleteFlashcardSet,
  addFlashcard,
  updateFlashcard,
  deleteFlashcard,
} from "../controllers/flashcardController.js";

import {
  protect,
  authorizeRoles,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Retrieve sets from all accessible libraries
router.get(
  "/",
  protect,
  authorizeRoles("student", "educator"),
  getFlashcardSetsForUser
);

// Retrieve a specific flashcard set
router.get(
  "/:id",
  protect,
  authorizeRoles("student", "educator"),
  getFlashcardSetById
);

// Update flashcard set metadata (owner only)
router.patch(
  "/:id",
  protect,
  authorizeRoles("student", "educator"),
  updateFlashcardSet
);

// Delete a flashcard set (owner only)
router.delete(
  "/:id",
  protect,
  authorizeRoles("student", "educator"),
  deleteFlashcardSet
);

// Add a card (owner only)
router.post(
  "/:id/cards",
  protect,
  authorizeRoles("student", "educator"),
  addFlashcard
);

// Update a card (owner only)
router.patch(
  "/:id/cards/:cardId",
  protect,
  authorizeRoles("student", "educator"),
  updateFlashcard
);

// Delete a card (owner only)
router.delete(
  "/:id/cards/:cardId",
  protect,
  authorizeRoles("student", "educator"),
  deleteFlashcard
);

export default router;
