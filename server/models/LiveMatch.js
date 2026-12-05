import mongoose from "mongoose";

const playerSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
  },
  { _id: false }
);

const liveMatchSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      match: /^\d{6}$/,
    },
    title: { type: String, required: true, trim: true },
    hostId: { type: String, required: true },
    hostName: { type: String, trim: true, default: "" },
    quizId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quiz",
      default: null,
    },
    status: {
      type: String,
      enum: ["waiting", "in-progress", "finished", "cancelled"],
      default: "waiting",
    },
    questionIndex: { type: Number, default: 0 },
    questionEndsAt: { type: Date, default: null },
    players: { type: [playerSchema], default: [] },
    answers: [{
      _id: false,
      playerId: String,
      questionId: String,
      optionIndex: Number,
      points: Number,
    }],
  },
  { timestamps: true }
);

export default mongoose.model("LiveMatch", liveMatchSchema);