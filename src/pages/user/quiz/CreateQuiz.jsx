import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import {
  getLibrary,
  generateQuizQuestions,
  createQuiz,
  addAiQuestions,
} from "../../data";

// Upload limits (the server checks the same limits)
const MAX_FILES = 5;
const MAX_FILE_MB = 20;
const MAX_TOTAL_MB = 40;
const MB = 1024 * 1024;
const NOTE_MAX_LENGTH = 150;

// What the questions should test (sent to the AI as "focus")
const KNOWLEDGE_TYPES = [
  { value: "factual", label: "Facts and terms" },
  { value: "conceptual", label: "Concepts and relationships" },
  { value: "procedural", label: "Steps and methods" },
  { value: "metacognitive", label: "Study strategies" },
];

function CreateQuiz() {
  const navigate = useNavigate();
  const { id: libraryId } = useParams();

  const [library, setLibrary] = useState(null);
  const [libraryStatus, setLibraryStatus] = useState("loading");

  const [quizTitle, setQuizTitle] = useState("");
  const [materialFiles, setMaterialFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [questionCount, setQuestionCount] = useState(10);
  const [difficulty, setDifficulty] = useState("medium");
  const [focus, setFocus] = useState([]);
  const [note, setNote] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // Load the library: only its owner can create quizzes in it
  useEffect(() => {
    async function loadLibrary() {
      try {
        const lib = await getLibrary(libraryId);

        if (!lib) {
          setLibraryStatus("notfound");
          return;
        }

        setLibrary(lib);
        setLibraryStatus(lib.isOwner ? "ready" : "notowner");
      } catch {
        setLibraryStatus("error");
      }
    }

    loadLibrary();
  }, [libraryId]);

  function handleFileChange(event) {
    const selectedFiles = Array.from(event.target.files);

    const invalidFiles = selectedFiles.filter((file) => {
      const fileName = file.name.toLowerCase();

      return !fileName.endsWith(".pdf") && !fileName.endsWith(".docx");
    });

    let fileError = "";

    if (invalidFiles.length > 0) {
      fileError = "Only PDF and DOCX files are allowed.";
    } else if (selectedFiles.length > MAX_FILES) {
      fileError = `You can upload at most ${MAX_FILES} files.`;
    } else if (selectedFiles.some((file) => file.size > MAX_FILE_MB * MB)) {
      fileError = `Each file must be ${MAX_FILE_MB} MB or less.`;
    } else if (
      selectedFiles.reduce((total, file) => total + file.size, 0) > MAX_TOTAL_MB * MB
    ) {
      fileError = `All files together must be ${MAX_TOTAL_MB} MB or less.`;
    }

    if (fileError) {
      setMaterialFiles([]);
      setErrors((currentErrors) => ({ ...currentErrors, files: fileError }));
      return;
    }

    setMaterialFiles(selectedFiles);
    setErrors((currentErrors) => ({ ...currentErrors, files: "" }));
  }

  function toggleFocus(value) {
    setFocus((currentFocus) =>
      currentFocus.includes(value)
        ? currentFocus.filter((item) => item !== value)
        : [...currentFocus, value]
    );
  }

  function validateTitle(newErrors) {
    if (!quizTitle.trim()) {
      newErrors.title = "Quiz title is required.";
    } else if (quizTitle.trim().length > 100) {
      newErrors.title = "Quiz title cannot exceed 100 characters.";
    }
  }

  function validateForm() {
    const newErrors = {};

    validateTitle(newErrors);

    if (materialFiles.length === 0) {
      newErrors.files = "Upload at least one course material.";
    }

    if (note.length > NOTE_MAX_LENGTH) {
      newErrors.note = `The note cannot exceed ${NOTE_MAX_LENGTH} characters.`;
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  }

  // AI: generate the questions, then save them in a new draft and open the editor
  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");

    if (!validateForm()) {
      return;
    }

    setIsGenerating(true);
    setMessage("AI is generating your quiz, please wait…");

    try {
      const generated = await generateQuizQuestions(materialFiles, {
        count: questionCount,
        difficulty,
        focus: focus.join(","),
        note: note.trim(),
      });

      const quiz = await createQuiz({ libraryId, title: quizTitle.trim() });

      try {
        await addAiQuestions(quiz.id, generated.questions);
      } catch (error) {
        // The draft exists, so open it and say what went wrong
        navigate(`/quizzes/${quiz.id}/edit`, {
          state: { notice: `The draft was created, but the questions were not added: ${error.message}` },
        });
        return;
      }

      navigate(`/quizzes/${quiz.id}/edit`, {
        state: { notice: generated.coverageNote || "" },
      });
    } catch (error) {
      setMessage("");
      setErrors((currentErrors) => ({ ...currentErrors, form: error.message }));
      setIsGenerating(false);
    }
  }

  // Manual: create an empty draft and open the editor
  async function handleWriteMyself() {
    setMessage("");

    const newErrors = {};
    validateTitle(newErrors);
    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    setIsCreating(true);

    try {
      const quiz = await createQuiz({ libraryId, title: quizTitle.trim() });
      navigate(`/quizzes/${quiz.id}/edit`);
    } catch (error) {
      setErrors({ form: error.message });
      setIsCreating(false);
    }
  }

  const backLink = (
    <Link to={`/libraries/${libraryId}`} className="btn btn-outline-primary">
      Back to library
    </Link>
  );

  if (libraryStatus !== "ready") {
    const statusMessages = {
      loading: "Loading library…",
      notfound: "This library was not found.",
      notowner: "Only the library owner can create quizzes in this library.",
      error: "We couldn't load this library. Please try again.",
    };

    return (
      <main className="container py-5">
        <p role={libraryStatus === "loading" ? "status" : "alert"}>
          {statusMessages[libraryStatus]}
        </p>
        {backLink}
      </main>
    );
  }

  const isBusy = isGenerating || isCreating;

  return (
    <main className="container py-5">
      <div className="d-flex justify-content-between align-items-start mb-4">
        <div>
          <h1>Create Quiz</h1>
          <p>
            Library: <strong>{library.name}</strong>
          </p>
          <p>Upload your course materials to generate MCQ questions, or write the questions yourself.</p>
        </div>

        {backLink}
      </div>

      <form onSubmit={handleSubmit} className="bg-white border rounded-4 p-4 mx-auto quiz-form">
        <div className="mb-3">
          <label htmlFor="quiz-title">Quiz title</label>

          <input
            className="form-control"
            id="quiz-title"
            type="text"
            maxLength={100}
            value={quizTitle}
            onChange={(event) => setQuizTitle(event.target.value)}
            placeholder="Example: Chapter 3 Practice Quiz"
          />

          {errors.title && <p role="alert" className="text-danger mt-1">{errors.title}</p>}
        </div>

        <div className="mb-3">
          <label className="form-label" htmlFor="material-files">
            Course materials — PDF or DOCX (up to {MAX_FILES} files, {MAX_FILE_MB} MB each)
          </label>

          <input
            className="form-control"
            id="material-files"
            type="file"
            accept=".pdf,.docx"
            multiple
            disabled={isBusy}
            onChange={handleFileChange}
          />

          {errors.files && <p role="alert" className="text-danger mt-1">{errors.files}</p>}
        </div>

        <div className="mb-3">
          <label className="form-label" htmlFor="quiz-count">Number of questions</label>
          <select
            className="form-select"
            id="quiz-count"
            value={questionCount}
            disabled={isBusy}
            onChange={(event) => setQuestionCount(Number(event.target.value))}
          >
            <option value="5">5 questions</option>
            <option value="10">10 questions</option>
            <option value="15">15 questions</option>
            <option value="20">20 questions</option>
          </select>
        </div>

        <div className="mb-3">
          <label className="form-label" htmlFor="quiz-difficulty">Difficulty level</label>
          <select
            className="form-select"
            id="quiz-difficulty"
            value={difficulty}
            disabled={isBusy}
            onChange={(event) => setDifficulty(event.target.value)}
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
          <p>Question type: Multiple Choice</p>
        </div>

        <fieldset className="mb-3">
          <legend className="form-label fs-6">Focus (optional — leave empty for a mix)</legend>
          {KNOWLEDGE_TYPES.map((type) => (
            <div key={type.value} className="form-check">
              <input
                className="form-check-input"
                type="checkbox"
                id={`focus-${type.value}`}
                checked={focus.includes(type.value)}
                disabled={isBusy}
                onChange={() => toggleFocus(type.value)}
              />
              <label className="form-check-label" htmlFor={`focus-${type.value}`}>
                {type.label}
              </label>
            </div>
          ))}
        </fieldset>

        <div className="mb-3">
          <label className="form-label" htmlFor="quiz-note">
            Note for the AI (optional)
          </label>
          <input
            className="form-control"
            id="quiz-note"
            type="text"
            maxLength={NOTE_MAX_LENGTH}
            value={note}
            disabled={isBusy}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Example: focus on chapter 2 definitions"
          />
          <p className="text-muted small">{note.length}/{NOTE_MAX_LENGTH}</p>
          {errors.note && <p role="alert" className="text-danger mt-1">{errors.note}</p>}
        </div>

        {materialFiles.length > 0 && (
          <div className="mb-3">
            <h2>Selected files</h2>

            <ul>
              {materialFiles.map((file) => (
                <li key={`${file.name}-${file.lastModified}`}>
                  {file.name}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="d-flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary" disabled={isBusy}>
            {isGenerating ? "Building your quiz…" : "Generate quiz"}
          </button>

          <button
            type="button"
            className="btn btn-outline-primary"
            disabled={isBusy}
            onClick={handleWriteMyself}
          >
            {isCreating ? "Creating…" : "Write questions myself"}
          </button>
        </div>

        {message && <p className="text-success mt-3" role="status">{message}</p>}
        {errors.form && <p role="alert" className="text-danger mt-3">{errors.form}</p>}
      </form>
    </main>
  );
}

export default CreateQuiz;
