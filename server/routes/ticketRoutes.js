import express from "express";
import SupportTicket from "../models/SupportTicket.js";
import validateSupportTicket from "../utils/validateSupportTicket.js";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import { createNotification } from "../services/notificationService.js";

const router = express.Router();
const developerTickets = () => SupportTicket.db.collection("developer_tickets");
const isTicketId = (id) => /^[a-f0-9]{24}$/i.test(id);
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

router.get("/", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const tickets = await SupportTicket.find()
      .select("category subject description status submittedBy createdAt")
      .populate("submittedBy", "fullName")
      .sort({ createdAt: -1 })
      .lean();

    const sent = await developerTickets()
      .find(
        { _id: { $in: tickets.map((ticket) => ticket._id) } },
        { projection: { _id: 1 } }
      )
      .toArray();

    const sentIds = new Set(sent.map((ticket) => String(ticket._id)));

    return res.json({
      success: true,
      tickets: tickets.map((ticket) => ({
        ...ticket,
        sentToDeveloper: sentIds.has(String(ticket._id)),
      })),
    });

  } catch (error) {
    console.error("Could not load support tickets:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to load support tickets.",
    });
  }
});

router.delete("/:id", protect, authorizeRoles("admin"), async (req, res) => {
  const { id } = req.params;
  if (!isTicketId(id)) {
    return res.status(400).json({ message: "Invalid ticket ID." });
  }

  try {
    const ticket = await SupportTicket.findByIdAndDelete(id);
    if (!ticket) {
      return res.status(404).json({ message: "Ticket not found." });
    }
    try {
          await createNotification({
            recipient: ticket.submittedBy,
            type: "ticket-removed",
            message: "Your support ticket was removed from the support queue.",
            eventKey: `ticket-removed:${ticket._id}`,
          });
        } catch (error) {
          console.error("Ticket deleted, but notification could not be saved:", error.message);
        }

    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ message: "Unable to delete the ticket." });
  }
});

router.post("/:id/send-to-developer", protect, authorizeRoles("admin"), async (req, res) => {
  const { id } = req.params;
  if (!isTicketId(id)) {
    return res.status(400).json({ message: "Invalid ticket ID." });
  }

  try {
    const ticket = await SupportTicket.findById(id).lean();
    if (!ticket) {
      return res.status(404).json({ message: "Ticket not found." });
    }

    await developerTickets().updateOne(
      { _id: ticket._id },
      {
        $setOnInsert: {
          category: ticket.category,
          subject: ticket.subject,
          description: ticket.description,
          submittedBy: ticket.submittedBy,
          createdAt: ticket.createdAt,
          sentAt: new Date(),
        },
      },
      { upsert: true }
    );
    await createNotification({
      recipient: ticket.submittedBy,
      type: "ticket-forwarded",
      message: "Your support ticket was forwarded for review.",
      eventKey: `ticket-forwarded:${ticket._id}`,
    });

    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ message: "Unable to send the ticket." });
  }
});

export default router;