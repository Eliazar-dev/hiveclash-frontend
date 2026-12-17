import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../auth.jsx";
import { Countdown, fmtDate, money, phaseTag, useClock } from "../util.jsx";
import Markdown from "../Markdown.jsx";
import { BRAND } from "../brand.js";

export default function ContestPage() {
  const { slug } = useParams();
  const { user, ready } = useAuth();
  const nav = useNavigate();
  const [c, setC] = useState(null);
  const [certs, setCerts] = useState([]);
  const [error, setError] = useState("");
  const load = useCallback(() => api(`/contests/${slug}/`).then(setC).catch((e) => setError(e.message)), [slug]);
  useEffect(() => { if (ready) load(); }, [ready, load, user]);
  const clock = useClock(c?.server_time);
  useEffect(() => {
    if (c?.title) document.title = `${c.title} · ${BRAND.name}`;
    if (user && c?.phase === "ended") {
      api(`/contests/${slug}/me/`).then((d) => setCerts(d.certificates || [])).catch(() => {});
    }
  }, [c?.phase, c?.title, slug, user]);

  const [f, setF] = useState({ track: "full", team_mode: "solo", team_name: "", invite_code: "", accept_rules: false, proctor_consent: false });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [payUrl, setPayUrl] = useState("");
  const [appeal, setAppeal] = useState("");
  const [appealSent, setAppealSent] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  if (error) return <div className="wrap"><div className="notice err">{error}</div><Link to="/">Back</Link></div>;
  if (!c) return <div className="wrap muted">Loading…</div>;

  const reg = c.my_registration;
  const startsIn = new Date(c.starts_at).getTime() - clock;

  // What are we counting down to? Registration opening beats contest start
  // when registration isn't open yet; otherwise the contest start itself.
  const opensAt = c.registration_opens_at ? new Date(c.registration_opens_at).getTime() : null;
  const regOpensIn = opensAt && opensAt > clock ? opensAt - clock : 0;
  const countdownTarget = !c.registration_open && regOpensIn > 0 ? { ms: regOpensIn, label: "Registration opens in" }
    : c.phase === "upcoming" ? { ms: Math.max(0, startsIn), label: "Contest starts in" }
    : null;

  async function register(e) {
    e.preventDefault(); setMsg(""); setBusy(true);
    try {
      const r = await api(`/contests/${slug}/register/`, { method: "POST", body: f });
      if (r.payment?.authorization_url) setPayUrl(r.payment.authorization_url);
      else if (r.payment_error) setMsg(r.payment_error);
      await load();
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  }

  async function pay() {
    setMsg(""); setBusy(true);
    try { const r = await api(`/contests/${slug}/pay/`, { method: "POST" }); window.location.href = r.authorization_url; return; }
    catch (err) { setMsg(err.message); }
    setBusy(false);
  }

  const enterRoom = () => nav(c.require_proctoring && reg.track === "full" ? `/c/${slug}/setup` : `/c/${slug}/room`);

  async function submitAppeal(e) {
    e.preventDefault(); setMsg(""); setBusy(true);
    try { await api(`/contests/${slug}/appeal/`, { method: "POST", body: { note: appeal } }); setAppealSent(true); }
    catch (err) { setMsg(err.message); }
    setBusy(false);
  }

  return (
    <div className="wrap">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>{phaseTag(c.phase)}</div>
        <Link to={`/c/${slug}/leaderboard`} className="btn alt">Leaderboard</Link>
      </div>
      <h1 style={{ marginTop: 10 }}>{c.title}</h1>
      <p className="muted" style={{ fontSize: "1.1rem" }}>{c.tagline}</p>

      {countdownTarget && <Countdown ms={countdownTarget.ms} label={countdownTarget.label} />}

      {c.finalist && (
        <div className="card stack" style={{ borderColor: "var(--yellow)", marginBottom: 16 }}>
          <h2 style={{ margin: 0 }}>🏆 You're a finalist — #{c.finalist.rank} on the leaderboard</h2>
          <p className="muted" style={{ margin: 0 }}>
            {c.finalist.name} finished in the top 5{c.finalist.name !== (user?.full_name || "") ? ` — team/entity "${c.finalist.name}"` : ""}.
            Prize verification happens on a <b>Google Meet</b> call with a short <b>Kahoot!</b> quiz.
          </p>
          <ol className="steps" style={{ margin: 0 }}>
            <li><span className="n">1</span><div><b>Join the Google Meet.</b><br /><span className="muted">{c.finalist.meet_url ? "The link is below — join at the announced time." : "The Meet link will appear here once the organizer posts it."}</span></div></li>
            <li><span className="n">2</span><div><b>Take the Kahoot quiz.</b><br /><span className="muted">Answer honestly on the call — it confirms it's really you and decides 1st, 2nd and 3rd.</span></div></li>
            <li><span className="n">3</span><div><b>Wait for confirmation.</b><br /><span className="muted">Staff mark verified entries here: <b>{(c.finalist.verification_status || "pending").replace("_", " ")}</b></span></div></li>
          </ol>
          {c.finalist.meet_url && <a className="btn big" style={{ alignSelf: "flex-start" }} href={c.finalist.meet_url} target="_blank" rel="noreferrer">Join Google Meet →</a>}
        </div>
      )}

      <div className="cols">
        <div className="stack">
          <div className="card stack">
            <h2>About</h2>
            {c.description ? <Markdown text={c.description} className="statement" /> : <div className="statement">Details coming soon.</div>}
            <h3>When</h3>
            <div>Starts {fmtDate(c.starts_at)}<br />Ends {fmtDate(c.ends_at)}<br /><span className="muted">Registration closes {fmtDate(c.registration_closes_at)}</span></div>
            <h3>Languages</h3>
            <div className="row">{c.languages.map((l) => <span key={l.id} className="tag">{l.name}</span>)}</div>
          </div>
          <div className="card stack">
            <h2>Rules</h2>
            {c.rules ? <Markdown text={c.rules} className="rules" /> : <div className="rules">Rules will be posted before the contest.</div>}
            {c.require_proctoring && (
              <div className="notice info">
                <b>Proctoring.</b> On the full (laptop) track you must share your <b>entire screen</b>, camera and microphone during the contest. Recordings are used only to review the contest and are deleted after the review period. <b>Share only your main display</b> — extended or duplicated screens are not allowed; display changes are logged and reviewed.
                {c.allow_lite_track && <> The lite (phone) track needs no recording but is <b>not eligible for prizes</b>.</>}
              </div>
            )}
            <div className="notice info">Prize winners are verified in a short live video call before prizes are paid.</div>
          </div>
          {certs.length > 0 && (
            <div className="card stack">
              <h2>Your certificates</h2>
              {certs.map((cert) => (
                <div key={cert.code} className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
                  <div><b>#{cert.rank} · {cert.holder_name}</b><div className="muted" style={{ fontSize: ".82rem" }}>{fmtDate(cert.issued_at)}</div></div>
                  <span className="row" style={{ gap: 8 }}>
                    <a className="btn ghost" style={{ padding: "6px 12px", fontSize: ".82rem" }} href={`${(import.meta.env.VITE_API_URL || "").replace(/\/$/, "")}${cert.image_url}`} target="_blank" rel="noreferrer">View</a>
                    <a className="btn alt" style={{ padding: "6px 12px", fontSize: ".82rem" }} href={cert.verify_url} target="_blank" rel="noreferrer">Verify</a>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="stack">
          <div className="card stack">
            <div className="prizes">
              <div className="prize p1">Winner<small>{c.prizes.first || "TBA"}</small></div>
              <div className="prize p2">1st runner-up<small>{c.prizes.second || "TBA"}</small></div>
              <div className="prize p3">2nd runner-up<small>{c.prizes.third || "TBA"}</small></div>
            </div>
            <div className="muted">{c.participants} registered</div>
          </div>

          <div className="card">
            {msg && <div className="notice err">{msg}</div>}
            {!ready ? null : !user ? (
              <div className="stack">
                <h3>Join this contest</h3>
                <Link className="btn big" to="/signup" state={{ from: `/c/${slug}` }}>Sign up to register</Link>
                <div className="muted">Have an account? <Link to="/login" state={{ from: `/c/${slug}` }}>Log in</Link></div>
              </div>
            ) : reg ? (
              <div className="stack">
                <h3>You are registered</h3>
                {reg.disqualified && (
                  <div className="notice err">
                    <b>This entry was disqualified.</b>
                    {reg.disqualified_reason && <><br />{reg.disqualified_reason}</>}
                  </div>
                )}
                {reg.disqualified && (appealSent || reg.appeal_note) ? (
                  <div className="notice ok">Appeal sent — our staff will review it.</div>
                ) : reg.disqualified ? (
                  <form className="stack" onSubmit={submitAppeal}>
                    <label htmlFor="appeal">Think this is a mistake? Tell us what happened.</label>
                    <textarea id="appeal" rows={3} maxLength={2000} value={appeal} onChange={(e) => setAppeal(e.target.value)} placeholder="e.g. My internet dropped for 2 minutes and I re-shared immediately…" />
                    <button className="btn" disabled={busy || !appeal.trim()}>Send appeal</button>
                  </form>
                ) : null}
                <div className="row"><span className="tag">{reg.track === "full" ? "Full track" : "Lite track"}</span><span className={`tag ${reg.payment_status === "pending" ? "warn" : "run"}`}>Payment: {reg.payment_status}</span></div>
                {reg.team && <div className="notice info">Team <b>{reg.team.name}</b><br />Invite code: <b className="mono">{reg.team.invite_code}</b><br /><span className="muted">Members: {reg.team.members.join(", ")}</span></div>}
                {!reg.prize_eligible && <div className="notice info">Lite track entries are not eligible for prizes.</div>}
                {reg.payment_status === "pending" && (
                  payUrl
                    ? <button className="btn big" onClick={() => { window.location.href = payUrl; }}>Proceed to payment →</button>
                    : <button className="btn" onClick={pay} disabled={busy}>Pay now</button>
                )}
                {reg.payment_status === "pending" && <div className="muted" style={{ fontSize: ".85rem" }}>Your spot is held — complete payment to unlock the contest room.</div>}
                {reg.can_compete && c.phase !== "upcoming" && <button className="btn green big" onClick={enterRoom}>{c.phase === "running" ? "Enter contest room" : "View problems"}</button>}
                {reg.can_compete && c.phase === "upcoming" && reg.track === "full" && c.require_proctoring && <Link className="btn alt" to={`/c/${slug}/setup`}>Test my setup</Link>}
              </div>
            ) : c.registration_open ? (
              <form className="stack" onSubmit={register}>
                <h3>Register</h3>
                <label htmlFor="track">Track</label>
                <select id="track" value={f.track} onChange={(e) => set("track", e.target.value)}>
                  <option value="full">Full: laptop or desktop, proctored, prize eligible</option>
                  {c.allow_lite_track && <option value="lite">Lite: phone, no prizes</option>}
                </select>
                {c.allow_teams && (<>
                  <label htmlFor="tm">Solo or team?</label>
                  <select id="tm" value={f.team_mode} onChange={(e) => set("team_mode", e.target.value)}>
                    <option value="solo">Solo</option>
                    <option value="create">Create a team</option>
                    <option value="join">Join a team with an invite code</option>
                  </select>
                  {f.team_mode === "create" && <><label htmlFor="tn">Team name</label><input id="tn" type="text" value={f.team_name} onChange={(e) => set("team_name", e.target.value)} /><div className="muted">Up to {c.max_team_size} members. Each member pays their own entry.</div></>}
                  {f.team_mode === "join" && <><label htmlFor="ic">Invite code</label><input id="ic" type="text" value={f.invite_code} onChange={(e) => set("invite_code", e.target.value)} /></>}
                </>)}
                <label className="check"><input type="checkbox" checked={f.accept_rules} onChange={(e) => set("accept_rules", e.target.checked)} /> I have read and accept the rules.</label>
                {f.track === "full" && c.require_proctoring && (
                  <label className="check"><input type="checkbox" checked={f.proctor_consent} onChange={(e) => set("proctor_consent", e.target.checked)} /> I consent to my screen, camera and microphone being recorded during the contest for fairness review.</label>
                )}
                <button className="btn big" disabled={busy || !f.accept_rules || (f.track === "full" && c.require_proctoring && !f.proctor_consent)}>
                  {busy ? "Please wait…" : "Register"}
                </button>
                {Number(c.entry_fee_kes) > 0 && <div className="muted" style={{ fontSize: ".85rem" }}>Register for free, then pay {money(c.entry_fee_kes)} for entry.</div>}
              </form>
            ) : (
              <div className="notice info">
                {c.registration_opens_at && new Date(c.registration_opens_at).getTime() > clock
                  ? <>Registration opens {fmtDate(c.registration_opens_at)} — see the countdown above.</>
                  : "Registration is closed."}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
