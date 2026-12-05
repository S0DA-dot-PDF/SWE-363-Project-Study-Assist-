import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  getFlashcardSet,
  deleteFlashcardSet,
  addFlashcard,
  updateFlashcard,
  deleteFlashcard,
} from "../../data";

/*
  FC-03 Flashcard Set Details

  Displays a saved flashcard set and its cards.
  Library owners and joined members can view and study.
  Only the owner can add, edit or delete cards
  and delete the entire set.

  Card modifications are saved through the backend API.
  Newly generated sets must be saved before opening
  this page using their real database ID.
*/

const ROUTES = {
  myLibraries: "/libraries",
  library: (id) => `/libraries/${id}`, // LIB-04
  study: (setId) => `/flashcards/${setId}/study`, // FC-04
};

const capitalise = (word) => word.charAt(0).toUpperCase() + word.slice(1);

export default function FlashcardSetDetails() {

  const { id } = useParams();
  const navigate = useNavigate();

  // Page status: loading | error | notfound | ready
  const [status, setStatus] = useState("loading");
  const [set, setSet] = useState(null);
  const [cards, setCards] = useState([]);

  // Editing one card at a time
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({ front: "", back: "" });
  const [draftError, setDraftError] = useState("");

  // Confirm box: null | { type: "card", card } | { type: "set" }
  const [confirm, setConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");



  const load = useCallback(async () => {
    setStatus("loading");
    setActionError("");
    setEditingId(null);
    setConfirm(null);

    // Only saved flashcard sets have a real database ID.
    if (id === "new") {
      setStatus("notfound");
      return;
    }

    try {
      const found = await getFlashcardSet(id);

      if (!found) {
        setStatus("notfound");
        return;
      }

      setSet(found);
      setCards(found.cards);
      setStatus("ready");

    } catch (error) {
      setActionError(
        error.message || "Couldn't load these flashcards."
      );
      setStatus("error");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // ---------- Page-level states ----------
  if (status === "loading") {
    return (
      <main className="lib-page">
        <p className="lib-message" role="status">Loading flashcards…</p>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="lib-page">
        <div className="lib-message" role="alert">
          <p>{actionError || "We couldn't load these flashcards."}</p>
          <button type="button" className="secondary-button" onClick={load}>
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
          <p>This flashcard set doesn't exist, or you don't have access to it.</p>
          <Link to={ROUTES.myLibraries} className="primary-button">
            Back to My Libraries
          </Link>
        </div>
      </main>
    );
  }

  // ---------- Ready: the set ----------
  const isOwner = set.isOwner === true;
  const busy = saving || deleting;
  const libraryLink = set.libraryId ? ROUTES.library(set.libraryId) : ROUTES.myLibraries;

  // "15 cards · Hard · from lecture-3.pdf, summary.docx" (only the parts this set has)
  const details = [`${cards.length} ${cards.length === 1 ? "card" : "cards"}`];
  if (set.difficulty) details.push(capitalise(set.difficulty));
  if (set.sourceFiles?.length > 0) {
    details.push(`from ${set.sourceFiles.join(", ")}`);
  }


  function startEdit(card) {
    if (!isOwner || busy) return;

    setEditingId(card.id);
    setDraft({
      front: card.front,
      back: card.back,
    });
    setDraftError("");
    setActionError("");
  }

  function handleDraftChange(event) {
    const { name, value } = event.target;

    setDraft((prev) => ({
      ...prev,
      [name]: value,
    }));

    setDraftError("");
  }

  // Save a new card or update an existing card
  async function saveEdit(event) {
    event.preventDefault();

    if (!isOwner || busy || editingId === null) return;

    const front = draft.front.trim();
    const back = draft.back.trim();

    if (!front || !back) {
      setDraftError(
        "Both the question and the answer are needed."
      );
      return;
    }

    if (front.length > 500) {
      setDraftError(
        "The question cannot exceed 500 characters."
      );
      return;
    }

    if (back.length > 2000) {
      setDraftError(
        "The answer cannot exceed 2000 characters."
      );
      return;
    }

    setSaving(true);
    setDraftError("");
    setActionError("");

    try {
      const card = { front, back };

      const updatedSet = String(editingId).startsWith("new-")
        ? await addFlashcard(id, card)
        : await updateFlashcard(id, editingId, card);

      setSet(updatedSet);
      setCards(updatedSet.cards);
      setEditingId(null);

    } catch (error) {
      setDraftError(
        error.message || "Couldn't save the card. Please try again."
      );

    } finally {
      setSaving(false);
    }
  }

  // Cancel editing without modifying the database
  function cancelEdit() {
    if (busy) return;

    setCards((prev) =>
      prev.filter(
        (card) =>
          card.id !== editingId ||
          !String(card.id).startsWith("new-")
      )
    );

    setEditingId(null);
    setDraftError("");
  }

  // Open an empty form for a new card
  function addCard() {
    if (!isOwner || busy || editingId !== null) return;

    if (cards.length >= 100) {
      setActionError(
        "A flashcard set cannot exceed 100 cards."
      );
      return;
    }

    const card = {
      id: `new-${Date.now()}`,
      front: "",
      back: "",
    };

    setCards((prev) => [...prev, card]);
    startEdit(card);
  }

  // Delete an individual card or the entire set
  async function handleConfirm() {
    if (!isOwner || busy || !confirm) return;

    setDeleting(true);
    setActionError("");

    try {
      if (confirm.type === "card") {
        const updatedSet = await deleteFlashcard(
          id,
          confirm.card.id
        );

        setSet(updatedSet);
        setCards(updatedSet.cards);
        setConfirm(null);

      } else if (confirm.type === "set") {
        await deleteFlashcardSet(id);

        navigate(libraryLink, {
          replace: true,
        });
      }

    } catch (error) {
      setActionError(
        error.message || "Couldn't delete. Please try again."
      );
      setConfirm(null);

    } finally {
      setDeleting(false);
    }
  }


  const dialog =
    confirm?.type === "card"
      ? { title: "Delete card?", message: `"${confirm.card.front}" will be removed from this set.`, label: "Delete card" }
      : { title: "Delete flashcard set?", message: `"${set.title}" and all of its cards will be permanently deleted.`, label: "Delete set" };

  return (
    <main className="lib-page">
      <Link to={libraryLink} className="det-back">
        ← Back to library
      </Link>

      <header className="det-header">
        <div>
          {set.libraryName && (
            <span className="lib-course">
              {set.courseCode} · {set.libraryName}
            </span>
          )}
          
          <h1 className="det-title">{set.title}</h1>
          <p className="det-description">{details.join(" · ")}</p>
        </div>
        <div className="lib-header-actions det-header-actions">
     
        {isOwner && (
          <button
            type="button"
            className="secondary-button det-danger"
            onClick={() => setConfirm({ type: "set" })}
            disabled={busy || editingId !== null}
          >
            Delete set
          </button>
        )}
          {cards.length > 0 && editingId === null && !busy ? (
            <Link
              to={ROUTES.study(id)}
              className="primary-button"
            >
              Study these cards
            </Link>
          ) : (
            <button type="button" className="primary-button" disabled>
              Study these cards
            </button>
          )}
        </div>
      </header>

      {actionError && (
        <p className="error-message" role="alert">
          {actionError}
        </p>
      )}

      {cards.length === 0 ? (        
      <p className="det-empty">
        {isOwner
          ? "This set has no cards yet. Add one below."
          : "This set has no cards yet."}
      </p>

      ) : (
        <ol className="det-list">
          {cards.map((card, index) => (
            <li key={card.id} className="det-item fc-card-row">
              <span className="fc-card-number">{index + 1}</span>

              {isOwner && editingId === card.id ? (
              <form className="fc-card-form" onSubmit={saveEdit}>
                <label htmlFor={`front-${card.id}`}>Question</label>

                <input
                  id={`front-${card.id}`}
                  name="front"
                  value={draft.front}
                  onChange={handleDraftChange}
                  maxLength={500}
                  disabled={busy}
                />

                <label htmlFor={`back-${card.id}`}>Answer</label>

                <textarea
                  id={`back-${card.id}`}
                  name="back"
                  rows={3}
                  value={draft.back}
                  onChange={handleDraftChange}
                  maxLength={2000}
                  disabled={busy}
                />

                {draftError && (
                  <p className="error-message" role="alert">
                    {draftError}
                  </p>
                )}

                <div className="fc-card-actions">
                  <button
                    type="submit"
                    className="primary-button det-small"
                    disabled={busy}
                  >
                    {saving ? "Saving…" : "Save"}
                  </button>

                  <button
                    type="button"
                    className="secondary-button det-small"
                    onClick={cancelEdit}
                    disabled={busy}
                  >
                    Cancel
                  </button>
                </div>
              </form>


              ) : (
                <>
                  <div className="fc-card-text">
                    <p className="fc-card-front">{card.front}</p>
                    <p className="fc-card-back">{card.back}</p>
                  </div>

                  {isOwner && (
                    <div className="fc-card-actions">
                      <button
                        type="button"
                        className="secondary-button det-small"
                        onClick={() => startEdit(card)}
                        disabled={editingId !== null || busy}
                        aria-label={`Edit card ${index + 1}`}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="secondary-button det-small det-danger"
                        onClick={() => setConfirm({ type: "card", card })}
                        disabled={editingId !== null || busy}
                        aria-label={`Delete card ${index + 1}`}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </>
              )}
            </li>
          ))}
        </ol>
      )}

      {isOwner && (
        <button
          type="button"
          className="secondary-button fc-add-card"
          onClick={addCard}
          disabled={editingId !== null || busy}
        >
          + Add card
        </button>
      )}

      {isOwner && confirm && (
        <ConfirmDialog
          title={dialog.title}
          message={dialog.message}
          confirmLabel={dialog.label}
          busy={deleting}
          onConfirm={handleConfirm}
          onCancel={() => !deleting && setConfirm(null)}
        />
      )}

    </main>
  );
}

/* "Delete …?" confirmation box, the same as the library page's */
function ConfirmDialog({ title, message, confirmLabel, busy, onConfirm, onCancel }) {
  return (
    <div className="det-overlay" onClick={onCancel}>
      <div
        className="det-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="fc-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="fc-dialog-title">{title}</h2>
        <p>{message}</p>
        <div className="det-dialog-actions">
          <button type="button" className="secondary-button" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="primary-button det-danger-fill" onClick={onConfirm} disabled={busy}>
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
