import { createContext, useContext, useRef, useState, useCallback, useEffect } from "react";
import { api } from "./api.js";

const Ctx = createContext(null);
export const useProctor = () => useContext(Ctx);

const CHUNK_MS = 10000;

function pickMime() {
  const options = ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp8", "video/webm"];
  return options.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || "";
}

/**
 * Holds the screen, camera and microphone streams for the whole contest session.
 * start(slug) asks for the permissions, checks the ENTIRE screen is shared, tells the server,
 * then records small chunks and uploads them. If any stream stops, `broken` becomes a message.
 */
export function ProctorProvider({ children }) {
  const [state, setState] = useState("idle"); // idle | starting | active | broken
  const [broken, setBroken] = useState("");
  const [error, setError] = useState("");
  const [cameraStream, setCameraStream] = useState(null);
  const refs = useRef({ screen: null, camera: null, recorders: [], seq: { screen: 0, camera: 0 }, slug: "" });

  const event = useCallback((kind, detail = {}) => {
    const slug = refs.current.slug;
    if (!slug) return;
    api(`/contests/${slug}/proctor/events/`, { method: "POST", body: { kind, detail, client_time: new Date().toISOString() } }).catch(() => {});
  }, []);

  // When R2 is configured the chunk goes straight to storage via a presigned PUT,
  // then we register the object key. Without R2 we POST multipart through Django.
  const upload = useCallback(async (kind, blob) => {
    const slug = refs.current.slug;
    const seq = refs.current.seq[kind]++;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        let presign = null;
        try {
          presign = await api(`/contests/${slug}/proctor/chunks/presign/`, { method: "POST", body: { kind, seq, content_type: blob.type || "video/webm" } });
        } catch (e) {
          if (e.code !== "presign_unavailable") throw e;
        }
        if (presign?.upload_url) {
          const put = await fetch(presign.upload_url, { method: "PUT", headers: { "Content-Type": presign.content_type || "video/webm" }, body: blob });
          if (!put.ok) throw new Error(`R2 upload failed (${put.status})`);
          await api(`/contests/${slug}/proctor/chunks/`, { method: "POST", body: { kind, seq, key: presign.key } });
        } else {
          const form = new FormData();
          form.append("kind", kind);
          form.append("seq", String(seq));
          form.append("file", blob, `${kind}-${seq}.webm`);
          await api(`/contests/${slug}/proctor/chunks/`, { method: "POST", form });
        }
        return;
      } catch { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); }
    }
  }, []);

  const record = useCallback((kind, stream, bitsPerSecond) => {
    const mime = pickMime();
    const rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: bitsPerSecond });
    rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) upload(kind, e.data); };
    rec.start(CHUNK_MS);
    refs.current.recorders.push(rec);
  }, [upload]);

  const stop = useCallback(() => {
    refs.current.recorders.forEach((r) => { try { r.state !== "inactive" && r.stop(); } catch {} });
    [refs.current.screen, refs.current.camera].forEach((s) => s && s.getTracks().forEach((t) => t.stop()));
    refs.current = { screen: null, camera: null, recorders: [], seq: { screen: 0, camera: 0 }, slug: "" };
    setCameraStream(null);
    setState("idle");
  }, []);

  const start = useCallback(async (slug) => {
    setError(""); setBroken(""); setState("starting");
    refs.current.slug = slug;
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("This browser cannot share the screen. Use Chrome or Edge on a laptop or desktop.");
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "monitor", frameRate: { ideal: 5, max: 5 } }, audio: false });
      const surface = screen.getVideoTracks()[0].getSettings().displaySurface;
      let camera;
      try {
        camera = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240, frameRate: 15 }, audio: true });
      } catch (e) {
        screen.getTracks().forEach((t) => t.stop());
        throw new Error("Allow the camera and microphone to continue.");
      }
      refs.current.screen = screen; refs.current.camera = camera;
      await api(`/contests/${slug}/proctor/events/`, {
        method: "POST",
        body: { kind: "setup_ok", detail: { display_surface: surface || "unknown", camera: camera.getVideoTracks().length > 0, microphone: camera.getAudioTracks().length > 0 }, client_time: new Date().toISOString() },
      }).catch((e) => {
        screen.getTracks().forEach((t) => t.stop()); camera.getTracks().forEach((t) => t.stop());
        throw new Error(surface === "monitor" ? e.message : "Share your ENTIRE screen (choose the \"Entire screen\" option), not a window or tab.");
      });
      screen.getVideoTracks()[0].addEventListener("ended", () => { event("screen_stopped"); setBroken("Screen sharing stopped. Share your entire screen again to continue."); setState("broken"); });
      camera.getVideoTracks()[0].addEventListener("ended", () => { event("camera_stopped"); setBroken("Camera stopped. Allow the camera again to continue."); setState("broken"); });
      camera.getAudioTracks()[0]?.addEventListener("ended", () => { event("mic_stopped"); setBroken("Microphone stopped. Allow the microphone again to continue."); setState("broken"); });
      record("screen", screen, 250000);
      record("camera", camera, 120000);
      setCameraStream(camera);
      setState("active");
    } catch (e) {
      refs.current.slug = "";
      setError(e.message || "Could not start the check.");
      setState("idle");
    }
  }, [event, record]);

  // log tab switches and window focus changes while active
  useEffect(() => {
    if (state !== "active") return;
    const vis = () => event(document.hidden ? "tab_hidden" : "tab_visible");
    const blur = () => event("window_blur");
    const focus = () => event("window_focus");
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("blur", blur);
    window.addEventListener("focus", focus);
    return () => { document.removeEventListener("visibilitychange", vis); window.removeEventListener("blur", blur); window.removeEventListener("focus", focus); };
  }, [state, event]);

  return <Ctx.Provider value={{ state, broken, error, start, stop, event, cameraStream }}>{children}</Ctx.Provider>;
}
