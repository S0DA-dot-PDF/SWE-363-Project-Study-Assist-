import express from "express";

import {
  createLibrary,
  getLibraries,
  getLibraryById,
  updateLibrary,
} from "../controllers/libraryController.js";

import {
  protect,
  authorizeRoles,
} from "../middleware/authMiddleware.js";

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
export default router;
