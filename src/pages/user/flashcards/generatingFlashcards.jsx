import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { generateFlashcards, createFlashcardSet } from "../../data";

/*
  FC-02  Generating Flashcards — the loading screen after FC-01
  Sends the files from FC-01 to the AI, saves the cards as a flashcard set in the library,
  then opens FC-03 Flashcard Set Details for the saved set.
  The choices arrive in the link's state:
  { requestId, title, cardCount, difficulty, files, fileNames, libraryId, libraryName, courseCode }
  - Opened without those choices (e.g. typed in) → message + back to the form
  - AI or saving fails → the error + back to the form (nothing is saved)
  - Cancel → back to the form; the set is not saved or opened
*/

const ROUTES = {
  create: (id) => `/libraries/${id}/flashcards/create`, // FC-01
  setDetails: (setId) => `/flashcards/${setId}`, // FC-03
};

const STEPS = ["Reading your materials…", "Finding the key ideas…", "Writing your flashcards…", "Saving your set…"];
const STEP_MS = 3000; // how long each step message shows while the AI works

// Kept outside the component so they survive React re-mounting the page:
// - startedRequests: each submit from FC-01 runs the AI only once
// - activeRequestId: the request whose page is still open (cleared when the user leaves)
const startedRequests = new Set();
let activeRequestId = null;

export default function GeneratingFlashcards() {
  const { id } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [stepIndex, setStepIndex] = useState(0);
  const [error, setError] = useState("");

  const hasChoices = Boolean(state?.files?.length);

  // Move through the step messages while the AI works (stops on the last one)
  useEffect(() => {
    if (!hasChoices || error) return;

    const stepTimer = setInterval(() => {
      setStepIndex((index) => Math.min(index + 1, STEPS.length - 2));
    }, STEP_MS);

    return () => clearInterval(stepTimer);
  }, [hasChoices, error]);

  // Generate the cards, save the set, then open it
  useEffect(() => {
    if (!hasChoices) return;

    activeRequestId = state.requestId;

    if (!startedRequests.has(state.requestId)) {
      startedRequests.add(state.requestId);
      createSet(state);
    }

    return () => {
      if (activeRequestId === state.requestId) activeRequestId = null;
    };
  }, [hasChoices, state]);

  async function createSet(choices) {
    try {
      const generated = await generateFlashcards(choices.files, {
        count: choices.cardCount,
        difficulty: choices.difficulty,
      });

      // The user pressed Cancel while the AI was working: save nothing
      if (activeRequestId !== choices.requestId) return;

      setStepIndex(STEPS.length - 1);

      const set = await createFlashcardSet(choices.libraryId, {
        title: choices.title,
        difficulty: choices.difficulty,
        sourceFiles: choices.fileNames,
        cards: generated.cards.map((card) => ({ front: card.front, back: card.back })),
      });

      // Open the new set only if the user is still on this page (replace: Back skips this screen)
      if (activeRequestId === choices.requestId) {
        navigate(ROUTES.setDetails(set.id), { replace: true });
      }
    } catch (createError) {
      if (activeRequestId === choices.requestId) {
        setError(createError.message || "We couldn't create your flashcards.");
      }
    }
  }

  // Error: nothing to generate
  if (!hasChoices) {
    return (
      <main className="lib-page">
        <div className="lib-message" role="alert">
          <p>There's nothing to generate. Start from the Create flashcards form.</p>
          <Link to={ROUTES.create(id)} className="primary-button">
            Create flashcards
          </Link>
        </div>
      </main>
    );
  }

  // Error: the AI or saving failed
  if (error) {
    return (
      <main className="lib-page">
        <div className="lib-message" role="alert">
          <p>{error}</p>
          <p>Nothing was saved. You can try again from the form.</p>
          <Link to={ROUTES.create(id)} className="primary-button" replace>
            Back to Create flashcards
          </Link>
        </div>
      </main>
    );
  }

  const fileCount = state.fileNames.length;

  return (
    <main className="create-page">
      <div className="create-card fc-generating">
        <span className="fc-spinner" aria-hidden="true" />

        <h1>Generating your flashcards</h1>
        <p>
          {state.cardCount} {state.difficulty} cards for <strong>{state.title}</strong>, from {fileCount}{" "}
          {fileCount === 1 ? "file" : "files"}.
        </p>

        <div className="fc-gen-bar" role="progressbar" aria-label="Generating flashcards">
          <div className="fc-gen-fill" style={{ animationDuration: `${STEP_MS * (STEPS.length - 1)}ms` }} />
        </div>
        {/* the key makes each new step fade in */}
        <p key={stepIndex} className="fc-gen-step" aria-live="polite">
          {STEPS[stepIndex]}
        </p>

        <Link to={ROUTES.create(id)} replace>
          Cancel
        </Link>
      </div>
    </main>
  );
}
