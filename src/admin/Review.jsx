import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { Page, Table } from "./ui.jsx";
import { fmtDate } from "../util.jsx";

const hm = (s) => `${Math.floor(s / 60)}m ${s % 60}s`;

export default function Review() {
  const [contests, setContests] = useState([]);
  const [slug, setSlug] = useState("");
  const [top, setTop] = useState(0);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => { api("/staff/contests/").then((cs) => { setContests(cs); if (cs[0]) setSlug(cs[0].slug); }).catch((e) => setErr(e.message)); }, []);
  useEffect(() => {
    if (!slug) return;
    const q = new URLSearchParams();
    if (top) q.set("top", top);
    if (flaggedOnly) q.set("flagged", "1");
    api(`/staff/contests/${slug}/review/?${q}`).then(setData).catch((e) => setErr(e.message));
  }, [slug, top, flaggedOnly]);

  return (
    <Page title="Proctoring review">
      <div className="row">
        <select value={slug} onChange={(e) => setSlug(e.target.value)} style={{ maxWidth: 260 }}>
          {contests.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}
        </select>
        <label className="row" style={{ gap: 6 }}>
          Top
          <input type="number" min="0" max="200" value={top} onChange={(e) => setTop(Number(e.target.value))} style={{ width: 70 }} placeholder="all" />
        </label>
        <label className="check" style={{ margin: 0 }}>
          <input type="checkbox" checked={flaggedOnly} onChange={(e) => setFlaggedOnly(e.target.checked)} /> Flagged only
        </label>
        <span className="muted">{data ? `${data.rows.length} of ${data.total} entries` : ""}</span>
      </div>
      {err && <div className="notice err">{err}</div>}
      {!data && !err && <div className="muted">Loading…</div>}
      {data && (
        <Table head={["Name", "Track", "Team", "Rank", "Score", "Paused", "Flags", "Chunks", "Verification", ""]}>
          {data.rows.map((r) => (
            <tr key={r.uid}>
              <td><b>{r.full_name || r.user}</b><div className="muted" style={{ fontSize: ".78rem" }}>{r.user}</div></td>
              <td>{r.track === "full" ? "Full" : "Lite"}</td>
              <td>{r.team || <span className="muted">—</span>}</td>
              <td className="num">{r.rank ?? <span className="muted">—</span>}</td>
              <td className="num">{r.score}</td>
              <td className="num">{r.paused_seconds ? <b style={{ color: "var(--red)" }}>{hm(r.paused_seconds)}</b> : <span className="muted">0</span>}</td>
              <td>
                {r.flag_count > 0 ? <b style={{ color: "var(--red)" }}>{r.flag_count}</b> : <span className="muted">0</span>}
                {r.noise_flagged && <span className="tag end" style={{ marginLeft: 6 }} title={`Noise warnings: ${r.noise_warning_count || 0}`}>noise</span>}
                {!!r.noise_warning_count && !r.noise_flagged && <span className="muted" style={{ marginLeft: 6, fontSize: ".75rem" }}>{r.noise_warning_count}⚠</span>}
              </td>
              <td className="num">{r.chunks}</td>
              <td>
                <span className={`tag ${r.verification_status === "passed" ? "run" : r.verification_status === "failed" ? "end" : "warn"}`}>{r.verification_status.replace("_", " ")}</span>
                {r.disqualified && <span className="tag end" style={{ marginLeft: 6 }}>DQ</span>}
              </td>
              <td><Link className="btn alt" style={{ padding: "4px 12px", fontSize: ".8rem" }} to={`/admin/review/${r.uid}`}>Review</Link></td>
            </tr>
          ))}
        </Table>
      )}
      {data && !data.rows.length && <div className="card muted">No entries match.</div>}
      <p className="muted" style={{ fontSize: ".85rem" }}>Opening a review is recorded. Recordings are served via short-lived signed URLs and deleted automatically after the retention period.</p>
    </Page>
  );
}
