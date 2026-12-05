import mongoose from "mongoose";

// One message in a tutor chat
const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ["student", "tutor"], required: true },
    mode: { type: String }, // explain, simpler, example, why-wrong, quiz-me, question
    text: { type: String, required: true },
    data: { type: mongoose.Schema.Types.Mixed }, // structured reply (explanation, practice question...)
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

// A tutor chat about one question the student answered wrongly in a submitted attempt.
// The AI module (aiLogic/services/ai/tutor.js) builds the chat; this model saves it between messages.
const chatSessionSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    attemptId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "QuizAttempt",
      required: true,
    },

    quizId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quiz",
      required: true,
    },

    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },

    type: { type: String, enum: ["explain"], default: "explain" },

    // The question as the student saw it (copied from the attempt)
    context: {
      question: { type: String, required: true },
      options: { type: [String], required: true },
      correctAnswer: { type: Number, required: true },
      studentAnswer: { type: Number, required: true },
      sourceQuote: { type: String, default: "" },
      explanation: { type: String, default: "" },
    },

    messages: { type: [messageSchema], default: [] },

    // Student messages/buttons after the first explanation (capped in the AI config)
    followUpCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

chatSessionSchema.index({ ownerId: 1, attemptId: 1 });

const ChatSession = mongoose.model("ChatSession", chatSessionSchema);

export default ChatSession;
