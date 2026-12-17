import { useEffect, useState } from "react";

export const fmtDate = (iso) =>
  new Date(iso).toLocaleString("en-KE", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" }) + " EAT";

export const money = (v) => {
  const n = Number(v);
  return n <= 0 ? "Free" : `KES ${n.toLocaleString("en-KE", { maximumFractionDigits: 0 })}`;
};

/** Seconds from a server timestamp, corrected for the user's clock being wrong. */
export function useClock(serverTimeIso) {
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (serverTimeIso) setOffset(new Date(serverTimeIso).getTime() - Date.now()); }, [serverTimeIso]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return now + offset;
}

export function hms(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(s / 3600)).padStart(2, "0");
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const sec = String(s % 60).padStart(2, "0");
  return `${h}:${m}:${sec}`;
}

export function Countdown({ ms, label }) {
  const cells = [
    ["Days", Math.floor(ms / 864e5)],
    ["Hours", Math.floor((ms / 36e5) % 24)],
    ["Minutes", Math.floor((ms / 6e4) % 60)],
    ["Seconds", Math.floor((ms / 1e3) % 60)],
  ];
  return (
    <div className="card" style={{ textAlign: "center", padding: "18px" }}>
      <div className="muted" style={{ fontSize: ".85rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".08em" }}>{label}</div>
      <div className="countdown-grid">
        {cells.map(([l, v]) => (
          <div key={l} className="countdown-cell">
            <div className="countdown-num mono">{String(v).padStart(2, "0")}</div>
            <div className="countdown-lbl">{l}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function phaseTag(phase) {
  if (phase === "running") return <span className="tag run">Live now</span>;
  if (phase === "ended") return <span className="tag end">Ended</span>;
  return <span className="tag">Upcoming</span>;
}
