// server/aiLogic/models/ChatSession.js
// Saved tutor chats. services/ai/tutor.js returns a `session` object in this shape;
// the controller saves it here between messages.

const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['student', 'tutor'], required: true },
    mode: { type: String }, // explain, simpler, example, why-wrong, quiz-me, question
    text: { type: String, required: true },
    data: { type: mongoose.Schema.Types.Mixed }, // structured reply (explanation, practice question...)
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const chatSessionSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['explain'], default: 'explain' },
    quiz: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz' }, // optional link to the quiz
    context: {
      question: { type: String, required: true },
      options: { type: [String], required: true },
      correctAnswer: { type: Number, required: true },
      studentAnswer: { type: Number, required: true },
      sourceQuote: { type: String, default: '' },
      explanation: { type: String, default: '' },
    },
    messages: { type: [messageSchema], default: [] },
    followUpCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ChatSession', chatSessionSchema);
