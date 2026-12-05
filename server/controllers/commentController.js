
import mongoose from "mongoose";
import Comment from "../models/Comment.js";
import Quiz from "../models/Quiz.js";
import QuizAttempt from "../models/QuizAttempt.js";
import Library from "../models/Library.js";
import User from "../models/User.js";
import { createNotification } from "../services/notificationService.js";

const MAX_TEXT_LENGTH = 1000;

// ========================================
// Helpers
// ========================================

const isValidId = (id) =>
  typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);

// Validate and trim comment or reply text
const validateText = (text, label) => {
  if (typeof text !== "string" || !text.trim()) {
    return { error: `${label} text is required.` };
  }

  const value = text.trim();

  if (value.length > MAX_TEXT_LENGTH) {
    return {
      error: `${label} cannot exceed ${MAX_TEXT_LENGTH} characters.`,
    };
  }

  return { value };
};

// Format comments for the existing frontend
const formatComment = (comment) => ({
  id: comment._id,
  quizId: comment.quizId,
  questionId: comment.questionId,
  attemptId: comment.attemptId,
  libraryId: comment.libraryId,

  author: comment.authorId?.fullName || "Deleted user",
  educator: comment.educatorId?.fullName || "Deleted user",

  quiz: comment.quizTitle,
  question: comment.questionText || "Free Question",

  text: comment.text,
  reply: comment.reply?.text || "",
  repliedAt: comment.reply?.createdAt || null,

  isResolved: comment.isResolved,
  createdAt: comment.createdAt,
  updatedAt: comment.updatedAt,
});

// Retrieve a comment with display names
const loadComment = (id) =>
  Comment.findById(id)
    .populate("authorId", "fullName")
    .populate("educatorId", "fullName");

// Handle unexpected errors consistently
const handleError = (res, error, message) => {
  if (error.name === "ValidationError") {
    const first = Object.values(error.errors)[0];

    return res.status(400).json({
      success: false,
      message: first.message,
    });
  }

  if (error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid value.",
    });
  }

  console.error(`${message}:`, error.message);

  return res.status(500).json({
    success: false,
    message: `${message}. Please try again.`,
  });
};

// Notification failure must not undo a saved comment or reply
const notifySafely = async (notification) => {
  try {
    await createNotification(notification);
  } catch (error) {
    console.error(
      "Comment notification failed:",
      error.message
    );
  }
};

// ========================================
// GET /api/comments/eligible-quizzes
// ========================================

export const getEligibleQuizzes = async (req, res) => {
  try {
    const userId = req.user._id;

    // Find libraries the student can currently access
    const libraries = await Library.find({
      $or: [
        { ownerId: userId },
        { memberIds: userId },
      ],
    }).select("_id");

    // Retrieve the student's submitted attempts, newest first
    const attempts = await QuizAttempt.find({
      userId,
      status: "submitted",
      libraryId: {
        $in: libraries.map((library) => library._id),
      },
    })
      .sort({ submittedAt: -1, _id: -1 })
      .select("quizId answers.questionId answers.question submittedAt");

    // Keep only the latest submitted attempt for each quiz
    const latestAttempts = new Map();

    for (const attempt of attempts) {
      const quizId = String(attempt.quizId);

      if (!latestAttempts.has(quizId)) {
        latestAttempts.set(quizId, attempt);
      }
    }

    // Retrieve the associated quizzes and their owners
    const quizzes = await Quiz.find({
      _id: { $in: [...latestAttempts.keys()] },
      libraryId: {
        $in: libraries.map((library) => library._id),
      },
    })
      .select("title ownerId libraryId")
      .populate("ownerId", "role");

    // Only educator-owned quizzes are eligible
    const eligibleQuizzes = quizzes
      .filter((quiz) => quiz.ownerId?.role === "educator")
      .map((quiz) => {
        const attempt = latestAttempts.get(String(quiz._id));

        return {
          id: quiz._id,
          title: quiz.title,
          libraryId: quiz.libraryId,
          attemptId: attempt._id,

          // Historical question text only, without answers
          questions: attempt.answers.map((answer) => ({
            id: answer.questionId,
            question: answer.question,
          })),
        };
      });

    return res.status(200).json({
      success: true,
      quizzes: eligibleQuizzes,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Unable to load eligible quizzes"
    );
  }
};

// ========================================
// GET /api/comments
// ========================================

export const getComments = async (req, res) => {
  try {
    const userId = req.user._id;

    // Students see their own comments.
    // Educators see comments assigned to them.
    const filter =
      req.user.role === "student"
        ? { authorId: userId }
        : { educatorId: userId };

    const comments = await Comment.find(filter)
      .populate("authorId", "fullName")
      .populate("educatorId", "fullName")
      .sort({ createdAt: -1, _id: -1 });

    return res.status(200).json({
      success: true,
      comments: comments.map(formatComment),
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Unable to load comments"
    );
  }
};

// ========================================
// POST /api/comments
// ========================================

export const createComment = async (req, res) => {
  try {
    const {
      quizId,
      attemptId,
      questionId = null,
      text,
    } = req.body || {};

    const userId = req.user._id;

    if (!isValidId(quizId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid quiz ID.",
      });
    }

    if (!isValidId(attemptId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid attempt ID.",
      });
    }

    if (questionId !== null && !isValidId(questionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid question ID.",
      });
    }

    const validation = validateText(text, "Comment");

    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const quiz = await Quiz.findById(quizId)
      .select("title ownerId libraryId");

    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz not found.",
      });
    }

    // Verify current library access
    const hasAccess = await Library.exists({
      _id: quiz.libraryId,
      $or: [
        { ownerId: userId },
        { memberIds: userId },
      ],
    });

    if (!hasAccess) {
      return res.status(404).json({
        success: false,
        message: "Quiz not found or inaccessible.",
      });
    }

    // Comments are only allowed on educator-owned quizzes
    const educator = await User.findOne({
      _id: quiz.ownerId,
      role: "educator",
    }).select("_id");

    if (!educator) {
      return res.status(403).json({
        success: false,
        message:
          "Comments are only available for educator-owned quizzes.",
      });
    }

    // Verify the student's latest submitted attempt
    const attempt = await QuizAttempt.findOne({
      quizId: quiz._id,
      libraryId: quiz.libraryId,
      userId,
      status: "submitted",
    }).sort({ submittedAt: -1, _id: -1 });

    if (!attempt) {
      return res.status(403).json({
        success: false,
        message:
          "You must complete this quiz before posting a comment.",
      });
    }

    // The dropdown must refer to the latest submitted attempt
    if (String(attempt._id) !== attemptId) {
      return res.status(409).json({
        success: false,
        message:
          "Your latest quiz attempt has changed. Refresh and try again.",
      });
    }

    let questionText = null;

    // Null questionId represents Free Question
    if (questionId !== null) {
      const answer = attempt.answers.find(
        (item) => String(item.questionId) === questionId
      );

      if (!answer) {
        return res.status(400).json({
          success: false,
          message:
            "This question does not belong to your submitted attempt.",
        });
      }

      questionText = answer.question;
    }

    // All ownership fields and snapshots come from the database
    const comment = await Comment.create({
      quizId: quiz._id,
      questionId,
      attemptId: attempt._id,
      libraryId: quiz.libraryId,
      authorId: userId,
      educatorId: educator._id,
      quizTitle: quiz.title,
      questionText,
      text: validation.value,
    });

    await notifySafely({
      recipient: educator._id,
      type: "comment-posted",
      message:
        `${req.user.fullName} posted a comment on "${quiz.title}".`,
      eventKey: `comment-posted:${comment._id}`,
    });

    const saved = await loadComment(comment._id);

    return res.status(201).json({
      success: true,
      message: "Comment posted successfully.",
      comment: formatComment(saved),
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Unable to post the comment"
    );
  }
};

// ========================================
// POST /api/comments/:id/reply
// ========================================

export const replyToComment = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid comment ID.",
      });
    }

    const validation = validateText(
      req.body?.text,
      "Reply"
    );

    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    // Only the responsible educator can reply.
    // The reply:null condition prevents duplicate replies.
    const comment = await Comment.findOneAndUpdate(
      {
        _id: id,
        educatorId: req.user._id,
        reply: null,
      },
      {
        $set: {
          reply: {
            authorId: req.user._id,
            text: validation.value,
            createdAt: new Date(),
          },
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!comment) {
      const existing = await Comment.exists({
        _id: id,
        educatorId: req.user._id,
      });

      if (!existing) {
        return res.status(404).json({
          success: false,
          message: "Comment not found.",
        });
      }

      return res.status(409).json({
        success: false,
        message: "This comment already has a reply.",
      });
    }

    await notifySafely({
      recipient: comment.authorId,
      type: "comment-replied",
      message:
        `${req.user.fullName} replied to your comment on "${comment.quizTitle}".`,
      eventKey: `comment-replied:${comment._id}`,
    });

    const saved = await loadComment(comment._id);

    return res.status(200).json({
      success: true,
      message: "Reply submitted successfully.",
      comment: formatComment(saved),
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Unable to submit the reply"
    );
  }
};

// ========================================
// PATCH /api/comments/:id/resolve
// ========================================

export const resolveComment = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid comment ID.",
      });
    }

    const comment = await Comment.findOneAndUpdate(
      {
        _id: id,
        educatorId: req.user._id,
      },
      {
        $set: { isResolved: true },
      },
      {
        new: true,
        runValidators: true,
      }
    )
      .populate("authorId", "fullName")
      .populate("educatorId", "fullName");

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: "Comment not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Comment marked as resolved.",
      comment: formatComment(comment),
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Unable to resolve the comment"
    );
  }
};
