const apiOrigin = (
  import.meta.env.VITE_API_ORIGIN || "http://localhost:5001"
).replace(/\/+$/, "");

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || `${apiOrigin}/api`
).replace(/\/+$/, "");
