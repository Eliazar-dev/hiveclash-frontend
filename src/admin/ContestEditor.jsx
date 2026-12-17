import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import { Page, Field } from "./ui.jsx";
import { fmtDate } from "../util.jsx";

// datetime-local wants LOCAL wall-clock time; toISOString() would show UTC (3h off in Nairobi)
const toLocal = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

function TestsEditor({ tests, setTests }) {
  const set = (i, k, v) => setTests(tests.map((t, j) => (j === i ? { ...t, [k]: v } : t)));
  return (
    <div className="stack">
      <b>Test cases</b>
      {tests.map((t, i) => (
        <div key={i} className="row" style={{ alignItems: "flex-start" }}>
          <label className="check" style={{ margin: 0, minWidth: 90 }}><input type="checkbox" checked={!!t.is_sample} onChange={(e) => set(i, "is_sample", e.target.checked)} /> Sample</label>
          <textarea placeholder="Input" value={t.input_data || ""} onChange={(e) => set(i, "input_data", e.target.value)} style={{ minHeight: 54, flex: 1 }} />
          <textarea placeholder="Expected output" value={t.expected_output || ""} onChange={(e) => set(i, "expected_output", e.target.value)} style={{ minHeight: 54, flex: 1 }} />
          <button className="btn ghost" style={{ padding: "6px 12px" }} onClick={() => setTests(tests.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
      <button className="btn alt" style={{ alignSelf: "flex-start", padding: "6px 14px", fontSize: ".85rem" }} onClick={() => setTests([...tests, { input_data: "", expected_output: "", is_sample: false }])}>+ Test case</button>
    </div>
  );
}

function HintsEditor({ hints, setHints }) {
  const set = (i, k, v) => setHints(hints.map((h, j) => (j === i ? { ...h, [k]: v } : h)));
  return (
    <div className="stack">
      <b>Hints</b>
      {hints.map((h, i) => (
        <div key={i} className="row" style={{ alignItems: "center" }}>
          <input placeholder="Hint text" value={h.text || ""} onChange={(e) => set(i, "text", e.target.value)} style={{ flex: 1 }} />
          <input type="number" min="0" value={h.cost_points ?? 10} onChange={(e) => set(i, "cost_points", Number(e.target.value))} style={{ maxWidth: 90 }} title="Cost (points)" />
          <button className="btn ghost" style={{ padding: "6px 12px" }} onClick={() => setHints(hints.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
      <button className="btn alt" style={{ alignSelf: "flex-start", padding: "6px 14px", fontSize: ".85rem" }} onClick={() => setHints([...hints, { text: "", cost_points: 10 }])}>+ Hint</button>
    </div>
  );
}

function ProblemEditor({ contest, problem, onSaved, onDeleted }) {
  const [p, setP] = useState(problem);
  const [tests, setTests] = useState(problem.tests || []);
  const [hints, setHints] = useState(problem.hints || []);
  const [msg, setMsg] = useState("");
  const set = (k) => (e) => setP({ ...p, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  async function save() {
    setMsg("");
    const body = { ...p, points: Number(p.points), cpu_time_limit: Number(p.cpu_time_limit), memory_limit_kb: Number(p.memory_limit_kb), tests, hints };
    try {
      const r = problem.id
        ? await api(`/staff/problems/${problem.id}/`, { method: "PATCH", body })
        : await api(`/staff/contests/${contest.slug}/problems/`, { method: "POST", body });
      setMsg("Saved."); onSaved(r);
    } catch (e) { setMsg(e.message); }
  }
  async function del() {
    if (!problem.id || !window.confirm("Delete this problem and all its tests?")) return;
    try { await api(`/staff/problems/${problem.id}/`, { method: "DELETE" }); onDeleted(problem.id); } catch (e) { setMsg(e.message); }
  }

  return (
    <div className="card stack">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h3 style={{ margin: 0 }}>{problem.id ? `Problem ${problem.order}: ${problem.title}` : "New problem"}</h3>
        <div className="row">
          {problem.id && <button className="btn ghost" style={{ padding: "6px 14px" }} onClick={del}>Delete</button>}
          <button className="btn" style={{ padding: "8px 18px" }} onClick={save}>Save problem</button>
        </div>
      </div>
      {msg && <div className={`notice ${msg === "Saved." ? "ok" : "err"}`}>{msg}</div>}
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))" }}>
        <Field label="Order"><input type="number" min="1" value={p.order ?? 1} onChange={set("order")} /></Field>
        <Field label="Title"><input value={p.title || ""} onChange={set("title")} /></Field>
        <Field label="Points"><input type="number" min="1" value={p.points ?? 100} onChange={set("points")} /></Field>
        <Field label="CPU limit (s)"><input type="number" step="0.5" min="0.1" value={p.cpu_time_limit ?? 2} onChange={set("cpu_time_limit")} /></Field>
        <Field label="Memory (KB)"><input type="number" min="32000" value={p.memory_limit_kb ?? 256000} onChange={set("memory_limit_kb")} /></Field>
      </div>
      <Field label="Statement (markdown)"><textarea rows={6} value={p.statement || ""} onChange={set("statement")} /></Field>
      <Field label="Editorial (shown after results)"><textarea rows={3} value={p.editorial || ""} onChange={set("editorial")} /></Field>
      <label className="check"><input type="checkbox" checked={!!p.variant_enabled} onChange={set("variant_enabled")} /> Variant per participant (phase 4)</label>
      <TestsEditor tests={tests} setTests={setTests} />
      <HintsEditor hints={hints} setHints={setHints} />
    </div>
  );
}

export default function ContestEditor() {
  const { slug } = useParams();
  const [c, setC] = useState(null);
  const [form, setForm] = useState(null);
  const [problems, setProblems] = useState([]);
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState("");

  const load = () => api(`/staff/contests/${slug}/`).then((d) => { setC(d); setForm(d); setProblems(d.problems || []); }).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, [slug]);
  const nav = useNavigate();

  if (msg && !c) return <Page title="Contest"><div className="notice err">{msg}</div></Page>;
  if (!c || !form) return <Page title="Contest"><div className="muted">Loading…</div></Page>;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const setDT = (k) => (e) => setForm({ ...form, [k]: e.target.value ? new Date(e.target.value).toISOString() : null });

  async function deleteContest() {
    if (!window.confirm(`Permanently delete "${c.title}" and ALL its data — registrations, submissions, payments and recordings? This cannot be undone.`)) return;
    try { await api(`/staff/contests/${slug}/`, { method: "DELETE" }); nav("/admin/contests"); }
    catch (e) { setMsg(e.message); }
  }

  async function saveContest() {
    setMsg("");
    const { problems: _p, ...body } = form;
    try { const r = await api(`/staff/contests/${slug}/`, { method: "PATCH", body }); setForm(r); setMsg("Contest saved."); }
    catch (e) { setMsg(e.message); }
  }

  return (
    <Page title={`Edit: ${c.title}`}>
      <div className="card stack">
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))" }}>
          <Field label="Title"><input value={form.title} onChange={set("title")} /></Field>
          <Field label="Slug"><input value={form.slug} onChange={set("slug")} /></Field>
          <Field label="Tagline"><input value={form.tagline || ""} onChange={set("tagline")} /></Field>
          <Field label="Status">
            <select value={form.status} onChange={set("status")}><option value="draft">Draft</option><option value="published">Published</option></select>
          </Field>
          <Field label="Starts"><input type="datetime-local" value={toLocal(form.starts_at)} onChange={setDT("starts_at")} /></Field>
          <Field label="Ends"><input type="datetime-local" value={toLocal(form.ends_at)} onChange={setDT("ends_at")} /></Field>
          <Field label="Registration closes"><input type="datetime-local" value={toLocal(form.registration_closes_at)} onChange={setDT("registration_closes_at")} /></Field>
          <Field label="Registration opens (optional)"><input type="datetime-local" value={toLocal(form.registration_opens_at)} onChange={setDT("registration_opens_at")} /></Field>
          <Field label="Entry fee (KES)"><input type="number" min="0" step="0.01" value={form.entry_fee_kes} onChange={set("entry_fee_kes")} /></Field>
          <Field label="Freeze (min)"><input type="number" min="0" value={form.freeze_minutes} onChange={set("freeze_minutes")} /></Field>
          <Field label="Max participants"><input type="number" min="1" value={form.max_participants} onChange={set("max_participants")} /></Field>
          <Field label="Max team size"><input type="number" min="1" value={form.max_team_size} onChange={set("max_team_size")} /></Field>
          <Field label="Prize 1"><input value={form.prize_1 || ""} onChange={set("prize_1")} /></Field>
          <Field label="Prize 2"><input value={form.prize_2 || ""} onChange={set("prize_2")} /></Field>
          <Field label="Prize 3"><input value={form.prize_3 || ""} onChange={set("prize_3")} /></Field>
          <Field label="Verification Google Meet link"><input placeholder="https://meet.google.com/xxx-xxxx-xxx" value={form.verification_meet_url || ""} onChange={set("verification_meet_url")} /></Field>
          <Field label="Wrong-attempt penalty"><input type="number" min="0" value={form.wrong_attempt_penalty} onChange={set("wrong_attempt_penalty")} /></Field>
          <Field label="Stream-stop grace (sec)"><input type="number" min="5" value={form.stream_stop_grace_seconds ?? 30} onChange={set("stream_stop_grace_seconds")} /></Field>
          <Field label="Noise warnings before action"><input type="number" min="1" value={form.noise_warnings_before_action ?? 3} onChange={set("noise_warnings_before_action")} /></Field>
          <Field label="Noise detection">
            <select value={form.noise_detection || "warn_and_flag"} onChange={set("noise_detection")}>
              <option value="off">Off</option>
              <option value="warn_and_flag">Warn and flag</option>
              <option value="warn_flag_and_dq">Warn, flag and disqualify</option>
            </select>
          </Field>
          <Field label="Noise sensitivity">
            <select value={form.noise_sensitivity || "medium"} onChange={set("noise_sensitivity")}>
              <option value="low">Low (+20 dB)</option>
              <option value="medium">Medium (+15 dB)</option>
              <option value="high">High (+10 dB)</option>
            </select>
          </Field>
        </div>
        <div className="row">
          <label className="check"><input type="checkbox" checked={!!form.allow_teams} onChange={set("allow_teams")} /> Teams allowed</label>
          <label className="check"><input type="checkbox" checked={!!form.allow_lite_track} onChange={set("allow_lite_track")} /> Lite (phone) track</label>
          <label className="check"><input type="checkbox" checked={!!form.require_proctoring} onChange={set("require_proctoring")} /> Require proctoring</label>
          <label className="check"><input type="checkbox" checked={form.auto_dq_on_stream_stop !== false} onChange={set("auto_dq_on_stream_stop")} /> Auto-DQ when sharing stops past grace</label>
          <label className="check"><input type="checkbox" checked={!!form.results_released} onChange={set("results_released")} /> Results released (unfreeze)</label>
        </div>
        <Field label="Description"><textarea rows={4} value={form.description || ""} onChange={set("description")} /></Field>
        <Field label="Rules"><textarea rows={5} value={form.rules || ""} onChange={set("rules")} /></Field>
        <div className="row">
          <button className="btn" onClick={saveContest}>Save contest</button>
          {msg && <span className={msg.includes("saved") ? "notice ok" : "notice err"} style={{ margin: 0 }}>{msg}</span>}
          <span className="muted">{fmtDate(form.starts_at)} → {fmtDate(form.ends_at)} · {problems.length} problems · {form.registrations} registrations</span>
        </div>
      </div>

      <div className="stack">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2>Problems</h2>
          <button className="btn alt" onClick={() => setEditing({ order: problems.length + 1, points: 100, cpu_time_limit: 2, memory_limit_kb: 256000, tests: [], hints: [] })}>+ Add problem</button>
        </div>
        {problems.map((p) => (
          <div key={p.id} className="card row" style={{ justifyContent: "space-between" }}>
            <span><b>{p.order}. {p.title}</b> <span className="muted">{p.points} pts · {p.tests.length} tests · {p.hints.length} hints</span></span>
            <button className="btn alt" style={{ padding: "6px 14px" }} onClick={() => setEditing(p)}>Edit</button>
          </div>
        ))}
        {editing && (
          <ProblemEditor
            contest={c}
            problem={editing}
            onSaved={(saved) => { setProblems((ps) => ps.some((x) => x.id === saved.id) ? ps.map((x) => (x.id === saved.id ? saved : x)) : [...ps, saved].sort((a, b) => a.order - b.order)); setEditing(null); load(); }}
            onDeleted={(id) => { setProblems((ps) => ps.filter((x) => x.id !== id)); setEditing(null); load(); }}
          />
        )}
      </div>
      <div className="card stack" style={{ borderColor: "var(--red)" }}>
        <h3 style={{ margin: 0, color: "var(--red)" }}>Danger zone</h3>
        <p className="muted" style={{ margin: 0 }}>Deleting removes the contest and everything in it — registrations, submissions, payments and recordings. This cannot be undone.</p>
        <div><button className="btn" style={{ background: "var(--red)", color: "#fff" }} onClick={deleteContest}>Delete this contest</button></div>
      </div>
      <p className="muted"><Link to={`/c/${slug}/leaderboard?tv=1`} target="_blank">Open leaderboard (TV)</Link> · <Link to={`/c/${slug}/leaderboard`} target="_blank">Public leaderboard</Link></p>
    </Page>
  );
}
