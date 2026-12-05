import { mockLibraries } from "./mockLibraries";
import { mockMaterials } from "./mockContent";
import { mockUsers } from "./mockUsers";
import { API_BASE_URL } from "../../config/api.js";

// Simulates network delay so Loading / Error states can be tested.
const delay = (ms = 400) => new Promise((resolve) => setTimeout(resolve, ms));

// LIB-01 / SHR-01
// Retrieve the authenticated user's owned and joined libraries
export async function getLibrariesForUser(userId) {
  const data = await libraryRequest();

  return data.libraries;
}
/**
 * LIB-02
 * Finds a library by its joining code (case-insensitive).
 * Returns null if no library matches.
 * Adds `isMember` (owner or joined) so the page doesn't repeat the rule.
 */
export async function getLibraryByCode(code, userId) {
  await delay();
  const normalized = code.trim().toLowerCase();
  const lib = mockLibraries.find((l) => l.joinCode.toLowerCase() === normalized);
  if (!lib) return null;
  return {
    ...lib,
    isMember: lib.ownerId === userId || lib.memberIds.includes(userId),
  };
}

// LIB-02
// Join a library using its joining code
export async function joinLibrary(joinCode) {
  const data = await libraryRequest("/join", {
    method: "POST",
    body: JSON.stringify({
      joinCode,
    }),
  });

  return data;
}
// LIB-03
// Create a persistent library in MongoDB
export async function createLibrary(
  ownerId,
  { name, courseCode, description }
) {
  const data = await libraryRequest("", {
    method: "POST",
    body: JSON.stringify({
      name,
      courseCode,
      description,
    }),
  });

  return data.library;
}

// Removes every item matching `test` from an array, in place.
const removeWhere = (arr, test) => {
  for (let i = arr.length - 1; i >= 0; i--) if (test(arr[i])) arr.splice(i, 1);
};

// Generates a joining code like "SWE363-K7QX" that no other library uses.
const makeJoinCode = (courseCode) => {
  let code;
  do {
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    code = `${courseCode.replace(/\s+/g, "").toUpperCase()}-${suffix}`;
  } while (mockLibraries.some((l) => l.joinCode === code));
  return code;
};

// LIB-04
// Retrieve a specific accessible library
export async function getLibrary(id, userId) {
  try {
    const data = await libraryRequest(
      `/${encodeURIComponent(id)}`
    );

    return data.library;

  } catch (error) {
    if (error.status === 404) {
      return null;
    }

    throw error;
  }
}

// Retrieve real materials belonging to a library
export async function getMaterials(libraryId) {
  const data = await materialRequest(
    `/libraries/${encodeURIComponent(libraryId)}/materials`
  );

  return data.materials;
}

// ========================================
// Flashcards API
// ========================================

// Reuse the existing authenticated JSON request helper
const flashcardRequest = (url, options = {}) => {
  return materialRequest(url, options);
};

// Retrieve flashcard sets belonging to a library
// Accessible to the owner and joined members
export async function getFlashcardSets(libraryId) {
  const data = await flashcardRequest(
    `/libraries/${encodeURIComponent(libraryId)}/flashcards`
  );

  return data.flashcardSets;
}

// Retrieve sets from all owned and joined libraries
export async function getFlashcardSetsForUser(userId) {
  const data = await flashcardRequest("/flashcards");

  return data.flashcardSets;
}

// Retrieve a specific set and its cards
export async function getFlashcardSet(id, userId) {
  try {
    const data = await flashcardRequest(
      `/flashcards/${encodeURIComponent(id)}`
    );

    return data.flashcardSet;

  } catch (error) {
    if (error.status === 404) {
      return null;
    }

    throw error;
  }
}

// Create and save a flashcard set
export async function createFlashcardSet(libraryId, fields) {
  const data = await flashcardRequest(
    `/libraries/${encodeURIComponent(libraryId)}/flashcards`,
    {
      method: "POST",
      body: JSON.stringify(fields),
    }
  );

  return data.flashcardSet;
}

// Update flashcard set metadata (owner only)
export async function updateFlashcardSet(id, updates) {
  const data = await flashcardRequest(
    `/flashcards/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(updates),
    }
  );

  return data.flashcardSet;
}

// Delete an entire flashcard set (owner only)
export async function deleteFlashcardSet(id) {
  await flashcardRequest(
    `/flashcards/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );

  return true;
}

// Add a card to a flashcard set (owner only)
export async function addFlashcard(setId, card) {
  const data = await flashcardRequest(
    `/flashcards/${encodeURIComponent(setId)}/cards`,
    {
      method: "POST",
      body: JSON.stringify(card),
    }
  );

  return data.flashcardSet;
}

// Edit an individual flashcard (owner only)
export async function updateFlashcard(
  setId,
  cardId,
  card
) {
  const data = await flashcardRequest(
    `/flashcards/${encodeURIComponent(setId)}/cards/${encodeURIComponent(cardId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(card),
    }
  );

  return data.flashcardSet;
}

// Delete an individual flashcard (owner only)
export async function deleteFlashcard(setId, cardId) {
  const data = await flashcardRequest(
    `/flashcards/${encodeURIComponent(setId)}/cards/${encodeURIComponent(cardId)}`,
    {
      method: "DELETE",
    }
  );

  return data.flashcardSet;
}


// LIB-04
// Retrieve actual library members (owner only)
export async function getMembers(libraryId) {
  const data = await libraryRequest(
    `/${encodeURIComponent(libraryId)}/members`
  );

  return data.members;
}

// Rename a stored material
export async function renameMaterial(materialId, name) {
  const data = await materialRequest(
    `/materials/${encodeURIComponent(materialId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ name }),
    }
  );

  return data.material;
}

// Replace the actual stored material file
export async function replaceMaterial(
  materialId,
  file,
  onProgress = () => {}
) {
  const formData = new FormData();

  formData.append("file", file);

  const data = await materialUploadRequest(
    `/materials/${encodeURIComponent(materialId)}/file`,
    "PUT",
    formData,
    onProgress
  );

  return data.material;
}

// Delete a material and its stored file
export async function deleteMaterial(materialId) {
  await materialRequest(
    `/materials/${encodeURIComponent(materialId)}`,
    {
      method: "DELETE",
    }
  );

  return true;
}

// Download an authorized material
export async function downloadMaterial(
  materialId,
  fileName
) {
  const accessToken = getAccessToken();

  if (!accessToken) {
    throw createMaterialError(401);
  }

  const response = await fetch(
    `${MATERIAL_API_BASE}/materials/${encodeURIComponent(materialId)}/download`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok) {
    const data = await response.json().catch(() => null);

    throw createMaterialError(
      response.status,
      data?.message
    );
  }

  const blob = await response.blob();
  const downloadUrl = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = downloadUrl;
  link.download = fileName || "material";

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(downloadUrl);
  }, 1000);
}

// LIB-04
// Update library information (owner only)
export async function updateLibrary(id, userId, updates) {
  try {
    const data = await libraryRequest(
      `/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(updates),
      }
    );

    return data.library;

  } catch (error) {
    if (
      error.status === 409 &&
      error.message ===
        "You already have a library with this name."
    ) {
      const duplicateError = new Error("DUPLICATE_NAME");
      duplicateError.status = 409;
      throw duplicateError;
    }

    throw error;
  }
}

// Delete a library and its associated content (owner only)
export async function deleteLibrary(id) {
  const data = await libraryRequest(
    `/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );

  return data;
}

// LIB-04
// Regenerate the library's joining code
export async function regenerateJoinCode(id) {
  const data = await libraryRequest(
    `/${encodeURIComponent(id)}/regenerate-code`,
    {
      method: "POST",
    }
  );

  return data.library.joinCode;
}

// Upload a material to GridFS
export async function uploadMaterial(
  libraryId,
  { name, file },
  onProgress = () => {}
) {
  const formData = new FormData();

  formData.append("name", name);
  formData.append("file", file);

  const data = await materialUploadRequest(
    `/libraries/${encodeURIComponent(libraryId)}/materials`,
    "POST",
    formData,
    onProgress
  );

  return data.material;
}


const API_URL = `${API_BASE_URL}/admin`;

const getAccessToken = () => {
  return localStorage.getItem("accessToken");
};

// Library API configuration
const LIBRARY_API_URL =
  `${(import.meta.env.VITE_API_URL || "http://localhost:5001/api").replace(/\/+$/, "")}/libraries`;

// Send authenticated requests to the library backend
const libraryRequest = async (url = "", options = {}) => {
  const accessToken = getAccessToken();

  if (!accessToken) {
    const error = new Error("Please log in again.");
    error.status = 401;
    throw error;
  }

  const response = await fetch(`${LIBRARY_API_URL}${url}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      response.status === 401
        ? "Your session has expired. Please log in again."
        : data?.message || "Unable to complete this action.";

    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  if (!data || data.success !== true) {
    throw new Error("Invalid response from the server.");
  }

  return data;
};

// Material API configuration
const MATERIAL_API_BASE =
  (import.meta.env.VITE_API_URL ||
    "http://localhost:5001/api").replace(/\/+$/, "");

// Create consistent material API errors
const createMaterialError = (status, message) => {
  const error = new Error(
    status === 401
      ? "Your session has expired. Please log in again."
      : message || "Unable to complete this action."
  );

  error.status = status;
  return error;
};

// Send authenticated material requests
const materialRequest = async (url, options = {}) => {
  const accessToken = getAccessToken();

  if (!accessToken) {
    throw createMaterialError(401);
  }

  const response = await fetch(
    `${MATERIAL_API_BASE}${url}`,
    {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw createMaterialError(
      response.status,
      data?.message
    );
  }

  if (!data || data.success !== true) {
    throw new Error("Invalid response from the server.");
  }

  return data;
};

// Upload files with real transmission progress
const materialUploadRequest = (
  url,
  method,
  formData,
  onProgress = () => {}
) => {
  return new Promise((resolve, reject) => {
    const accessToken = getAccessToken();

    if (!accessToken) {
      reject(createMaterialError(401));
      return;
    }

    const xhr = new XMLHttpRequest();

    xhr.open(
      method,
      `${MATERIAL_API_BASE}${url}`
    );

    xhr.setRequestHeader(
      "Authorization",
      `Bearer ${accessToken}`
    );

    xhr.responseType = "json";

    // Report actual upload progress
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const percent = Math.round(
          (event.loaded / event.total) * 100
        );

        onProgress(percent);
      }
    };

    xhr.onload = () => {
      const data = xhr.response;

      if (
        xhr.status >= 200 &&
        xhr.status < 300 &&
        data?.success === true
      ) {
        onProgress(100);
        resolve(data);
      } else {
        reject(
          createMaterialError(
            xhr.status,
            data?.message
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          "Unable to connect to the server. Please try again."
        )
      );
    };

    xhr.onabort = () => {
      reject(new Error("Upload cancelled."));
    };

    xhr.send(formData);
  });
};

const adminRequest = async (url, options = {}) => {
  const accessToken = getAccessToken();

  if (!accessToken) {
    throw new Error("NOT_AUTHORIZED");
  }

  const response = await fetch(`${API_URL}${url}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      ...options.headers,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error(data.message || "NOT_AUTHORIZED");
    }

    if (response.status === 404) {
      throw new Error("NOT_FOUND");
    }

    throw new Error(
      data.message || "Unable to complete this action."
    );
  }

  return data;
};
export async function createAdvertisement({ title, sponsor }) {
  const data = await adminRequest("/advertisements", {
    method: "POST",
    body: JSON.stringify({ title, sponsor }),
  });

  return data.advertisement;
}

export function uploadAdvertisementImage(id, file) {
  return adminRequest(`/advertisements/${id}/media`, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
}

export function publishAdvertisement(id) {
  return adminRequest(`/advertisements/${id}/publish`, {
    method: "PUT",
  });
}

export async function getAdvertisementHistory() {
  const data = await adminRequest("/advertisements/history");
  return data.advertisements;
}

export async function getAdvertisementPreview(id) {
  const token = getAccessToken();
  if (!token) throw new Error("Please sign in again.");

  const url = new URL(`/api/advertisements/${id}/media`, API_URL);
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    throw new Error(`Could not load the ad preview (${response.status}).`);
  }

  return response.blob();
}

export function unpublishAdvertisement() {
  return adminRequest("/advertisements/active", { method: "DELETE" });
}

export function removeAdvertisement(id) {
  return adminRequest(`/advertisements/${id}`, { method: "DELETE" });
}

export async function getSupportTickets(signal) {
  const token = getAccessToken();
  if (!token) throw new Error("Please sign in again.");

  const origin = import.meta.env.VITE_API_ORIGIN || "http://localhost:5001";
  const response = await fetch(`${origin}/api/tickets`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Unable to load support tickets.");
  }

  return data.tickets;
}

export async function runSupportTicketAction(id, action) {
  const token = getAccessToken();
  if (!token) throw new Error("Please sign in again.");

  const origin = import.meta.env.VITE_API_ORIGIN || "http://localhost:5001";
  const path = `/api/tickets/${encodeURIComponent(id)}`;
  const deleting = action === "delete";

  const response = await fetch(
    `${origin}${path}${deleting ? "" : "/send-to-developer"}`,
    {
      method: deleting ? "DELETE" : "POST",
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Unable to update the ticket.");
}

export async function submitSupportTicket({ category, subject, description }) {
  const token = getAccessToken();
  if (!token) throw new Error("Please sign in again.");

  const origin = import.meta.env.VITE_API_ORIGIN || "http://localhost:5001";
  const response = await fetch(`${origin}/api/tickets`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ category, subject, description }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Unable to submit the ticket.");
  }

  return data;
}

const mapUser = (user) => ({
  id: user._id || user.id,
  name: user.fullName,
  email: user.email,
  role: user.role,
  isSuspended: user.accountStatus === "suspended",
  isVerified: user.isEmailVerified,
  educatorRequestStatus: user.educatorApprovalStatus,
  isApproved: user.educatorApprovalStatus === "approved",
  version: user.__v ?? 1,
});

export async function getUsers() {
  const data = await adminRequest("/users");
  return data.users.map(mapUser);
}

export async function changeUserRole(
  actorId,
  targetId,
  role,
  version
) {
  const data = await adminRequest(
    `/users/${targetId}/role`,
    {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }
  );

  return mapUser(data.user);
}

export async function suspendUser(
  actorId,
  targetId,
  reason,
  version
) {
  await adminRequest(
    `/users/${targetId}/suspend`,
    {
      method: "PATCH",
      body: JSON.stringify({ reason }),
    }
  );

  return true;
}

export async function reactivateUser(
  actorId,
  targetId,
  version
) {
  await adminRequest(
    `/users/${targetId}/reactivate`,
    {
      method: "PATCH",
    }
  );

  return true;
}

export async function deleteUser(
  actorId,
  targetId,
  reason,
  version
) {
  await adminRequest(
    `/users/${targetId}`,
    {
      method: "DELETE",
      body: JSON.stringify({ reason }),
    }
  );

  return true;
}

export async function reviewEducatorRequest(
  actorId,
  targetId,
  decision,
  version
) {
  const endpoint =
    decision === "approve"
      ? "approve-educator"
      : "reject-educator";

  const data = await adminRequest(
    `/users/${targetId}/${endpoint}`,
    {
      method: "PATCH",
    }
  );

  return mapUser(data.user);
}


// ========================================
// Quizzes, quiz attempts, analytics and the AI tutor chat
// ========================================

const QUIZ_API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5001/api").replace(/\/+$/, "");

// Sends an authenticated request. Pass `form` (FormData) for file uploads, or `json` for a JSON body.
// Errors carry .status and, for AI errors, .code (for example AI_BUSY or SOURCE_TOO_LONG).
const quizRequest = async (url, { method = "GET", json, form } = {}) => {
  const accessToken = getAccessToken();

  if (!accessToken) {
    const error = new Error("Please log in again.");
    error.status = 401;
    throw error;
  }

  const headers = { Authorization: `Bearer ${accessToken}` };
  if (json !== undefined) headers["Content-Type"] = "application/json";

  const response = await fetch(`${QUIZ_API_BASE}${url}`, {
    method,
    headers,
    body: form || (json !== undefined ? JSON.stringify(json) : undefined),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(
      response.status === 401
        ? "Your session has expired. Please log in again."
        : data?.message || "Unable to complete this action."
    );
    error.status = response.status;
    error.code = data?.code;
    throw error;
  }

  if (!data || data.success !== true) {
    throw new Error("Invalid response from the server.");
  }

  return data;
};

const toQuery = (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, value);
  });
  const text = query.toString();
  return text ? `?${text}` : "";
};

// ---------- Quizzes ----------

// Quizzes in one library: the owner sees all of theirs, members see published ones
export async function getQuizzes(libraryId) {
  const data = await quizRequest(`/quizzes${toQuery({ libraryId })}`);
  return data.quizzes;
}

// AI questions from uploaded PDF/DOCX files (nothing is saved yet)
// options: { count, difficulty, focus, note }
export async function generateQuizQuestions(files, options = {}) {
  const form = new FormData();
  files.forEach((file) => form.append("files", file));
  Object.entries(options).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") form.append(key, value);
  });

  const data = await quizRequest("/ai/quiz", { method: "POST", form });
  return { questions: data.questions, coverageNote: data.coverageNote, files: data.files };
}

// AI flashcards from uploaded PDF/DOCX files (nothing is saved yet)
// options: { count, difficulty }
// Returns { cards: [{ type, front, back, sourceQuote }], coverageNote, files }
export async function generateFlashcards(files, options = {}) {
  const form = new FormData();
  files.forEach((file) => form.append("files", file));
  Object.entries(options).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") form.append(key, value);
  });

  const data = await quizRequest("/ai/flashcards", { method: "POST", form });
  return { cards: data.cards, coverageNote: data.coverageNote, files: data.files };
}

// Creates a draft quiz. questions is optional (empty for "write questions myself")
export async function createQuiz({ libraryId, title, description, questions }) {
  const data = await quizRequest("/quizzes", {
    method: "POST",
    json: { libraryId, title, description, questions },
  });
  return data.quiz;
}

// Full quiz with correct answers, for the owner's editor
export async function getQuizForEdit(quizId) {
  const data = await quizRequest(`/quizzes/${encodeURIComponent(quizId)}/edit`);
  return data.quiz;
}

// settings: { title, description, availableFrom, availableUntil }
export async function updateQuizSettings(quizId, settings) {
  const data = await quizRequest(`/quizzes/${encodeURIComponent(quizId)}`, {
    method: "PATCH",
    json: settings,
  });
  return data.quiz;
}

// Save draft: replaces the quiz's questions with the editor's current list
export async function saveQuizQuestions(quizId, questions) {
  const data = await quizRequest(`/quizzes/${encodeURIComponent(quizId)}/questions`, {
    method: "PUT",
    json: { questions },
  });
  return data.quiz;
}

// Adds the AI-generated questions the user kept
export async function addAiQuestions(quizId, questions) {
  const data = await quizRequest(`/quizzes/${encodeURIComponent(quizId)}/questions/ai`, {
    method: "POST",
    json: { questions },
  });
  return data.quiz;
}

export async function publishQuiz(quizId) {
  const data = await quizRequest(`/quizzes/${encodeURIComponent(quizId)}/publish`, { method: "POST" });
  return data.quiz;
}

export async function unpublishQuiz(quizId) {
  const data = await quizRequest(`/quizzes/${encodeURIComponent(quizId)}/unpublish`, { method: "POST" });
  return data.quiz;
}

// Deletes the quiz, or archives it if it already has results. Returns { deleted } or { archived }.
export async function deleteQuiz(quizId) {
  return quizRequest(`/quizzes/${encodeURIComponent(quizId)}`, { method: "DELETE" });
}

// ---------- Playing a quiz ----------

// Starts a new attempt or resumes the unfinished one. Returns { resumed, attempt, quiz }.
export async function startQuizAttempt(quizId) {
  const data = await quizRequest("/attempts", { method: "POST", json: { quizId } });
  return { resumed: data.resumed, attempt: data.attempt, quiz: data.quiz };
}

// Auto-save. answers: [{ questionId, selected }]; currentQuestionIndex moves forward (optional)
export async function saveQuizAnswers(attemptId, answers, currentQuestionIndex) {
  return quizRequest(`/attempts/${encodeURIComponent(attemptId)}/answers`, {
    method: "PATCH",
    json: { answers, currentQuestionIndex },
  });
}

// Submits (with any last answers) and returns the results
export async function submitQuizAttempt(attemptId, answers = []) {
  const data = await quizRequest(`/attempts/${encodeURIComponent(attemptId)}/submit`, {
    method: "POST",
    json: { answers },
  });
  return data.result;
}

// A submitted attempt returns { result }; an unfinished one returns { attempt, quiz }
export async function getQuizAttempt(attemptId) {
  const data = await quizRequest(`/attempts/${encodeURIComponent(attemptId)}`);
  return data.result ? { result: data.result } : { attempt: data.attempt, quiz: data.quiz };
}

// The user's submitted attempts on one quiz, newest first
export async function getQuizAttempts(quizId) {
  const data = await quizRequest(`/attempts${toQuery({ quizId })}`);
  return data.attempts;
}

// Dashboard: { totalPoints, quizzesTaken, recentScores: [{ attemptId, quizTitle, score, maxScore, percentage, submittedAt }] }
export async function getMyScoreSummary() {
  return quizRequest("/attempts/summary");
}

// ---------- Analytics (quiz owner) ----------

// filters: { from, to, search, sort, order }
export async function getQuizAnalytics(quizId, filters = {}) {
  return quizRequest(`/quizzes/${encodeURIComponent(quizId)}/analytics${toQuery(filters)}`);
}

// Downloads the results list as a CSV file (same filters as getQuizAnalytics)
export async function downloadQuizResultsCsv(quizId, filters = {}) {
  const accessToken = getAccessToken();

  if (!accessToken) {
    const error = new Error("Please log in again.");
    error.status = 401;
    throw error;
  }

  const response = await fetch(
    `${QUIZ_API_BASE}/quizzes/${encodeURIComponent(quizId)}/analytics/export${toQuery(filters)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const error = new Error(data?.message || "Unable to export the results.");
    error.status = response.status;
    throw error;
  }

  const disposition = response.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename="([^"]+)"/);
  const blob = await response.blob();
  const downloadUrl = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = match ? match[1] : "quiz-results.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
}

// ---------- AI tutor chat ----------

// Starts a chat about a wrongly answered question. Returns { chat, explanation }.
export async function startTutorChat(attemptId, questionId) {
  const data = await quizRequest("/ai/chat", { method: "POST", json: { attemptId, questionId } });
  return { chat: data.chat, explanation: data.explanation };
}

export async function getTutorChat(chatId) {
  const data = await quizRequest(`/ai/chat/${encodeURIComponent(chatId)}`);
  return data.chat;
}

// input: { mode: "simpler" | "example" | "why-wrong" | "quiz-me" | "question", message? }
// Returns { reply, practice, followUps, buttons, remaining }
export async function sendTutorMessage(chatId, input) {
  return quizRequest(`/ai/chat/${encodeURIComponent(chatId)}/messages`, {
    method: "POST",
    json: input,
  });
}

// ========================================
// Comments and Replies API
// ========================================

// Retrieve completed educator-owned quizzes
export async function getEligibleQuizzes() {
  const data = await quizRequest("/comments/eligible-quizzes");
  return data.quizzes;
}

// Retrieve the current user's authorized comments
export async function getComments() {
  const data = await quizRequest("/comments");
  return data.comments;
}

// Post a student comment
export async function createComment({
  quizId,
  attemptId,
  questionId,
  text,
}) {
  const data = await quizRequest("/comments", {
    method: "POST",
    json: {
      quizId,
      attemptId,
      questionId,
      text,
    },
  });

  return data.comment;
}

// Submit an educator reply
export async function replyToComment(commentId, text) {
  const data = await quizRequest(
    `/comments/${encodeURIComponent(commentId)}/reply`,
    {
      method: "POST",
      json: { text },
    }
  );

  return data.comment;
}

// Mark a comment as resolved
export async function resolveComment(commentId) {
  const data = await quizRequest(
    `/comments/${encodeURIComponent(commentId)}/resolve`,
    {
      method: "PATCH",
    }
  );

  return data.comment;
}
