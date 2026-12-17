import { useEffect, useState } from "react";
import { api } from "./api.js";

const CONSENT_KEY = "hc_consent";
const VID_KEY = "hc_vid";

export function getCookie(name) {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export function setCookie(name, value, days = 365) {
  const d = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${d}; path=/; SameSite=Lax`;
}

export function consent() {
  return getCookie(CONSENT_KEY) || localStorage.getItem(CONSENT_KEY) || null;
}

export function visitorId() {
  let vid = getCookie(VID_KEY);
  if (!vid) {
    vid = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^a-zA-Z0-9-]/g, "");
    setCookie(VID_KEY, vid, 365);
  }
  return vid;
}

/** Fire-and-forget page-view beacon. Only runs after cookie consent. */
export function track(path) {
  if (consent() !== "accepted") return;
  api("/track/", { method: "POST", body: { path, vid: visitorId() } }).catch(() => {});
}

export function CookieBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => { setShow(consent() === null); }, []);
  if (!show) return null;

  function choose(value) {
    setCookie(CONSENT_KEY, value, 365);
    try { localStorage.setItem(CONSENT_KEY, value); } catch {}
    setShow(false);
    if (value === "accepted") track(window.location.pathname + window.location.search);
  }

  return (
    <div className="cookie-banner">
      <div className="cookie-text">
        We use cookies to understand how the site is used and to keep you signed in. See our <a href="/privacy">privacy note</a>.
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn ghost" style={{ padding: "8px 14px", fontSize: ".85rem" }} onClick={() => choose("declined")}>Essential only</button>
        <button className="btn" style={{ padding: "8px 14px", fontSize: ".85rem" }} onClick={() => choose("accepted")}>Accept</button>
      </div>
    </div>
  );
}
