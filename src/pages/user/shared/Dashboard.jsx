//SHR-01

import { Link } from "react-router-dom";
import {
  BookOpen,
  Library,
  Gamepad2,
  Plus,
  User,
  CircleAlert,
  MessageCircle,
  ClipboardList,
  BarChart3,
  Sparkles,
  Layers,
  Play,
} from "lucide-react";

import { useEffect, useState } from "react";
import { getLibrariesForUser } from "../../data";
import { mockFlashcardCards, mockFlashcardSets } from "../../data/mockContent";
import NotificationBell from "./NotificationBell.jsx";

function Dashboard({ activeAdvertisement }) {
  //Retrieve the currently logged-in user's information from localStorage
  const currentUser = JSON.parse(
  localStorage.getItem("currentUser")
);
//Store the user's joined libraries (currently empty)*******
  //const libraries = [];
  const [libraries, setLibraries] = useState([]);

useEffect(() => {
  async function loadLibraries() {
    try {
      const data = await getLibrariesForUser(currentUser.id);
      setLibraries(data);
    } catch (error) {
      console.error("Failed to load libraries:", error);
    }
  }

  if (currentUser?.id != null) {
    loadLibraries();
  }
}, [currentUser?.id]);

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
  const ownedLibrary = libraries.find((library) => library.isOwner);
  const createFlashcardsPath = ownedLibrary
    ? `/libraries/${ownedLibrary.id}/flashcards/create`
    : "/libraries/create";
  const demoFlashcardSet = mockFlashcardSets[0];

  return (
    <main className="dashboard-page">
      <section className="dashboard-header">
        <div>
          <p className="welcome-text">
            Welcome back,
          </p>

          <h1>{currentUser.name}</h1>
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
          <BookOpen className="dashboard-icon" size={32} />
          <h2>My Libraries</h2>
          <p>View your educational libraries.</p>
        </Link>

        <Link to="/libraries/create" className="dashboard-card">
          <Plus className="dashboard-icon" size={32} />
          <h2>Create Library</h2>
          <p>Create your own study library.</p>
        </Link>
        <Link to="/quizzes/create" className="dashboard-card">
          <ClipboardList className="dashboard-icon" size={32} />
          <h2>Create AI Quiz</h2>
          <p>Generate a quiz from your study materials.</p>
        </Link>
        {isStudent && (
          <>
            <Link to="/my-quizzes" className="dashboard-card">
              <ClipboardList className="dashboard-icon" size={32} />
              <h2>My Quizzes</h2>
              <p>Browse published quizzes from your libraries.</p>
            </Link>

            <Link to="/libraries/join" className="dashboard-card">
              <Library className="dashboard-icon" size={32} />
              <h2>Join Library</h2>
              <p>Explore and join a new library.</p>
            </Link>

            <Link to="/live/join" className="dashboard-card">
              <Gamepad2 className="dashboard-icon" size={32} />
              <h2>Join Live Match</h2>
              <p>Participate in an educational match.</p>
            </Link>

            <Link to={createFlashcardsPath} className="dashboard-card">
              <Layers className="dashboard-icon" size={32} />
              <h2>Create Flashcards</h2>
              <p>
                {ownedLibrary
                  ? `Create a flashcard set for ${ownedLibrary.name}.`
                  : "Create a library to start making flashcards."}
              </p>
            </Link>

            <Link
              to={`/flashcards/${demoFlashcardSet.id}/study`}
              state={{
                title: demoFlashcardSet.title,
                cards: mockFlashcardCards.slice(0, demoFlashcardSet.cardCount),
                libraryId: demoFlashcardSet.libraryId,
              }}
              className="dashboard-card"
            >
              <Play className="dashboard-icon" size={32} />
              <h2>Play Flashcards</h2>
              <p>Start studying {demoFlashcardSet.title}.</p>
            </Link>

            <Link to="/summaries" className="dashboard-card ai-study-card">
              <Sparkles className="dashboard-icon" size={32} />

              <h2>AI Study Help</h2>

              <p>
                Generate AI summaries for educational materials and explanations
                for incorrect answers.
              </p>
            </Link>
          </>
        )}

        {isEducator && (
          <>
            <Link to="/create-match" className="dashboard-card">
              <Gamepad2 className="dashboard-icon" size={32} />
              <h2>Create Live Match</h2>
              <p>Host an educational live match.</p>
            </Link>

          </>
        )}
      </section>

      <section className="dashboard-summary">
        {libraries.length === 0 ? (
          <div className="empty-dashboard">
            <h2>
              {isStudent
                ? "You do not have any libraries yet."
                : "You have not created any libraries yet."}
            </h2>

            <p>
              {isStudent
                ? "Join a library or create one to start learning."
                : "Create a library to start teaching students."}
            </p>

            <div className="dashboard-actions">
              {isStudent && (
                <Link to="/libraries/join" className="primary-button">
                  Join a Library
                </Link>
              )}

              <Link to="/libraries/create" className="secondary-button">
                Create a Library
              </Link>
            </div>
          </div>
        ) : (
          <div>
            <h2>Your Libraries</h2>
                <div className="dashboard-library-grid">
                {libraries.map((library) => (
                  <Link
                    key={library.id}
                    to={`/libraries/${library.id}`}
                    className="dashboard-library-card"
                  >
                    <h3>{library.name}</h3>

                    <p>{library.courseCode}</p>

                    <span>
                      {library.isOwner ? "Mine" : "Joined"}
                    </span>
                  </Link>
                ))}
              </div>
          </div>
        )}
      </section>

      {isStudent && (
        <section className="student-summary">
          <div className="summary-box">
            <h3>Total Points</h3>
            <p>{currentUser.points || 0}</p>
          </div>

          <div className="summary-box">
            <h3>Recent Scores</h3>
            <p>No scores yet</p>
          </div>

          <Link to="/comments" className="summary-box summary-link">
            <MessageCircle className="summary-icon" size={28} />
            <h3>Recent Comments</h3>
            <p>No comments yet</p>
          </Link>
        </section>
      )}

      {isEducator && (
        <section className="student-summary">
          <Link to="/quizzes/generated" className="summary-box summary-link">
            <ClipboardList className="summary-icon" size={28} />
            <h3>Recent Quizzes</h3>
            <p>No quizzes yet</p>
          </Link>

          <Link to="/comments" className="summary-box summary-link">
            <MessageCircle className="summary-icon" size={28} />
            <h3>New Comments</h3>
            <p>Review student questions</p>
          </Link>

          <Link to="/educator/analytics" className="summary-box summary-link">
            <BarChart3 className="summary-icon" size={28} />
            <h3>Quiz Analytics</h3>
            <p>View quiz performance</p>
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