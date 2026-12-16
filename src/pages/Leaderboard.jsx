import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import { BRAND } from "../brand.js";

export default function Leaderboard() {
  const { slug } = useParams();
  const [sp] = useSearchParams();
  const tv = sp.get("tv") === "1";
  const [eligible, setEligible] = useState(false);
  const [d, setD] = useState(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");

  useEffect(() => { api(`/contests/${slug}/`).then((c) => { setTitle(c.title); document.title = `${c.title} · ${BRAND.name}`; }).catch(() => {}); }, [slug]);
  useEffect(() => {
    let alive = true;
    const load = () => api(`/contests/${slug}/leaderboard/${eligible ? "?eligible=1" : ""}`).then((r) => alive && setD(r)).catch((e) => alive && setError(e.message));
    load();
    const t = setInterval(load, 5000);
    return () => { alive = false; clearInterval(t); };
  }, [slug, eligible]);

  useEffect(() => { document.body.classList.toggle("tv", tv); return () => document.body.classList.remove("tv"); }, [tv]);

  return (
    <div className="wrap">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{tv && <img src={BRAND.logo} alt={BRAND.logoAlt} className="brand-logo" style={{ height: tv ? 44 : 30, verticalAlign: "middle", marginRight: 12 }} />}{title || "Leaderboard"}</h1>
        {!tv && <div className="row"><label className="check" style={{ margin: 0 }}><input type="checkbox" checked={eligible} onChange={(e) => setEligible(e.target.checked)} /> Prize-eligible only</label><Link to={`/c/${slug}`}>Back</Link><a href="?tv=1">Projector mode</a></div>}
      </div>
      {error && <div className="notice err">{error}</div>}
      {d?.frozen && <div className="notice info"><b>Leaderboard frozen.</b> Scores in the final minutes are hidden until the results are released.</div>}
      {d && d.phase === "upcoming" && <div className="notice info">The contest has not started.</div>}
      {d && d.rows.length > 0 && (
        <div style={{ overflowX: "auto" }}>
          <table className="lb">
            <thead><tr><th>#</th><th>Name</th>{d.problems.map((p, i) => <th key={p.id} title={p.title}>P{i + 1}</th>)}<th>Total</th></tr></thead>
            <tbody>
              {d.rows.map((r) => (
                <tr key={r.rank + r.name} className={r.rank <= 3 ? `top${r.rank}` : ""}>
                  <td>{r.rank}</td>
                  <td><b>{r.name}</b>{r.is_team && <span className="muted"> (team)</span>}{!r.prize_eligible && <span className="tag end" style={{ marginLeft: 8 }}>lite</span>}</td>
                  {d.problems.map((p) => { const x = r.problems[String(p.id)]; return <td key={p.id} className={`num ${x?.full ? "full" : ""}`}>{x?.score || "·"}</td>; })}
                  <td className="num"><b>{r.total}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {d && d.rows.length === 0 && d.phase !== "upcoming" && <div className="card">No scores yet.</div>}
    </div>
  );
}
