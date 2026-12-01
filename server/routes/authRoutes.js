import express from "express";

import {
  registerUser,
  verifyEmail,
  resendVerificationEmail,
  loginUser,
  getCurrentUser,
  refreshAccessToken,
  logoutUser,
  forgotPassword,
  resetPassword,
} from "../controllers/authController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Register a new user
router.post("/register", registerUser);

// Verify user's email
router.get("/verify-email", verifyEmail);

// Resend verification email
router.post("/resend-verification", resendVerificationEmail);

// Login user
router.post("/login", loginUser);

// Get current authenticated user
router.get("/me", protect, getCurrentUser);

// Generate a new access token
router.post("/refresh", refreshAccessToken);

// Logout current user
router.post("/logout", protect, logoutUser);

// Request a password reset
router.post("/forgot-password", forgotPassword);

// Reset password using the reset token
router.post("/reset-password", resetPassword);

export default router;