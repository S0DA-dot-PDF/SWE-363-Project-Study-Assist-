import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getTutorChat, sendTutorMessage } from "../../data";

const OPTION_LETTERS = ["A", "B", "C", "D"];
const MESSAGE_MAX_LENGTH = 300;

// AI tutor chat about one question answered wrongly: /tutor/:chatId
// The first explanation is already in the chat (made when "Explain This Answer" was pressed).
// The student can then use the buttons, a suggested follow-up, or type an on-topic question.
// All AI text is shown as plain text.
function TutorChat() {
  const { chatId } = useParams();

  const [chat, setChat] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [typedMessage, setTypedMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [practiceAnswers, setPracticeAnswers] = useState({}); // message index -> chosen option

  useEffect(() => {
    async function loadChat() {
      try {
        setChat(await getTutorChat(chatId));
        setStatus("ready");
      } catch (loadError) {
        setError(loadError.message);
        setStatus("error");
      }
    }

    loadChat();
  }, [chatId]);

  // mode: a button's mode, or "question" with the typed / suggested text
  async function send(mode, message) {
    setError("");
    setIsSending(true);

    try {
      await sendTutorMessage(chatId, { mode, message });
      setChat(await getTutorChat(chatId));
      if (mode === "question") setTypedMessage("");
    } catch (sendError) {
      setError(sendError.message);
    } finally {
      setIsSending(false);
    }
  }

  function handleTypedSubmit(event) {
    event.preventDefault();
    const message = typedMessage.trim();

    if (!message) {
      setError("Type a question first.");
      return;
    }

    send("question", message);
  }

  function choosePracticeAnswer(messageIndex, optionIndex) {
    setPracticeAnswers({ ...practiceAnswers, [messageIndex]: optionIndex });
  }

  // ---------- Message display ----------

  function renderExplanation(explanation) {
    return (
      <div>
        <p><strong>Why the correct answer is right: </strong>{explanation.correctReason}</p>
        <p><strong>About your answer: </strong>{explanation.yourAnswer}</p>

        {explanation.otherOptions?.length > 0 && (
          <div>
            <strong>The other options:</strong>
            <ul>
              {explanation.otherOptions.map((other, index) => (
                <li key={index}>{other.option}: {other.why}</li>
              ))}
            </ul>
          </div>
        )}

        <p><strong>Example: </strong>{explanation.example}</p>
        <p><strong>Remember: </strong>{explanation.takeaway}</p>
      </div>
    );
  }

  // Practice question from "Quiz me on this": checked on the page, nothing is sent
  function renderPractice(practice, messageIndex) {
    const chosen = practiceAnswers[messageIndex];
    const isAnswered = chosen !== undefined;

    return (
      <div>
        <p><strong>Practice question: </strong>{practice.question}</p>

        {practice.options.map((option, optionIndex) => {
          let className = "btn btn-outline-secondary btn-sm d-block text-start mb-1";
          if (isAnswered && optionIndex === practice.correctAnswer) className += " border-success";
          if (isAnswered && optionIndex === chosen && chosen !== practice.correctAnswer) className += " border-danger";

          return (
            <button
              key={optionIndex}
              type="button"
              className={className}
              disabled={isAnswered}
              onClick={() => choosePracticeAnswer(messageIndex, optionIndex)}
            >
              {OPTION_LETTERS[optionIndex]}. {option}
            </button>
          );
        })}

        {isAnswered && (
          <p role="status">
            {chosen === practice.correctAnswer ? "Correct! " : "Not quite. "}
            {practice.explanation}
          </p>
        )}
      </div>
    );
  }

  function renderMessage(message, index) {
    const isTutor = message.role === "tutor";
    let content = <p style={{ whiteSpace: "pre-line" }}>{message.text}</p>;

    if (isTutor && message.mode === "explain" && message.data) {
      content = renderExplanation(message.data);
    } else if (isTutor && message.mode === "quiz-me" && message.data) {
      content = renderPractice(message.data, index);
    }

    return (
      <div key={index} className={`border rounded p-3 mb-3 ${isTutor ? "bg-light" : ""}`}>
        <p className="small text-muted mb-1">{isTutor ? "Tutor" : "You"}</p>
        {content}
      </div>
    );
  }

  // ---------- Page ----------

  if (status === "loading") {
    return (
      <main className="container py-5">
        <p role="status">Loading the explanation…</p>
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

  const { context } = chat;
  const canSend = chat.remaining > 0 && !isSending;

  return (
    <main className="container py-5">
      <div className="bg-white border rounded-4 p-4 mx-auto quiz-form">
        <div className="d-flex justify-content-between align-items-start gap-2">
          <h1>AI Tutor</h1>
          <Link to={`/attempts/${chat.attemptId}/results`} className="btn btn-outline-primary">
            Back to results
          </Link>
        </div>

        <section className="review-card">
          <p><strong>Question: </strong>{context.question}</p>
          <p><strong>Your answer: </strong>{context.options[context.studentAnswer]}</p>
          <p><strong>Correct answer: </strong>{context.options[context.correctAnswer]}</p>
        </section>

        <section aria-live="polite">
          {chat.messages.map(renderMessage)}
          {isSending && <p role="status">The tutor is thinking…</p>}
        </section>

        {error && <p className="text-danger" role="alert">{error}</p>}

        {chat.remaining > 0 ? (
          <>
            <p className="text-muted small">
              {chat.remaining} {chat.remaining === 1 ? "message" : "messages"} left in this chat
            </p>

            <div className="d-flex flex-wrap gap-2 mb-3">
              {chat.buttons.map((button) => (
                <button
                  key={button.mode}
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  disabled={!canSend}
                  onClick={() => send(button.mode)}
                >
                  {button.label}
                </button>
              ))}
            </div>

            {chat.followUps.length > 0 && (
              <div className="d-flex flex-wrap gap-2 mb-3">
                {chat.followUps.map((followUp) => (
                  <button
                    key={followUp}
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    disabled={!canSend}
                    onClick={() => send("question", followUp)}
                  >
                    {followUp}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleTypedSubmit} className="d-flex gap-2">
              <label htmlFor="tutor-message" className="visually-hidden">
                Ask a question about this answer
              </label>
              <input
                id="tutor-message"
                className="form-control"
                type="text"
                maxLength={MESSAGE_MAX_LENGTH}
                placeholder="Ask a question about this answer"
                value={typedMessage}
                disabled={!canSend}
                onChange={(event) => setTypedMessage(event.target.value)}
              />
              <button type="submit" className="btn btn-primary" disabled={!canSend}>
                Send
              </button>
            </form>
          </>
        ) : (
          <p className="text-muted">
            This chat has reached its message limit. Go back to your results to explain another answer.
          </p>
        )}
      </div>
    </main>
  );
}

export default TutorChat;
