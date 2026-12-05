//PUB-04
//Importing Tools
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../../config/api.js";

function VerifyEmail() {
  const location = useLocation();
  const navigate = useNavigate();

  // Get the email from Sign Up or temporary session storage
  const email =
    location.state?.email ||
    sessionStorage.getItem("pendingVerificationEmail") ||
    "";

  const [message, setMessage] = useState(
    "A verification link has been sent to your email."
  );
  const [error, setError] = useState("");
  const [isVerified, setIsVerified] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);

  // Verify the email automatically when the page contains a token
  useEffect(() => {
    const verifyEmail = async () => {
      const params = new URLSearchParams(location.search);
      const token = params.get("token");

      // No token means the user came here after Sign Up
      if (!token) {
        return;
      }

      try {
        setIsVerifying(true);
        setError("");
        setMessage("");

        const response = await fetch(
          `${API_BASE_URL}/auth/verify-email?token=${encodeURIComponent(
            token
          )}`
        );

        const data = await response.json();

        if (!response.ok) {
          setError(
            data.message ||
              "Unable to verify your email. The link may be invalid or expired."
          );
          return;
        }

        setIsVerified(true);

        // Remove the temporary email after successful verification
        sessionStorage.removeItem("pendingVerificationEmail");

        setMessage(
          "Your email has been verified successfully. You can now log in."
        );
      } catch (error) {
        console.error("Email verification error:", error);

        setError(
          "Unable to connect to the server. Please try again."
        );
      } finally {
        setIsVerifying(false);
      }
    };

    verifyEmail();
  }, [location.search]);

  // Resend the verification link
  const handleResend = async () => {
    if (!email) {
      setError(
        "Email address is unavailable. Please return to Sign Up and try again."
      );
      return;
    }

    try {
      setIsResending(true);
      setError("");
      setMessage("");

      const response = await fetch(
        `${API_BASE_URL}/auth/resend-verification`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(
          data.message || "Unable to resend verification email."
        );
        return;
      }

      setMessage(
        `A new verification link has been sent to ${email}.`
      );
    } catch (error) {
      console.error("Resend verification error:", error);

      setError(
        "Unable to connect to the server. Please try again."
      );
    } finally {
      setIsResending(false);
    }
  };

  // Navigate to the login page
  const handleVerify = () => {
    navigate("/login");
  };

  return (
    <main className="verify-page">
      <section className="verify-card">
        <h1>Verify Your Email</h1>

        {isVerifying ? (
          <p>Verifying your email...</p>
        ) : (
          <>
            {!isVerified && (
              <p>
                Please check your email and click the verification
                link to activate your account.
              </p>
            )}

            {email && (
              <p className="email-text">{email}</p>
            )}

            {message && (
              <p className="success-message">{message}</p>
            )}

            {error && (
              <p className="error-message">{error}</p>
            )}

            {!isVerified && (
              <button
                type="button"
                onClick={handleResend}
                disabled={isResending}
              >
                {isResending ? "Sending..." : "Resend Link"}
              </button>
            )}

            {isVerified && (
              <button type="button" onClick={handleVerify}>
                Continue to Log In
              </button>
            )}

            <Link to="/login">Back to Log In</Link>
          </>
        )}
      </section>
    </main>
  );
}

export default VerifyEmail;