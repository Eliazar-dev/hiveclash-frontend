import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Page, Table } from "./ui.jsx";
import { fmtDate } from "../util.jsx";

export default function Users() {
  const [list, setList] = useState(null);
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { api(`/staff/users/${q ? `?q=${encodeURIComponent(q)}` : ""}`).then(setList).catch((e) => setErr(e.message)); }, [q]);
  if (err) return <Page title="Users"><div className="notice err">{err}</div></Page>;
  if (!list) return <Page title="Users"><div className="muted">Loading…</div></Page>;
  return (
    <Page title="Users">
      <input placeholder="Search email…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
      <Table head={["Email", "Name", "Staff", "Active", "Registrations", "Joined"]}>
        {list.map((u) => (
          <tr key={u.id}>
            <td><b>{u.email}</b></td>
            <td>{u.full_name}</td>
            <td>{u.is_staff ? "✓" : ""}</td>
            <td>{u.is_active ? "✓" : "disabled"}</td>
            <td className="num">{u.registrations}</td>
            <td className="muted">{fmtDate(u.date_joined)}</td>
          </tr>
        ))}
      </Table>
    </Page>
  );
}
