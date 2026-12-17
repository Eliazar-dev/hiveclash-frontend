import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Page, Table } from "./ui.jsx";
import { fmtDate } from "../util.jsx";

const VER = { not_required: "", pending: "warn", passed: "run", failed: "end" };

export default function Finalists() {
  const [contests, setContests] = useState([]);
  const [slug, setSlug] = useState("");
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => { api("/staff/contests/").then((cs) => { setContests(cs); if (cs[0]) setSlug(cs[0].slug); }).catch((e) => setErr(e.message)); }, []);
  useEffect(() => { if (slug) api(`/staff/contests/${slug}/finalists/`).then((d) => setRows(d.rows)).catch((e) => setErr(e.message)); }, [slug]);

  async function act(uid, body, key) {
    setBusy(key);
    try { await api(`/staff/registrations/${uid}/`, { method: "PATCH", body }); const d = await api(`/staff/contests/${slug}/finalists/`); setRows(d.rows); }
    catch (e) { setErr(e.message); }
    setBusy("");
  }

  return (
    <Page title="Finalist verification">
      <p className="muted">Top of the leaderboard after the contest ends. Run the live call, then mark each finalist <b>passed</b> or <b>failed</b> — prize payment waits for a pass.</p>
      {err && <div className="notice err">{err}</div>}
      <div className="row">
        <select value={slug} onChange={(e) => setSlug(e.target.value)} style={{ maxWidth: 260 }}>
          {contests.map((c) => <option key={c.slug} value={c.slug}>{c.title} ({c.slug})</option>)}
        </select>
      </div>
      {!rows && <div className="muted">Loading…</div>}
      {rows && (
        <Table head={["Rank", "Entry", "Score", "Members", "Verification", "Actions"]}>
          {rows.map((r) => (
            <tr key={r.rank}>
              <td><b>#{r.rank}</b></td>
              <td><b>{r.name}</b>{r.is_team && <span className="muted"> (team)</span>}</td>
              <td className="num">{r.total}</td>
              <td className="muted">{r.members?.join(", ") || "—"}</td>
              <td>
                {r.registrations.map((reg) => (
                  <div key={reg.uid} style={{ marginBottom: 4 }}>
                    <span className={`tag ${VER[reg.verification_status] || ""}`}>{reg.verification_status.replace("_", " ")}</span>{" "}
                    <span className="muted" style={{ fontSize: ".82rem" }}>{reg.user}</span>
                    {reg.verification_notes && <div className="muted" style={{ fontSize: ".78rem" }}>{reg.verification_notes}</div>}
                  </div>
                ))}
              </td>
              <td>
                {r.registrations.map((reg) => (
                  <div key={reg.uid} className="row" style={{ gap: 6, marginBottom: 4 }}>
                    {reg.verification_status !== "passed" && <button className="btn green" style={{ padding: "4px 10px", fontSize: ".78rem" }} disabled={busy === reg.uid} onClick={() => act(reg.uid, { verification_status: "passed" }, reg.uid)}>Pass</button>}
                    {reg.verification_status !== "failed" && <button className="btn alt" style={{ padding: "4px 10px", fontSize: ".78rem" }} disabled={busy === reg.uid} onClick={() => { const n = window.prompt("Reason for failing verification:"); if (n !== null) act(reg.uid, { verification_status: "failed", verification_notes: n }, reg.uid); }}>Fail</button>}
                    {reg.verification_status === "not_required" && <button className="btn ghost" style={{ padding: "4px 10px", fontSize: ".78rem" }} disabled={busy === reg.uid} onClick={() => { const n = window.prompt("Notes:"); act(reg.uid, { verification_status: "pending", verification_notes: n || "" }, reg.uid); }}>Pending</button>}
                  </div>
                ))}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </Page>
  );
}
