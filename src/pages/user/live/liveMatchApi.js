const API_ORIGIN = import.meta.env.VITE_API_ORIGIN || "http://localhost:5001";

async function requestMatch(path, { method = "GET", body, signal } = {}) {
  const token = localStorage.getItem("accessToken");
  if (!token) return { ok: false, error: "auth" };

  const headers = { Authorization: `Bearer ${token}` };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_ORIGIN}/api/live-matches${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });

  if (response.status === 401 || response.status === 403) {
    return { ok: false, error: "auth" };
  }

  return response.json();
}

export function joinBackendMatch(code) {
  return requestMatch("/join", { method: "POST", body: { code } });
}

export function getBackendMatch(id, signal) {
  return requestMatch(`/${encodeURIComponent(id)}`, { signal });
}
export function leaveBackendMatch(id) {
  return requestMatch(`/${encodeURIComponent(id)}/players/me`, {
    method: "DELETE",
  });
}

export function cancelBackendMatch(id) {
  return requestMatch(`/${encodeURIComponent(id)}/cancel`, { method: "POST" });
}

export function getHostableQuizzes(signal) {
  return requestMatch("/hostable-quizzes", { signal });
}

export function createBackendMatch(quizId) {
  return requestMatch("/", { method: "POST", body: { quizId } });
}
export function startBackendMatch(id) {
  return requestMatch(`/${encodeURIComponent(id)}/start`, { method: "POST" });
}

export function getBackendCurrentQuestion(id, signal) {
  return requestMatch(`/${encodeURIComponent(id)}/current-question`, { signal });
}

export function submitBackendAnswer(id, questionId, optionIndex) {
  return requestMatch(`/${encodeURIComponent(id)}/answers`, {
    method: "POST",
    body: { questionId, optionIndex },
  });
}

export function progressBackendMatch(id, action, questionIndex) {
  return requestMatch(`/${encodeURIComponent(id)}/progress`, {
    method: "POST",
    body: { action, questionIndex },
  });
}

export function getBackendMatchResults(id, signal) {
  return requestMatch(`/${encodeURIComponent(id)}/results`, { signal });
}
