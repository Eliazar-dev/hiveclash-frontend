import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Page, Table } from "./ui.jsx";
import { fmtDate, money } from "../util.jsx";

const STATUS = ["", "pending", "success", "failed"];

export default function Payments() {
  const [list, setList] = useState(null);
  const [status, setStatus] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { api(`/staff/payments/${status ? `?status=${status}` : ""}`).then(setList).catch((e) => setErr(e.message)); }, [status]);
  if (err) return <Page title="Payments"><div className="notice err">{err}</div></Page>;
  if (!list) return <Page title="Payments"><div className="muted">Loading…</div></Page>;
  return (
    <Page title="Payments">
      <div className="row">
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ maxWidth: 200 }}>
          {STATUS.map((s) => <option key={s} value={s}>{s || "All statuses"}</option>)}
        </select>
        <span className="muted">{list.length} shown</span>
      </div>
      <Table head={["Reference", "User", "Contest", "Amount", "Status", "Time"]}>
        {list.map((p) => (
          <tr key={p.id}>
            <td className="mono" style={{ fontSize: ".85rem" }}>{p.reference}</td>
            <td>{p.user}</td>
            <td className="mono">{p.contest}</td>
            <td className="num">{money(p.amount_kes)}</td>
            <td><span className={`tag ${p.status === "success" ? "run" : p.status === "pending" ? "warn" : "end"}`}>{p.status}</span></td>
            <td className="muted">{fmtDate(p.created_at)}</td>
          </tr>
        ))}
      </Table>
    </Page>
  );
}
