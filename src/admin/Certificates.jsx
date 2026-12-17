import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Page, Table } from "./ui.jsx";
import { fmtDate } from "../util.jsx";

const API = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export default function Certificates() {
  const [contests, setContests] = useState([]);
  const [slug, setSlug] = useState("");
  const [certs, setCerts] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => { api("/staff/contests/").then((cs) => { setContests(cs); if (cs[0]) setSlug(cs[0].slug); }).catch((e) => setErr(e.message)); }, []);
  const load = () => { if (slug) api(`/staff/contests/${slug}/certificates/`).then(setCerts).catch((e) => setErr(e.message)); };
  useEffect(load, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  async function issue() {
    const top = window.prompt("Issue certificates for top N prize-eligible entries:", "3");
    if (top === null) return;
    setBusy(true); setErr(""); setMsg("");
    try {
      const r = await api(`/staff/contests/${slug}/certificates/`, { method: "POST", body: { top: parseInt(top, 10) || 3 } });
      setMsg(`Issued ${r.issued} certificate(s).`);
      load();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }

  return (
    <Page title="Certificates">
      <p className="muted">Generate ranked certificates with a QR code linking to public verification. Issue after results are released.</p>
      {err && <div className="notice err">{err}</div>}
      {msg && <div className="notice ok">{msg}</div>}
      <div className="row">
        <select value={slug} onChange={(e) => setSlug(e.target.value)} style={{ maxWidth: 260 }}>
          {contests.map((c) => <option key={c.slug} value={c.slug}>{c.title} ({c.slug})</option>)}
        </select>
        <button className="btn" onClick={issue} disabled={busy || !slug}>{busy ? "Generating…" : "Issue certificates"}</button>
      </div>
      {!certs && <div className="muted">Loading…</div>}
      {certs && (
        <Table head={["Rank", "Recipient", "Issued", "Verify", "Image"]}>
          {certs.map((c) => (
            <tr key={c.code}>
              <td><b>#{c.rank}</b></td>
              <td>{c.holder_name}</td>
              <td className="muted">{fmtDate(c.issued_at)}</td>
              <td className="mono" style={{ fontSize: ".8rem" }}>
                <a href={c.verify_url} target="_blank" rel="noreferrer">{c.verify_url}</a>
              </td>
              <td><a className="btn ghost" style={{ padding: "4px 10px", fontSize: ".78rem" }} href={`${API}${c.image_url}`} target="_blank" rel="noreferrer">PNG</a></td>
            </tr>
          ))}
          {certs.length === 0 && <tr><td colSpan={5} className="muted">No certificates issued for this contest yet.</td></tr>}
        </Table>
      )}
    </Page>
  );
}
