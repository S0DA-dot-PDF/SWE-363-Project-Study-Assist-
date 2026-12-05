//PUB-02
//Importing Tools
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../../config/api.js";

//Creating the component
function Login() {
  const navigate = useNavigate();

  // Storing user data
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Handling form submission
  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");

    // Checking for empty fields
    if (email.trim() === "" || password.trim() === "") {
      setError("Please enter your email and password.");
      return;
    }

    // Email verification
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!validEmail.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    try {
      setIsSubmitting(true);

      // Send login credentials to the back-end
      const response = await fetch(
        `${API_BASE_URL}/auth/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: email.trim(),
            password,
          }),
        }
      );

      const data = await response.json();

      // Display the error returned by the back-end
      if (!response.ok) {
        setError(data.message || "Unable to log in.");
        return;
      }

      // Store authentication tokens
      localStorage.setItem(
        "accessToken",
        data.accessToken
      );

      localStorage.setItem(
        "refreshToken",
        data.refreshToken
      );

      // Store the authenticated user
      localStorage.setItem(
        "currentUser",
        JSON.stringify(data.user)
      );

      // Redirect the user based on their role
      if (
        data.user.role === "student" ||
        data.user.role === "educator"
      ) {
        navigate("/dashboard");
      } else if (data.user.role === "admin") {
        navigate("/admin-dashboard");
      }
    } catch (error) {
      console.error("Login error:", error);

      setError(
        "Unable to connect to the server. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>Welcome Back</h1>
        <p>Log in to continue to Study Assist</p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="email">Email</label>

          <input
            id="email"
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />

          <label htmlFor="password">Password</label>

          <input
            id="password"
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          {error && (
            <p className="error-message">{error}</p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Logging In..." : "Log In"}
          </button>
        </form>

        <Link to="/reset-password">
          Forgot password?
        </Link>

        <p>
          Do not have an account?{" "}
          <Link to="/signup">Sign Up</Link>
        </p>
      </div>
    </div>
  );
}

export default Login;