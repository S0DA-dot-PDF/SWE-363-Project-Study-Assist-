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
