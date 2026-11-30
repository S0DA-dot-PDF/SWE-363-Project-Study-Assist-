import express from "express";

import {
  registerUser,
  verifyEmail,
  resendVerificationEmail,
  loginUser,
} from "../controllers/authController.js";

const router = express.Router();

// Register a new user
router.post("/register", registerUser);

// Verify user's email
router.get("/verify-email", verifyEmail);

// Resend verification email
router.post("/resend-verification", resendVerificationEmail);

// Login user
router.post("/login", loginUser);

export default router;