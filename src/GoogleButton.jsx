import { useEffect, useRef, useState } from "react";
import { useAuth } from "./auth.jsx";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
let scriptPromise = null;

function loadGsi() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.defer = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error("Google sign-in failed to load"));
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

export default function GoogleButton({ onDone, compact }) {
  const { googleLogin } = useAuth();
  const ref = useRef(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!CLIENT_ID) return;
    let cancelled = false;
    loadGsi()
      .then(() => {
        if (cancelled || !ref.current) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: async (resp) => {
            try { await googleLogin(resp.credential); onDone?.(); }
            catch (e) { setError(e.message || "Google sign-in failed."); }
          },
        });
        window.google.accounts.id.renderButton(ref.current, {
          theme: "outline", size: compact ? "medium" : "large", width: "100%",
          shape: "pill", text: "continue_with", locale: "en",
        });
      })
      .catch((e) => setError(e.message));
    return () => { cancelled = true; };
  }, [googleLogin, onDone, compact]);

  if (!CLIENT_ID) return null;
  return (
    <div className="google-btn">
      <div ref={ref} />
      {error && <div className="notice err" style={{ marginTop: 8 }}>{error}</div>}
    </div>
  );
}
