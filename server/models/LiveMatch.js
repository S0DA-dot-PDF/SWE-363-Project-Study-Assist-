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
    status: {
      type: String,
      enum: ["waiting", "in-progress", "finished", "cancelled"],
      default: "waiting",
    },
    players: { type: [playerSchema], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model("LiveMatch", liveMatchSchema);