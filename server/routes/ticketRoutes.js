import express from "express";
import validateSupportTicket from "../utils/validateSupportTicket.js";

const router = express.Router();

router.post("/", (req, res) => {
  const error = validateSupportTicket(req.body);

  if (error) {
    return res.status(400).json({ success: false, message: error });
  }

  return res.status(501).json({
    success: false,
    message: "Ticket submission is not implemented yet.",
  });
});

export default router;