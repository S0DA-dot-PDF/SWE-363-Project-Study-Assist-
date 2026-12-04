import { mockLibraries } from "./mockLibraries";
import { mockMaterials, mockQuizzes, mockFlashcardSets } from "./mockContent";
import { mockUsers } from "./mockUsers";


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

export async function getMaterials(libraryId) {
  await delay(200);
  return mockMaterials.filter((m) => m.libraryId === libraryId).map((m) => ({ ...m }));
}

export async function getQuizzes(libraryId) {
  await delay(200);
  return mockQuizzes.filter((q) => q.libraryId === libraryId).map((q) => ({ ...q }));
}

export async function getFlashcardSets(libraryId) {
  await delay(200);
  return mockFlashcardSets.filter((f) => f.libraryId === libraryId).map((f) => ({ ...f }));
}

export async function getFlashcardSetsForUser(userId) {
  await delay(200);
const accessibleLibraries = mockLibraries.filter(
    (library) => String(library.ownerId) === String(userId)
  );
  const librariesById = new Map(accessibleLibraries.map((library) => [library.id, library]));

  return mockFlashcardSets
    .filter((set) => librariesById.has(set.libraryId))
    .map((set) => {
      const library = librariesById.get(set.libraryId);
      return {
        ...set,
        libraryName: library.name,
        courseCode: library.courseCode,
      };
    });
}

export async function getFlashcardSet(id, userId) {
  await delay(200);
  const set = mockFlashcardSets.find((item) => String(item.id) === String(id));
  if (!set) return null;

  const library = mockLibraries.find((item) => item.id === set.libraryId);
  if (!library) return null;
  const hasAccess = String(library.ownerId) === String(userId);
  if (!hasAccess) return null;

  return {
    ...set,
    libraryName: library.name,
    courseCode: library.courseCode,
  };
}

export async function deleteFlashcardSet(id) {
  await delay(200);
  removeWhere(mockFlashcardSets, (set) => String(set.id) === String(id));
}

// LIB-04
// Retrieve actual library members (owner only)
export async function getMembers(libraryId) {
  const data = await libraryRequest(
    `/${encodeURIComponent(libraryId)}/members`
  );

  return data.members;
}

export async function renameMaterial(materialId, name) {
  await delay(200);
  const m = mockMaterials.find((x) => x.id === materialId);
  if (!m) throw new Error("NOT_FOUND");
  m.name = name.trim();
}

/** Mock replace: only the file name changes, there is no real file. */
export async function replaceMaterial(materialId, fileName) {
  await delay(200);
  const m = mockMaterials.find((x) => x.id === materialId);
  if (!m) throw new Error("NOT_FOUND");
  m.fileName = fileName;
  m.uploadedAt = new Date().toISOString().slice(0, 10);
}

export async function deleteMaterial(materialId) {
  await delay(200);
  removeWhere(mockMaterials, (m) => m.id === materialId);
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

// Library deletion will be enabled after dependent
// content models and deletion rules are finalized.
export async function deleteLibrary(id) {
  throw new Error(
    "Library deletion is not available yet."
  );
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
/**  
 * LIB-05
 * Mock upload for LIB-05.
 * Simulates upload progress and handles failures.
 * TEST HOOK: a file whose name contains "fail" (e.g. fail.pdf) rejects, so the "upload failed" state can be tested. Remove this line when the real API replaces the mock.
 */
export function uploadMaterial(libraryId, { name, file }, onProgress = () => {}) {
  return new Promise((resolve, reject) => {
    let percent = 0;
    const timer = setInterval(() => {
      percent = Math.min(100, percent + 10);
      onProgress(percent);

      if (percent === 50 && file.name.toLowerCase().includes("fail")) {
        clearInterval(timer);
        reject(new Error("UPLOAD_FAILED"));
        return;
      }

      if (percent === 100) {
        clearInterval(timer);
        const material = {
          id: Math.max(0, ...mockMaterials.map((m) => m.id)) + 1,
          libraryId: Number(libraryId),
          name,
          fileName: file.name,
          uploadedAt: new Date().toISOString().slice(0, 10),
        };
        mockMaterials.push(material);
        resolve(material);
      }
    }, 150);
  });
}

 const API_URL = "http://localhost:5001/api/admin";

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

/**
 * STU-02 My Quizzes
 * Returns published quizzes from libraries
 * the current user owns or has joined.
 */
export async function getQuizzesForUser(userId) {
  await delay(200);

  // Find libraries accessible to this user.
  const accessibleLibraries = mockLibraries.filter(
    (lib) =>
      lib.ownerId === Number(userId) ||
      lib.memberIds.includes(Number(userId))
  );

  // Map library IDs to their information.
  const byId = new Map(
    accessibleLibraries.map((lib) => [lib.id, lib])
  );

  // Return only published quizzes.
  return mockQuizzes
    .filter(
      (quiz) =>
        quiz.status === "published" &&
        byId.has(quiz.libraryId)
    )
    .map((quiz) => {
      const library = byId.get(quiz.libraryId);

      return {
        ...quiz,
        libraryName: library.name,
        courseCode: library.courseCode,
      };
    });
}
