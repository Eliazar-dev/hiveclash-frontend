import { createContext, useContext, useRef, useState, useCallback, useEffect } from "react";
import { api } from "./api.js";

const Ctx = createContext(null);
export const useProctor = () => useContext(Ctx);

const SEGMENT_MS = 60000;      // restart the recorder each minute -> every file is playable
const HEARTBEAT_MS = 15000;    // server locks submissions after 60s of silence
const QUEUE_CAP = 60;          // ~1h of backlog per stream; beyond that we drop oldest + log

function pickMime() {
  const options = ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp8", "video/webm"];
  return options.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || "";
}

function newSessionId() {
  return (crypto.randomUUID ? crypto.randomUUID() : `s${Date.now()}-${Math.random().toString(36).slice(2)}`);
}

/**
 * Holds the screen, camera and microphone streams for the whole contest session.
 * start(slug) asks for permissions, verifies the ENTIRE screen is shared, tells the
 * server, then records ~60 s playable segments per stream and uploads them through
 * a retrying in-memory queue (presigned straight to R2 when configured). Any stream
 * ending flips `broken`, stops the heartbeat (server then refuses submissions) and
 * shows the "Contest paused" overlay until the student re-shares via /setup.
 */
export function ProctorProvider({ children }) {
  const [state, setState] = useState("idle"); // idle | starting | active | broken
  const [broken, setBroken] = useState("");
  const [error, setError] = useState("");
  const [cameraStream, setCameraStream] = useState(null);
  const refs = useRef({
    screen: null, camera: null, slug: "", session: "",
    seq: { screen: 0, camera: 0 },
    queue: [], uploading: false, active: false,
    recorders: [], timers: [], heartbeat: null,
    wasBroken: false,
  });

  const event = useCallback((kind, detail = {}) => {
    const slug = refs.current.slug;
    if (!slug) return;
    api(`/contests/${slug}/proctor/events/`, { method: "POST", body: { kind, detail, client_time: new Date().toISOString() } }).catch(() => {});
  }, []);

  // ---------- upload queue ----------
  const uploadOne = useCallback(async (item) => {
    const slug = refs.current.slug;
    const { kind, seq, session, blob, duration_ms } = item;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        let presign = null;
        try {
          presign = await api(`/contests/${slug}/proctor/chunks/presign/`, { method: "POST", body: { kind, seq, session, content_type: blob.type || "video/webm" } });
        } catch (e) {
          if (e.code !== "presign_unavailable") throw e;
        }
        if (presign?.upload_url) {
          const put = await fetch(presign.upload_url, { method: "PUT", headers: { "Content-Type": presign.content_type || "video/webm" }, body: blob });
          if (!put.ok) throw new Error(`R2 upload failed (${put.status})`);
          await api(`/contests/${slug}/proctor/chunks/`, { method: "POST", body: { kind, seq, session, duration_ms, key: presign.key } });
        } else {
          const form = new FormData();
          form.append("kind", kind);
          form.append("seq", String(seq));
          form.append("session", session);
          form.append("duration_ms", String(duration_ms || 0));
          form.append("file", blob, `${kind}-${session}-${seq}.webm`);
          await api(`/contests/${slug}/proctor/chunks/`, { method: "POST", form });
        }
        return true;
      } catch {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      }
    }
    return false;
  }, []);

  const pump = useCallback(async () => {
    const r = refs.current;
    if (r.uploading) return;
    r.uploading = true;
    try {
      while (r.queue.length) {
        const item = r.queue[0];
        const ok = await uploadOne(item);
        if (!ok) break; // keep it queued; retried on next enqueue / reconnect
        r.queue.shift();
      }
    } finally {
      r.uploading = false;
    }
  }, [uploadOne]);

  const enqueue = useCallback((item) => {
    const r = refs.current;
    if (r.queue.length >= QUEUE_CAP) {
      r.queue.shift(); // never grow without bound; the loss is logged, not silent
      event("upload_backlog", { dropped: true, queue: r.queue.length });
    }
    r.queue.push(item);
    pump();
  }, [event, pump]);

  // flush the backlog when the browser comes back online
  useEffect(() => {
    const on = () => pump();
    window.addEventListener("online", on);
    return () => window.removeEventListener("online", on);
  }, [pump]);

  // ---------- recording ----------
  // One MediaRecorder per ~60 s segment, restarted until cleanup. Because each
  // segment is stopped cleanly it is a standalone playable .webm — no concat needed.
  const startSegment = useCallback((kind, stream, bits) => {
    const r = refs.current;
    if (!r.active) return;
    const mime = pickMime();
    let rec;
    try {
      rec = new MediaRecorder(stream, {
        ...(mime ? { mimeType: mime } : {}),
        videoBitsPerSecond: bits,
        ...(stream.getAudioTracks().length ? { audioBitsPerSecond: 24000 } : {}),
      });
    } catch {
      return;
    }
    const startedAt = Date.now();
    rec.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        enqueue({ kind, seq: r.seq[kind]++, session: r.session, blob: e.data, duration_ms: Date.now() - startedAt });
      }
    };
    rec.onstop = () => { startSegment(kind, stream, bits); }; // chain the next segment
    rec.onerror = () => {};
    try { rec.start(); } catch { return; }
    r.recorders.push(rec);
    const timer = setTimeout(() => { try { rec.state !== "inactive" && rec.stop(); } catch {} }, SEGMENT_MS);
    r.timers.push(timer);
  }, [enqueue]);

  const stopHeartbeat = useCallback(() => {
    const r = refs.current;
    if (r.heartbeat) { clearInterval(r.heartbeat); r.heartbeat = null; }
  }, []);

  const startHeartbeat = useCallback((slug) => {
    stopHeartbeat();
    refs.current.heartbeat = setInterval(() => {
      api(`/contests/${slug}/proctor/heartbeat/`, { method: "POST" }).catch(() => {});
    }, HEARTBEAT_MS);
    api(`/contests/${slug}/proctor/heartbeat/`, { method: "POST" }).catch(() => {});
  }, [stopHeartbeat]);

  const breakStream = useCallback((kind, msg) => {
    const r = refs.current;
    if (!r.active) return;
    r.active = false;
    stopHeartbeat();
    // halt recording; the gap until re-share is visible as missing segments
    r.timers.forEach(clearTimeout); r.timers = [];
    r.recorders.forEach((rec) => { try { rec.state !== "inactive" && rec.stop(); } catch {} });
    r.recorders = [];
    event(`${kind}_stopped`);
    event("contest_paused", { reason: kind });
    r.wasBroken = true;
    setBroken(msg);
    setState("broken");
  }, [event, stopHeartbeat]);

  const stop = useCallback(() => {
    const r = refs.current;
    r.active = false;
    stopHeartbeat();
    r.timers.forEach(clearTimeout);
    r.recorders.forEach((rec) => { try { rec.state !== "inactive" && rec.stop(); } catch {} });
    [r.screen, r.camera].forEach((s) => s && s.getTracks().forEach((t) => t.stop()));
    r.screen = null; r.camera = null; r.recorders = []; r.timers = [];
    r.queue = [];
    setCameraStream(null);
    setState("idle");
  }, [stopHeartbeat]);

  const start = useCallback(async (slug) => {
    setError(""); setBroken(""); setState("starting");
    const r = refs.current;
    r.slug = slug;
    r.session = newSessionId();
    r.seq = { screen: 0, camera: 0 };
    r.queue = [];
    try {
      if (!navigator.mediaDevices?.getDisplayMedia || typeof MediaRecorder === "undefined") {
        throw new Error("This browser cannot share the screen. Use Chrome or Edge on a laptop or desktop.");
      }
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "monitor", frameRate: { ideal: 5, max: 5 } }, audio: false });
      const surface = screen.getVideoTracks()[0]?.getSettings().displaySurface;
      if (surface !== "monitor") {
        // window or tab share — reject immediately and let them pick again
        screen.getTracks().forEach((t) => t.stop());
        event("wrong_surface", { display_surface: surface || "unknown" });
        r.slug = "";
        setError('Share your ENTIRE screen — in the picker choose "Entire screen", not a window or tab.');
        setState("idle");
        return;
      }
      let camera;
      try {
        camera = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240, frameRate: 15 }, audio: true });
      } catch (e) {
        screen.getTracks().forEach((t) => t.stop());
        throw new Error("Allow the camera and microphone to continue.");
      }
      r.screen = screen; r.camera = camera; r.active = true;
      event("session_started", { session: r.session });
      if (r.wasBroken) { event("contest_resumed", { session: r.session }); r.wasBroken = false; }
      await api(`/contests/${slug}/proctor/events/`, {
        method: "POST",
        body: { kind: "setup_ok", detail: { display_surface: surface, camera: camera.getVideoTracks().length > 0, microphone: camera.getAudioTracks().length > 0 }, client_time: new Date().toISOString() },
      }).catch((e) => {
        r.active = false;
        screen.getTracks().forEach((t) => t.stop()); camera.getTracks().forEach((t) => t.stop());
        throw new Error(e.message || "The setup check failed. Try again.");
      });
      screen.getVideoTracks()[0]?.addEventListener("ended", () => breakStream("screen", "Screen sharing stopped. Share your entire screen again to continue."));
      camera.getVideoTracks()[0]?.addEventListener("ended", () => breakStream("camera", "Camera stopped. Allow the camera again to continue."));
      camera.getAudioTracks()[0]?.addEventListener("ended", () => breakStream("mic", "Microphone stopped. Allow the microphone again to continue."));
      startSegment("screen", screen, 250000);
      startSegment("camera", camera, 120000);
      startHeartbeat(slug);
      setCameraStream(camera);
      setState("active");
    } catch (e) {
      r.active = false; r.slug = "";
      setError(e.message || "Could not start the check.");
      setState("idle");
    }
  }, [event, breakStream, startHeartbeat, startSegment]);

  // tab switches, window focus, fullscreen and resize while active
  useEffect(() => {
    if (state !== "active") return;
    const vis = () => event(document.hidden ? "tab_hidden" : "tab_visible");
    const blur = () => event("window_blur");
    const focus = () => event("window_focus");
    const fs = () => event("fullscreen_change", { fullscreen: !!document.fullscreenElement });
    const rs = () => event("window_resize", { w: window.innerWidth, h: window.innerHeight });
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("blur", blur);
    window.addEventListener("focus", focus);
    document.addEventListener("fullscreenchange", fs);
    window.addEventListener("resize", rs);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("blur", blur);
      window.removeEventListener("focus", focus);
      document.removeEventListener("fullscreenchange", fs);
      window.removeEventListener("resize", rs);
    };
  }, [state, event]);

  // stop everything if the provider unmounts
  useEffect(() => () => {
    const r = refs.current;
    r.active = false;
    r.timers.forEach(clearTimeout);
    if (r.heartbeat) clearInterval(r.heartbeat);
    r.recorders.forEach((rec) => { try { rec.state !== "inactive" && rec.stop(); } catch {} });
    [r.screen, r.camera].forEach((s) => s && s.getTracks().forEach((t) => t.stop()));
  }, []);

  return <Ctx.Provider value={{ state, broken, error, start, stop, event, cameraStream }}>{children}</Ctx.Provider>;
}
