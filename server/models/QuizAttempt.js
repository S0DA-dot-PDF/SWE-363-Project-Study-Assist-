import mongoose from "mongoose";

// One answer in an attempt. The question text, options and correct answer are copied
// in when the attempt is submitted, so recorded results stay correct even if the quiz
// is edited, unpublished or deleted later.
const answerSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },

    // Index of the chosen option; null = not answered
    selected: { type: Number, min: 0, default: null },
    answeredAt: { type: Date, default: null },

    // Filled in on submit
    question: { type: String, default: "" },
    options: { type: [String], default: [] },
    correctAnswer: { type: Number, default: null },
    explanation: { type: String, default: "" },
    isCorrect: { type: Boolean, default: false },
    pointsEarned: { type: Number, default: 0 },
    pointsPossible: { type: Number, default: 0 },
  },
  { _id: false }
);

const quizAttemptSchema = new mongoose.Schema(
  {
    quizId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quiz",
      required: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Copied from the quiz to make analytics queries simpler
    libraryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Library",
      required: true,
    },

    attemptNumber: { type: Number, min: 1, required: true },

    status: {
      type: String,
      enum: ["in-progress", "submitted"],
      default: "in-progress",
    },

    answers: { type: [answerSchema], default: [] },

    startedAt: { type: Date, default: Date.now },
    lastSavedAt: { type: Date, default: Date.now }, // auto-save

    // Forward-only play: the question the student is on, and when its timer started
    currentQuestionIndex: { type: Number, min: 0, default: 0 },
    questionStartedAt: { type: Date, default: Date.now },
    submittedAt: { type: Date, default: null },

    // Filled in on submit (scored on the server, never trusted from the browser)
    score: { type: Number, default: 0 },
    maxScore: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    percentage: { type: Number, min: 0, max: 100, default: 0 },
  },
  { timestamps: true }
);

// A student's attempts on a quiz, and all submitted attempts for analytics
quizAttemptSchema.index({ quizId: 1, userId: 1 });
quizAttemptSchema.index({ quizId: 1, status: 1 });

// At most one unfinished attempt per student per quiz
quizAttemptSchema.index(
  { quizId: 1, userId: 1 },
  { unique: true, partialFilterExpression: { status: "in-progress" }, name: "one_open_attempt" }
);

const QuizAttempt = mongoose.model("QuizAttempt", quizAttemptSchema);

export default QuizAttempt;

