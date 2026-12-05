//SHR-01

import { Link } from "react-router-dom";
import {
  BookOpen,
  Gamepad2,
  User,
  CircleAlert,
  MessageCircle,
  Trophy,
  BarChart3,
} from "lucide-react";

import { useEffect, useState } from "react";
import { getMyScoreSummary, getQuizzes } from "../../data";
import NotificationBell from "./NotificationBell.jsx";

function Dashboard({ activeAdvertisement }) {
  //Retrieve the currently logged-in user's information from localStorage
  const currentUser = JSON.parse(
  localStorage.getItem("currentUser")
);
//Total quiz points and recent quiz scores (students)
  const [scoreSummary, setScoreSummary] = useState(null);

useEffect(() => {
  async function loadScores() {
    try {
      setScoreSummary(await getMyScoreSummary());
    } catch (error) {
      console.error("Failed to load scores:", error);
    }
  }

  if (currentUser?.role === "student") {
    loadScores();
  }
}, [currentUser?.role]);

//The educator's most recently updated quizzes (links to analytics)
  const [recentQuizzes, setRecentQuizzes] = useState([]);

useEffect(() => {
  async function loadQuizzes() {
    try {
      const quizzes = await getQuizzes();
      setRecentQuizzes(
        quizzes
          .filter((quiz) => quiz.isOwner)
          .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
          .slice(0, 4)
      );
    } catch (error) {
      console.error("Failed to load quizzes:", error);
    }
  }

  if (currentUser?.role === "educator") {
    loadQuizzes();
  }
}, [currentUser?.role]);

//Colour of a score bar: green 75%+, gold 50–74%, maroon below 50%
function scoreClass(percentage) {
  if (percentage >= 75) return "score-bar-fill";
  if (percentage >= 50) return "score-bar-fill score-mid";
  return "score-bar-fill score-low";
}

const [publishedAd, setPublishedAd] = useState(null);
const [isAdLoading, setIsAdLoading] = useState(false);
useEffect(() => {
  const token = localStorage.getItem("accessToken");
  if (!token) {
    setIsAdLoading(false);
    return;
  }

  const apiOrigin = import.meta.env.VITE_API_ORIGIN || "http://localhost:5001";
  const controller = new AbortController();
  const options = {
    headers: { Authorization: `Bearer ${token}` },
    signal: controller.signal,
  };
  let imageUrl;

  async function loadPublishedAd() {
    try {
      const response = await fetch(`${apiOrigin}/api/advertisements/active`, options);
      if (!response.ok) throw new Error(`Ad lookup returned ${response.status}`);

      const { advertisement } = await response.json();
      if (!advertisement) return;
      setIsAdLoading(true);
      const media = await fetch(`${apiOrigin}${advertisement.url}`, options);
      if (!media.ok) throw new Error(`Ad image returned ${media.status}`);

      const blob = await media.blob();
      if (controller.signal.aborted) return;

      imageUrl = URL.createObjectURL(blob);
      const image = new Image();
      image.src = imageUrl;
      await image.decode();
      if (controller.signal.aborted) return;
      setPublishedAd({ ...advertisement, url: imageUrl });
     } catch (error) {
        if (!controller.signal.aborted) {
          console.warn("Could not load the published ad:", error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsAdLoading(false);
        }
      }
  }

  loadPublishedAd();

  return () => {
    controller.abort();
    if (imageUrl) URL.revokeObjectURL(imageUrl);
  };
}, []);

const displayedAd = publishedAd ?? activeAdvertisement;

  //Identify the user's role
  const isStudent = currentUser.role === "student";
  const isEducator = currentUser.role === "educator";

  return (
    <main className="dashboard-page user-dashboard">
      <section className="dashboard-header">
        <div>
          <p className="welcome-text">
            Welcome back,
          </p>

          <h1>{currentUser.fullName || currentUser.name}</h1>
          <p className="dashboard-subtitle">
            {isEducator ? "Ready to teach today?" : "Ready to study today?"}
          </p>
        </div>
        <div className="d-flex align-items-center gap-2">
             <NotificationBell />
           <Link to="/profile" className="profile-link">
             <User size={18} />
                View Profile
           </Link>
        </div>
      </section>
      {isAdLoading && !displayedAd && (
        <div className="dashboard-ad-skeleton" role="status">
          <span className="visually-hidden">Loading advertisement…</span>
        </div>
      )}
    {displayedAd?.url && displayedAd?.type && (
      <div className="dashboard-ad">
        <img src={displayedAd.url} alt={displayedAd.title || "Advertisement"} />
      </div>
    )}
      <section className="dashboard-shortcuts">
        <Link to="/libraries" className="dashboard-card">
          <span className="dashboard-icon-badge">
            <BookOpen className="dashboard-icon" size={52} aria-hidden="true" />
          </span>
          <div>
            <h2>My Libraries</h2>
            <p>Open, join or create libraries, then their materials, quizzes and flashcards.</p>
          </div>
        </Link>

        {isStudent && (
          <Link to="/live/join" className="dashboard-card">
            <span className="dashboard-icon-badge badge-gold">
              <Gamepad2 className="dashboard-icon" size={52} aria-hidden="true" />
            </span>
            <div>
              <h2>Join Live Match</h2>
              <p>Enter a code and play an educational match with your class.</p>
            </div>
          </Link>
        )}

        {isEducator && (
          <Link to="/create-match" className="dashboard-card">
            <span className="dashboard-icon-badge badge-gold">
              <Gamepad2 className="dashboard-icon" size={52} aria-hidden="true" />
            </span>
            <div>
              <h2>Host Live Match</h2>
              <p>Run an educational live match for your students.</p>
            </div>
          </Link>
        )}
      </section>

      {isStudent && (
        <section className="student-summary">
          <div className="summary-box points-box">
            <h3>
              <Trophy className="summary-icon" size={30} aria-hidden="true" />
              Total Points
            </h3>
            <span className="points-number">{scoreSummary ? scoreSummary.totalPoints : 0}</span>
            <p>
              From {scoreSummary ? scoreSummary.quizzesTaken : 0}{" "}
              {scoreSummary?.quizzesTaken === 1 ? "quiz" : "quizzes"}
            </p>
          </div>

          <div className="summary-box">
            <h3>
              <BarChart3 className="summary-icon" size={30} aria-hidden="true" />
              Recent Scores
            </h3>
            {!scoreSummary || scoreSummary.recentScores.length === 0 ? (
              <p>No scores yet. Play a quiz from one of your libraries.</p>
            ) : (
              <ul className="dashboard-list">
                {scoreSummary.recentScores.map((recent) => (
                  <li key={recent.attemptId}>
                    <Link to={`/attempts/${recent.attemptId}/results`}>
                      <span className="dashboard-list-row">
                        <span>{recent.quizTitle}</span>
                        <span>
                          {recent.score} / {recent.maxScore} · {recent.percentage}%
                        </span>
                      </span>
                      <span className="score-bar" aria-hidden="true">
                        <span
                          className={scoreClass(recent.percentage)}
                          style={{ display: "block", width: `${recent.percentage}%` }}
                        />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link to="/comments" className="summary-box summary-link">
            <h3>
              <MessageCircle className="summary-icon" size={30} aria-hidden="true" />
              Comments
            </h3>
            <p>Ask about quizzes and games.</p>
          </Link>
        </section>
      )}

      {isEducator && (
        <section className="student-summary educator-summary">
          <div className="summary-box">
            <h3>
              <BarChart3 className="summary-icon" size={30} aria-hidden="true" />
              Recent Quizzes
            </h3>
            {recentQuizzes.length === 0 ? (
              <p>No quizzes yet. Create one from inside a library.</p>
            ) : (
              <ul className="dashboard-list">
                {recentQuizzes.map((quiz) => (
                  <li key={quiz.id}>
                    <Link to={quiz.status === "draft" ? `/quizzes/${quiz.id}/edit` : `/quizzes/${quiz.id}/analytics`}>
                      <span className="dashboard-list-row">
                        <span>{quiz.title}</span>
                        <span className={`status-pill status-${quiz.status}`}>{quiz.status}</span>
                      </span>
                      <span className="dashboard-list-meta">
                        {quiz.libraryName} · {quiz.questionCount} questions ·{" "}
                        {quiz.status === "draft" ? "Open editor" : "View analytics"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link to="/comments" className="summary-box summary-link">
            <h3>
              <MessageCircle className="summary-icon" size={30} aria-hidden="true" />
              Student Comments
            </h3>
            <p>Review and answer student questions.</p>
          </Link>
        </section>
      )}

      <div className="report-problem-container">
        <Link to="/report-problem" className="report-problem-button">
          <CircleAlert size={18} />
          Report a Problem
        </Link>
      </div>

    </main>
  );
}

export default Dashboard;