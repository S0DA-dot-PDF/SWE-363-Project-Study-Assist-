import { useState } from "react";
import { Link } from "react-router-dom";
import { createLibrary } from "../../data";

// Placeholder routes: keep in sync with MyLibraries.jsx.
const ROUTES = {
  myLibraries: "/libraries",
  details: (id) => `/libraries/${id}`, // LIB-04
};

// userId is a prop for now; later it can come from the auth context.
export default function CreateLibrary() {
  const currentUser = JSON.parse(localStorage.getItem("currentUser"));
  const userId = currentUser?.id;
  const [form, setForm] = useState({ name: "", courseCode: "", description: "" });
  const [errors, setErrors] = useState({}); // { name, courseCode }
  const [formError, setFormError] = useState(""); // unexpected failures
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null); // the new library, once created
  const [copyState, setCopyState] = useState("idle"); // idle | copied | failed

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    // Clear the error of the field being edited
    setErrors((prev) => ({ ...prev, [name]: "" }));
    setFormError("");
  };

const handleSubmit = async (e) => {
  e.preventDefault();

  const name = form.name.trim();
  const courseCode = form.courseCode.trim().toUpperCase();
  const description = form.description.trim();

  const newErrors = {};

  // Validate library name
  if (!name) {
    newErrors.name = "Library name is required.";
  } else if (name.split(/\s+/).length > 20) {
    newErrors.name = "Library name cannot exceed 20 words.";
  }

  // Validate course code
  if (!courseCode) {
    newErrors.courseCode = "Course code is required.";
  } else if (courseCode.length > 10) {
    newErrors.courseCode = "Course code cannot exceed 10 characters.";
  }

  // Validate description
  if (
    description &&
    description.split(/\s+/).length > 300
  ) {
    newErrors.description =
      "Description cannot exceed 300 words.";
  }

  setErrors(newErrors);
  setFormError("");

  if (Object.keys(newErrors).length > 0) {
    return;
  }

  setBusy(true);

  try {
    const library = await createLibrary(userId, {
      name,
      courseCode,
      description,
    });

    setCreated(library);

  } catch (error) {
    if (error.status === 409) {
      setErrors({
        name: "You already have a library with this name.",
      });
    } else {
      setFormError(
        error.message || "Something went wrong. Please try again."
      );
    }
  } finally {
    setBusy(false);
  }
};
      

      const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(created.joinCode);
            setCopyState("copied");
        } catch {
            setCopyState("failed");
        }
        setTimeout(() => setCopyState("idle"), 2000);
        };


  // Success state: joining code + link to the new library
  if (created) {
    return (
      <main className="create-page">
        <section className="create-card" role="status">
          <h1>Library created</h1>
          <p className="success-message">
            {created.name} ({created.courseCode}) is ready.
          </p>
          <p>Share this joining code with your students:</p>

          <div className="create-code-box">
            <code className="create-code">{created.joinCode}</code>
            <button type="button" className="create-copy" onClick={handleCopy}>
                {copyState === "copied" && "Copied!"}
                {copyState === "failed" && "Copy failed"}
                {copyState === "idle" && "Copy"}
            </button>
          </div>

          <div className="create-actions">
            <Link
              to={ROUTES.details(created.id)}
              className="primary-button create-link"
            >
              Open Library
            </Link>
            <Link to={ROUTES.myLibraries} className="secondary-button create-link">
              Back to My Libraries
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="create-page">
      <section className="create-card">
      <Link to="/dashboard" className="back-dashboard">
        ← Back to Dashboard
      </Link>
        <h1>Create a Library</h1>
        <p>Set up a library for your course and share its code with students.</p>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="lib-name">Library name</label>
          <input
            id="lib-name"
            name="name"
            type="text"
            value={form.name}
            onChange={handleChange}
            placeholder="e.g. Software Engineering"
            aria-invalid={Boolean(errors.name)}
            aria-describedby="lib-name-error"
          />
          <div id="lib-name-error" aria-live="polite">
            {errors.name && <p className="error-message">{errors.name}</p>}
          </div>

          <label htmlFor="lib-course">Course code</label>
          <input
            id="lib-course"
            name="courseCode"
            type="text"
            value={form.courseCode}
            onChange={handleChange}
            placeholder="e.g. SWE363"
            aria-invalid={Boolean(errors.courseCode)}
            aria-describedby="lib-course-error"
          />
          <div id="lib-course-error" aria-live="polite">
            {errors.courseCode && (
              <p className="error-message">{errors.courseCode}</p>
            )}
          </div>

          <label htmlFor="lib-description">Description (optional)</label>
          <textarea
            id="lib-description"
            name="description"
            rows={4}
            value={form.description}
            onChange={handleChange}
            placeholder="What is this library for?"
            aria-invalid={Boolean(errors.description)}
            aria-describedby="lib-description-error"
          />

          <div id="lib-description-error" aria-live="polite">
            {errors.description && (
              <p className="error-message">
                {errors.description}
              </p>
            )}
          </div>

          {formError && (
            <p className="error-message" role="alert">
              {formError}
            </p>
          )}

          <button type="submit" disabled={busy}>
            {busy ? "Creating…" : "Create"}
          </button>
        </form>

        <Link to={ROUTES.myLibraries}>Back to My Libraries</Link>
      </section>
    </main>
  );
}