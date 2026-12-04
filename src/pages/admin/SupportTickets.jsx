import { useState, useEffect } from "react";
import {useNavigate, Link} from "react-router-dom";
import { getSupportTickets, runSupportTicketAction} from "../data/index.js";

function SupportTickets() {
    const navigate = useNavigate();
  const [tickets, setTickets] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    getSupportTickets(controller.signal)
      .then((records) => {
        if (controller.signal.aborted) return;

        setTickets(records.map((ticket) => ({
          id: ticket._id,
          user: ticket.submittedBy?.fullName || "Unknown user",
          subject: ticket.subject,
          status: ticket.status,
          message: ticket.description,
          sentToDeveloper: ticket.sentToDeveloper,
        })));
      })
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, []);

async function handleTicketAction(ticket, action) {
  if (action === "delete" &&
      !window.confirm(`Permanently delete "${ticket.subject}"?`)) return;

  setLoadError("");

  try {
    await runSupportTicketAction(ticket.id, action);
    setTickets((previous) =>
      action === "delete"
        ? previous.filter((item) => item.id !== ticket.id)
        : previous.map((item) =>
            item.id === ticket.id ? { ...item, sentToDeveloper: true } : item
          )
    );
  } catch (error) {
    setLoadError(error.message);
  }
}

function escalateTicket(ticketId) {
  setTickets(
    tickets.map((ticket) =>
      ticket.id === ticketId
        ? { ...ticket, status: "Escalated" }
        : ticket
    )
  );
}

  return (
    <main className="container py-5">
    <div className="d-flex justify-content-between align-items-start mb-4">
          <div>
            <h1>Support Tickets</h1>
            <p>Review and manage issues submitted by users.</p>
          </div>

          <Link to="/admin-dashboard" className="btn btn-outline-primary">
            Back to Admin Dashboard
          </Link>
        </div>
      {isLoading && <p role="status">Loading tickets…</p>}
       {loadError && <p role="alert">{loadError}</p>}
       {!isLoading && !loadError && tickets.length === 0 && (
         <p className="alert alert-info">No tickets need to be processed.</p>
       )}
      {tickets.map((ticket) => (
        <div key={ticket.id} className="review-card">
        <h2 className="h5">{ticket.subject}</h2>
        <p>User: {ticket.user}</p>
        <p>Status: {ticket.status}</p>
         <p>Message: {ticket.message}</p>


          <button
            type="button"
            className="btn btn-primary"
            onClick={() => handleTicketAction(ticket, "send")}
            disabled={ticket.sentToDeveloper}
          >
            {ticket.sentToDeveloper ? "Sent to Developer" : "Send to Developer"}
          </button>

          <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleTicketAction(ticket, "delete")}>
            Delete Ticket
          </button>
        </div>
      ))}
    </main>
  );
}

export default SupportTickets;