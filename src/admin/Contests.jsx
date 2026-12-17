import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { Page, Table } from "./ui.jsx";
import { fmtDate } from "../util.jsx";

export default function Contests() {
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const nav = useNavigate();
  const load = () => api("/staff/contests/").then(setList).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const body = {
      slug: f.get("slug"), title: f.get("title"), tagline: f.get("tagline"),
      starts_at: new Date(f.get("starts_at")).toISOString(),
      ends_at: new Date(f.get("ends_at")).toISOString(),
      registration_closes_at: new Date(f.get("closes_at")).toISOString(),
      status: "draft", entry_fee_kes: f.get("fee") || "0",
    };
    try { const c = await api("/staff/contests/", { method: "POST", body }); nav(`/admin/contests/${c.slug}`); }
    catch (e2) { setErr(e2.message); }
  }

  if (err) return <Page title="Contests"><div className="notice err">{err}</div></Page>;
  if (!list) return <Page title="Contests"><div className="muted">Loading…</div></Page>;

  return (
    <Page title="Contests">
      <form className="card row" onSubmit={create}>
        <input name="slug" placeholder="slug (e.g. march-cup)" required style={{ maxWidth: 180 }} />
        <input name="title" placeholder="Title" required style={{ maxWidth: 220 }} />
        <input name="tagline" placeholder="Tagline" style={{ maxWidth: 220 }} />
        <input name="fee" placeholder="Fee KES" type="number" min="0" style={{ maxWidth: 110 }} />
        <input name="starts_at" type="datetime-local" required title="Starts" />
        <input name="ends_at" type="datetime-local" required title="Ends" />
        <input name="closes_at" type="datetime-local" required title="Reg closes" />
        <button className="btn" type="submit">Create</button>
      </form>
      <Table head={["Title", "Slug", "Status", "Phase", "Starts", "Registrations", "Problems", ""]}>
        {list.map((c) => (
          <tr key={c.id}>
            <td><b>{c.title}</b><div className="muted" style={{ fontSize: ".85rem" }}>{c.tagline}</div></td>
            <td className="mono">{c.slug}</td>
            <td>{c.status}</td>
            <td><span className={`tag ${c.phase === "running" ? "run" : c.phase === "upcoming" ? "warn" : "end"}`}>{c.phase}</span></td>
            <td>{fmtDate(c.starts_at)}</td>
            <td className="num">{c.registrations}</td>
            <td className="num">{c.problems}</td>
            <td><Link className="btn alt" style={{ padding: "6px 14px", fontSize: ".85rem" }} to={`/admin/contests/${c.slug}`}>Edit</Link></td>
          </tr>
        ))}
      </Table>
    </Page>
  );
}
