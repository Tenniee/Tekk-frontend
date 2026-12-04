// src/api/admin.js
// Admin calls for editing routes that already exist.
//
// Self-contained on purpose: it does its own fetch so it works no matter how the
// rest of your api file builds requests. Today the server may accept these calls
// with no key (in development) or with a shared X-Admin-Key. When real admin
// accounts exist, swap getAdminKey() for your login token here and nowhere else.

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api/v1";
const KEY_STORAGE = "trekkng_admin_key";

export function getAdminKey() {
  try { return localStorage.getItem(KEY_STORAGE) || ""; } catch { return ""; }
}

export function setAdminKey(key) {
  try {
    if (key) localStorage.setItem(KEY_STORAGE, key);
    else localStorage.removeItem(KEY_STORAGE);
  } catch { /* storage blocked: the key just won't be remembered */ }
}

async function adminRequest(path, { method = "GET", body } = {}) {
  const key = getAdminKey();
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(key ? { "X-Admin-Key": key } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Unknown error" }));
    const detail = Array.isArray(err.detail)
      ? err.detail.map((d) => String(d.msg || "").replace(/^Value error, /, "")).filter(Boolean).join(". ")
      : err.detail;
    throw new Error(detail || `HTTP ${res.status}`);
  }
  return res.json();
}

export function adminListRoutes({ status, vehicleType, q, limit = 50, offset = 0 } = {}) {
  const params = new URLSearchParams({ limit, offset });
  if (status) params.set("status", status);
  if (vehicleType) params.set("vehicle_type", vehicleType);
  if (q) params.set("q", q);
  return adminRequest(`/admin/routes/?${params}`);
}

export function adminGetRoute(routeId) {
  return adminRequest(`/admin/routes/${routeId}`);
}

// changes: any of { vehicle_type, typical_fare_ngn, notes, status }
export function adminUpdateRoute(routeId, changes) {
  return adminRequest(`/admin/routes/${routeId}`, { method: "PATCH", body: changes });
}

// payload: { origin, destination, waypoints } using the same place shape as createRoute
export function adminReplaceStops(routeId, payload) {
  return adminRequest(`/admin/routes/${routeId}/stops`, { method: "PUT", body: payload });
}

export const adminDeleteRoute = (id) =>
  request(`/admin/routes/${id}`, { method: "DELETE" }); // use your helper's real name