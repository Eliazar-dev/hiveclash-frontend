import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { fmtDate, money, phaseTag } from "../util.jsx";

export default function Home() {
  const [contests, setContests] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api("/contests/").then(setContests).catch((e) => setError(e.message)); }, []);

  return (
    <div className="wrap">
      <section className="hero">
        <span className="tag warn">Techive IT Solutions</span>
        <h1 style={{ marginTop: 14 }}>Code. Compete. <span className="accent">Win.</span></h1>
        <p>Online coding contests for everyone in Kenya. Solo or in a team, timed problems, a live leaderboard and verified prizes for the top three.</p>
      </section>

      <h2>Contests</h2>
      {error && <div className="notice err">Could not load contests: {error}</div>}
      {!contests && !error && <p className="muted">Loading…</p>}
      {contests && contests.length === 0 && <div className="card">No contests yet. Check back soon.</div>}
      <div className="grid">
        {contests?.map((c) => (
          <Link key={c.slug} to={`/c/${c.slug}`} style={{ textDecoration: "none", color: "inherit" }}>
            <div className="card hover stack">
              <div className="row" style={{ justifyContent: "space-between" }}>{phaseTag(c.phase)}<span className="muted">{c.participants} joined</span></div>
              <h3>{c.title}</h3>
              <p className="muted" style={{ margin: 0 }}>{c.tagline}</p>
              <div className="muted">{fmtDate(c.starts_at)}</div>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <b>{money(c.entry_fee_kes)}</b>
                <span className="btn alt" style={{ padding: "8px 14px" }}>View</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
