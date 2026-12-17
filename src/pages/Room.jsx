import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../auth.jsx";
import { useProctor } from "../proctor.jsx";
import { hms, useClock } from "../util.jsx";
import Markdown from "../Markdown.jsx";
import { BRAND } from "../brand.js";

const MonacoEditor = lazy(() => import("../MonacoEditor.jsx"));

const MONACO_LANG = { 71: "python", 63: "javascript", 54: "cpp", 50: "c", 62: "java" };

const STARTERS = {
  71: "# Read input with input(), print the answer with print()\n",
  63: "// Read input from stdin, print the answer with console.log()\nconst lines = require('fs').readFileSync(0, 'utf8').split('\\n');\n",
  54: "#include <bits/stdc++.h>\nusing namespace std;\nint main() {\n    return 0;\n}\n",
  50: "#include <stdio.h>\nint main(void) {\n    return 0;\n}\n",
  62: "import java.util.*;\npublic class Main {\n    public static void main(String[] args) {\n    }\n}\n",
};

export default function Room() {
  const { slug } = useParams();
  const { user, ready } = useAuth();
  const proctor = useProctor();
  const [c, setC] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [sel, setSel] = useState(null);
  const [lang, setLang] = useState(0);
  const [code, setCode] = useState({});
  const [out, setOut] = useState(null);
  const [subs, setSubs] = useState([]);
  const [busy, setBusy] = useState(false);
  const [board, setBoard] = useState(null);
  const clock = useClock(data?.server_time || c?.server_time);
  // Monaco is heavy: only load it on real desktops. Phones keep the plain textarea.
  const [wideScreen] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 768px) and (pointer: fine)").matches);

  const loadProblems = useCallback(() => api(`/contests/${slug}/problems/`).then(setData), [slug]);
  const loadSubs = useCallback(() => api(`/contests/${slug}/submissions/`).then(setSubs).catch(() => {}), [slug]);

  useEffect(() => {
    if (!ready || !user) return;
    (async () => {
      try {
        const detail = await api(`/contests/${slug}/`);
        setC(detail); setLang(detail.languages[0]?.id || 0);
        await loadProblems(); await loadSubs();
      } catch (e) { setError(e.code === "proctor_setup_required" ? "setup" : e.message); }
    })();
  }, [ready, user, slug, loadProblems, loadSubs]);

  useEffect(() => { if (data && sel === null && data.problems[0]) setSel(data.problems[0].id); }, [data, sel]);
  useEffect(() => { if (c?.title) document.title = `${c.title} · ${BRAND.name}`; }, [c?.title]);

  // leaderboard popup every 60s while the contest runs
  useEffect(() => {
    if (c?.phase !== "running") return;
    let alive = true;
    const tick = () => api(`/contests/${slug}/leaderboard/`).then((d) => { if (alive && d.phase === "running") setBoard(d); }).catch(() => {});
    tick();
    const t = setInterval(tick, 60000);
    return () => { alive = false; clearInterval(t); };
  }, [slug, c?.phase]);

  // auto-dismiss the popup after 15s
  useEffect(() => {
    if (!board) return;
    const t = setTimeout(() => setBoard(null), 15000);
    return () => clearTimeout(t);
  }, [board]);

  // poll while any submission is still being judged
  useEffect(() => {
    if (!subs.some((s) => s.status === "pending" || s.status === "running")) return;
    const t = setInterval(() => { loadSubs(); loadProblems(); }, 2000);
    return () => clearInterval(t);
  }, [subs, loadSubs, loadProblems]);

  if (ready && !user) return <Navigate to="/login" state={{ from: `/c/${slug}/room` }} replace />;
  if (error === "setup") return <Navigate to={`/c/${slug}/setup`} replace />;
  if (error) return <div className="wrap"><div className="notice err">{error}</div><Link to={`/c/${slug}`}>Back</Link></div>;
  if (!c || !data) return <div className="wrap muted">Loading…</div>;

  const reg = c.my_registration;
  const needProctor = c.require_proctoring && reg?.track === "full" && c.phase === "running";
  if (needProctor && proctor.state === "idle") return <Navigate to={`/c/${slug}/setup`} replace />;

  const problem = data.problems.find((p) => p.id === sel);
  const key = `${sel}:${lang}`;
  const source = code[key] ?? STARTERS[lang] ?? "";
  const remaining = new Date(c.ends_at).getTime() - clock;
  const running = c.phase === "running" && remaining > 0;

  const proctorLocked = needProctor && proctor.state !== "active";

  async function run(kind) {
    if (proctorLocked) { setOut({ type: "error", message: "Contest paused — restore screen sharing before submitting." }); return; }
    setBusy(true); setOut(null);
    try {
      const r = await api(`/contests/${slug}/problems/${sel}/${kind}/`, { method: "POST", body: { language_id: lang, source_code: source } });
      if (kind === "run") setOut({ type: "run", ...r });
      else { setOut({ type: "submitted" }); await Promise.all([loadSubs(), loadProblems()]); }
    } catch (e) { setOut({ type: "error", message: e.message }); }
    setBusy(false);
  }

  async function unlock(h) {
    if (!window.confirm(`Unlock this hint for ${h.cost_points} points?`)) return;
    try { await api(`/contests/${slug}/problems/${sel}/hints/${h.id}/unlock/`, { method: "POST" }); await loadProblems(); } catch (e) { setOut({ type: "error", message: e.message }); }
  }

  const mine = subs.filter((s) => s.problem === sel).slice(0, 8);

  return (
    <div className="wrap">
      {proctor.state === "broken" && (() => {
        const grace = c?.proctor_rules?.stream_stop_grace_seconds ?? 30;
        const leftMs = proctor.brokenAt ? grace * 1000 - (Date.now() - proctor.brokenAt) : grace * 1000;
        const left = Math.max(0, Math.ceil(leftMs / 1000));
        return (
        <div className="lock"><div className="card stack">
          <h2>Contest paused</h2>
          <p>{proctor.broken}</p>
          {proctor.brokenAt > 0 && c?.proctor_rules?.auto_dq_on_stream_stop !== false && (
            <p className={left <= 10 ? "notice err" : "notice warn"} style={{ margin: 0 }}>
              {left > 0
                ? <>Restore sharing within <b>{left}s</b> or you may be disqualified.</>
                : <>Grace period ended — restore sharing now or you may be disqualified.</>}
            </p>
          )}
          <p className="muted">The time keeps running. This pause is recorded.</p>
          <button className="btn big" onClick={() => { proctor.stop(); window.location.assign(`/c/${slug}/setup`); }}>Fix it now</button>
        </div></div>
        );
      })()}
      {proctor.noiseAlert && <div className="notice warn" style={{ position: "fixed", top: 12, left: "50%", transform: "translateX(-50%)", zIndex: 60 }}>{proctor.noiseAlert}</div>}

      {board && (
        <div className="lock" style={{ zIndex: 55 }} onClick={() => setBoard(null)}>
          <div className="card stack" style={{ maxWidth: 460, width: "100%" }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ margin: 0 }}>Leaderboard</h2>
            <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>{board.frozen ? "Leaderboard is frozen." : "Live standings — updated every minute."} <Link to={`/c/${slug}/leaderboard`} target="_blank">Full board ↗</Link></p>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".9rem" }}>
              <tbody>
                {board.rows.slice(0, 10).map((r) => (
                  <tr key={r.rank} style={r.name === (user?.full_name || "") ? { background: "rgba(168,85,247,.12)", fontWeight: 700 } : {}}>
                    <td style={{ padding: "5px 8px", width: 34 }} className="num">{r.rank}</td>
                    <td style={{ padding: "5px 8px" }}>{r.name}{r.is_team ? <span className="muted"> (team)</span> : null}</td>
                    <td style={{ padding: "5px 8px", textAlign: "right" }} className="num">{r.total}</td>
                  </tr>
                ))}
                {!board.rows.length && <tr><td className="muted" style={{ padding: 8 }}>No scores yet — be the first!</td></tr>}
              </tbody>
            </table>
            <button className="btn" onClick={() => setBoard(null)}>Continue</button>
          </div>
        </div>
      )}

      <div className="row" style={{ justifyContent: "space-between", marginBottom: 14 }}>
        <div><h2 style={{ margin: 0 }}>{c.title}</h2><span className="muted">{reg?.team ? `Team ${reg.team.name}` : user.full_name}</span></div>
        <div className="row">
          <div className={`timer ${running && remaining < 600000 ? "low" : ""}`}>{c.phase === "ended" || remaining <= 0 ? "Ended" : hms(remaining)}</div>
          <Link className="btn alt" to={`/c/${slug}/leaderboard`} target="_blank">Leaderboard</Link>
        </div>
      </div>
      {data.phase === "ended" && <div className="notice info">This contest has ended. You can read the problems{c.results_released ? " and editorials" : ""} but submissions are closed.</div>}

      <div className="room">
        <aside className="plist">
          {data.problems.map((p) => (
            <button key={p.id} className={p.id === sel ? "on" : ""} onClick={() => { setSel(p.id); setOut(null); }}>
              <span>{p.order}. {p.title}</span><span className="score">{p.my_best_score}/{p.points}</span>
            </button>
          ))}
        </aside>
        <div className="plist-mob">
          <select aria-label="Problem" value={sel ?? ""} onChange={(e) => { setSel(Number(e.target.value)); setOut(null); }}>
            {data.problems.map((p) => <option key={p.id} value={p.id}>{p.order}. {p.title} — {p.my_best_score}/{p.points}</option>)}
          </select>
        </div>

        {problem && (
          <section className="stack">
            <div className="card stack">
              <h2>{problem.title} <span className="tag">{problem.points} pts</span></h2>
              <Markdown text={problem.statement} className="statement" />
              {problem.samples.map((s, i) => (
                <div key={i}><div className="sample"><b>Sample input {i + 1}</b>{s.input}</div><div className="sample"><b>Sample output {i + 1}</b>{s.expected}</div></div>
              ))}
              {problem.hints.length > 0 && (
                <div className="stack">
                  <h3>Hints</h3>
                  {problem.hints.map((h) => h.unlocked
                    ? <div key={h.id} className="notice info"><Markdown text={h.text} /></div>
                    : <button key={h.id} className="btn alt" onClick={() => unlock(h)} disabled={!running}>Unlock hint (−{h.cost_points} points)</button>)}
                </div>
              )}
              {problem.editorial && <div className="notice ok"><b>Editorial</b><Markdown text={problem.editorial} className="statement" /></div>}
            </div>

            {running && (
              <div className="card stack">
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <select style={{ width: "auto" }} value={lang} onChange={(e) => setLang(Number(e.target.value))} aria-label="Language">
                    {c.languages.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                  <div className="row">
                    <button className="btn alt" disabled={busy || proctorLocked} onClick={() => run("run")}>Run samples</button>
                    <button className="btn" disabled={busy || proctorLocked} onClick={() => run("submit")}>Submit</button>
                  </div>
                </div>
                {wideScreen ? (
                  <Suspense fallback={<div className="muted" style={{ minHeight: 320, padding: 16 }}>Loading editor…</div>}>
                    <div onPaste={(e) => proctor.event("paste", { length: (e.clipboardData?.getData("text") || "").length })}>
                      <MonacoEditor key={key} value={source} language={MONACO_LANG[lang] || "plaintext"} onChange={(v) => setCode({ ...code, [key]: v })} />
                    </div>
                  </Suspense>
                ) : (
                  <textarea className="code" spellCheck={false} value={source} onChange={(e) => setCode({ ...code, [key]: e.target.value })}
                    onKeyDown={(e) => { if (e.key === "Tab") { e.preventDefault(); const t = e.target; const s = t.selectionStart; const v = source.slice(0, s) + "    " + source.slice(t.selectionEnd); setCode({ ...code, [key]: v }); requestAnimationFrame(() => { t.selectionStart = t.selectionEnd = s + 4; }); } }}
                    onPaste={(e) => proctor.event("paste", { length: (e.clipboardData?.getData("text") || "").length })} />
                )}
                {out?.type === "error" && <div className="notice err">{out.message}</div>}
                {out?.type === "submitted" && <div className="notice info">Submitted. Judging…</div>}
                {out?.type === "run" && (
                  <div className="stack">
                    <div><span className={`verdict ${out.verdict}`}>{out.verdict.replace("_", " ")}</span> · {out.passed}/{out.total} samples passed</div>
                    {out.results.map((r, i) => (
                      <div key={i} className="sample"><b>Sample {i + 1}: {r.ok ? "passed" : r.error || "wrong answer"}</b>{r.detail || (r.ok ? "" : `Expected:\n${r.expected ?? ""}\nGot:\n${r.got ?? ""}`)}</div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="card stack">
              <h3>Your submissions for this problem</h3>
              {mine.length === 0 && <span className="muted">None yet.</span>}
              {mine.map((s) => (
                <div key={s.id} className="row" style={{ justifyContent: "space-between" }}>
                  <span className="muted">{new Date(s.created_at).toLocaleTimeString("en-KE")}</span>
                  <span className={`verdict ${s.verdict}`}>{s.status === "done" || s.status === "error" ? s.verdict.replace("_", " ") : s.status}</span>
                  <span className="mono">{s.passed}/{s.total} · {s.score} pts</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
