import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, tokens } from "./api.js";

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    if (!tokens.access) { setUser(null); setReady(true); return; }
    try { setUser(await api("/auth/me/")); } catch { setUser(null); }
    setReady(true);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function login(email, password) {
    const r = await fetch(`${(import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "")}/api/auth/token/`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: email.trim().toLowerCase(), password }),
    });
    if (!r.ok) throw new Error("Wrong email or password.");
    const d = await r.json();
    tokens.set(d.access, d.refresh);
    await load();
  }

  async function signup(full_name, email, password) {
    await api("/auth/register/", { method: "POST", body: { full_name, email, password } });
    await login(email, password);
  }

  async function googleLogin(credential) {
    const d = await api("/auth/google/", { method: "POST", body: { credential } });
    tokens.set(d.access, d.refresh);
    await load();
  }

  async function verifyOtp(code) {
    const u = await api("/auth/verify-otp/", { method: "POST", body: { code } });
    await load();
    return u;
  }

  async function resendOtp() {
    return api("/auth/resend-otp/", { method: "POST" });
  }

  function logout() { tokens.clear(); setUser(null); }

  return <Ctx.Provider value={{ user, ready, login, signup, googleLogin, verifyOtp, resendOtp, logout }}>{children}</Ctx.Provider>;
}
