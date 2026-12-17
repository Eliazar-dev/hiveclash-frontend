import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../api.js";
import { BRAND } from "../brand.js";
import { fmtDate } from "../util.jsx";

export default function Verify() {
  const { code } = useParams();
  const [cert, setCert] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api(`/certificates/${code}/`).then(setCert).catch((e) => setErr(e.message));
  }, [code]);

  return (
    <div className="wrap" style={{ maxWidth: 560 }}>
      <div className="card narrow stack" style={{ textAlign: "center" }}>
        <img src={BRAND.logo} alt={BRAND.logoAlt} style={{ height: 40, margin: "0 auto" }} />
        <h2>Certificate verification</h2>
        {err && <div className="notice err">{err}</div>}
        {!cert && !err && <div className="muted">Verifying…</div>}
        {cert?.valid && (
          <>
            <div style={{ fontSize: "3rem" }}>✓</div>
            <p style={{ fontSize: "1.1rem" }}>
              <b>{cert.holder_name}</b> placed <b>#{cert.rank}</b> in <b>{cert.contest_title}</b>
            </p>
            <p className="muted">Issued {fmtDate(cert.issued_at)}</p>
            <p><a className="btn" href={`${(import.meta.env.VITE_API_URL || "").replace(/\/$/, "")}${cert.image_url}`} target="_blank" rel="noreferrer">View certificate</a></p>
          </>
        )}
        <p className="muted"><Link to="/">← Back to contests</Link></p>
      </div>
    </div>
  );
}
