const BASE_URL ="https://trekk-backend.onrender.com/api/v1";
 
async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Unknown error" }));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  return res.json();
}
 
// ── Journey ──────────────────────────────────────────────────────────────────
 
export async function searchJourney({ originLat, originLng, destinationLat, destinationLng, originName, destinationName }) {
  console.log("searchJourney called with:", { originLat, originLng, destinationLat, destinationLng, originName, destinationName });
  return request("/journey/search", {
    method: "POST",
    body: JSON.stringify({
      origin_lat: originLat,
      origin_lng: originLng,
      destination_lat: destinationLat,
      destination_lng: destinationLng,
      origin_name: originName,
      destination_name: destinationName,
    }),
  });
}
 
// ── Routes ───────────────────────────────────────────────────────────────────
 
export async function listRoutes({ vehicleType, status, limit = 50 } = {}) {
  const params = new URLSearchParams();
  if (vehicleType) params.set("vehicle_type", vehicleType);
  if (status) params.set("status", status);
  params.set("limit", limit);
  return request(`/routes?${params}`);
}
 
export async function createRoute(data) {
  return request("/routes/", { method: "POST", body: JSON.stringify(data) });
}
 
export async function verifyRoute(routeId, { isReport = false, note = null } = {}, userId) {
  return request(`/routes/${routeId}/verify`, {
    method: "POST",
    headers: { "x-user-id": userId },
    body: JSON.stringify({ is_report: isReport, note }),
  });
}
 
// ── Users ────────────────────────────────────────────────────────────────────
 
export async function registerUser(deviceId, displayName) {
  return request("/users/", {
    method: "POST",
    body: JSON.stringify({ device_id: deviceId, display_name: displayName }),
  });
}


// ── Add to src/api/index.js ───────────────────────────────────────────────────

// 1) Replace the error handling inside request() so FastAPI validation errors
//    (a list of {msg}) show readable text instead of "[object Object]":
//
//    if (!res.ok) {
//      const err = await res.json().catch(() => ({ detail: "Unknown error" }));
//      const detail = Array.isArray(err.detail)
//        ? err.detail.map(d => String(d.msg || "").replace(/^Value error, /, "")).filter(Boolean).join(". ")
//        : err.detail;
//      throw new Error(detail || `HTTP ${res.status}`);
//    }

// 2) New function: search community locations by name or alias.
export async function searchLocations(q, { lat, lng, limit = 8 } = {}) {
  const params = new URLSearchParams({ q, limit });
  if (lat != null && lng != null) {
    params.set("lat", lat);
    params.set("lng", lng);
  }
  return request(`/locations/search?${params}`);
}