// SHR-02

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../../../config/api.js";

function Profile() {
  const navigate = useNavigate();

  const [currentUser, setCurrentUser] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Stores the user's score history (currently empty).
  const results = [];

  // Retrieve the current user's profile from the back-end
  useEffect(() => {
    const getProfile = async () => {
      const accessToken = localStorage.getItem("accessToken");

      if (!accessToken) {
        navigate("/login");
        return;
      }

      try {
        const response = await fetch(
          `${API_BASE_URL}/users/profile`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          setError(
            data.message || "Unable to retrieve your profile."
          );

          if (response.status === 401) {
            localStorage.removeItem("accessToken");
            localStorage.removeItem("refreshToken");
            localStorage.removeItem("currentUser");
            navigate("/login");
          }

          return;
        }

        setCurrentUser(data.user);

        // Keep currentUser available to existing pages
        localStorage.setItem(
          "currentUser",
          JSON.stringify(data.user)
        );
      } catch (error) {
        console.error("Profile error:", error);

        setError(
          "Unable to connect to the server. Please try again."
        );
      } finally {
        setIsLoading(false);
      }
    };

    getProfile();
  }, [navigate]);

  // Log out the user and revoke the refresh token
  const handleLogout = async () => {
    const accessToken = localStorage.getItem("accessToken");

    try {
      setIsLoggingOut(true);

      if (accessToken) {
        await fetch(
          `${API_BASE_URL}/auth/logout`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          }
        );
      }
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      localStorage.removeItem("accessToken");
      localStorage.removeItem("refreshToken");
      localStorage.removeItem("currentUser");

      navigate("/login");
    }
  };

  if (isLoading) {
    return (
      <main className="profile-page">
        <section className="profile-card">
          <p>Loading profile...</p>
        </section>
      </main>
    );
  }

  if (!currentUser) {
    return (
      <main className="profile-page">
        <section className="profile-card">
          <p className="error-message">
            {error || "Unable to load your profile."}
          </p>

          <Link to="/login">Back to Log In</Link>
        </section>
      </main>
    );
  }

  // Select the correct dashboard according to the user's role
  const dashboardPath =
    currentUser.role === "admin"
      ? "/admin-dashboard"
      : "/dashboard";

  /*
    Points are not stored in the User model yet.
    Keep the existing display at 0 until the quiz/live results
    system provides the real total.
  */
  const totalPoints = 0;

  return (
    <main className="profile-page">
      <section className="profile-card">
        <h1>My Profile</h1>

        <div className="profile-avatar">
          {currentUser.fullName.charAt(0).toUpperCase()}
        </div>

        <div className="profile-information">
          <p>
            <strong>Name:</strong> {currentUser.fullName}
          </p>

          <p>
            <strong>Email:</strong> {currentUser.email}
          </p>

          <p>
            <strong>Role:</strong> {currentUser.role}
          </p>

          <p>
            <strong>Email Status:</strong>{" "}
            {currentUser.isEmailVerified
              ? "Verified"
              : "Not Verified"}
          </p>
        </div>

        {currentUser.role === "student" && (
          <div className="profile-points">
            <h2>Total Points</h2>
            <p>{totalPoints}</p>
          </div>
        )}

        {currentUser.role === "educator" && (
          <div className="profile-points">
            <h2>Account Type</h2>
            <p>Educator Account</p>
          </div>
        )}

        {currentUser.role === "admin" && (
          <div className="profile-points">
            <h2>Account Type</h2>
            <p>Administrator Account</p>
          </div>
        )}

        {currentUser.role === "student" && (
          <section className="score-history">
            <h2>Score History</h2>

            {results.length === 0 ? (
              <p>No results have been recorded yet.</p>
            ) : (
              <ul>
                {results.map((result) => (
                  <li key={result.id}>{result.score}</li>
                ))}
              </ul>
            )}
          </section>
        )}

        {error && (
          <p className="error-message">{error}</p>
        )}

        <div className="profile-actions">
          <Link
            to={dashboardPath}
            className="secondary-button"
          >
            Back to Dashboard
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? "Logging Out..." : "Log Out"}
          </button>
        </div>
      </section>
    </main>
  );
}

export default Profile;