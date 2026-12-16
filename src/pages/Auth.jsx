import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { BRAND } from "../brand.js";

function BrandCard({ children }) {
  return (
    <div className="wrap"><div className="card narrow stack" style={{ textAlign: "center" }}>
      <img src={BRAND.logo} alt={BRAND.logoAlt} style={{ height: 44, width: "auto", margin: "0 auto" }} />
      <div>
        <b style={{ fontFamily: "Sora, sans-serif", fontSize: "1.3rem" }}>{BRAND.name}</b>
        <div className="muted" style={{ fontSize: ".85rem" }}>{BRAND.tagline} · by {BRAND.org}</div>
      </div>
      {children}
    </div></div>
  );
}

function useNext() {
  const { state } = useLocation();
  return state?.from || "/";
}

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const next = useNext();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setError(""); setBusy(true);
    try { await login(email, password); nav(next, { replace: true }); }
    catch (err) { setError(err.message); }
    setBusy(false);
  }
  return (
    <BrandCard><form onSubmit={submit} className="stack">
      <h2>Log in</h2>
      {error && <div className="notice err">{error}</div>}
      <label htmlFor="e">Email</label>
      <input id="e" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      <label htmlFor="p">Password</label>
      <input id="p" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
      <p><button className="btn" disabled={busy}>{busy ? "Please wait…" : "Log in"}</button></p>
      <p className="muted">New here? <Link to="/signup" state={{ from: next }}>Create an account</Link></p>
    </form></BrandCard>
  );
}

export function Signup() {
  const { signup } = useAuth();
  const nav = useNavigate();
  const next = useNext();
  const [f, setF] = useState({ full_name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault(); setError(""); setBusy(true);
    try { await signup(f.full_name, f.email, f.password); nav(next, { replace: true }); }
    catch (err) { setError(err.message); }
    setBusy(false);
  }
  return (
    <BrandCard><form onSubmit={submit} className="stack">
      <h2>Create your account</h2>
      {error && <div className="notice err">{error}</div>}
      <label htmlFor="n">Full name</label>
      <input id="n" type="text" required value={f.full_name} onChange={set("full_name")} autoComplete="name" />
      <label htmlFor="e">Email</label>
      <input id="e" type="email" required value={f.email} onChange={set("email")} autoComplete="email" />
      <label htmlFor="p">Password (8+ characters)</label>
      <input id="p" type="password" required minLength={8} value={f.password} onChange={set("password")} autoComplete="new-password" />
      <p><button className="btn" disabled={busy}>{busy ? "Please wait…" : "Sign up"}</button></p>
      <p className="muted">Already have an account? <Link to="/login" state={{ from: next }}>Log in</Link></p>
    </form></BrandCard>
  );
}
