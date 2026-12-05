import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { getStandings } from './liveMatches';
import { getBackendMatchResults } from './liveMatchApi.js';

/*
  LIVE-04  Host Leaderboard  (FR-16) — educators only
  The top players after the match, on a podium (places 4–5 listed underneath):
  - more than 15 players → top 5
  - 3 to 15 players      → top 3
  - fewer than 3         → everyone
  Details: a table of how the players answered each question. Hovering (or tabbing to) a question
  pops up the full question, its choices and how many picked each one.
  TODO(auth): only the match's host (an educator) should reach this page.
*/

const ROUTES = {
  dashboard: '/dashboard',
};

// One page back; if there is no previous page in the app, go to the dashboard
function useGoBack() {
  const navigate = useNavigate();
  const location = useLocation();
  return () => (location.key !== 'default' ? navigate(-1) : navigate(ROUTES.dashboard));
}

const MESSAGES = {
  'not-found': { title: 'Match not found', text: 'This match does not exist.' },
  'not-finished': { title: 'Results are not ready yet', text: 'They appear when the match ends.' },
};

export default function HostLeaderboard() {
  const { matchId } = useParams();
  const goBack = useGoBack();
  const [results, setResults] = useState(null);
  const [view, setView] = useState('loading'); // loading | results | not-found | not-finished
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const isRealMatch = /^[a-f0-9]{24}$/i.test(matchId);
      const response = await (
        isRealMatch ? getBackendMatchResults(matchId) : getStandings(matchId)
      ).catch(() => ({ ok: false, error: 'load-failed' }));
      if (cancelled) return;

      if (response.ok && Array.isArray(response.standings)) {
        setResults(response);
        setView('results');
      } else setView(response.error);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [matchId]);

  if (view === 'loading') {
    return (
      <div className="live-join-page">
        <div className="live-join-card live-center" role="status">
          <span className="live-spinner" aria-hidden="true" />
          <p>Loading results…</p>
        </div>
      </div>
    );
  }

  if (view !== 'results') {
    const message = MESSAGES[view] ?? {
      title: 'Unable to load the leaderboard',
      text: 'Make sure you are signed in as the educator who hosted this match.',
    };
    return (
      <div className="live-join-page">
        <div className="live-join-card live-center">
          <h1>{message.title}</h1>
          <p>{message.text}</p>
          <Link to={ROUTES.dashboard} className="live-primary-button live-button-link">Go to dashboard</Link>
        </div>
      </div>
    );
  }

 const shown = results.standings.slice(0, 3);
 const podium = shown;

  return (
    <div className="live-join-page live-stars-page">
      <div className="live-join-card live-host-card live-results-full">
        <nav className="live-topnav" aria-label="Page">
          <button type="button" onClick={goBack}>← Back</button>
        </nav>

        <h1>{results.title}</h1>

        {shown.length === 0 ? (
          <p className="live-results-summary">No one played this match.</p>
        ) : (
          <ol className="live-podium">
            {podium.map((player, index) => (
              <li key={player.id} className={`live-podium-place live-podium-${index + 1}`}>
                <span className="live-podium-avatar" aria-hidden="true">{player.name.charAt(0)}</span>
                <span className="live-podium-name">{player.name}</span>
                <span className="live-podium-points">{player.points.toLocaleString()} pts</span>
                <span className="live-podium-block">
                  <span className="live-visually-hidden">Rank </span>
                  {player.rank}
                </span>
              </li>
            ))}
          </ol>
        )}

       {results.questionStats?.length > 0 && (
         <button
           type="button"
           className="live-secondary-button live-details-button"
           onClick={() => setShowDetails(!showDetails)}
           aria-expanded={showDetails}
         >
           {showDetails ? 'Hide details' : 'Details'}
         </button>
       )}

       {showDetails && results.questionStats?.length > 0 && (
         <QuestionCards stats={results.questionStats} />
       )}

        <Link to={ROUTES.dashboard} className="live-primary-button live-button-link">
          Go to dashboard
        </Link>
      </div>
    </div>
  );
}

function QuestionCards({ stats }) {
  return (
    <section className="live-question-review" aria-label="Question details">
      {stats.map((question, questionIndex) => {
        const totalVotes = question.counts.reduce((sum, count) => sum + count, 0);

        return (
          <article key={question.id} className="live-review-card">
            <h3>{questionIndex + 1}. {question.text}</h3>
            <ul className="live-review-options">
              {question.options.map((option, index) => {
                const count = question.counts[index] ?? 0;
                const correct = index === question.correctIndex;
                const width = totalVotes ? (count / totalVotes) * 100 : 0;

                return (
                  <li
                    key={index}
                    className={`live-review-option${correct ? ' is-correct' : ''}`}
                    style={{ '--vote-width': `${width}%` }}
                  >
                    <span className="live-review-label">
                      {correct && (
                        <>
                          <span aria-hidden="true">✓ </span>
                          <span className="live-visually-hidden">Correct answer: </span>
                        </>
                      )}
                      {option}
                    </span>
                    <strong>{count} {count === 1 ? 'vote' : 'votes'}</strong>
                  </li>
                );
              })}
            </ul>
          </article>
        );
      })}
    </section>
  );
}