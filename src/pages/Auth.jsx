import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { BRAND } from "../brand.js";
import GoogleButton from "../GoogleButton.jsx";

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

function Divider() {
  return <div className="auth-divider"><span>or</span></div>;
}

function useNext() {
  const { state } = useLocation();
  return state?.from || "/";
}

function OtpStep({ email, onVerified, onResend }) {
  const { verifyOtp, resendOtp } = useAuth();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setError(""); setBusy(true);
    try { await verifyOtp(code); onVerified(); }
    catch (err) { setError(err.message); }
    setBusy(false);
  }
  async function resend() {
    setError(""); setNotice("");
    try { await resendOtp(); setNotice("A new code is on its way."); }
    catch (err) { setError(err.message); }
  }
  return (
    <form onSubmit={submit} className="stack" style={{ textAlign: "left" }}>
      <h2>Check your email</h2>
      <p className="muted" style={{ marginTop: -8 }}>
        We sent a 6-digit code to <b>{email}</b>. It expires in 15 minutes.
      </p>
      {error && <div className="notice err">{error}</div>}
      {notice && <div className="notice ok">{notice}</div>}
      <label htmlFor="otp">Verification code</label>
      <input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
        pattern="[0-9]{6}" required placeholder="000000"
        value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        style={{ textAlign: "center", fontSize: "1.4rem", letterSpacing: "0.5em", fontWeight: 700 }} />
      <p><button className="btn" disabled={busy || code.length !== 6}>{busy ? "Verifying…" : "Verify email"}</button></p>
      <p className="muted" style={{ textAlign: "center" }}>
        Didn't get it? <button type="button" className="linklike" onClick={resend}>Resend code</button>
      </p>
      <p className="muted" style={{ textAlign: "center" }}>
        <button type="button" className="linklike" onClick={onResend}>Use a different email</button>
      </p>
    </form>
  );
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
    <BrandCard>
      <GoogleButton onDone={() => nav(next, { replace: true })} />
      <Divider />
      <form onSubmit={submit} className="stack">
        <h2>Log in</h2>
        {error && <div className="notice err">{error}</div>}
        <label htmlFor="e">Email</label>
        <input id="e" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <label htmlFor="p">Password</label>
        <input id="p" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        <p><button className="btn" disabled={busy}>{busy ? "Please wait…" : "Log in"}</button></p>
        <p className="muted">New here? <Link to="/signup" state={{ from: next }}>Create an account</Link></p>
      </form>
    </BrandCard>
  );
}

export function Signup() {
  const { signup } = useAuth();
  const nav = useNavigate();
  const next = useNext();
  const [f, setF] = useState({ full_name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault(); setError(""); setBusy(true);
    try { await signup(f.full_name, f.email, f.password); setOtpStep(true); }
    catch (err) { setError(err.message); }
    setBusy(false);
  }
  if (otpStep) {
    return (
      <BrandCard>
        <OtpStep email={f.email} onResend={() => setOtpStep(false)}
          onVerified={() => nav(next, { replace: true })} />
      </BrandCard>
    );
  }
  return (
    <BrandCard>
      <GoogleButton onDone={() => nav(next, { replace: true })} />
      <Divider />
      <form onSubmit={submit} className="stack">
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
      </form>
    </BrandCard>
  );
}
