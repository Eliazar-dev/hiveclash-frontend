import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Page, Table } from "./ui.jsx";
import { fmtDate } from "../util.jsx";

export default function Teams() {
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { api("/staff/teams/").then(setList).catch((e) => setErr(e.message)); }, []);
  if (err) return <Page title="Teams"><div className="notice err">{err}</div></Page>;
  if (!list) return <Page title="Teams"><div className="muted">Loading…</div></Page>;
  return (
    <Page title="Teams">
      <Table head={["Team", "Contest", "Captain", "Members", "Invite code", "Created"]}>
        {list.map((t) => (
          <tr key={t.id}>
            <td><b>{t.name}</b></td>
            <td className="mono">{t.contest}</td>
            <td>{t.captain}</td>
            <td>{t.members.join(", ")}</td>
            <td className="mono">{t.invite_code}</td>
            <td className="muted">{fmtDate(t.created_at)}</td>
          </tr>
        ))}
      </Table>
    </Page>
  );
}
