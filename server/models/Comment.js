import mongoose from "mongoose";

// One educator reply per comment
const replySchema = new mongoose.Schema(
  {
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    text: {
      type: String,
      required: [true, "Reply text is required."],
      trim: true,
      maxlength: [1000, "Reply cannot exceed 1000 characters."],
    },

    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const commentSchema = new mongoose.Schema(
  {
    quizId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quiz",
      required: true,
    },

    // Null represents a general question about the quiz
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    attemptId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "QuizAttempt",
      required: true,
    },

    libraryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Library",
      required: true,
    },

    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    educatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Preserve the quiz title at the time of commenting
    quizTitle: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    // Preserve the question text from the submitted attempt
    questionText: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },

    text: {
      type: String,
      required: [true, "Comment text is required."],
      trim: true,
      maxlength: [1000, "Comment cannot exceed 1000 characters."],
    },

    reply: {
      type: replySchema,
      default: null,
    },

    isResolved: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Efficient retrieval of student and educator comments
commentSchema.index({ authorId: 1, createdAt: -1 });
commentSchema.index({ educatorId: 1, createdAt: -1 });

// Support future quiz and library cleanup
commentSchema.index({ quizId: 1 });
commentSchema.index({ libraryId: 1 });

const Comment = mongoose.model("Comment", commentSchema);

export default Comment;