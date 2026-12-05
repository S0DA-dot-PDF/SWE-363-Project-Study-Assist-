import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useMatch } from 'react-router-dom';
import {
  getBackendCurrentQuestion,
  progressBackendMatch,
  submitBackendAnswer,
} from './liveMatchApi.js';
import QuizAnswers, { useFitText } from '../quiz/QuizAnswers.jsx';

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

  if (question && game.status !== 'finished') {
    const timeLimit = question.timeLimitSeconds || 30;
    const timePercentage = Math.min(100, (secondsLeft / timeLimit) * 100);
    const points = question.points ?? 1;

    return (
      <main className={isHost ? 'live-game-page quiz-play live-host-screen' : 'live-game-page quiz-play'}>
        {/* Host: the whole card blinks in the last 5 seconds */}
        <div className={isHost && secondsLeft > 0 && secondsLeft <= 5 ? 'live-game-card live-host-card-ending' : 'live-game-card'}>
          <header className="quiz-play-top">
            <div
              className={secondsLeft <= 5 ? 'live-game-footer live-game-footer-low quiz-play-timer' : 'live-game-footer quiz-play-timer'}
              role="progressbar"
              aria-label="Time remaining"
              aria-valuenow={secondsLeft}
              aria-valuemin="0"
              aria-valuemax={timeLimit}
            >
              <div className="live-timer-bar">
                <div className="live-timer-fill" style={{ width: `${timePercentage}%` }} />
              </div>
              <span className="live-timer-seconds" aria-live="polite">{secondsLeft}</span>
            </div>

            <p className="live-rank" aria-label={`Question ${game.questionIndex + 1} of ${game.totalQuestions}`}>
              #{game.questionIndex + 1}
            </p>
            <p className="live-points" aria-label={`${points} ${points === 1 ? 'point' : 'points'}`}>
              <span className="live-points-symbol" aria-hidden="true">★</span>
              {points}
            </p>
          </header>

          {(loadError || actionError) && <p className="quiz-play-error" role="alert">{loadError || actionError}</p>}

          {isHost ? (
            <>
              {/* Host: the question fills the screen (for the projector) */}
              <HostQuestionText text={question.text} />

              <footer className="quiz-play-bottom">
                <span className="quiz-play-save">
                  Question {game.questionIndex + 1} of {game.totalQuestions}
                  {secondsLeft === 0 && ' · Time is up'}
                </span>
                <button type="button" className="btn btn-outline-primary quiz-play-next" onClick={() => advance('finish')} disabled={busy}>
                  Finish match
                </button>
                <button
                  type="button"
                  className="btn btn-primary quiz-play-next"
                  onClick={() => advance('next')}
                  disabled={busy || game.questionIndex + 1 >= game.totalQuestions}
                >
                  Next question
                </button>
              </footer>
            </>
          ) : (
            <>
              {/* Student: the question and the answer boxes */}
              <h1 className="quiz-play-question">{question.text}</h1>

              <QuizAnswers
                key={question.id}
                options={question.options}
                chosenIndex={chosen}
                disabled={busy || chosen != null || secondsLeft === 0}
                onChoose={choose}
              />

              <footer className="quiz-play-bottom">
                <span className="quiz-play-save" role="status">
                  {chosen != null
                    ? 'Answer submitted. Waiting for the next question…'
                    : secondsLeft === 0
                      ? 'Time is up. Waiting for the educator…'
                      : ''}
                </span>
              </footer>
            </>
          )}
        </div>
      </main>
    );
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
        ) : null}
      </section>
    </main>
  );
}
// The host's question grows to fill the space between the header and the buttons
function HostQuestionText({ text }) {
  const boxRef = useRef(null);
  const textRefs = useRef([]);
  useFitText(boxRef, textRefs, { min: 24, max: 140, padX: 48, padY: 32 }, [text]);

  return (
    <div ref={boxRef} className="live-host-question">
      <h1 ref={(element) => { textRefs.current[0] = element; }} className="live-host-question-text">{text}</h1>
    </div>
  );
}
