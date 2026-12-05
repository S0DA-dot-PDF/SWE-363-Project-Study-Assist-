import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import {
  startQuizAttempt,
  saveQuizAnswers,
  submitQuizAttempt,
  getQuizForEdit,
} from "../../data";

const OPTION_LETTERS = ["A", "B", "C", "D"];

// Play: /quizzes/:id/play — saves an attempt (auto-save, resume, scored by the server)
// Preview: /quizzes/:id/preview — the owner tries the quiz; nothing is saved
//
// Each question has its own timer. Play is forward only: when a question's time runs out,
// the quiz moves to the next one (or submits on the last one).
function GeneratedQuiz({ preview = false }) {
  const navigate = useNavigate();
  const { id: quizId } = useParams();

  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [quiz, setQuiz] = useState(null);
  const [attemptId, setAttemptId] = useState(null);
  const [resumed, setResumed] = useState(false);

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [deadline, setDeadline] = useState(null); // when the current question's time ends (ms)
  const [timeRemaining, setTimeRemaining] = useState(null);
  const [isMoving, setIsMoving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [previewResult, setPreviewResult] = useState(null);

  const questions = quiz ? quiz.questions : [];
  const currentQuestion = questions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === questions.length - 1;

  function startQuestionTimer(question, secondsLeft) {
    const seconds = Math.max(0, Math.min(secondsLeft, question.timeLimitSeconds));
    setDeadline(Date.now() + seconds * 1000);
    setTimeRemaining(Math.ceil(seconds));
  }

  // ---------- Loading ----------

  useEffect(() => {
    async function loadQuiz() {
      try {
        if (preview) {
          const loadedQuiz = await getQuizForEdit(quizId);

          if (loadedQuiz.questions.length === 0) {
            setError("Add at least one question before previewing.");
            setStatus("error");
            return;
          }

          setQuiz(loadedQuiz);
          setAnswers(Array(loadedQuiz.questions.length).fill(null));
          startQuestionTimer(loadedQuiz.questions[0], loadedQuiz.questions[0].timeLimitSeconds);
          setStatus("ready");
          return;
        }

        const { attempt, quiz: loadedQuiz, resumed: wasResumed } = await startQuizAttempt(quizId);
        const index = attempt.currentQuestionIndex;
        const question = loadedQuiz.questions[index];

        // Time already used on the current question (server clock, so the device clock does not matter)
        const usedSeconds =
          (new Date(attempt.serverTime).getTime() - new Date(attempt.questionStartedAt).getTime()) / 1000;

        setQuiz(loadedQuiz);
        setAttemptId(attempt.id);
        setResumed(wasResumed);
        setAnswers(attempt.answers.map((answer) => answer.selected));
        setCurrentQuestionIndex(index);
        startQuestionTimer(question, question.timeLimitSeconds - usedSeconds);
        setStatus("ready");
      } catch (loadError) {
        setError(loadError.message);
        setStatus("error");
      }
    }

    loadQuiz();
  }, [quizId, preview]);

  // ---------- Timer ----------

  useEffect(() => {
    if (status !== "ready" || isMoving || timeRemaining === null) return;

    if (timeRemaining <= 0) {
      handleTimeUp();
      return;
    }

    const timer = setTimeout(() => {
      setTimeRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }, 1000);

    return () => clearTimeout(timer);
  }, [timeRemaining, deadline, status, isMoving]);

  // After a failed save when time is up, wait a few seconds before trying again
  function retrySoon() {
    if (timeRemaining <= 0) {
      setDeadline(Date.now() + 3000);
      setTimeRemaining(3);
    }
  }

  function handleTimeUp() {
    if (isLastQuestion) {
      submitQuiz();
    } else {
      goToNextQuestion();
    }
  }

  // ---------- Answering ----------

  async function selectAnswer(optionIndex) {
    const updatedAnswers = [...answers];
    updatedAnswers[currentQuestionIndex] = optionIndex;
    setAnswers(updatedAnswers);

    if (preview) return;

    // Auto-save the answer straight away
    try {
      setSaveMessage("Saving…");
      await saveQuizAnswers(attemptId, [{ questionId: currentQuestion.id, selected: optionIndex }]);
      setSaveMessage("Saved");
    } catch (saveError) {
      setSaveMessage(`Not saved: ${saveError.message}`);
    }
  }

  function currentAnswer() {
    return [{ questionId: currentQuestion.id, selected: answers[currentQuestionIndex] ?? null }];
  }

  // Forward only: saves the current answer and moves on; the next question's timer starts fresh
  async function goToNextQuestion() {
    const nextIndex = currentQuestionIndex + 1;
    setIsMoving(true);

    try {
      if (!preview) {
        await saveQuizAnswers(attemptId, currentAnswer(), nextIndex);
      }

      setCurrentQuestionIndex(nextIndex);
      setSaveMessage("");
      startQuestionTimer(questions[nextIndex], questions[nextIndex].timeLimitSeconds);
    } catch (moveError) {
      setSaveMessage(`Couldn't move on: ${moveError.message}`);
      retrySoon();
    } finally {
      setIsMoving(false);
    }
  }

  async function submitQuiz() {
    setIsMoving(true);

    if (preview) {
      let score = 0;
      let maxScore = 0;
      let correctCount = 0;

      questions.forEach((question, index) => {
        maxScore += question.points;
        if (answers[index] === question.correctAnswer) {
          score += question.points;
          correctCount += 1;
        }
      });

      setPreviewResult({ score, maxScore, correctCount });
      setStatus("finished");
      return;
    }

    try {
      await submitQuizAttempt(attemptId, currentAnswer());
      navigate(`/attempts/${attemptId}/results`);
    } catch (submitError) {
      setSaveMessage(`Couldn't submit: ${submitError.message}`);
      retrySoon();
      setIsMoving(false);
    }
  }

  // ---------- Page ----------

  if (status === "loading") {
    return (
      <main className="container py-5">
        <p role="status">Loading quiz…</p>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="container py-5">
        <p role="alert">{error}</p>
        <Link to={preview ? `/quizzes/${quizId}/edit` : "/libraries"} className="btn btn-outline-primary">
          {preview ? "Back to editor" : "My Libraries"}
        </Link>
      </main>
    );
  }

  if (status === "finished") {
    return (
      <main className="container py-5">
        <div className="bg-white border rounded-4 p-4 mx-auto quiz-form">
          <h1>Preview finished</h1>
          <p>
            Score: {previewResult.score} / {previewResult.maxScore} ·{" "}
            {previewResult.correctCount} of {questions.length} correct
          </p>
          <p className="text-muted">This was a preview, so nothing was saved.</p>
          <div className="d-flex gap-2">
            <Link to={`/quizzes/${quizId}/edit`} className="btn btn-primary">
              Back to editor
            </Link>
            <button type="button" className="btn btn-outline-primary" onClick={() => window.location.reload()}>
              Preview again
            </button>
          </div>
        </div>
      </main>
    );
  }

  const timePercentage = (timeRemaining / currentQuestion.timeLimitSeconds) * 100;

  return (
    <main className="container py-5">
      <div className="bg-white border rounded-4 p-4 mx-auto quiz-form">
        <div className="d-flex justify-content-between align-items-center gap-2">
          <h1>{quiz.title}</h1>

          {preview && (
            <Link to={`/quizzes/${quizId}/edit`} className="btn btn-outline-primary">
              Back to editor
            </Link>
          )}
        </div>

        {preview && <p className="text-muted">Preview — answers are not saved.</p>}
        {resumed && currentQuestionIndex > 0 && <p className="text-muted">Continuing where you left off.</p>}

        <p className="mb-2" aria-live="polite">
          Time remaining: {timeRemaining} seconds
        </p>

        <div
          className="progress mb-4"
          role="progressbar"
          aria-valuenow={timeRemaining}
          aria-valuemin="0"
          aria-valuemax={currentQuestion.timeLimitSeconds}
        >
          <div className="progress-bar" style={{ width: `${timePercentage}%` }} />
        </div>

        <p className="text-muted">
          Question {currentQuestionIndex + 1} of {questions.length} · {currentQuestion.points}{" "}
          {currentQuestion.points === 1 ? "point" : "points"}
        </p>

        <h2 className="h4 mb-4">{currentQuestion.question}</h2>

        <div className="mb-4">
          {currentQuestion.options.map((option, optionIndex) => (
            <label key={optionIndex} className="form-check border rounded p-3 mb-2">
              <input
                className="form-check-input"
                type="radio"
                name={`question-${currentQuestion.id}`}
                checked={answers[currentQuestionIndex] === optionIndex}
                disabled={isMoving}
                onChange={() => selectAnswer(optionIndex)}
              />
              <span className="form-check-label ms-2">
                {OPTION_LETTERS[optionIndex]}. {option}
              </span>
            </label>
          ))}
        </div>

        {saveMessage && <p className="text-muted small" role="status">{saveMessage}</p>}

        <div className="d-flex justify-content-end">
          {isLastQuestion ? (
            <button type="button" className="btn btn-success" disabled={isMoving} onClick={submitQuiz}>
              Submit Quiz
            </button>
          ) : (
            <button type="button" className="btn btn-primary" disabled={isMoving} onClick={goToNextQuestion}>
              Next
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

export default GeneratedQuiz;
