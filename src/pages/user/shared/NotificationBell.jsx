import { useState } from "react";
import { Bell, X } from "lucide-react";

async function notificationRequest(path = "", method = "GET") {
  const token = localStorage.getItem("accessToken");
  if (!token) throw new Error("Please sign in again.");

  const origin = import.meta.env.VITE_API_ORIGIN || "http://localhost:5001";
  const response = await fetch(`${origin}/api/notifications${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Notification request failed.");
  return data;
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function togglePanel() {
    if (open) {
      setOpen(false);
      return;
    }

    setOpen(true);
    setLoading(true);
    setError("");

    try {
      const data = await notificationRequest();
      setNotifications(data.notifications);
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function removeNotification(id) {
    setError("");

    try {
      await notificationRequest(`/${encodeURIComponent(id)}`, "DELETE");
      setNotifications((previous) => previous.filter((item) => item._id !== id));
    } catch (error) {
      setError(error.message);
    }
  }

  return (
    <div className="notification-bell">
      <button
        type="button"
        className="btn btn-outline-secondary"
        aria-label="Notifications"
        aria-expanded={open}
        onClick={togglePanel}
      >
        <Bell size={16} aria-hidden="true" />
      </button>

      {open && (
        <section className="notification-panel" aria-label="Your notifications">
          <h2 className="h6">Notifications</h2>
          {loading && <p role="status">Loading notifications…</p>}
          {error && <p role="alert">{error}</p>}
          {!loading && !error && notifications.length === 0 && (
            <p>No notifications yet.</p>
          )}
          {!loading && notifications.map((item) => (
            <div className="notification-row" key={item._id}>
              <span>{item.message}</span>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                aria-label={`Delete notification: ${item.message}`}
                onClick={() => removeNotification(item._id)}
              >
                <X size={16} />
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}