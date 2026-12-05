import express from "express";

import {
  createLibrary,
  getLibraries,
  getLibraryById,
  updateLibrary,
  joinLibrary,
  regenerateLibraryJoinCode,
  getLibraryMembers,
  deleteLibrary,
} from "../controllers/libraryController.js";

import {
  protect,
  authorizeRoles,
} from "../middleware/authMiddleware.js";

import {
  createFlashcardSet,
  getFlashcardSets,
} from "../controllers/flashcardController.js";

import {
  uploadMaterial,
  getMaterials,
  requireLibraryOwner,
} from "../controllers/materialController.js";

import {
  uploadMaterialMiddleware,
  validateMaterialFile,
} from "../middleware/uploadMiddleware.js";

const router = express.Router();

// Create a new library
router.post(
  "/",
  protect,
  authorizeRoles("student", "educator"),
  createLibrary
);

// Get the current user's owned and joined libraries
router.get(
  "/",
  protect,
  authorizeRoles("student", "educator"),
  getLibraries
);

// Get a specific accessible library
router.get(
  "/:id",
  protect,
  authorizeRoles("student", "educator"),
  getLibraryById
);

// Update a library (owner only)
router.patch(
  "/:id",
  protect,
  authorizeRoles("student", "educator"),
  updateLibrary
);

// Delete a library (owner only)
router.delete(
  "/:id",
  protect,
  authorizeRoles("student", "educator"),
  deleteLibrary
);

// Join a library (students only)
router.post(
  "/join",
  protect,
  authorizeRoles("student"),
  joinLibrary
);

// Regenerate joining code (owner only)
router.post(
  "/:id/regenerate-code",
  protect,
  authorizeRoles("student", "educator"),
  regenerateLibraryJoinCode
);

// Get library members (owner only)
router.get(
  "/:id/members",
  protect,
  authorizeRoles("student", "educator"),
  getLibraryMembers
);

// Upload material to a library (owner only)
router.post(
  "/:id/materials",
  protect,
  authorizeRoles("student", "educator"),
  requireLibraryOwner,
  uploadMaterialMiddleware,
  validateMaterialFile,
  uploadMaterial
);

// Retrieve library materials (owner or member)
router.get(
  "/:id/materials",
  protect,
  authorizeRoles("student", "educator"),
  getMaterials
);

// Create a flashcard set in a library (owner only)
router.post(
  "/:id/flashcards",
  protect,
  authorizeRoles("student", "educator"),
  createFlashcardSet
);

// Retrieve library flashcard sets (owner or member)
router.get(
  "/:id/flashcards",
  protect,
  authorizeRoles("student", "educator"),
  getFlashcardSets
);

export default router;
