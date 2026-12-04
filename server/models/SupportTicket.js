import mongoose from "mongoose";
import { allowedCategories } from "../utils/validateSupportTicket.js";

const supportTicketSchema = new mongoose.Schema(
  {
    category: {
         type: String,
         required: true,
         trim: true,
         enum: allowedCategories,
       },
    subject: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      default: "New",
    },
  },
  { timestamps: true }
);
const SupportTicket = mongoose.model("SupportTicket", supportTicketSchema);

export default SupportTicket;
