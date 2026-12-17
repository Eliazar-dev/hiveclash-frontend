import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Page, Table } from "./ui.jsx";
import { fmtDate } from "../util.jsx";

const FLAG_KINDS = ["wrong_surface", "screen_stopped", "camera_stopped", "mic_stopped", "tab_hidden", "paste", "multiple_faces", "no_face"];

function ChunkPlayer({ slug, uid }) {
  const [chunks, setChunks] = useState(null);
  const [src, setSrc] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { api(`/staff/registrations/${uid}/chunks/`).then(setChunks).catch((e) => setErr(e.message)); }, [uid]);
  if (err) return <div className="notice err">{err}</div>;
  if (!chunks) return <div className="muted">Loading recordings…</div>;
  if (!chunks.length) return <div className="muted">No recordings for this entry.</div>;
  async function play(id) {
    setErr("");
    try {
      const r = await api(`/staff/contests/${slug}/chunks/${id}/`);
      setSrc(r.url);
    } catch (e) { setErr(e.message); }
  }
  return (
    <div className="stack">
      <div className="row">
        {chunks.map((c) => (
          <button key={c.id} className="btn alt" style={{ padding: "6px 14px", fontSize: ".85rem" }} onClick={() => play(c.id)}>
            {c.kind} #{c.seq} <span className="muted">({(c.size_bytes / 1e6).toFixed(1)} MB)</span>
          </button>
        ))}
      </div>
      {src && <video src={src} controls autoPlay style={{ width: "100%", maxHeight: 420, background: "#000", borderRadius: 12 }} />}
    </div>
  );
}

export default function Review() {
  const [contests, setContests] = useState([]);
  const [slug, setSlug] = useState("");
  const [flags, setFlags] = useState(null);
  const [open, setOpen] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => { api("/staff/contests/").then((cs) => { setContests(cs); if (cs[0]) setSlug(cs[0].slug); }).catch((e) => setErr(e.message)); }, []);
  useEffect(() => { if (slug) api(`/staff/contests/${slug}/flags/`).then(setFlags).catch((e) => setErr(e.message)); }, [slug]);

  return (
    <Page title="Proctoring review">
      <div className="row">
        <select value={slug} onChange={(e) => { setSlug(e.target.value); setOpen(null); }} style={{ maxWidth: 240 }}>
          {contests.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}
        </select>
        <span className="muted">Sorted by suspicious events — review top entries first.</span>
      </div>
      {err && <div className="notice err">{err}</div>}
      {!flags && !err && <div className="muted">Loading…</div>}
      {flags && (
        <Table head={["User", "Track", "Payment", "Flags", "Chunks", "Verification", ""]}>
          {flags.map((f) => {
            const flagCount = FLAG_KINDS.reduce((n, k) => n + (f.events[k] || 0), 0);
            return (
              <tr key={f.registration}>
                <td><b>{f.user}</b></td>
                <td>{f.track}</td>
                <td><span className={`tag ${f.payment_status === "paid" ? "run" : "warn"}`}>{f.payment_status}</span></td>
                <td>{flagCount > 0 ? <b style={{ color: "var(--red)" }}>{flagCount}</b> : <span className="muted">0</span>}</td>
                <td className="num">{f.chunks}</td>
                <td><span className={`tag ${f.verification_status === "passed" ? "run" : f.verification_status === "failed" ? "end" : "warn"}`}>{f.verification_status.replace("_", " ")}</span>{f.disqualified && <span className="tag end" style={{ marginLeft: 6 }}>DQ</span>}</td>
                <td><button className="btn alt" style={{ padding: "4px 12px", fontSize: ".8rem" }} onClick={() => setOpen(open === f.registration ? null : f.registration)}>{open === f.registration ? "Close" : "Review"}</button></td>
              </tr>
            );
          })}
        </Table>
      )}
      {open && <div className="card"><h3>Recordings</h3><ChunkPlayer slug={slug} uid={open} /><p className="muted" style={{ fontSize: ".85rem" }}>URLs are signed and expire in 5 minutes.</p></div>}
    </Page>
  );
}
