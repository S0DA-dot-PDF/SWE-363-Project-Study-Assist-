import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import SupportTicket from "../models/SupportTicket.js";
import validateSupportTicket from "../utils/validateSupportTicket.js";

const router = express.Router();

router.post("/", protect, async (req, res) => {
  const error = validateSupportTicket(req.body);

  if (error) {
    return res.status(400).json({ success: false, message: error });
  }

  const { category, subject, description } = req.body;

  try {
    const ticket = await SupportTicket.create({
      category,
      subject,
      description,
      submittedBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: "Support ticket submitted.",
      ticketId: ticket._id,
    });
  } catch (error) {
    console.error("Could not save support ticket:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to submit the ticket. Please try again.",
    });
  }
});

export default router;