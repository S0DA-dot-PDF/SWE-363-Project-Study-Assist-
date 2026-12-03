import express from "express";

import {
  createLibrary,
  getLibraries,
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

export default router;
