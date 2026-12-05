import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createBackendMatch, getHostableQuizzes } from "./liveMatchApi.js";

export default function CreateLiveMatch() {
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState([]);
  const [quizId, setQuizId] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    getHostableQuizzes(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (!result.ok) throw new Error("Could not load your published quizzes.");
        setQuizzes(result.quizzes);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  async function handleCreate(event) {
    event.preventDefault();
    if (!quizId || creating) return;

    setCreating(true);
    setError("");

    try {
      const result = await createBackendMatch(quizId);

      if (!result.ok) {
        setError(
          result.error === "quiz-not-found"
            ? "That quiz is no longer available. Refresh and choose another."
            : "Could not create the match. Try again."
        );
        return;
      }

      navigate(`/live/${result.match.id}/host`, { replace: true });
    } catch {
      setError("Could not reach the match server.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <main className="live-join-page">
      <div className="live-join-card">
        <Link to="/dashboard">← Back to dashboard</Link>
        <h1>Create a live match</h1>

        {loading && <p role="status">Loading published quizzes…</p>}
        {error && <p role="alert">{error}</p>}
        {!loading && !error && quizzes.length === 0 && (
          <p>Publish a quiz before creating a live match.</p>
        )}

        {quizzes.length > 0 && (
          <form onSubmit={handleCreate}>
            <label htmlFor="live-quiz">Published quiz</label>
            <select
              id="live-quiz"
              value={quizId}
              onChange={(event) => setQuizId(event.target.value)}
              disabled={creating}
              required
            >
              <option value="">Choose a quiz</option>
              {quizzes.map((quiz) => (
                <option key={quiz._id} value={quiz._id}>{quiz.title}</option>
              ))}
            </select>
            <button className="live-primary-button" disabled={!quizId || creating}>
              {creating ? "Creating…" : "Create match"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
