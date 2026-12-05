import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { getFlashcardSet } from "../../data";

/*
  FC-04 Study Flashcards

  Retrieves a saved flashcard set from the backend.
  Library owners and joined members can study its cards.

  Cards are shuffled at the start of the session.
  Users flip cards and mark them right or wrong.
  Incorrect cards return to the remaining deck.

  When all cards are answered correctly, users can
  play again with a newly shuffled deck.

  Study progress remains local to the current session.
  No scores or individual answers are stored.
*/

const ROUTES = {
  set: (id) => `/flashcards/${id}`, // FC-03
  library: (id) => `/libraries/${id}`, // LIB-04
  myLibraries: "/libraries",
  dashboard: "/dashboard",
};

const SWIPE_DISTANCE = 100; // how far (px) a card must be dragged to count as an answer
const LEAVE_MS = 250; // how long the card takes to slide away
const BURST_MS = 900; // how long the stars / ?? show after marking a card
const STAR_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

// Returns a new array in random order (Fisher–Yates shuffle)
function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Puts a missed card back at a random place later in the pile:
// never straight next, unless it's the only card left
function putBackLater(rest, card) {
  const earliest = rest.length > 0 ? 1 : 0;
  const index = earliest + Math.floor(Math.random() * (rest.length - earliest + 1));
  return [...rest.slice(0, index), card, ...rest.slice(index)];
}


export default function StudyFlashcards() {
  const { id } = useParams();

  const [set, setSet] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setStatus("loading");
      setError("");

      try {
        const found = await getFlashcardSet(id);

        if (cancelled) return;

        if (!found) {
          setStatus("notfound");
          return;
        }

        setSet(found);
        setStatus("ready");

      } catch (error) {
        if (cancelled) return;

        setError(
          error.message || "Couldn't load these flashcards."
        );
        setStatus("error");
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [id, retry]);

  if (status === "loading") {
    return (
      <main className="lib-page">
        <p className="lib-message" role="status">
          Loading flashcards…
        </p>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="lib-page">
        <div className="lib-message" role="alert">
          <p>{error}</p>

          <button
            type="button"
            className="secondary-button"
            onClick={() => setRetry((prev) => prev + 1)}
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  if (status === "notfound") {
    return (
      <main className="lib-page">
        <div className="lib-message" role="alert">
          <p>
            This flashcard set doesn't exist, or you
            don't have access to it.
          </p>

          <Link
            to={ROUTES.myLibraries}
            className="primary-button"
          >
            Back to My Libraries
          </Link>
        </div>
      </main>
    );
  }

  return (
    <StudySession
      key={id}
      id={id}
      state={set}
    />
  );
}

// Existing study functionality
function StudySession({ id, state }) {
  const cards = state.cards;


  const [deck, setDeck] = useState(() => shuffle(cards)); // cards still to get right; deck[0] is showing
  const [flipped, setFlipped] = useState(false);
  const [turn, setTurn] = useState(0); // goes up with every answer; the card's key, so each new card starts unflipped
  const [menuOpen, setMenuOpen] = useState(false);

  // Sliding the card
  const [dragStart, setDragStart] = useState(null); // where the finger / mouse went down, while dragging
  const [dragX, setDragX] = useState(0); // how far the card has been dragged (negative = left)
  const [leaving, setLeaving] = useState(null); // "left" | "right" while the card slides away
  const [burst, setBurst] = useState(null); // { kind: "right" | "wrong", id } while the feedback shows

  const current = deck[0];
  const done = cards.length > 0 && deck.length === 0;

  // Mark the card: it slides away, then the next card comes in
  function answer(isRight) {
    if (!flipped || leaving) return; // look at the answer first
    setLeaving(isRight ? "right" : "left");

    const burstId = Date.now();
    setBurst({ kind: isRight ? "right" : "wrong", id: burstId });
    setTimeout(() => setBurst((shown) => (shown && shown.id === burstId ? null : shown)), BURST_MS);
    setTimeout(() => {
      const rest = deck.slice(1);
      setDeck(isRight ? rest : putBackLater(rest, current));
      setFlipped(false);
      setLeaving(null);
      setDragX(0);
      setTurn((count) => count + 1);
    }, LEAVE_MS);
  }

  function handlePointerDown(event) {
    if (leaving) return;
    event.currentTarget.setPointerCapture(event.pointerId); // keep following even outside the card
    setDragStart(event.clientX);
  }

  function handlePointerMove(event) {
    if (dragStart === null) return;
    setDragX(event.clientX - dragStart);
  }

  function handlePointerUp() {
    if (dragStart === null) return;
    setDragStart(null);
    if (Math.abs(dragX) < 10) {
      // Barely moved: it was a tap, so flip
      setDragX(0);
      setFlipped(!flipped);
    } else if (flipped && Math.abs(dragX) >= SWIPE_DISTANCE) {
      answer(dragX > 0); // far enough: right = right, left = wrong
    } else {
      setDragX(0); // not far enough, or not flipped yet: spring back
    }
  }

  function playAgain() {
    setDeck(shuffle(cards));
    setFlipped(false);
    setTurn(turn + 1);
  }

  // Keyboard: ← wrong, → right. No dependency list, so it always uses the latest cards.
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "ArrowLeft") answer(false);
      if (event.key === "ArrowRight") answer(true);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  });

  // Error / empty: nothing to study
  if (cards.length === 0) {
    return (
      <main className="lib-page">
        <div className="lib-message" role="alert">
          <p>This set has no cards to study yet.</p>
          <Link to={ROUTES.set(id)} className="primary-button">
            Go to the flashcard set
          </Link>
        </div>
      </main>
    );
  }

  const libraryLink = state.libraryId ? ROUTES.library(state.libraryId) : ROUTES.myLibraries;

  // The card's look: flipped, being dragged (follows the finger with no delay), or sliding away
  let cardClass = "fc-study-card";
  if (flipped) cardClass += " is-flipped";
  if (dragStart !== null) cardClass += " is-dragging";
  if (leaving) cardClass += ` fc-leave-${leaving}`;

  return (
    <main className="fc-study-page">
      <header className="fc-study-top">
        <div className="fc-menu">
          <button
            type="button"
            className="fc-menu-button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-expanded={menuOpen}
            aria-controls="fc-menu-list"
            aria-label="Menu"
          >
            ☰
          </button>
          {menuOpen && (
            <ul id="fc-menu-list" className="fc-menu-list">
              <li>
                <Link to={libraryLink}>Back to library</Link>
              </li>
              <li>
                <Link to={ROUTES.dashboard}>Dashboard</Link>
              </li>
            </ul>
          )}
        </div>
        <h1 className="fc-study-title">{state.title}</h1>
        <p className="fc-study-left">{done ? "" : `${deck.length} left`}</p>
      </header>

      {done ? (
        <section className="fc-study-done" role="status">
          <h2>All done!</h2>
          <p>You got all {cards.length} cards right.</p>
          <button type="button" className="primary-button" onClick={playAgain}>
            Play again
          </button>
        </section>
      ) : (
        <>
          <section className="fc-study-area" aria-label="Flashcard">
            <button
              type="button"
              className={dragX <= -SWIPE_DISTANCE && flipped ? "fc-side fc-side-wrong is-active" : "fc-side fc-side-wrong"}
              onClick={() => answer(false)}
              disabled={!flipped || leaving !== null}
            >
              Wrong
            </button>

            {/* Tap to flip, slide to answer. The face you can't see is hidden from screen readers. */}
            <button
              key={turn}
              type="button"
              className={cardClass}
              style={dragX !== 0 && !leaving ? { transform: `translateX(${dragX}px) rotate(${dragX / 20}deg)` } : undefined}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onClick={(event) => {
                if (event.detail === 0) setFlipped(!flipped); // Enter / Space (taps are handled on pointer up)
              }}
            >
              <span className="fc-study-inner">
                <span className="fc-face fc-face-front" aria-hidden={flipped}>
                  <span className="fc-face-label">Question</span>
                  <span className="fc-face-text">{current.front}</span>
                </span>
                <span className="fc-face fc-face-back" aria-hidden={!flipped}>
                  <span className="fc-face-label">Answer</span>
                  <span className="fc-face-text">{current.back}</span>
                </span>
              </span>
            </button>

            <button
              type="button"
              className={dragX >= SWIPE_DISTANCE && flipped ? "fc-side fc-side-right is-active" : "fc-side fc-side-right"}
              onClick={() => answer(true)}
              disabled={!flipped || leaving !== null}
            >
              Right
            </button>

            {/* Feedback: stars for right, ?? for wrong */}
            {burst && (
              <span key={burst.id} className="fc-burst" aria-hidden="true">
                {burst.kind === "right" ? (
                  <>
                    {STAR_ANGLES.map((angle) => (
                      <span key={angle} className="fc-star" style={{ "--angle": `${angle}deg` }}>★</span>
                    ))}
                    <span className="fc-star fc-star-main">★</span>
                  </>
                ) : (
                  <span className="fc-question-marks">??</span>
                )}
              </span>
            )}
          </section>

          <p className="fc-study-hint" aria-live="polite">
            {flipped ? "Did you get it? Slide left for wrong, right for right" : "Tap the card to see the answer"}
          </p>
        </>
      )}
    </main>
  );
}
