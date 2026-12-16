const BASE = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");

const store = {
  get access() { try { return localStorage.getItem("tc_access") || ""; } catch { return ""; } },
  get refresh() { try { return localStorage.getItem("tc_refresh") || ""; } catch { return ""; } },
  set(a, r) { try { localStorage.setItem("tc_access", a); if (r) localStorage.setItem("tc_refresh", r); } catch {} },
  clear() { try { localStorage.removeItem("tc_access"); localStorage.removeItem("tc_refresh"); } catch {} },
};

async function refreshToken() {
  if (!store.refresh) return false;
  const r = await fetch(`${BASE}/api/auth/token/refresh/`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refresh: store.refresh }),
  });
  if (!r.ok) { store.clear(); return false; }
  store.set((await r.json()).access);
  return true;
}

export class ApiError extends Error {
  constructor(message, code, status, data) { super(message); this.code = code; this.status = status; this.data = data; }
}

export async function api(path, { method = "GET", body, form, retry = true } = {}) {
  const headers = {};
  if (store.access) headers.Authorization = `Bearer ${store.access}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers["Content-Type"] = "application/json"; payload = JSON.stringify(body); }
  const r = await fetch(`${BASE}/api${path}`, { method, headers, body: payload });
  if (r.status === 401 && retry && store.refresh && (await refreshToken())) return api(path, { method, body, form, retry: false });
  let data = null;
  try { data = await r.json(); } catch { /* empty body */ }
  if (!r.ok) {
    const msg = (data && (data.detail?.detail || data.detail)) || `Request failed (${r.status})`;
    throw new ApiError(typeof msg === "string" ? msg : "Request failed", data?.code || data?.detail?.code, r.status, data);
  }
  return data;
}

export const tokens = store;
