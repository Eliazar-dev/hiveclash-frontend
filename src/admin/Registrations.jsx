import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Page, Table } from "./ui.jsx";
import { fmtDate } from "../util.jsx";

const PAY = { pending: "warn", paid: "run", waived: "" };
const VER = { not_required: "", pending: "warn", passed: "run", failed: "end" };

export default function Registrations() {
  const [list, setList] = useState(null);
  const [contests, setContests] = useState([]);
  const [contest, setContest] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");

  const load = () => api(`/staff/registrations/${contest ? `?contest=${contest}` : ""}`).then(setList).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [contest]);
  useEffect(() => { api("/staff/contests/").then((cs) => setContests(cs.map((c) => c.slug))).catch(() => {}); }, []);

  async function act(uid, body, key) {
    setBusy(key);
    try { await api(`/staff/registrations/${uid}/`, { method: "PATCH", body }); await load(); }
    catch (e) { setErr(e.message); }
    setBusy("");
  }

  if (err) return <Page title="Registrations"><div className="notice err">{err}</div></Page>;
  if (!list) return <Page title="Registrations"><div className="muted">Loading…</div></Page>;

  return (
    <Page title="Registrations">
      <div className="row">
        <select value={contest} onChange={(e) => setContest(e.target.value)} style={{ maxWidth: 240 }}>
          <option value="">All contests</option>
          {contests.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <span className="muted">{list.length} shown</span>
      </div>
      <Table head={["User", "Contest", "Track", "Payment", "Verification", "Proctor", "Team", "Chunks", "Actions"]}>
        {list.map((r) => (
          <tr key={r.uid}>
            <td><b>{r.user}</b><div className="muted" style={{ fontSize: ".8rem" }}>{fmtDate(r.created_at)}</div></td>
            <td className="mono">{r.contest_slug || ""}</td>
            <td>{r.track}</td>
            <td><span className={`tag ${PAY[r.payment_status] || ""}`}>{r.payment_status}</span></td>
            <td><span className={`tag ${VER[r.verification_status] || ""}`}>{r.verification_status.replace("_", " ")}</span></td>
            <td className="muted">{r.proctor_setup_ok ? "✓" : "—"}</td>
            <td>{r.team?.name || "—"}</td>
            <td className="num">{r.chunks}</td>
            <td>
              <div className="row" style={{ gap: 6 }}>
                {r.verification_status !== "passed" && <button className="btn green" style={{ padding: "4px 10px", fontSize: ".78rem" }} disabled={busy === r.uid} onClick={() => act(r.uid, { verification_status: "passed" }, r.uid)}>Verify</button>}
                {r.verification_status !== "pending" && r.verification_status !== "passed" && <button className="btn alt" style={{ padding: "4px 10px", fontSize: ".78rem" }} disabled={busy === r.uid} onClick={() => { const n = window.prompt("Notes for pending verification:"); if (n !== null) act(r.uid, { verification_status: "pending", verification_notes: n }, r.uid); }}>Pending</button>}
                {!r.disqualified && <button className="btn ghost" style={{ padding: "4px 10px", fontSize: ".78rem" }} disabled={busy === r.uid} onClick={() => { const reason = window.prompt("Disqualification reason:"); if (reason) act(r.uid, { disqualified: true, disqualified_reason: reason }, r.uid); }}>DQ</button>}
                {r.disqualified && <button className="btn alt" style={{ padding: "4px 10px", fontSize: ".78rem" }} disabled={busy === r.uid} onClick={() => act(r.uid, { disqualified: false }, r.uid)}>Restore</button>}
                {r.payment_status === "pending" && <button className="btn alt" style={{ padding: "4px 10px", fontSize: ".78rem" }} disabled={busy === r.uid} onClick={() => act(r.uid, { payment_status: "waived" }, r.uid)}>Waive</button>}
              </div>
            </td>
          </tr>
        ))}
      </Table>
    </Page>
  );
}
