import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, Link } from "react-router-dom";
import {
  getQuizForEdit,
  updateQuizSettings,
  saveQuizQuestions,
  publishQuiz as publishQuizRequest,
  unpublishQuiz as unpublishQuizRequest,
  deleteQuiz as deleteQuizRequest,
} from "../../data";

const MAX_QUESTIONS = 100;
const OPTION_LETTERS = ["A", "B", "C", "D"];

// Question fields the server accepts (id keeps an existing question; new ones have no id)
function toPayload(question) {
  return {
    id: question.id,
    question: question.question,
    options: question.options,
    correctAnswer: question.correctAnswer,
    explanation: question.explanation || "",
    timeLimitSeconds: Number(question.timeLimitSeconds),
    points: Number(question.points),
  };
}

// <input type="datetime-local"> works in local time without a time zone
function toLocalInput(dateText) {
  if (!dateText) return "";
  const date = new Date(dateText);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function fromLocalInput(value) {
  return value ? new Date(value).toISOString() : null;
}

let newQuestionCounter = 0;

function createBlankQuestion() {
  newQuestionCounter += 1;
  return {
    key: `new-${newQuestionCounter}`,
    question: "",
    options: ["", "", "", ""],
    correctAnswer: 0,
    explanation: "",
    timeLimitSeconds: 30,
    points: 1,
  };
}

function QuestionEditor() {
  const location = useLocation();
  const navigate = useNavigate();
  const { id: quizId } = useParams();

  const [quiz, setQuiz] = useState(null);
  const [status, setStatus] = useState("loading");
  const [settings, setSettings] = useState({ title: "", description: "", availableFrom: "", availableUntil: "" });
  const [editableQuestions, setEditableQuestions] = useState([]);
  const [hasChanges, setHasChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState(location.state?.notice || "");
  const [error, setError] = useState("");

  function showQuiz(loadedQuiz) {
    setQuiz(loadedQuiz);
    setSettings({
      title: loadedQuiz.title,
      description: loadedQuiz.description || "",
      availableFrom: toLocalInput(loadedQuiz.availableFrom),
      availableUntil: toLocalInput(loadedQuiz.availableUntil),
    });
    setEditableQuestions(loadedQuiz.questions.map((question) => ({ ...question, key: question.id })));
    setHasChanges(false);
  }

  useEffect(() => {
    async function loadQuiz() {
      try {
        showQuiz(await getQuizForEdit(quizId));
        setStatus("ready");
      } catch (loadError) {
        setError(loadError.message);
        setStatus("error");
      }
    }

    loadQuiz();
  }, [quizId]);

  const isDraft = quiz?.status === "draft";
  const isArchived = quiz?.status === "archived";

  // ---------- Editing ----------

  function updateSetting(field, value) {
    setSettings((current) => ({ ...current, [field]: value }));
    setHasChanges(true);
  }

  function updateQuestion(questionIndex, changes) {
    const updatedQuestions = [...editableQuestions];
    updatedQuestions[questionIndex] = { ...updatedQuestions[questionIndex], ...changes };
    setEditableQuestions(updatedQuestions);
    setHasChanges(true);
  }

  function updateQuestionText(questionIndex, newText) {
    updateQuestion(questionIndex, { question: newText });
  }

  function updateOption(questionIndex, optionIndex, newText) {
    const updatedOptions = [...editableQuestions[questionIndex].options];
    updatedOptions[optionIndex] = newText;
    updateQuestion(questionIndex, { options: updatedOptions });
  }

  function updateCorrectAnswer(questionIndex, optionIndex) {
    updateQuestion(questionIndex, { correctAnswer: optionIndex });
  }

  // Switch between 2 and 4 options (going down to 2 keeps the first two)
  function changeOptionCount(questionIndex, count) {
    const question = editableQuestions[questionIndex];
    const options =
      count === 2 ? question.options.slice(0, 2) : [...question.options, "", ""].slice(0, 4);
    const correctAnswer = question.correctAnswer < count ? question.correctAnswer : 0;
    updateQuestion(questionIndex, { options, correctAnswer });
  }

  function addQuestion() {
    if (editableQuestions.length >= MAX_QUESTIONS) {
      setError(`A quiz can have at most ${MAX_QUESTIONS} questions.`);
      return;
    }
    setEditableQuestions([...editableQuestions, createBlankQuestion()]);
    setHasChanges(true);
  }

  function deleteQuestion(questionIndex) {
    const remainingQuestions = editableQuestions.filter((_, index) => index !== questionIndex);
    setEditableQuestions(remainingQuestions);
    setHasChanges(true);
  }

  // direction: -1 moves the question up, +1 moves it down
  function moveQuestion(questionIndex, direction) {
    const target = questionIndex + direction;
    if (target < 0 || target >= editableQuestions.length) return;

    const updatedQuestions = [...editableQuestions];
    [updatedQuestions[questionIndex], updatedQuestions[target]] = [
      updatedQuestions[target],
      updatedQuestions[questionIndex],
    ];
    setEditableQuestions(updatedQuestions);
    setHasChanges(true);
  }

  // ---------- Checks (the server checks the same rules) ----------

  function findQuestionProblem(question) {
    if (question.question.trim() === "") return "write the question";
    if (question.question.trim().length > 500) return "the question is longer than 500 characters";
    if (question.options.some((option) => option.trim() === "")) return "fill in every option";

    const lowered = question.options.map((option) => option.trim().toLowerCase());
    if (new Set(lowered).size !== lowered.length) return "options must be different from each other";

    if (question.correctAnswer < 0 || question.correctAnswer >= question.options.length) {
      return "choose the correct answer";
    }

    const time = Number(question.timeLimitSeconds);
    if (!Number.isInteger(time) || time < 5 || time > 300) return "time must be 5–300 seconds";

    const points = Number(question.points);
    if (!Number.isInteger(points) || points < 1 || points > 100) return "points must be 1–100";

    return "";
  }

  function findSettingsProblem() {
    if (!settings.title.trim()) return "Quiz title is required.";
    if (
      settings.availableFrom &&
      settings.availableUntil &&
      new Date(settings.availableUntil) <= new Date(settings.availableFrom)
    ) {
      return "The end date must be after the start date.";
    }
    return "";
  }

  function isQuizValid() {
    const settingsProblem = findSettingsProblem();
    if (settingsProblem) {
      setError(settingsProblem);
      return false;
    }

    for (let index = 0; index < editableQuestions.length; index++) {
      const problem = findQuestionProblem(editableQuestions[index]);
      if (problem) {
        setError(`Question ${index + 1}: ${problem}.`);
        return false;
      }
    }

    return true;
  }

  // ---------- Saving and publishing ----------

  // Saves the settings, and the questions while the quiz is a draft. Returns true on success.
  async function saveDraft() {
    setError("");
    setMessage("");

    if (!isQuizValid()) return false;

    setIsSaving(true);
    try {
      let savedQuiz = await updateQuizSettings(quizId, {
        title: settings.title.trim(),
        description: settings.description.trim(),
        availableFrom: fromLocalInput(settings.availableFrom),
        availableUntil: fromLocalInput(settings.availableUntil),
      });

      if (savedQuiz.status === "draft") {
        savedQuiz = await saveQuizQuestions(quizId, editableQuestions.map(toPayload));
      }

      showQuiz(savedQuiz);
      return true;
    } catch (saveError) {
      setError(saveError.message);
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSave() {
    if (await saveDraft()) setMessage(isDraft ? "Draft saved." : "Quiz settings saved.");
  }

  async function handlePreview() {
    if (hasChanges && !(await saveDraft())) return;
    navigate(`/quizzes/${quizId}/preview`);
  }

  async function publishQuiz() {
    if (editableQuestions.length === 0) {
      setError("Add at least one question before publishing.");
      return;
    }

    if (!(await saveDraft())) return;

    setIsSaving(true);
    try {
      showQuiz(await publishQuizRequest(quizId));
      setMessage("Quiz published. Library members can now play it.");
    } catch (publishError) {
      setError(publishError.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function unpublishQuiz() {
    setError("");
    setMessage("");
    setIsSaving(true);
    try {
      showQuiz(await unpublishQuizRequest(quizId));
      setMessage("Quiz moved back to draft. Results already recorded are kept.");
    } catch (unpublishError) {
      setError(unpublishError.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteQuiz() {
    if (!window.confirm(`Delete "${quiz.title}"? Quizzes that already have results are archived instead.`)) {
      return;
    }

    setError("");
    setIsSaving(true);
    try {
      const result = await deleteQuizRequest(quizId);

      if (result.deleted) {
        navigate(`/libraries/${quiz.libraryId}`);
        return;
      }

      setQuiz({ ...quiz, status: "archived" });
      setMessage(result.message);
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setIsSaving(false);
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
        <Link to="/libraries" className="btn btn-outline-primary">My Libraries</Link>
      </main>
    );
  }

  const canEditQuestions = isDraft && !isSaving;
  const canEditSettings = !isArchived && !isSaving;

  return (
    <main className="container py-5">
      <div className="d-flex justify-content-between align-items-start mb-4">
        <div>
          <h1>Question Editor</h1>
          <p>
            Status: <strong>{quiz.status}</strong> · Questions: {editableQuestions.length}
            {hasChanges && " · Unsaved changes"}
          </p>
          {quiz.status === "published" && <p>Unpublish the quiz to change its questions.</p>}
          {isArchived && <p>This quiz is archived. Its results are kept, but it can no longer be edited.</p>}
        </div>

        <Link to={`/libraries/${quiz.libraryId}`} className="btn btn-outline-primary">
          Back to library
        </Link>
      </div>

      {message && <p className="text-success" role="status">{message}</p>}
      {error && <p className="text-danger" role="alert">{error}</p>}

      <section className="review-card">
        <h2 className="review-card-title">Quiz settings</h2>

        <label htmlFor="quiz-title">Title</label>
        <input
          id="quiz-title"
          className="editor-input"
          type="text"
          maxLength={100}
          value={settings.title}
          disabled={!canEditSettings}
          onChange={(event) => updateSetting("title", event.target.value)}
        />

        <label htmlFor="quiz-description">Description (optional)</label>
        <textarea
          id="quiz-description"
          className="editor-input"
          maxLength={1000}
          value={settings.description}
          disabled={!canEditSettings}
          onChange={(event) => updateSetting("description", event.target.value)}
        />

        <label htmlFor="quiz-from">Available from (optional)</label>
        <input
          id="quiz-from"
          className="editor-input"
          type="datetime-local"
          value={settings.availableFrom}
          disabled={!canEditSettings}
          onChange={(event) => updateSetting("availableFrom", event.target.value)}
        />

        <label htmlFor="quiz-until">Available until (optional)</label>
        <input
          id="quiz-until"
          className="editor-input"
          type="datetime-local"
          value={settings.availableUntil}
          disabled={!canEditSettings}
          onChange={(event) => updateSetting("availableUntil", event.target.value)}
        />
      </section>

      {editableQuestions.length === 0 && (
        <p>No questions yet. Use “Add question” to write the first one.</p>
      )}

      {editableQuestions.map((question, questionIndex) => (
        <div key={question.key} className="review-card">
          <div className="d-flex justify-content-between align-items-center">
            <label htmlFor={`question-${question.key}`}>
              Question {questionIndex + 1}
              {question.source === "ai" && " (AI)"}
            </label>

            <div className="d-flex gap-1">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                aria-label={`Move question ${questionIndex + 1} up`}
                disabled={!canEditQuestions || questionIndex === 0}
                onClick={() => moveQuestion(questionIndex, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                aria-label={`Move question ${questionIndex + 1} down`}
                disabled={!canEditQuestions || questionIndex === editableQuestions.length - 1}
                onClick={() => moveQuestion(questionIndex, 1)}
              >
                ↓
              </button>
            </div>
          </div>

          <input
            id={`question-${question.key}`}
            className="editor-input"
            type="text"
            maxLength={500}
            value={question.question}
            disabled={!canEditQuestions}
            onChange={(event) => updateQuestionText(questionIndex, event.target.value)}
          />

          {question.sourceQuote && (
            <p className="text-muted small">From the material: “{question.sourceQuote}”</p>
          )}

          <label htmlFor={`option-count-${question.key}`}>Number of options</label>
          <select
            id={`option-count-${question.key}`}
            className="form-select form-select-sm mb-2"
            value={question.options.length}
            disabled={!canEditQuestions}
            onChange={(event) => changeOptionCount(questionIndex, Number(event.target.value))}
          >
            <option value={4}>4 options</option>
            <option value={2}>2 options</option>
          </select>

          <div className="editor-options">
            {question.options.map((option, optionIndex) => (
              <div key={optionIndex} className="editor-option-row">
                <input
                  type="radio"
                  name={`correct-answer-${question.key}`}
                  aria-label={`Option ${OPTION_LETTERS[optionIndex]} is correct`}
                  checked={question.correctAnswer === optionIndex}
                  disabled={!canEditQuestions}
                  onChange={() => updateCorrectAnswer(questionIndex, optionIndex)}
                />

                <span>{OPTION_LETTERS[optionIndex]}</span>

                <input
                  className="editor-input"
                  type="text"
                  maxLength={200}
                  aria-label={`Option ${OPTION_LETTERS[optionIndex]}`}
                  value={option}
                  disabled={!canEditQuestions}
                  onChange={(event) => updateOption(questionIndex, optionIndex, event.target.value)}
                />
              </div>
            ))}
          </div>

          <label htmlFor={`explanation-${question.key}`}>Explanation (optional)</label>
          <textarea
            id={`explanation-${question.key}`}
            className="editor-input"
            maxLength={1000}
            value={question.explanation || ""}
            disabled={!canEditQuestions}
            onChange={(event) => updateQuestion(questionIndex, { explanation: event.target.value })}
          />

          <div className="d-flex gap-3">
            <div>
              <label htmlFor={`time-${question.key}`}>Time (seconds)</label>
              <input
                id={`time-${question.key}`}
                className="editor-input"
                type="number"
                min={5}
                max={300}
                value={question.timeLimitSeconds}
                disabled={!canEditQuestions}
                onChange={(event) => updateQuestion(questionIndex, { timeLimitSeconds: event.target.value })}
              />
            </div>
            <div>
              <label htmlFor={`points-${question.key}`}>Points</label>
              <input
                id={`points-${question.key}`}
                className="editor-input"
                type="number"
                min={1}
                max={100}
                value={question.points}
                disabled={!canEditQuestions}
                onChange={(event) => updateQuestion(questionIndex, { points: event.target.value })}
              />
            </div>
          </div>

          <button
            type="button"
            className="btn btn-outline-danger btn-sm"
            disabled={!canEditQuestions}
            onClick={() => deleteQuestion(questionIndex)}
          >
            Delete Question
          </button>
        </div>
      ))}

      <div className="d-flex flex-wrap gap-2">
        {isDraft && (
          <button type="button" className="btn btn-outline-primary" disabled={!canEditQuestions} onClick={addQuestion}>
            Add question
          </button>
        )}

        {!isArchived && (
          <button type="button" className="btn btn-outline-primary" disabled={isSaving} onClick={handleSave}>
            {isDraft ? "Save draft" : "Save settings"}
          </button>
        )}

        {!isArchived && editableQuestions.length > 0 && (
          <button type="button" className="btn btn-outline-primary" disabled={isSaving} onClick={handlePreview}>
            Preview
          </button>
        )}

        {isDraft && (
          <button type="button" className="btn btn-primary" disabled={isSaving} onClick={publishQuiz}>
            Publish Quiz
          </button>
        )}

        {quiz.status === "published" && (
          <button type="button" className="btn btn-outline-secondary" disabled={isSaving} onClick={unpublishQuiz}>
            Unpublish
          </button>
        )}

        {!isArchived && (
          <button type="button" className="btn btn-outline-danger" disabled={isSaving} onClick={deleteQuiz}>
            Delete quiz
          </button>
        )}
      </div>
    </main>
  );
}

export default QuestionEditor;
