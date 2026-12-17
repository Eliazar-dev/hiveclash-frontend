import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { BRAND } from "../brand.js";
import { Countdown, fmtDate, money, phaseTag, useClock } from "../util.jsx";

function nextStart(contests) {
  const now = Date.now();
  const upcoming = (contests || []).filter((c) => c.phase === "upcoming").sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
  return upcoming[0] || null;
}

export default function Home() {
  const [contests, setContests] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api("/contests/").then(setContests).catch((e) => setError(e.message)); }, []);
  const next = nextStart(contests);
  const clock = useClock(next?.server_time);
  const startsIn = next ? new Date(next.starts_at).getTime() - clock : 0;

  return (
    <div className="wrap">
      <section className="hero">
        <span className="tag warn">{BRAND.org}</span>
        <h1 style={{ marginTop: 14 }}>{BRAND.name}</h1>
        <p style={{ fontSize: "1.2rem", color: "#fff" }}>{BRAND.tagline}</p>
        <p>Online coding contests for everyone in Kenya. Solo or in a team, timed problems, a live leaderboard and verified prizes for the top three.</p>
        {next && startsIn > 0 && (
          <div style={{ marginTop: 18 }}>
            <p style={{ marginBottom: 0 }}>Next clash: <b>{next.title}</b></p>
            <Countdown ms={startsIn} label="Starts in" />
          </div>
        )}
      </section>

      <h2>Contests</h2>
      {error && <div className="notice err">Could not load contests: {error}</div>}
      {!contests && !error && (
        <div className="grid">
          {[0, 1, 2].map((i) => <div key={i} className="card"><div className="skeleton" style={{ height: 20, width: "40%", marginBottom: 12 }} /><div className="skeleton" style={{ height: 16, marginBottom: 8 }} /><div className="skeleton" style={{ height: 16, width: "70%" }} /></div>)}
        </div>
      )}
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
                <span>Free registration · pay {money(c.entry_fee_kes)} on entry</span>
                <span className="btn alt" style={{ padding: "8px 16px" }}>View</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
