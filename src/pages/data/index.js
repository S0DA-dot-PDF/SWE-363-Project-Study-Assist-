import { mockLibraries } from "./mockLibraries";
import { mockMaterials, mockQuizzes, mockFlashcardSets } from "./mockContent";
import { mockUsers } from "./mockUsers";


// Simulates network delay so Loading / Error states can be tested.
const delay = (ms = 400) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * LIB-01 / SHR-01
 * Returns every library the user owns or has joined.
 * Each item gets an `isOwner` flag so pages don't repeat the ownership rule.
 */
export async function getLibrariesForUser(userId) {
  await delay();
  return mockLibraries
    .filter((lib) => lib.ownerId === userId || lib.memberIds.includes(userId))
    .map((lib) => ({ ...lib, isOwner: lib.ownerId === userId }));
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

/**
 * LIB-02
 * Adds the user to a library. Throws if it doesn't exist or is closed.
 * Mock only: the change lives in memory and resets on page refresh.
 */
export async function joinLibrary(libraryId, userId) {
  await delay();
  const lib = mockLibraries.find((l) => l.id === libraryId);
  if (!lib || !lib.acceptingMembers) throw new Error("Library unavailable");
  if (!lib.memberIds.includes(userId)) lib.memberIds.push(userId);
}
/**
 * LIB-03
 * Creates a library owned by `ownerId` and generates its joining code.
 * Mock only: the new library lives in memory and resets on page refresh.
 */

export async function createLibrary(ownerId, { name, courseCode, description }) {
  await delay();

  const cleanCourse = courseCode.trim().toUpperCase();

  const library = {
    id: Math.max(0, ...mockLibraries.map((l) => l.id)) + 1,
    name: name.trim(),
    courseCode: cleanCourse,
    description: description.trim(),
    ownerId,
    memberIds: [],
    joinCode: makeJoinCode(cleanCourse),
    acceptingMembers: true,
  };

  mockLibraries.push(library);
  return { ...library, isOwner: true };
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

/**
 * LIB-04
 * Returns one library with `isOwner`, or null if it doesn't exist
 * or the user is neither the owner nor a member.
 */
export async function getLibrary(id, userId) {
  await delay();
  const lib = mockLibraries.find((l) => l.id === Number(id));
  if (!lib) return null;
  const isOwner = lib.ownerId === userId;
  if (!isOwner && !lib.memberIds.includes(userId)) return null;
  return { ...lib, isOwner };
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

/** Educator view: the members of a library. Names are placeholders for now. */
export async function getMembers(libraryId) {
  await delay(200);
  const lib = mockLibraries.find((l) => l.id === libraryId);
  if (!lib) return [];
  return lib.memberIds.map((memberId) => ({ id: memberId, name: `Student ${memberId}` }));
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

/** Edits name / course code / description. Throws "DUPLICATE_NAME" if the user already has that name. */
export async function updateLibrary(id, userId, { name, courseCode, description }) {
  await delay();
  const lib = mockLibraries.find((l) => l.id === id);
  if (!lib) throw new Error("NOT_FOUND");
  const clean = name.trim();
  const duplicate = mockLibraries.some(
    (l) =>
      l.id !== id &&
      (l.ownerId === userId || l.memberIds.includes(userId)) &&
      l.name.trim().toLowerCase() === clean.toLowerCase()
  );
  if (duplicate) throw new Error("DUPLICATE_NAME");
  lib.name = clean;
  lib.courseCode = courseCode.trim().toUpperCase();
  lib.description = description.trim();
  return { name: lib.name, courseCode: lib.courseCode, description: lib.description };
}

/** Deletes the library and everything inside it. */
export async function deleteLibrary(id) {
  await delay();
  removeWhere(mockLibraries, (l) => l.id === id);
  removeWhere(mockMaterials, (m) => m.libraryId === id);
  removeWhere(mockQuizzes, (q) => q.libraryId === id);
  removeWhere(mockFlashcardSets, (f) => f.libraryId === id);
}

/** Replaces the joining code. The old code stops working. Returns the new code. */
export async function regenerateJoinCode(id) {
  await delay();
  const lib = mockLibraries.find((l) => l.id === id);
  if (!lib) throw new Error("NOT_FOUND");
  lib.joinCode = makeJoinCode(lib.courseCode);
  return lib.joinCode;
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
