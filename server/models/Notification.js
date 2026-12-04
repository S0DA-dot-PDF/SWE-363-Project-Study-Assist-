import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    eventKey: { type: String, required: true },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, eventKey: 1 }, { unique: true });

export default mongoose.model("Notification", notificationSchema);