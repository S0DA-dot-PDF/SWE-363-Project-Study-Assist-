
 // SHR-03
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  getEligibleQuizzes,
  getComments,
  createComment,
  replyToComment,
  resolveComment,
} from "../../data";

const MAX_TEXT_LENGTH = 1000;

function Comments() {
  const currentUser = JSON.parse(
    localStorage.getItem("currentUser")
  );

  const isStudent = currentUser?.role === "student";
  const isEducator = currentUser?.role === "educator";

  // Persistent data retrieved from the backend
  const [comments, setComments] = useState([]);
  const [quizzes, setQuizzes] = useState([]);

  // Form inputs and filters
  const [selectedQuiz, setSelectedQuiz] = useState("");
  const [selectedQuestion, setSelectedQuestion] = useState("");
  const [newComment, setNewComment] = useState("");
  const [filter, setFilter] = useState("all");
  const [replyText, setReplyText] = useState({});

  // Loading, error and submission states
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  // Retrieve comments and eligible quizzes
  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");

    try {
      const [commentData, quizData] = await Promise.all([
        getComments(),
        isStudent ? getEligibleQuizzes() : Promise.resolve([]),
      ]);

      setComments(commentData);
      setQuizzes(quizData);
    } catch (err) {
      setLoadError(
        err.message || "Unable to load comments."
      );
    } finally {
      setLoading(false);
    }
  }, [isStudent]);

  useEffect(() => {
    load();
  }, [load]);

  // Questions from the selected quiz's latest submitted attempt
  const activeQuiz = quizzes.find(
    (quiz) => String(quiz.id) === selectedQuiz
  );

  const questions = activeQuiz?.questions || [];

  // Reset the selected question when changing quizzes
  const handleQuizChange = (event) => {
    setSelectedQuiz(event.target.value);
    setSelectedQuestion("");
    setError("");
    setSuccess("");
  };

  // Submit a student comment
  const handlePostComment = async (event) => {
    event.preventDefault();

    if (busy) return;

    setError("");
    setSuccess("");

    const text = newComment.trim();

    if (!activeQuiz || !selectedQuestion || !text) {
      setError(
        "Please select a quiz, select a question, and write a comment."
      );
      return;
    }

    if (text.length > MAX_TEXT_LENGTH) {
      setError("Comment cannot exceed 1000 characters.");
      return;
    }

    setBusy(true);

    try {
      const comment = await createComment({
        quizId: activeQuiz.id,
        attemptId: activeQuiz.attemptId,
        questionId:
          selectedQuestion === "free"
            ? null
            : selectedQuestion,
        text,
      });

      setComments((previous) => [comment, ...previous]);

      // Clear the form only after successful submission
      setSelectedQuiz("");
      setSelectedQuestion("");
      setNewComment("");

      setSuccess("Comment posted successfully.");
    } catch (err) {
      setError(
        err.message || "Unable to post the comment."
      );

      // Refresh eligible attempts if the selected attempt changed
      if (err.status === 409) {
        setSelectedQuiz("");
        setSelectedQuestion("");
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  // Submit the educator's reply
  const handleReply = async (commentId) => {
    if (busy) return;

    setError("");
    setSuccess("");

    const text = replyText[commentId]?.trim();

    if (!text) {
      setError("Please write a reply.");
      return;
    }

    if (text.length > MAX_TEXT_LENGTH) {
      setError("Reply cannot exceed 1000 characters.");
      return;
    }

    setBusy(true);

    try {
      const updated = await replyToComment(
        commentId,
        text
      );

      setComments((previous) =>
        previous.map((comment) =>
          comment.id === commentId ? updated : comment
        )
      );

      setReplyText((previous) => ({
        ...previous,
        [commentId]: "",
      }));

      setSuccess("Reply submitted successfully.");
    } catch (err) {
      setError(
        err.message || "Unable to submit the reply."
      );

      if (err.status === 409) {
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  // Mark a comment as resolved
  const handleMarkResolved = async (commentId) => {
    if (busy) return;

    setError("");
    setSuccess("");
    setBusy(true);

    try {
      const updated = await resolveComment(commentId);

      setComments((previous) =>
        previous.map((comment) =>
          comment.id === commentId ? updated : comment
        )
      );

      setSuccess("Comment marked as resolved.");
    } catch (err) {
      setError(
        err.message || "Unable to resolve the comment."
      );
    } finally {
      setBusy(false);
    }
  };

  // Preserve the existing comment filters
  const filteredComments = comments.filter((comment) => {
    if (filter === "unanswered") {
      return !comment.reply;
    }

    if (filter === "resolved") {
      return comment.isResolved;
    }

    return true;
  });

  return (
    <main className="comments-page">
      <section className="comments-card">
        <div className="comments-header">
          <div>
            <h1>Comments</h1>

            <p>
              {isStudent
                ? "Ask questions about quizzes."
                : "Review student questions and provide helpful replies."}
            </p>
          </div>

          <Link
            to="/dashboard"
            className="secondary-button"
          >
            Back to Dashboard
          </Link>
        </div>

        {loading ? (
          <p role="status">Loading comments...</p>
        ) : loadError ? (
          <div role="alert">
            <p className="error-message">{loadError}</p>

            <button
              type="button"
              className="secondary-button"
              onClick={load}
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            {error && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}

            {success && (
              <p className="success-message" role="status">
                {success}
              </p>
            )}

            {isStudent && (
              <>
                {quizzes.length === 0 ? (
                  <p className="empty-comments">
                    Complete an educator-owned quiz before
                    posting a comment.
                  </p>
                ) : (
                  <form
                    className="comment-form"
                    onSubmit={handlePostComment}
                  >
                    <label htmlFor="quiz-select">
                      Choose a quiz
                    </label>

                    <select
                      id="quiz-select"
                      value={selectedQuiz}
                      onChange={handleQuizChange}
                      disabled={busy}
                    >
                      <option value="">Select a quiz</option>

                      {quizzes.map((quiz) => (
                        <option
                          key={quiz.id}
                          value={String(quiz.id)}
                        >
                          {quiz.title}
                        </option>
                      ))}
                    </select>

                    <label htmlFor="question-select">
                      Choose a question
                    </label>

                    <select
                      id="question-select"
                      value={selectedQuestion}
                      onChange={(event) =>
                        setSelectedQuestion(event.target.value)
                      }
                      disabled={!activeQuiz || busy}
                    >
                      <option value="">
                        Select a question
                      </option>

                      {questions.map((question, index) => (
                        <option
                          key={question.id}
                          value={String(question.id)}
                        >
                          {`Question ${index + 1}: ${question.question}`}
                        </option>
                      ))}

                      <option value="free">
                        Free Question
                      </option>
                    </select>

                    <label htmlFor="new-comment">
                      Write a comment
                    </label>

                    <textarea
                      id="new-comment"
                      placeholder="Write your question or comment..."
                      value={newComment}
                      onChange={(event) =>
                        setNewComment(event.target.value)
                      }
                      maxLength={MAX_TEXT_LENGTH}
                      disabled={busy}
                    />

                    <button type="submit" disabled={busy}>
                      {busy ? "Posting..." : "Post Comment"}
                    </button>
                  </form>
                )}
              </>
            )}

            <div className="comments-filter">
              <label htmlFor="comment-filter">
                Filter comments
              </label>

              <select
                id="comment-filter"
                value={filter}
                onChange={(event) =>
                  setFilter(event.target.value)
                }
              >
                <option value="all">All Comments</option>
                <option value="unanswered">Unanswered</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>

            <section className="comments-list">
              {filteredComments.length === 0 ? (
                <p className="empty-comments">
                  No comments yet.
                </p>
              ) : (
                filteredComments.map((comment) => (
                  <article
                    className="comment-item"
                    key={comment.id}
                  >
                    <div className="comment-item-header">
                      <strong>{comment.author}</strong>

                      <span
                        className={
                          comment.isResolved
                            ? "resolved"
                            : "unresolved"
                        }
                      >
                        {comment.isResolved
                          ? "Resolved"
                          : "Unresolved"}
                      </span>
                    </div>

                    <p className="comment-text">
                      {comment.text}
                    </p>

                    <p className="comment-details">
                      {comment.quiz} — {comment.question}
                    </p>

                    {comment.reply && (
                      <div className="comment-reply">
                        <strong>Educator Reply:</strong>
                        <p>{comment.reply}</p>
                      </div>
                    )}

                    {isEducator && (
                      <div className="comment-actions">
                        {!comment.reply && (
                          <form
                            className="reply-form"
                            onSubmit={(event) => {
                              event.preventDefault();
                              handleReply(comment.id);
                            }}
                          >
                            <label
                              htmlFor={`reply-${comment.id}`}
                            >
                              Write a reply
                            </label>

                            <textarea
                              id={`reply-${comment.id}`}
                              placeholder="Write your reply to the student..."
                              value={replyText[comment.id] || ""}
                              onChange={(event) =>
                                setReplyText((previous) => ({
                                  ...previous,
                                  [comment.id]: event.target.value,
                                }))
                              }
                              maxLength={MAX_TEXT_LENGTH}
                              disabled={busy}
                            />

                            <button
                              type="submit"
                              disabled={busy}
                            >
                              Reply
                            </button>
                          </form>
                        )}

                        {!comment.isResolved && (
                          <button
                            type="button"
                            onClick={() =>
                              handleMarkResolved(comment.id)
                            }
                            disabled={busy}
                          >
                            Mark Resolved
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                ))
              )}
            </section>
          </>
        )}
      </section>
    </main>
  );
}

export default Comments;
