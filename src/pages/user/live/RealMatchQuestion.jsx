import { useEffect, useState } from 'react';
import { Link, useNavigate, useMatch } from 'react-router-dom';
import {
  getBackendCurrentQuestion,
  progressBackendMatch,
  submitBackendAnswer,
} from './liveMatchApi.js';

export default function RealMatchQuestion({ matchId, isHost = false }) {
  const [game, setGame] = useState(null);
  const [now, setNow] = useState(Date.now);
  const [savedChoice, setSavedChoice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const navigate = useNavigate();
  const isHostPlay = Boolean(useMatch('/live/:matchId/host/play'));

  useEffect(() => {
    const controller = new AbortController();
    let poll;

    setGame(null);
    setSavedChoice(null);
    setLoadError('');
    setActionError('');

    async function load() {
      try {
        const result = await getBackendCurrentQuestion(matchId, controller.signal);
        if (controller.signal.aborted) return;
        if (!result.ok) throw new Error('Could not load the match.');

        const receivedAt = Date.now();
        setGame({
          ...result,
          clockOffset: (result.serverNow ?? receivedAt) - receivedAt,
        });
        setLoadError('');

        if (result.status === 'finished') {
          const resultsPath = isHostPlay
            ? `/live/${matchId}/host/results`
            : `/live/${matchId}/results`;

          navigate(resultsPath, { replace: true });
          return;
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        setLoadError(error.message);
      }

      poll = setTimeout(load, 1000);
    }

    load();
    const tick = setInterval(() => setNow(Date.now()), 250);

    return () => {
      controller.abort();
      clearTimeout(poll);
      clearInterval(tick);
    };
  }, [matchId, navigate, isHostPlay]);

  const question = game?.question;
  const secondsLeft = game?.questionEndsAt
    ? Math.max(0, Math.ceil((Date.parse(game.questionEndsAt) - now - game.clockOffset) / 1000))
    : 0;
  const chosen = game?.myAnswer ??
    (savedChoice?.questionId === question?.id ? savedChoice?.optionIndex : null);

  async function choose(index) {
    if (busy || !question || chosen != null || secondsLeft === 0) return;

    setBusy(true);
    setActionError('');

    try {
      const result = await submitBackendAnswer(matchId, question.id, index);
      if (!result.ok) throw new Error('Answer not accepted. Time may have run out.');
      setSavedChoice({ questionId: question.id, optionIndex: index });
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function advance(action) {
    if (busy) return;
    if (action === 'finish' && !window.confirm('Finish the match for everyone?')) return;

    setBusy(true);
    setActionError('');

    try {
      const result = await progressBackendMatch(matchId, action, game.questionIndex);
      if (!result.ok) throw new Error('Could not update the match. Try again.');
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="live-game-page">
      <section className="live-real-card">
        {loadError && <p role="alert">{loadError}</p>}
        {actionError && <p role="alert">{actionError}</p>}

        {game?.status === 'finished' ? (
          <>
            <h1>Match finished</h1>
            <Link to="/dashboard">Back to dashboard</Link>
          </>
        ) : !question ? (
          !loadError && <p role="status">Loading question…</p>
        ) : (
          <>
            <div className="live-real-header">
              <span>Question {game.questionIndex + 1} of {game.totalQuestions}</span>
              <strong className="live-real-timer">
                {secondsLeft > 0 ? `${secondsLeft}s left` : 'Time is up'}
              </strong>
            </div>

            <h1 className="live-real-question">{question.text}</h1>

            {isHost ? (
              <div className="live-real-actions">
                <button
                  type="button"
                  className="live-primary-button"
                  onClick={() => advance('next')}
                  disabled={busy || game.questionIndex + 1 >= game.totalQuestions}
                >
                  Next question
                </button>
                <button
                  type="button"
                  className="live-secondary-button"
                  onClick={() => advance('finish')}
                  disabled={busy}
                >
                  Finish match
                </button>
              </div>
            ) : (
              <div className="live-real-options">
                {question.options.map((option, index) => (
                  <button
                    key={index}
                    type="button"
                    className="live-real-option"
                    aria-pressed={chosen === index}
                    onClick={() => choose(index)}
                    disabled={busy || chosen != null || secondsLeft === 0}
                  >
                    {option}
                  </button>
                ))}
                {chosen != null && <p role="status">Answer submitted.</p>}
                {secondsLeft === 0 && <p>Waiting for the educator…</p>}
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}