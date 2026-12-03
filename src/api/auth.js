const BASE_URL = "https://trekk-backend.onrender.com/api/v1";
 
async function request(path, options = {}) {
  const token = localStorage.getItem("trekkng_token");
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Unknown error" }));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  return res.json();
}
 
export async function requestOTP(phone) {
  return request("/auth/request-otp", {
    method: "POST",
    body: JSON.stringify({ phone }),
  });
}
 
export async function verifyOTP(phone, code, displayName) {
  return request("/auth/verify-otp", {
    method: "POST",
    body: JSON.stringify({ phone, code, display_name: displayName }),
  });
}
 
export async function getMe() {
  return request("/auth/me");
}
 