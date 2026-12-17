import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api.js";

export default function PaymentDone() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const ref = sp.get("reference") || sp.get("trxref") || "";
  const simulated = sp.get("simulated") === "1";
  const [status, setStatus] = useState("checking");
  const [contest, setContest] = useState("");
  const [error, setError] = useState("");

  async function check() {
    try {
      const r = await api(`/payments/verify/?reference=${encodeURIComponent(ref)}`);
      setContest(r.contest || "");
      setStatus(r.payment_status === "pending" ? "pending" : "paid");
    } catch (e) { setError(e.message); setStatus("error"); }
  }
  useEffect(() => { if (ref) check(); else setStatus("error"); }, [ref]); // eslint-disable-line

  // auto-redirect to the contest a few seconds after confirmation
  useEffect(() => {
    if (status !== "paid" || !contest) return;
    const t = setTimeout(() => nav(`/c/${contest}`, { replace: true }), 3500);
    return () => clearTimeout(t);
  }, [status, contest, nav]);

  async function simulate() {
    try { await api("/payments/simulate/", { method: "POST", body: { reference: ref } }); await check(); }
    catch (e) { setError(e.message); }
  }

  return (
    <div className="wrap"><div className="card narrow stack" style={{ textAlign: "center" }}>
      {status === "checking" && <p>Checking your payment…</p>}
      {status === "paid" && (
        <>
          <div className="pay-success">
            <svg viewBox="0 0 52 52" width="90" height="90">
              <circle className="pay-circle" cx="26" cy="26" r="24" fill="none" />
              <path className="pay-check" fill="none" d="M14 27l8 8 16-17" />
            </svg>
          </div>
          <h2>Payment confirmed!</h2>
          <div className="notice ok">You're all set — a receipt is on its way to your email.</div>
          {contest
            ? <p className="muted">Taking you to the contest… <Link to={`/c/${contest}`}>Go now</Link></p>
            : <Link className="btn" to="/">Back to contests</Link>}
        </>
      )}
      {status === "pending" && <>
        <h2>Waiting for confirmation</h2>
        <p className="muted">Payments can take a minute to confirm. If you already paid, press check again.</p>
        <button className="btn" onClick={check}>Check again</button>
        {simulated && <><div className="notice info">Development mode: no real payment was made.</div><button className="btn alt" onClick={simulate}>Simulate successful payment</button></>}
      </>}
      {status === "error" && <><h2>We could not confirm this payment</h2><div className="notice err">{error || "Missing payment reference."}</div><Link to="/">Back to contests</Link></>}
    </div></div>
  );
}
