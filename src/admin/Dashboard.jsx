import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { Page, Stat, Table } from "./ui.jsx";

export default function Dashboard() {
  const [s, setS] = useState(null);
  const [visits, setVisits] = useState([]);
  const [err, setErr] = useState("");
  useEffect(() => {
    api("/staff/stats/").then(setS).catch((e) => setErr(e.message));
    api("/staff/visits/").then(setVisits).catch(() => {});
  }, []);
  if (err) return <Page title="Dashboard"><div className="notice err">{err}</div></Page>;
  if (!s) return <Page title="Dashboard"><div className="muted">Loading…</div></Page>;
  return (
    <Page title="Dashboard">
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))" }}>
        <Stat label="Contests" value={s.contests_total} />
        <Stat label="Live now" value={s.contests_live} />
        <Stat label="Users" value={s.users_total} />
        <Stat label="Registrations" value={s.registrations_total} />
        <Stat label="Paid" value={s.registrations_paid} />
        <Stat label="Pending payment" value={s.registrations_pending_pay} />
        <Stat label="Verifications pending" value={s.verifications_pending} />
        <Stat label="Submissions" value={s.submissions_total} />
        <Stat label="Revenue (KES)" value={Number(s.revenue_kes).toLocaleString()} />
        <Stat label="Visits (30d)" value={s.visits_30d ?? "—"} />
        <Stat label="Unique visitors (30d)" value={s.unique_visitors_30d ?? "—"} />
        <Stat label="Visits today" value={s.visits_today ?? "—"} />
      </div>
      {visits.length > 0 && (
        <div className="card">
          <h3>Recent visits</h3>
          <Table head={["Page", "Visitor", "When"]}>
            {visits.slice(0, 15).map((v, i) => (
              <tr key={i}>
                <td className="mono" style={{ fontSize: ".82rem" }}>{v.path}</td>
                <td className="muted">{v.user || "anonymous"}</td>
                <td className="muted">{new Date(v.created_at).toLocaleString()}</td>
              </tr>
            ))}
          </Table>
        </div>
      )}
      <div className="card">
        <h3>Quick links</h3>
        <div className="row">
          <Link className="btn alt" to="/admin/contests">Manage contests</Link>
          <Link className="btn alt" to="/admin/registrations">Review registrations</Link>
          <Link className="btn alt" to="/c/demo-cup/leaderboard?tv=1" target="_blank">Leaderboard TV</Link>
        </div>
      </div>
    </Page>
  );
}
