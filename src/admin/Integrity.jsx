import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Page, Table } from "./ui.jsx";

export default function Integrity() {
  const [contests, setContests] = useState([]);
  const [slug, setSlug] = useState("");
  const [data, setData] = useState(null);
  const [threshold, setThreshold] = useState(0.85);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { api("/staff/contests/").then((cs) => { setContests(cs); if (cs[0]) setSlug(cs[0].slug); }).catch((e) => setErr(e.message)); }, []);

  async function run() {
    setBusy(true); setErr(""); setData(null);
    try { setData(await api(`/staff/contests/${slug}/similarity/?threshold=${threshold}`)); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  }
  useEffect(() => { if (slug) run(); }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Page title="Code similarity">
      <p className="muted">Compares each contestant's best submission per problem. Pairs above the threshold are likely copies — review before disqualifying.</p>
      {err && <div className="notice err">{err}</div>}
      <div className="row">
        <select value={slug} onChange={(e) => setSlug(e.target.value)} style={{ maxWidth: 260 }}>
          {contests.map((c) => <option key={c.slug} value={c.slug}>{c.title} ({c.slug})</option>)}
        </select>
        <label className="muted" style={{ display: "flex", alignItems: "center", gap: 6 }}>
          Threshold
          <input type="number" step="0.01" min="0.5" max="1" value={threshold} onChange={(e) => setThreshold(e.target.value)} style={{ width: 80 }} />
        </label>
        <button className="btn alt" onClick={run} disabled={busy || !slug}>{busy ? "Scanning…" : "Rescan"}</button>
      </div>
      {data && (
        <>
          <p className="muted">{data.registrations_checked} registrations checked · {data.pairs.length} suspicious pair{data.pairs.length === 1 ? "" : "s"}</p>
          {data.pairs.length === 0 && <div className="notice ok">No similar submissions found.</div>}
          <Table head={["Similarity", "Contestant A", "Contestant B", "Problems"]}>
            {data.pairs.map((p, i) => (
              <tr key={i}>
                <td><span className={`tag ${p.ratio >= 0.95 ? "end" : "warn"}`}>{Math.round(p.ratio * 100)}%</span></td>
                <td className="mono">{p.user_a}</td>
                <td className="mono">{p.user_b}</td>
                <td className="muted">{p.problems.join(", ")}</td>
              </tr>
            ))}
          </Table>
        </>
      )}
    </Page>
  );
}
