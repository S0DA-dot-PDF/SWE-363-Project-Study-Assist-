import express from "express";

import {
  registerUser,
  verifyEmail,
  resendVerificationEmail,
  loginUser,
  getCurrentUser,
} from "../controllers/authController.js";

import {
  protect,
  authorizeRoles,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Register a new user
router.post("/register", registerUser);

// Verify user's email
router.get("/verify-email", verifyEmail);

// Resend verification email
router.post("/resend-verification", resendVerificationEmail);

// Login user
router.post("/login", loginUser);

//Get current authenticated user
router.get("/me", protect, getCurrentUser);

export default router;