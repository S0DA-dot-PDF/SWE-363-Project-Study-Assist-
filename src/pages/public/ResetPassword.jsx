//PUB-05
//Importing Tools
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../../config/api.js";

function ResetPassword() {
  const navigate = useNavigate();
  const location = useLocation();

  // Get the reset token from the email link
  const params = new URLSearchParams(location.search);
  const token = params.get("token");

  // Store the email and new password information
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Store form messages and loading states
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Send the password reset link
  const handleSendLink = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!validEmail.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    try {
      setIsSubmitting(true);

      const response = await fetch(
        `${API_BASE_URL}/auth/forgot-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: email.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(
          data.message ||
            "Unable to process the password reset request."
        );
        return;
      }

      setSuccess(
        "If an account exists for this email, a password reset link has been sent."
      );
    } catch (error) {
      console.error("Forgot password error:", error);

      setError(
        "Unable to connect to the server. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Validate and save the new password
  const handleSavePassword = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const validPassword = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

    if (!validPassword.test(password)) {
      setError(
        "Password must be at least 8 characters and contain a letter and a number."
      );
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!token) {
      setError(
        "The password reset link is missing or invalid."
      );
      return;
    }

    try {
      setIsSubmitting(true);

      const response = await fetch(
        `${API_BASE_URL}/auth/reset-password?token=${encodeURIComponent(
          token
        )}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            password,
            confirmPassword,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(
          data.message ||
            "Unable to reset your password."
        );
        return;
      }

      setSuccess(
        "Your password has been changed successfully."
      );

      setTimeout(() => {
        navigate("/login");
      }, 1500);
    } catch (error) {
      console.error("Reset password error:", error);

      setError(
        "Unable to connect to the server. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="reset-page">
      <section className="reset-card">
        {!token && (
          <>
            <h1>Reset Password</h1>

            <p>
              Enter your email address and we will send you a
              password reset link.
            </p>

            <form onSubmit={handleSendLink}>
              <label htmlFor="reset-email">Email</label>

              <input
                id="reset-email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
              />

              {error && (
                <p className="error-message">{error}</p>
              )}

              {success && (
                <p className="success-message">{success}</p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? "Sending..."
                  : "Send Reset Link"}
              </button>
            </form>
          </>
        )}

        {token && (
          <>
            <h1>Create New Password</h1>

            <p>Enter and confirm your new password.</p>

            <form onSubmit={handleSavePassword}>
              <label htmlFor="new-password">
                New Password
              </label>

              <input
                id="new-password"
                type="password"
                placeholder="Enter your new password"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
              />

              <label htmlFor="confirm-new-password">
                Confirm New Password
              </label>

              <input
                id="confirm-new-password"
                type="password"
                placeholder="Confirm your new password"
                value={confirmPassword}
                onChange={(event) =>
                  setConfirmPassword(event.target.value)
                }
              />

              {error && (
                <p className="error-message">{error}</p>
              )}

              {success && (
                <p className="success-message">{success}</p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? "Saving..."
                  : "Save New Password"}
              </button>
            </form>
          </>
        )}

        <Link to="/login">Back to Log In</Link>
      </section>
    </main>
  );
}

export default ResetPassword;