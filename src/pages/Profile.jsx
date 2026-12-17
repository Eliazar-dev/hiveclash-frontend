import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { api } from "../api.js";

function Avatar({ user, size = 72 }) {
  const initials = (user?.full_name || user?.email || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  if (user?.avatar_url) {
    return <img src={user.avatar_url} alt="" className="avatar" style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover" }} referrerPolicy="no-referrer" />;
  }
  return (
    <div className="avatar-fallback" style={{ width: size, height: size, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.38, fontWeight: 800, background: "linear-gradient(135deg, var(--brand-mid), var(--brand-violet))", color: "#fff" }}>
      {initials}
    </div>
  );
}

export default function Profile() {
  const { user, resendOtp } = useAuth();
  const [f, setF] = useState({ first_name: "", last_name: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  if (!user) return <div className="wrap"><p className="muted">Please <Link to="/login">log in</Link> to view your profile.</p></div>;

  async function saveName(e) {
    e.preventDefault(); setError(""); setNotice(""); setBusy(true);
    try {
      await api("/auth/profile/", { method: "PATCH", body: f });
      setNotice("Name updated.");
      window.location.reload();
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  async function resend() {
    setError(""); setNotice("");
    try { await resendOtp(); setNotice("Verification code sent — check your inbox."); }
    catch (err) { setError(err.message); }
  }

  const parts = (user.full_name || "").split(/\s+/);
  const first = parts[0] || "";
  const last = parts.slice(1).join(" ");

  return (
    <div className="wrap" style={{ maxWidth: 640 }}>
      <div className="card stack">
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <Avatar user={user} size={76} />
          <div>
            <h2 style={{ margin: 0 }}>{user.full_name}</h2>
            <div className="muted">{user.email}</div>
            <div style={{ marginTop: 6 }}>
              {user.email_verified ? (
                <span className="badge ok">✓ Email verified</span>
              ) : (
                <span className="badge warn">Email not verified</span>
              )}
              {user.is_staff && <span className="badge">Staff</span>}
            </div>
          </div>
        </div>

        {!user.email_verified && (
          <div className="notice">
            Verify your email to secure your account and prize eligibility.
            <button className="btn ghost" style={{ marginLeft: 10 }} onClick={resend}>Resend code</button>
          </div>
        )}
        {error && <div className="notice err">{error}</div>}
        {notice && <div className="notice ok">{notice}</div>}

        <form onSubmit={saveName} className="stack" style={{ textAlign: "left" }}>
          <h3 style={{ marginBottom: 0 }}>Display name</h3>
          <label htmlFor="fn">First name</label>
          <input id="fn" value={f.first_name || first} onChange={(e) => setF({ ...f, first_name: e.target.value })} autoComplete="given-name" />
          <label htmlFor="ln">Last name</label>
          <input id="ln" value={f.last_name || last} onChange={(e) => setF({ ...f, last_name: e.target.value })} autoComplete="family-name" />
          <p><button className="btn" disabled={busy}>{busy ? "Saving…" : "Save name"}</button></p>
        </form>

        <p className="muted" style={{ fontSize: ".85rem" }}>
          Signed in with {user.avatar_url ? "Google" : "email & password"}.
          Member since your first visit — track your contests and leaderboard rank from the <Link to="/">contests page</Link>.
        </p>
      </div>
    </div>
  );
}
