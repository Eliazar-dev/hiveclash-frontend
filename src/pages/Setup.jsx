import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import { BRAND } from "../brand.js";
import { useAuth } from "../auth.jsx";
import { useProctor } from "../proctor.jsx";

export default function Setup() {
  const { slug } = useParams();
  const { user, ready } = useAuth();
  const p = useProctor();
  const nav = useNavigate();
  const [c, setC] = useState(null);
  const [consent, setConsent] = useState(false);
  const video = useRef(null);

  useEffect(() => { if (ready && user) api(`/contests/${slug}/`).then(setC).catch(() => {}); }, [ready, user, slug]);
  useEffect(() => { if (video.current && p.cameraStream) video.current.srcObject = p.cameraStream; }, [p.cameraStream, p.state]);

  // After a successful check: go to the room if the contest is running, else stop and tell them to come back.
  useEffect(() => {
    if (p.state === "active" && c) {
      if (c.phase === "running") nav(`/c/${slug}/room`, { replace: true });
    }
  }, [p.state, c, nav, slug]);

  if (ready && !user) return <Navigate to="/login" state={{ from: `/c/${slug}/setup` }} replace />;
  if (!c) return <div className="wrap muted">Loading…</div>;
  const reg = c.my_registration;
  if (!reg || !reg.can_compete) return <div className="wrap"><div className="notice err">You need a paid registration first.</div><Link to={`/c/${slug}`}>Back to the contest</Link></div>;

  const upcoming = c.phase === "upcoming";
  return (
    <div className="wrap" style={{ maxWidth: 760 }}>
      <h1>Setup check</h1>
      <p className="muted">{c.title}</p>
      <div className="card stack">
        <ol className="steps">
          <li className={p.state === "active" ? "done" : ""}><span className="n">1</span><div><b>Share your ENTIRE screen.</b><br /><span className="muted">When your browser asks, choose the "Entire screen" option. A window or a tab will be rejected. Use only your <b>main display</b> — extended or duplicated screens are not allowed.</span></div></li>
          <li className={p.state === "active" ? "done" : ""}><span className="n">2</span><div><b>Allow camera and microphone.</b><br /><span className="muted">Sit where your face is visible. Keep your desk clear.</span></div></li>
          <li><span className="n">3</span><div><b>Keep this tab open.</b><br /><span className="muted">If sharing stops, the contest room locks until you share again. Do not use a second device.</span></div></li>
        </ol>

        <div className="notice info" style={{ textAlign: "left" }}>
          <b>Recording consent.</b> During the contest we record your <b>entire screen</b>, <b>camera</b> and <b>microphone</b>.
          Recordings are used only to review the contest for fairness, are visible <b>only to {BRAND.org} staff and judges</b>,
          and are <b>automatically deleted after 30 days</b>. Questions? Contact us through the details on the home page.
          {c.proctor_rules?.auto_dq_on_stream_stop !== false && (
            <> If screen sharing stops you have <b>{c.proctor_rules?.stream_stop_grace_seconds ?? 30} seconds</b> to restore it
            before you can be <b>disqualified</b>.</>
          )}
          {c.proctor_rules?.noise_detection && c.proctor_rules.noise_detection !== "off" && (
            <> Audio levels are monitored; repeated loud noise can be <b>warned, flagged{c.proctor_rules.noise_detection === "warn_flag_and_dq" ? " and disqualify you" : ""}</b>.</>
          )}
        </div>
        <label className="check">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          I understand and consent to this recording.
        </label>

        {p.error && <div className="notice err">{p.error}</div>}
        {p.state === "idle" && <button className="btn big" disabled={!consent} onClick={() => p.start(slug)}>Start check</button>}
        {p.state === "starting" && <div className="notice info">Waiting for your permission…</div>}
        {p.state === "active" && (
          <>
            <div className="row"><video ref={video} autoPlay muted playsInline className="cam" /><div className="notice ok" style={{ flex: 1 }}>All good: screen, camera and microphone are working.</div></div>
            {upcoming ? (
              <>
                <div className="notice info">The contest has not started. You can close this test. You will repeat the check when the contest starts.</div>
                <button className="btn alt" onClick={() => { p.stop(); }}>Finish test</button>
              </>
            ) : <button className="btn green big" onClick={() => nav(`/c/${slug}/room`)}>Enter contest room</button>}
          </>
        )}
        <div className="muted" style={{ fontSize: ".9rem" }}>Use Chrome or Edge on a laptop or desktop. Phones cannot share the whole screen; use the lite track on a phone.</div>
      </div>
    </div>
  );
}
