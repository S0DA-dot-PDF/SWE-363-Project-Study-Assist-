import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getQuizAnalytics, downloadQuizResultsCsv } from "../../data";

const OPTION_LETTERS = ["A", "B", "C", "D"];
const EMPTY_FILTERS = { from: "", to: "", search: "", sort: "submittedAt", order: "desc" };

// Quiz analytics for the quiz owner: /quizzes/:id/analytics
// The owner's own attempts are not counted (the server leaves them out).
function QuizAnalytics() {
  const { id: quizId } = useParams();

  const [filters, setFilters] = useState(EMPTY_FILTERS); // what is typed in the form
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS); // what the data was loaded with
  const [analytics, setAnalytics] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    async function loadAnalytics() {
      setError("");
      try {
        setAnalytics(await getQuizAnalytics(quizId, appliedFilters));
        setStatus("ready");
      } catch (loadError) {
        setError(loadError.message);
        setStatus((current) => (current === "loading" ? "error" : current));
      }
    }

    loadAnalytics();
  }, [quizId, appliedFilters]);

  function updateFilter(field, value) {
    setFilters({ ...filters, [field]: value });
  }

  function applyFilters(event) {
    event.preventDefault();

    if (filters.from && filters.to && filters.from > filters.to) {
      setError("The start date must be before the end date.");
      return;
    }

    setAppliedFilters({ ...filters, search: filters.search.trim() });
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
  }

  async function exportCsv() {
    setError("");
    setIsExporting(true);
    try {
      await downloadQuizResultsCsv(quizId, appliedFilters);
    } catch (exportError) {
      setError(exportError.message);
    } finally {
      setIsExporting(false);
    }
  }

  if (status === "loading") {
    return (
      <main className="container py-5">
        <p role="status">Loading analytics…</p>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="container py-5">
        <p role="alert">{error}</p>
        <Link to="/libraries" className="btn btn-outline-primary">My Libraries</Link>
      </main>
    );
  }

  const { quiz, summary, results, questions } = analytics;

  return (
    <main className="container py-5">
      <div className="d-flex justify-content-between align-items-start mb-4">
        <div>
          <h1>Quiz Analytics</h1>
          <p>
            {quiz.title} · {quiz.questionCount} questions · {quiz.totalPoints} points · {quiz.status}
          </p>
        </div>

        <Link to={`/quizzes/${quiz.id}/edit`} className="btn btn-outline-primary">
          Back to quiz
        </Link>
      </div>

      {/* Filters */}
      <form onSubmit={applyFilters} className="review-card">
        <h2 className="review-card-title">Filter results</h2>

        <div className="d-flex flex-wrap gap-3">
          <div>
            <label htmlFor="analytics-from">From</label>
            <input id="analytics-from" className="form-control" type="date" value={filters.from}
              onChange={(event) => updateFilter("from", event.target.value)} />
          </div>

          <div>
            <label htmlFor="analytics-to">To</label>
            <input id="analytics-to" className="form-control" type="date" value={filters.to}
              onChange={(event) => updateFilter("to", event.target.value)} />
          </div>

          <div>
            <label htmlFor="analytics-search">Student name or email</label>
            <input id="analytics-search" className="form-control" type="text" maxLength={100}
              value={filters.search} onChange={(event) => updateFilter("search", event.target.value)} />
          </div>

          <div>
            <label htmlFor="analytics-sort">Sort by</label>
            <select id="analytics-sort" className="form-select" value={filters.sort}
              onChange={(event) => updateFilter("sort", event.target.value)}>
              <option value="submittedAt">Date submitted</option>
              <option value="score">Score</option>
              <option value="percentage">Percentage</option>
              <option value="student">Student name</option>
            </select>
          </div>

          <div>
            <label htmlFor="analytics-order">Order</label>
            <select id="analytics-order" className="form-select" value={filters.order}
              onChange={(event) => updateFilter("order", event.target.value)}>
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </div>
        </div>

        <div className="d-flex gap-2 mt-3">
          <button type="submit" className="btn btn-primary">Apply</button>
          <button type="button" className="btn btn-outline-secondary" onClick={clearFilters}>Clear</button>
          <button type="button" className="btn btn-outline-primary" disabled={isExporting} onClick={exportCsv}>
            {isExporting ? "Exporting…" : "Download CSV"}
          </button>
        </div>
      </form>

      {error && <p className="text-danger" role="alert">{error}</p>}

      {/* Summary */}
      <div className="d-flex flex-wrap gap-3 mb-4">
        <div className="review-card">
          <h2>{summary.participation.participants} / {summary.participation.members}</h2>
          <p>Students who took the quiz ({summary.participation.rate}%)</p>
        </div>

        <div className="review-card">
          <h2>{summary.attempts.submitted}</h2>
          <p>Submitted attempts ({summary.attempts.averagePerParticipant} per student)</p>
        </div>

        <div className="review-card">
          <h2>{summary.completion.rate}%</h2>
          <p>Completion ({summary.attempts.inProgress} in progress)</p>
        </div>

        <div className="review-card">
          <h2>{summary.scores.averagePercentage}%</h2>
          <p>
            Average score (highest {summary.scores.highestPercentage}%, lowest {summary.scores.lowestPercentage}%)
          </p>
        </div>
      </div>

      {/* Results list */}
      <h2 className="h4">Results</h2>
      {results.length === 0 ? (
        <p>No results match these filters.</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Email</th>
              <th>Attempt</th>
              <th>Score</th>
              <th>Percentage</th>
              <th>Submitted</th>
            </tr>
          </thead>
          <tbody>
            {results.map((result) => (
              <tr key={result.attemptId}>
                <td>{result.student.name}</td>
                <td>{result.student.email}</td>
                <td>{result.attemptNumber}</td>
                <td>{result.score} / {result.maxScore}</td>
                <td>{result.percentage}%</td>
                <td>{new Date(result.submittedAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Question analysis */}
      <h2 className="h4 mt-4">Questions</h2>
      {questions.length === 0 ? (
        <p>No answers yet.</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Question</th>
              <th>Correct</th>
              <th>Unanswered</th>
              <th>Answers chosen</th>
            </tr>
          </thead>
          <tbody>
            {questions.map((question) => (
              <tr key={question.questionId}>
                <td>
                  {question.question}
                  {question.removed && <span className="text-muted"> (removed from the quiz)</span>}
                </td>
                <td>{question.correctCount} / {question.attempts} ({question.correctRate}%)</td>
                <td>{question.unansweredCount}</td>
                <td>
                  {question.options.map((option, optionIndex) => (
                    <div key={optionIndex}>
                      {OPTION_LETTERS[optionIndex]}. {option}: {question.optionCounts[optionIndex]}
                      {optionIndex === question.correctAnswer && " ✓"}
                    </div>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}

export default QuizAnalytics;
