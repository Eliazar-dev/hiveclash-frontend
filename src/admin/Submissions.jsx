import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Page, Table } from "./ui.jsx";
import { fmtDate } from "../util.jsx";

const VERDICTS = ["", "accepted", "partial", "wrong_answer", "compile_error", "runtime_error", "time_limit", "judge_error"];

export default function Submissions() {
  const [list, setList] = useState(null);
  const [contests, setContests] = useState([]);
  const [contest, setContest] = useState("");
  const [verdict, setVerdict] = useState("");
  const [err, setErr] = useState("");

  const load = () => {
    const q = new URLSearchParams();
    if (contest) q.set("contest", contest);
    if (verdict) q.set("verdict", verdict);
    api(`/staff/submissions/${q.size ? `?${q}` : ""}`).then(setList).catch((e) => setErr(e.message));
  };
  useEffect(load, [contest, verdict]);
  useEffect(() => { api("/staff/contests/").then((cs) => setContests(cs.map((c) => c.slug))).catch(() => {}); }, []);

  if (err) return <Page title="Submissions"><div className="notice err">{err}</div></Page>;
  if (!list) return <Page title="Submissions"><div className="muted">Loading…</div></Page>;

  return (
    <Page title="Submissions">
      <div className="row">
        <select value={contest} onChange={(e) => setContest(e.target.value)} style={{ maxWidth: 220 }}>
          <option value="">All contests</option>
          {contests.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={verdict} onChange={(e) => setVerdict(e.target.value)} style={{ maxWidth: 200 }}>
          {VERDICTS.map((v) => <option key={v} value={v}>{v ? v.replace("_", " ") : "All verdicts"}</option>)}
        </select>
        <span className="muted">{list.length} shown</span>
      </div>
      <Table head={["User", "Problem", "Lang", "Verdict", "Score", "Tests", "Time"]}>
        {list.map((s) => (
          <tr key={s.id}>
            <td>{s.user}</td>
            <td>{s.problem}</td>
            <td className="mono">{s.language_id}</td>
            <td><span className={`verdict ${s.verdict || "judge_error"}`}>{(s.verdict || s.status).replace("_", " ")}</span></td>
            <td className="num">{s.score}</td>
            <td className="num">{s.passed}/{s.total}</td>
            <td className="muted">{fmtDate(s.created_at)}</td>
          </tr>
        ))}
      </Table>
    </Page>
  );
}
