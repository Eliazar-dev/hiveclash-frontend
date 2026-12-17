import { Link } from "react-router-dom";
import { BRAND } from "../brand.js";

export default function Privacy() {
  return (
    <div className="wrap" style={{ maxWidth: 680 }}>
      <div className="card stack">
        <h1>Privacy note</h1>
        <p className="muted">Last updated: December 2026</p>
        <h3>What we collect</h3>
        <ul>
          <li><b>Account data</b> — name and email you give at sign-up, and your Google profile picture if you sign in with Google.</li>
          <li><b>Contest activity</b> — registrations, payments, submissions, and (on proctored tracks) screen, camera and microphone recordings used only to review contest fairness.</li>
          <li><b>Analytics</b> — if you accept cookies, we store a random visitor ID cookie (<code>hc_vid</code>) and the pages you visit to understand traffic. We never store your IP address.</li>
        </ul>
        <h3>Cookies</h3>
        <ul>
          <li><code>hc_vid</code> — anonymous random ID for visit stats (365 days).</li>
          <li><code>hc_consent</code> — remembers your cookie choice (365 days).</li>
          <li>Login tokens are stored in your browser's local storage, not cookies.</li>
        </ul>
        <h3>Your choices</h3>
        <p>Decline analytics cookies anytime via the banner or your browser settings — the site works the same. Contest recordings are deleted after the review period. Contact {BRAND.org} for data requests.</p>
        <p><Link to="/">← Back to contests</Link></p>
      </div>
    </div>
  );
}
