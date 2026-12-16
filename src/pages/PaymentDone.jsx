import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api.js";

export default function PaymentDone() {
  const [sp] = useSearchParams();
  const ref = sp.get("reference") || sp.get("trxref") || "";
  const simulated = sp.get("simulated") === "1";
  const [status, setStatus] = useState("checking");
  const [error, setError] = useState("");

  async function check() {
    try {
      const r = await api(`/payments/verify/?reference=${encodeURIComponent(ref)}`);
      setStatus(r.payment_status === "pending" ? "pending" : "paid");
    } catch (e) { setError(e.message); setStatus("error"); }
  }
  useEffect(() => { if (ref) check(); else setStatus("error"); }, [ref]); // eslint-disable-line

  async function simulate() {
    try { await api("/payments/simulate/", { method: "POST", body: { reference: ref } }); await check(); }
    catch (e) { setError(e.message); }
  }

  return (
    <div className="wrap"><div className="card narrow stack">
      {status === "checking" && <p>Checking your payment…</p>}
      {status === "paid" && <><h2>Payment received</h2><div className="notice ok">You are in. Good luck!</div><Link className="btn" to="/">Back to contests</Link></>}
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
