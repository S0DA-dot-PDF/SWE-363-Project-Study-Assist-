import express from "express";

import {
  registerUser,
  verifyEmail,
  resendVerificationEmail,
} from "../controllers/authController.js";

const router = express.Router();

// Register a new user
router.post("/register", registerUser);

// Verify user's email
router.get("/verify-email", verifyEmail);

// Resend verification email
router.post("/resend-verification", resendVerificationEmail);

export default router;