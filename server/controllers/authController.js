import User from "../models/User.js";
import crypto from "crypto";
import { sendVerificationEmail } from "../services/emailService.js";
import generateToken from "../utils/generateToken.js";

// Register a new user
export const registerUser = async (req, res) => {
  try {
    const {
      fullName,
      email,
      password,
      confirmPassword,
      requestEducator,
    } = req.body;

    // Check required fields
    if (!fullName || !email || !password || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "All fields are required.",
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    // Validate password requirements
    const hasLetter = /[A-Za-z]/.test(password);
    const hasNumber = /\d/.test(password);

    if (password.length < 8 || !hasLetter || !hasNumber) {
      return res.status(400).json({
        success: false,
        message:
          "Password must be at least 8 characters and include a letter and a number.",
      });
    }

    // Check password confirmation
    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Passwords do not match.",
      });
    }

    // Check whether email already exists
    const existingUser = await User.findOne({
      email: email.toLowerCase(),
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "This email is already in use.",
      });
    }

    // Generate email verification token
    const verificationToken = crypto.randomBytes(32).toString("hex");

    // Store only the hashed version of the token
    const hashedVerificationToken = crypto
      .createHash("sha256")
      .update(verificationToken)
      .digest("hex");

    // Verification link expires after 24 hours
    const verificationExpires = new Date(
      Date.now() + 24 * 60 * 60 * 1000
    );

    // Create the user
    const user = await User.create({
      fullName,
      email,
      password,
      role: "student",
      educatorApprovalStatus: requestEducator
        ? "pending"
        : "not_requested",
      emailVerificationToken: hashedVerificationToken,
      emailVerificationExpires: verificationExpires,
    });

    // Create the verification link
    const verificationUrl =
      `${process.env.CLIENT_URL}/verify-email?token=${verificationToken}`;

    // Send verification email
    await sendVerificationEmail(user.email, verificationUrl);

    return res.status(201).json({
      success: true,
      message:
        "Your account has been created. Please check your email to verify your account.",
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        educatorApprovalStatus: user.educatorApprovalStatus,
        isEmailVerified: user.isEmailVerified,
      },
    });
  } catch (error) {
    console.error("Registration error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to create account. Please try again.",
    });
  }
};

// Verify user's email
export const verifyEmail = async (req, res) => {
  try {
    const { token } = req.query;

    // Check that a token was provided
    if (!token) {
      return res.status(400).json({
        success: false,
        message: "Verification token is required.",
      });
    }

    // Hash the token from the URL
    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    // Find a user with the matching token
    // and make sure the token has not expired
    const user = await User.findOne({
      emailVerificationToken: hashedToken,
      emailVerificationExpires: { $gt: new Date() },
    }).select("+emailVerificationToken +emailVerificationExpires");

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Verification link is invalid or has expired.",
      });
    }

    // Mark the email as verified
    user.isEmailVerified = true;

    // Remove the verification token after successful use
    user.emailVerificationToken = null;
    user.emailVerificationExpires = null;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Email verified successfully. You can now log in.",
    });
  } catch (error) {
    console.error("Email verification error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to verify email. Please try again.",
    });
  }
};

// Resend email verification link
export const resendVerificationEmail = async (req, res) => {
  try {
    const { email } = req.body;

    // Check that an email was provided
    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required.",
      });
    }

    // Find the user
    const user = await User.findOne({
      email: email.toLowerCase(),
    }).select("+emailVerificationToken +emailVerificationExpires");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // Do not resend if the email is already verified
    if (user.isEmailVerified) {
      return res.status(400).json({
        success: false,
        message: "Email is already verified.",
      });
    }

    // Generate a new verification token
    const verificationToken = crypto.randomBytes(32).toString("hex");

    const hashedVerificationToken = crypto
      .createHash("sha256")
      .update(verificationToken)
      .digest("hex");

    // Replace the old token with the new token
    user.emailVerificationToken = hashedVerificationToken;
    user.emailVerificationExpires = new Date(
      Date.now() + 24 * 60 * 60 * 1000
    );

    await user.save();

    // Create a new verification link
    const verificationUrl =
      `${process.env.CLIENT_URL}/verify-email?token=${verificationToken}`;

    // Send the new verification email
    await sendVerificationEmail(user.email, verificationUrl);

    return res.status(200).json({
      success: true,
      message: "A new verification email has been sent.",
    });
  } catch (error) {
    console.error("Resend verification error:", error.message);

    return res.status(500).json({
      success: false,
      message:
        "Unable to resend verification email. Please try again.",
    });
  }
};

// Login user
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check required fields
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    // Find the user and explicitly include the password
    const user = await User.findOne({
      email: email.toLowerCase(),
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // Check whether the temporary login lock has expired
    if (user.lockUntil && user.lockUntil <= new Date()) {
      user.failedLoginAttempts = 0;
      user.lockUntil = null;
      await user.save();
    }

    // Check whether the account is currently locked
    if (user.lockUntil && user.lockUntil > new Date()) {
      return res.status(429).json({
        success: false,
        message:
          "Too many failed login attempts. Please try again later.",
      });
    }

    // Check password
    const isPasswordCorrect = await user.comparePassword(password);

    if (!isPasswordCorrect) {
      user.failedLoginAttempts += 1;

      // Lock account for 10 minutes after 5 failed attempts
      if (user.failedLoginAttempts >= 5) {
        user.lockUntil = new Date(Date.now() + 10 * 60 * 1000);
      }

      await user.save();

      if (user.lockUntil) {
        return res.status(429).json({
          success: false,
          message:
            "Too many failed login attempts. Account locked for 10 minutes.",
        });
      }

      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // Reject users who have not verified their email
    if (!user.isEmailVerified) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email before logging in.",
      });
    }

    // Reject suspended users
    if (user.accountStatus === "suspended") {
      return res.status(403).json({
        success: false,
        message: "This account has been suspended.",
      });
    }

    // Successful login resets failed attempts
    user.failedLoginAttempts = 0;
    user.lockUntil = null;

    await user.save();
    const accessToken = generateToken(user._id);
    return res.status(200).json({
      success: true,
      message: "Login successful.",
      accessToken,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        educatorApprovalStatus: user.educatorApprovalStatus,
        isEmailVerified: user.isEmailVerified,
        accountStatus: user.accountStatus,
      },
    });
  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to log in. Please try again.",
    });
  }
};

export const getCurrentUser = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: {
      id: req.user._id,
      fullName: req.user.fullName,
      email: req.user.email,
      role: req.user.role,
      educatorApprovalStatus:
        req.user.educatorApprovalStatus,
      isEmailVerified: req.user.isEmailVerified,
      accountStatus: req.user.accountStatus,
    },
  });
};