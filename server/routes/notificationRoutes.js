import express from "express";
import Notification from "../models/Notification.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", protect, async (req, res) => {
  try {
    const notifications = await Notification.find({ recipient: req.user._id })
      .select("message type createdAt")
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ notifications });
  } catch {
    return res.status(500).json({ message: "Unable to load notifications." });
  }
});

router.delete("/:id", protect, async (req, res) => {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) {
    return res.status(400).json({ message: "Invalid notification ID." });
  }

  try {
    const result = await Notification.deleteOne({
      _id: req.params.id,
      recipient: req.user._id,
    });

    if (!result.deletedCount) {
      return res.status(404).json({ message: "Notification not found." });
    }

    return res.json({ success: true });
  } catch {
    return res.status(500).json({ message: "Unable to delete notification." });
  }
});

export default router;