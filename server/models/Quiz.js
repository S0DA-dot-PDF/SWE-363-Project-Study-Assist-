import mongoose from "mongoose";

// One multiple-choice question inside a quiz.
// Field names match the AI output format, so AI questions can be saved as they are.
const questionSchema = new mongoose.Schema(
  {
    question: {
      type: String,
      required: [true, "Question text is required."],
      trim: true,
      maxlength: [500, "Question text cannot exceed 500 characters."],
    },

    options: {
      type: [{ type: String, trim: true, maxlength: 200 }],
      validate: [
        {
          validator: (options) => options.length === 2 || options.length === 4,
          message: "A question needs either 2 or 4 options.",
        },
        {
          validator: (options) => options.every((option) => option.length > 0),
          message: "Options cannot be empty.",
        },
        {
          validator: (options) =>
            new Set(options.map((option) => option.toLowerCase())).size === options.length,
          message: "Options must be different from each other.",
        },
      ],
    },

    // Index of the one correct option (exactly one correct answer)
    correctAnswer: {
      type: Number,
      required: [true, "Choose the correct answer."],
      min: 0,
      validate: {
        validator: function (value) {
          return Number.isInteger(value) && value < this.options.length;
        },
        message: "The correct answer must be one of the options.",
      },
    },

    explanation: { type: String, trim: true, default: "", maxlength: 1000 },

    timeLimitSeconds: { type: Number, min: 5, max: 300, default: 30 },
    points: { type: Number, min: 1, max: 100, default: 1 },

    // Where the question came from, plus the AI details when it was generated
    source: { type: String, enum: ["manual", "ai"], default: "manual" },
    knowledgeType: {
      type: String,
      enum: ["factual", "conceptual", "procedural", "metacognitive", null],
      default: null,
    },
    bloomLevel: {
      type: String,
      enum: ["remember", "understand", "apply", "analyze", null],
      default: null,
    },
    sourceQuote: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

const quizSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Quiz title is required."],
      trim: true,
      maxlength: [100, "Quiz title cannot exceed 100 characters."],
    },

    description: { type: String, trim: true, default: "", maxlength: 1000 },

    libraryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Library",
      required: true,
    },

    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // draft: being edited, students cannot see it
    // published: students in the library can play it
    // archived: hidden and cannot be played, but its results are kept
    //           (used instead of deleting a quiz that already has attempts)
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
    },

    publishedAt: { type: Date, default: null },
    archivedAt: { type: Date, default: null },

    // Question order = array order (reordering rearranges this array)
    questions: { type: [questionSchema], default: [] },

    // Availability: when students can take the quiz (empty = no limit)
    availableFrom: { type: Date, default: null },
    availableUntil: {
      type: Date,
      default: null,
      validate: {
        validator: function (value) {
          return !value || !this.availableFrom || value > this.availableFrom;
        },
        message: "The end date must be after the start date.",
      },
    },

    // How many times each student can play this quiz. null = unlimited.
    // Student-owned quizzes are always unlimited (enforced in the routes);
    // educators can set a limit on their quizzes.
    maxAttempts: { type: Number, min: 1, default: null },

    showAnswersAfterSubmit: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Total quiz time and points, calculated from the questions
quizSchema.virtual("totalTimeSeconds").get(function () {
  return this.questions.reduce((sum, q) => sum + q.timeLimitSeconds, 0);
});

quizSchema.virtual("totalPoints").get(function () {
  return this.questions.reduce((sum, q) => sum + q.points, 0);
});

// Faster lookups: a library's quizzes, and an owner's quizzes
quizSchema.index({ libraryId: 1, status: 1 });
quizSchema.index({ ownerId: 1 });

const Quiz = mongoose.model("Quiz", quizSchema);

export default Quiz;
