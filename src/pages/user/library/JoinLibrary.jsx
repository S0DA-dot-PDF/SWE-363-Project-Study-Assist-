import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { joinLibrary } from "../../data";

// Placeholder routes: keep in sync with MyLibraries.jsx.
const ROUTES = {
  myLibraries: "/libraries",
  details: (id) => `/libraries/${id}`, // LIB-04
};

export default function JoinLibrary() {
  const currentUser = JSON.parse(localStorage.getItem("currentUser"));
  
  const isEducator = currentUser?.role === "educator";
  const [searchParams] = useSearchParams();
  const [code, setCode] = useState(searchParams.get("code") ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // null | { type: "member" | "joined", library }
  const [result, setResult] = useState(null);

  const handleChange = (e) => {
    setCode(e.target.value);
    setError("");
    setResult(null); // typing a new code resets the page
  };

  const handleSubmit = async (e) => {
  e.preventDefault();

  setError("");
  setResult(null);

  if (currentUser?.role !== "student") {
    setError("Only students can join libraries.");
    return;
  }

  const cleanCode = code.trim().toUpperCase();

  // Validate required joining code
  if (!cleanCode) {
    setError("Please enter a joining code.");
    return;
  }

  // Validate the approved joining code format
  if (!/^[A-Z0-9]{8}$/.test(cleanCode)) {
    setError(
      "Enter a valid 8-character joining code."
    );
    return;
  }

  setBusy(true);

  try {
    const data = await joinLibrary(cleanCode);

    setResult({
      type: data.alreadyMember ? "member" : "joined",
      library: data.library,
    });

  } catch (error) {
    setError(
      error.message || "Something went wrong. Please try again."
    );
  } finally {
    setBusy(false);
  }
};

  if (isEducator) {
    return <Navigate to="/libraries" replace />;
    }

  return (
    <main className="join-page">
      <section className="join-card">
        <Link to="/dashboard" className="back-dashboard">
            ← Back to Dashboard
        </Link>
        <h1>Join a Library</h1>
        <p>Enter the joining code you received from your educator.</p>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="join-code">Joining code</label>
          <input
            id="join-code"
            type="text"
            value={code}
            onChange={handleChange}
            placeholder="e.g. AB12CD34"
            autoComplete="off"
            aria-invalid={Boolean(error)}
            aria-describedby="join-feedback"
          />

          <div id="join-feedback" aria-live="polite">
            {error && <p className="error-message">{error}</p>}
            {result?.type === "member" && (
              <p className="success-message">
                You already have access to {result.library.name}.
              </p>
            )}
            {result?.type === "joined" && (
              <p className="success-message">
                You joined {result.library.name}!
              </p>
            )}
          </div>

          {result ? (
            <Link
              to={ROUTES.details(result.library.id)}
              className="primary-button join-button"
            >
              Open Library
            </Link>
          ) : (
            <button type="submit" disabled={busy}>
              {busy ? "Joining…" : "Join"}
            </button>
          )}
        </form>

        <Link to={ROUTES.myLibraries}>Back to My Libraries</Link>
      </section>
    </main>
  );
}