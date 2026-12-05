import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getQuizAttempt, startTutorChat } from "../../data";

// Results of a submitted attempt: /attempts/:id/results
// The server scored the attempt and saved a copy of each question, so the results
// stay the same even if the quiz is edited later.
function QuizResults() {
  const navigate = useNavigate();
  const { id: attemptId } = useParams();

  const [result, setResult] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [explainingId, setExplainingId] = useState(null);

  useEffect(() => {
    async function loadResult() {
      try {
        const data = await getQuizAttempt(attemptId);

        // Not submitted yet: continue playing
        if (!data.result) {
          navigate(`/quizzes/${data.quiz.id}/play`, { replace: true });
          return;
        }

        setResult(data.result);
        setStatus("ready");
      } catch (loadError) {
        setError(loadError.message);
        setStatus("error");
      }
    }

    loadResult();
  }, [attemptId, navigate]);

  function getOptionClass(question, questionIndex, optionIndex) {
    const selectedAnswer = result.answers[questionIndex];

    if (optionIndex === question.correctAnswer) {
      return "review-option correct-option";
    }

    if (optionIndex === selectedAnswer) {
      return "review-option wrong-option";
    }

    return "review-option";
  }

  function getCardClass(question, questionIndex) {
    const selectedAnswer = result.answers[questionIndex];

    if (selectedAnswer === null || selectedAnswer === undefined) {
      return "review-card unanswered-card";
    }

    if (selectedAnswer === question.correctAnswer) {
      return "review-card correct-card";
    }

    return "review-card incorrect-card";
  }

  // Opens the AI tutor chat about a wrongly answered question
  async function explainAnswer(question) {
    setError("");
    setExplainingId(question.id);

    try {
      const { chat } = await startTutorChat(attemptId, question.id);
      navigate(`/tutor/${chat.id}`);
    } catch (explainError) {
      setError(explainError.message);
      setExplainingId(null);
    }
  }

  if (status === "loading") {
    return (
      <main className="container py-5">
        <p role="status">Loading results…</p>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="container py-5">
        <p role="alert">{error}</p>
        <button type="button" className="btn btn-outline-secondary" onClick={() => navigate("/libraries")}>
          My Libraries
        </button>
      </main>
    );
  }

  const { questions, answers } = result;

  return (
    <main className="container py-5">
      <div className="bg-white border rounded-4 p-4 mx-auto quiz-form">
        <h1>Quiz Results</h1>
        {result.quizTitle && <p>{result.quizTitle} · Attempt {result.attemptNumber}</p>}

        <p className="fs-4">
          Score: {result.score} / {result.maxScore} ({result.percentage}%)
        </p>

        <div className="d-flex gap-3 flex-wrap mb-4">
          <span className="text-success">Correct: {result.correctCount}</span>
          <span className="text-danger">Incorrect: {result.incorrectCount}</span>
          <span className="text-secondary">Unanswered: {result.unansweredCount}</span>
        </div>

        {error && <p className="text-danger" role="alert">{error}</p>}

        {/* Individual question review */}
        <section className="mt-4 mb-4">
          <h2 className="h4 mb-3">Review Your Answers</h2>

          {questions.map((question, index) => {
            const selectedIndex = answers[index];
            const isUnanswered = selectedIndex == null;
            const isCorrect = !isUnanswered && selectedIndex === question.correctAnswer;

            return (
              <div key={question.id ?? index} className={getCardClass(question, index)}>
                <h3 className="h6">
                  Question {index + 1} · {question.pointsEarned} / {question.points}{" "}
                  {question.points === 1 ? "point" : "points"}
                </h3>

                <p>{question.question}</p>

                <p>
                  <strong>Status: </strong>
                  {isUnanswered ? "Unanswered" : isCorrect ? "Correct" : "Incorrect"}
                </p>

                <ul className="review-options list-unstyled">
                  {question.options.map((option, optionIndex) => (
                    <li key={optionIndex} className={getOptionClass(question, index, optionIndex)}>
                      {option}
                      {optionIndex === question.correctAnswer && " — correct answer"}
                      {optionIndex === selectedIndex && optionIndex !== question.correctAnswer && " — your answer"}
                    </li>
                  ))}
                </ul>

                {isUnanswered && <p><strong>Your Answer: </strong>Not answered</p>}

                {question.explanation && (
                  <p>
                    <strong>Explanation: </strong>
                    {question.explanation}
                  </p>
                )}

                {!isCorrect && !isUnanswered && (
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    disabled={explainingId !== null}
                    onClick={() => explainAnswer(question)}
                  >
                    {explainingId === question.id ? "Preparing explanation…" : "Explain This Answer"}
                  </button>
                )}
              </div>
            );
          })}
        </section>

        <div className="d-flex gap-2 flex-wrap">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate(`/quizzes/${result.quizId}/play`)}
          >
            Play Again
          </button>

          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => navigate(`/libraries/${result.libraryId}`)}
          >
            Back to Library
          </button>
        </div>
      </div>
    </main>
  );
}

export default QuizResults;
