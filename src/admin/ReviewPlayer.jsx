import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";
import { Page } from "./ui.jsx";
import { fmtDate } from "../util.jsx";

const hm = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

const EVENT_COLORS = {
  tab_hidden: "#a855f7", paste: "#f59e0b", screen_stopped: "#ef4444", camera_stopped: "#ef4444",
  mic_stopped: "#ef4444", contest_paused: "#ef4444", contest_resumed: "#22c55e",
  session_started: "#06c3ff", setup_ok: "#22c55e", upload_backlog: "#f97316",
  wrong_surface: "#ef4444", window_blur: "#64748b", fullscreen_change: "#64748b",
};

function segsFor(chunks, kind) {
  return chunks.filter((c) => c.kind === kind).sort((a, b) => a.start_ms - b.start_ms);
}
function segIndexAt(segs, t) {
  let i = -1;
  for (let k = 0; k < segs.length; k++) { if (segs[k].start_ms <= t) i = k; else break; }
  return i;
}
function segEnd(seg) { return seg.start_ms + (seg.duration_ms || 60000); }

/** One <video> driven by the shared playhead: loads the right ~60 s segment,
 *  corrects drift, pauses inside gaps. */
function SegmentVideo({ segs, ctl, label }) {
  const ref = useRef(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    let raf = 0;
    const apply = () => {
      const { t, playing, speed } = ctl.current;
      const i = segIndexAt(segs, t);
      const active = i >= 0 && t <= segEnd(segs[i]) + 400;
      const seg = i >= 0 ? segs[i] : null;
      if (!seg) { if (!v.paused) v.pause(); return; }
      const key = `${seg.id}`;
      if (v.dataset.key !== key) {
        v.dataset.key = key;
        v.src = seg.url;
        v.onloadedmetadata = () => {
          const want = Math.min(Math.max((ctl.current.t - seg.start_ms) / 1000, 0), (seg.duration_ms || 60000) / 1000);
          try { v.currentTime = want; } catch {}
          if (ctl.current.playing && active) v.play().catch(() => {}); else v.pause();
        };
        return;
      }
      if (v.readyState >= 1) {
        const want = (t - seg.start_ms) / 1000;
        if (Math.abs(v.currentTime - want) > 0.6) { try { v.currentTime = Math.max(0, want); } catch {} }
        if (playing && active && v.paused) v.play().catch(() => {});
        if ((!playing || !active) && !v.paused) v.pause();
        if (v.playbackRate !== speed) v.playbackRate = speed;
      }
    };
    const loop = () => { apply(); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [segs, ctl]);
  return (
    <div>
      <div className="muted" style={{ fontSize: ".8rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".08em", marginBottom: 6 }}>{label}</div>
      <video ref={ref} controls={false} playsInline style={{ width: "100%", maxHeight: 380, background: "#000", borderRadius: 12 }} />
    </div>
  );
}

function Players({ chunks, seekRef }) {
  const screen = useMemo(() => segsFor(chunks, "screen"), [chunks]);
  const cam = useMemo(() => segsFor(chunks, "camera"), [chunks]);
  const ctl = useRef({ t: 0, playing: false, speed: 1 });
  const [ui, setUi] = useState({ t: 0, playing: false, speed: 1 });
  const total = useMemo(() => Math.max(
    ...screen.map(segEnd), ...cam.map(segEnd), 60000), [screen, cam]);

  // playhead ticker: advances while playing; videos chase it via their rAF loop
  useEffect(() => {
    if (!ui.playing) return;
    let last = performance.now();
    const iv = setInterval(() => {
      const now = performance.now();
      const dt = (now - last) * ctl.current.speed;
      last = now;
      ctl.current.t = Math.min(ctl.current.t + dt, total);
      setUi((u) => ({ ...u, t: ctl.current.t }));
      if (ctl.current.t >= total) { ctl.current.playing = false; setUi((u) => ({ ...u, playing: false })); }
    }, 250);
    return () => clearInterval(iv);
  }, [ui.playing, total]);

  function seek(ms) {
    ctl.current.t = Math.min(Math.max(ms, 0), total);
    setUi((u) => ({ ...u, t: ctl.current.t }));
  }
  useEffect(() => { if (seekRef) seekRef.current = seek; });
  function toggle() {
    ctl.current.playing = !ctl.current.playing;
    setUi((u) => ({ ...u, playing: ctl.current.playing }));
  }
  function setSpeed(s) {
    ctl.current.speed = s;
    setUi((u) => ({ ...u, speed: s }));
  }

  if (!screen.length && !cam.length) return <div className="muted">No recordings for this entry.</div>;
  return (
    <div className="stack">
      <div className="grid" style={{ gridTemplateColumns: screen.length && cam.length ? "1fr 1fr" : "1fr", gap: 14 }}>
        {screen.length > 0 && <SegmentVideo segs={screen} ctl={ctl} label="Screen" />}
        {cam.length > 0 && <SegmentVideo segs={cam} ctl={ctl} label="Camera + microphone" />}
      </div>
      <div className="row" style={{ gap: 10 }}>
        <button className="btn" style={{ padding: "6px 16px" }} onClick={toggle}>{ui.playing ? "Pause" : "Play"}</button>
        <select value={ui.speed} onChange={(e) => setSpeed(Number(e.target.value))} style={{ width: "auto" }} aria-label="Speed">
          {[0.5, 1, 1.5, 2, 4].map((s) => <option key={s} value={s}>{s}×</option>)}
        </select>
        <input type="range" min={0} max={total} step={500} value={ui.t} onChange={(e) => seek(Number(e.target.value))} style={{ flex: 1 }} aria-label="Seek" />
        <span className="mono muted">{hm(ui.t)} / {hm(total)}</span>
      </div>
    </div>
  );
}

function Timeline({ events, submissions, total, onSeek }) {
  const markers = [
    ...events.map((e) => ({ ms: e.offset_ms, kind: e.kind, label: e.kind.replace(/_/g, " "), color: EVENT_COLORS[e.kind] || "#94a3b8", sub: e.at })),
    ...submissions.map((s) => ({ ms: s.offset_ms, kind: "submission", label: `submit: ${s.problem}`, color: "#3b82f6", sub: `${s.verdict} · ${s.score} pts` })),
  ].sort((a, b) => a.ms - b.ms);
  return (
    <div>
      <div className="muted" style={{ fontSize: ".8rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".08em", marginBottom: 6 }}>Timeline — click a marker to jump</div>
      <div style={{ position: "relative", height: 26, background: "var(--card-strong, #f1f5f9)", borderRadius: 8, border: "1px solid var(--line, #e2e8f0)", cursor: "crosshair" }}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onSeek(((e.clientX - r.left) / r.width) * total);
        }}>
        {markers.map((m, i) => (
          <div key={i} title={`${m.label} — ${m.sub || ""}`}
            style={{ position: "absolute", left: `${Math.min(100, (m.ms / total) * 100)}%`, top: 0, bottom: 0, width: 3, background: m.color, opacity: 0.9 }} />
        ))}
      </div>
      <div className="row" style={{ flexWrap: "wrap", gap: 10, marginTop: 8 }}>
        {markers.slice(0, 60).map((m, i) => (
          <button key={i} className="btn ghost" style={{ padding: "2px 8px", fontSize: ".72rem", borderColor: m.color, color: m.color }}
            onClick={() => onSeek(m.ms)}>{hm(m.ms)} {m.label}</button>
        ))}
        {markers.length > 60 && <span className="muted" style={{ fontSize: ".78rem" }}>+{markers.length - 60} more</span>}
      </div>
    </div>
  );
}

export default function ReviewPlayer() {
  const { uid } = useParams();
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [notes, setNotes] = useState("");
  const [dqReason, setDqReason] = useState("");
  const [msg, setMsg] = useState("");
  const seekRef = useRef(null);

  useEffect(() => {
    api(`/staff/registrations/${uid}/review/`).then((r) => { setD(r); setNotes(r.verification_notes || ""); }).catch((e) => setErr(e.message));
  }, [uid]);

  async function act(body) {
    setMsg("");
    try {
      const r = await api(`/staff/registrations/${uid}/`, { method: "PATCH", body });
      setD((s) => ({ ...s, ...r }));
      setMsg("Saved.");
    } catch (e) { setMsg(e.message); }
  }

  if (err) return <Page title="Review"><div className="notice err">{err}</div><Link to="/admin/review">Back</Link></Page>;
  if (!d) return <Page title="Review"><div className="muted">Loading…</div></Page>;

  const total = Math.max(
    ...d.chunks.map((c) => c.start_ms + (c.duration_ms || 60000)),
    ...d.events.map((e) => e.offset_ms),
    ...d.submissions.map((s) => s.offset_ms), 60000);

  return (
    <Page title={`Review — ${d.full_name || d.user}`}>
      <p className="muted" style={{ marginTop: -8 }}>
        <Link to="/admin/review">← All entries</Link> · {d.contest.title} · {d.track === "full" ? "Full track" : "Lite track"}
        {d.team && ` · Team ${d.team}`} · payment: {d.payment_status}
      </p>

      <div className="card stack">
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
          <div>
            <b style={{ fontSize: "1.05rem" }}>{d.full_name || d.user}</b> <span className="muted">{d.user}</span>
            <div className="muted" style={{ fontSize: ".85rem" }}>
              Paused {Math.floor(d.paused_seconds / 60)}m {d.paused_seconds % 60}s · {d.flag_count} flag{d.flag_count === 1 ? "" : "s"}
              {d.flag_count > 0 && ` (${Object.entries(d.flag_kinds).map(([k, n]) => `${k.replace(/_/g, " ")}×${n}`).join(", ")})`}
              {!!d.noise_warning_count && ` · ${d.noise_warning_count} noise warning${d.noise_warning_count === 1 ? "" : "s"}`}
              {d.noise_flagged && " · NOISE FLAGGED"}
              {d.stream_stopped_at && ` · stream stopped ${new Date(d.stream_stopped_at).toLocaleTimeString()}`}
            </div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn green" style={{ padding: "6px 14px" }} disabled={d.verification_status === "passed"} onClick={() => act({ verification_status: "passed" })}>Mark passed</button>
            <button className="btn" style={{ padding: "6px 14px", background: "var(--red, #dc2626)", color: "#fff" }} disabled={d.verification_status === "failed"} onClick={() => act({ verification_status: "failed" })}>Mark failed</button>
          </div>
        </div>
        <div className="row" style={{ gap: 8, alignItems: "flex-start" }}>
          <textarea placeholder="Review notes (visible to staff)" value={notes} onChange={(e) => setNotes(e.target.value)} style={{ flex: 1, minHeight: 60 }} />
          <button className="btn alt" style={{ padding: "6px 14px" }} onClick={() => act({ verification_notes: notes })}>Save notes</button>
        </div>
        <div className="row" style={{ gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <input placeholder="Disqualification reason" value={dqReason} onChange={(e) => setDqReason(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
          <button className="btn" style={{ padding: "6px 14px", background: "var(--red, #dc2626)", color: "#fff" }}
            onClick={() => { if (dqReason.trim() && window.confirm(`Disqualify ${d.user}?`)) act({ disqualified: true, disqualified_reason: dqReason.trim() }); }}>
            Disqualify
          </button>
          {d.disqualified && <button className="btn ghost" style={{ padding: "6px 14px" }} onClick={() => act({ disqualified: false, disqualified_reason: "" })}>Reinstate</button>}
        </div>
        {msg && <div className="notice info">{msg}</div>}
        {d.disqualified && <div className="notice err">Disqualified: {d.disqualified_reason}</div>}
        {d.appeal_note && <div className="notice warn"><b>Student appeal:</b> {d.appeal_note}</div>}
      </div>

      <div className="card stack">
        <h3 style={{ margin: 0 }}>Recording</h3>
        <Players chunks={d.chunks} seekRef={seekRef} />
        <Timeline events={d.events} submissions={d.submissions} total={total} onSeek={(ms) => seekRef.current?.(ms)} />
        <p className="muted" style={{ fontSize: ".8rem", margin: 0 }}>Gaps in the timeline are periods with no recording (paused or disconnected). Times are relative to the first recorded segment.</p>
      </div>

      <div className="card stack">
        <h3 style={{ margin: 0 }}>Submissions ({d.submissions.length})</h3>
        {d.submissions.length === 0 && <span className="muted">None.</span>}
        {d.submissions.map((s) => (
          <button key={s.id} className="row" style={{ justifyContent: "space-between", width: "100%", textAlign: "left", padding: "8px 10px", borderRadius: 10, border: "1px solid var(--line, #e2e8f0)", background: "transparent", cursor: "pointer" }}
            onClick={() => seekRef.current?.(s.offset_ms)}>
            <span><b>{s.problem}</b> <span className="muted" style={{ fontSize: ".8rem" }}>{fmtDate(s.created_at)}</span></span>
            <span className="row" style={{ gap: 10 }}>
              <span className={`verdict ${s.verdict}`}>{s.verdict || s.status}</span>
              <span className="mono muted">{s.passed}/{s.total} · {s.score} pts</span>
            </span>
          </button>
        ))}
      </div>

      <div className="card stack">
        <h3 style={{ margin: 0 }}>Proctor events ({d.events.length})</h3>
        <div style={{ maxHeight: 300, overflowY: "auto" }}>
          {d.events.map((e, i) => (
            <div key={i} className="row" style={{ justifyContent: "space-between", padding: "4px 0", borderBottom: "1px solid var(--line, #f1f5f9)", fontSize: ".85rem" }}>
              <button className="btn ghost" style={{ padding: "0 8px", fontSize: ".78rem" }} onClick={() => seekRef.current?.(e.offset_ms)}>{hm(e.offset_ms)}</button>
              <b style={{ color: EVENT_COLORS[e.kind] || "inherit" }}>{e.kind.replace(/_/g, " ")}</b>
              <span className="muted">{e.detail && Object.keys(e.detail).length ? JSON.stringify(e.detail).slice(0, 120) : ""}</span>
            </div>
          ))}
        </div>
      </div>
    </Page>
  );
}
