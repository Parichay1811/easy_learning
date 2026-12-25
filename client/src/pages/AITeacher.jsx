import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import * as FramerMotion from "framer-motion";
import VideoBackground from "../components/VideoBackground/VideoBackground";
import SEO from "../components/SEO/SEO";
import ExploreLinks from "../components/SEO/ExploreLinks";
import { pageMeta } from "../seo/registry";
import { useSeo } from "../seo/useSeo";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAITeacherAccess } from "../components/AIAssistantWidget/useAITeacherAccess";
import styles from "./AITeacher.module.css";

const BASE = import.meta.env.VITE_API_BASE_URL;

// Somebody's session is on this device (a learner's, or a grown-up's).
function hasSession() {
  try {
    return ["jwt_token", "firebase_jwt", "parent_jwt", "teacher_jwt", "admin_jwt"].some((k) => localStorage.getItem(k));
  } catch {
    return false; // storage off
  }
}

// Only what the teacher needs to greet the learner: never free text the learner wrote.
function summary(d) {
  if (!d || typeof d !== "object") return null;
  const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
  return {
    name: str(d.name, 40),
    focus: (Array.isArray(d.focus) ? d.focus : []).slice(0, 3).map((f) => ({ skill: str(f?.skill, 80), name: str(f?.name, 60), strategy: str(f?.strategy, 12) })),
    wins: (Array.isArray(d.wins) ? d.wins : []).slice(0, 2).map((w) => ({ name: str(typeof w === "string" ? w : w?.name, 60) })),
    prefers: str(d.prefers, 12),
  };
}

// The AI teacher as a page of the site: the site's navbar, background and
// footer around it, the teacher itself filling the rest. Its own page (plain
// ES modules, served at /ai-assistant/ by client/scripts/ai-assistant-static.mjs)
// is embedded from the same origin; it hides its own logo when embedded.
//
// A signed-in learner: the learning engine's short summary (GET /api/learn/companion:
// first name, skills to work on, wins, how they like things explained) is passed
// to the teacher with postMessage, to this origin only, so it can say hello by
// name and offer those skills. Not signed in, or an older server: nothing is sent.
//
// Everybody else (a visitor, a search engine, a learner whose grown-up has not
// switched it on) reads what the teacher is, how it works, how it is kept safe and
// who decides (public/locales/<lang>/seo.json, aiTeacher). The build writes the
// same words into the page's static HTML.
//
// The teacher's words follow the site's language: the frame is opened with
// ?lang=<the site's language> and told { type: "learnigo:lang", lang } when it
// changes, so a lesson in progress is not reloaded. The lessons themselves are
// English; the frame says so in the child's language (server/ai-assistant
// public/i18n.js, lib/language.mjs).
const langOf = (i18n) => String(i18n.resolvedLanguage || i18n.language || "en").split(/[-_]/)[0].toLowerCase();

const AITeacher = () => {
  const { t, i18n } = useTranslation();
  const title = t("aiTeacher.title", { defaultValue: "AI Teacher" });
  const lang = langOf(i18n);
  // The frame's address is fixed when it is first shown: a later change is a message, not a reload.
  const [src] = useState(() => `/ai-assistant/?lang=${encodeURIComponent(lang)}`);
  const { seo } = useSeo();
  const meta = pageMeta(seo, "/ai-teacher") || {};
  const about = seo.aiTeacher || {};
  const frame = useRef(null);
  const handshake = useRef({ ready: false, sent: false, data: null });
  // AIX-001: the teacher is only loaded when the server says this visitor may use
  // it (a grown-up's switch, off by default under 13). It never starts by itself:
  // the learner presses Start inside it.
  const { user } = useAuth();
  const access = useAITeacherAccess(user?.email || "");
  // Nobody is signed in: the answer is always "sign in", also when the server could
  // not be asked. (Search engines never can: robots.txt keeps them out of /api/, and
  // "not available right now" made this page a soft 404 to Google.)
  const visitor = !user && !access?.allowed && !hasSession();
  const reason = visitor ? "sign_in" : access?.reason;
  const showAbout = visitor || access?.allowed === false;
  const offText =
    reason === "sign_in"
      ? t("aiTeacher.off.signIn", "Please sign in to use the AI Teacher. For children under 13, a grown-up switches it on first.")
      : reason === "no_grown_up"
        ? t("aiTeacher.off.noGrownUp", "A grown-up needs to switch it on for you. Ask them to link their Learnigo parent account to yours.")
        : reason === "offline"
          ? t("aiTeacher.off.offline", "The AI Teacher is not available right now. Please try again later.")
          : t("aiTeacher.off.grownUp", "A grown-up can switch it on for you in their Learnigo parent page.");

  useEffect(() => {
    let token = null;
    try { token = localStorage.getItem("jwt_token") || localStorage.getItem("firebase_jwt"); } catch { /* storage off */ }
    if (!token) return undefined;
    let live = true;
    const origin = window.location.origin;
    const hs = handshake.current;
    const send = () => {
      const win = frame.current?.contentWindow;
      if (!live || hs.sent || !hs.ready || !hs.data || !win) return;
      hs.sent = true;
      win.postMessage({ type: "learnigo:companion", companion: hs.data }, origin);
    };
    // The teacher says when it is listening (its own origin, from the frame only).
    const onMessage = (e) => {
      if (e.origin !== origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === "learnigo:teacher-ready") { hs.ready = true; send(); }
    };
    window.addEventListener("message", onMessage);
    hs.send = send;
    fetch(`${BASE}/learn/companion`, { headers: { Authorization: `Bearer ${token}` }, credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (live && d) { hs.data = summary(d.companion || d); send(); } })
      .catch(() => { /* no learning engine here: the teacher greets as usual */ });
    return () => { live = false; window.removeEventListener("message", onMessage); };
  }, []);

  // The site's language changed while the teacher is open: tell it (this origin only).
  const sentLang = useRef(lang);
  useEffect(() => {
    if (sentLang.current === lang) return;
    sentLang.current = lang;
    frame.current?.contentWindow?.postMessage({ type: "learnigo:lang", lang }, window.location.origin);
  }, [lang]);

  // The frame finished loading: its scripts are running, so it is listening too.
  // It was opened in the language of that moment; if the site's has changed
  // since (before it loaded), it is told now.
  const onLoad = () => {
    const hs = handshake.current;
    hs.ready = true;
    hs.send?.();
    if (!src.endsWith(`=${sentLang.current}`))
      frame.current?.contentWindow?.postMessage({ type: "learnigo:lang", lang: sentLang.current }, window.location.origin);
  };

  return (
    <FramerMotion.motion.div
      className={showAbout ? `${styles.page} ${styles.aboutPage}` : styles.page}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -24 }}
      transition={{ duration: 0.35 }}
    >
      <SEO path="/ai-teacher" />
      <VideoBackground />
      {/* The teacher shows its own title; the page's heading is then for screen readers (and names the page). */}
      {!showAbout && <h1 className={styles.srOnly}>{meta.h1 || title}</h1>}
      <p className={styles.notPerson}>{t("aiTeacher.notPerson", "I am a computer program, not a person.")}</p>
      {access?.allowed && (
        <div className={styles.frameWrap}>
          <iframe
            ref={frame}
            className={styles.frame}
            src={src}
            title={title}
            allow="microphone; autoplay"
            onLoad={onLoad}
          />
        </div>
      )}
      {showAbout && (
        <>
          <section className={styles.about}>
            <h1>{meta.h1 || title}</h1>
            <p className={styles.lead}>{meta.lead}</p>
            <div className={styles.off}>
              {!visitor && <h2>{t("aiTeacher.off.title", "The AI Teacher is switched off")}</h2>}
              <p role="status">{offText}</p>
              {reason === "sign_in"
                ? <Link className={styles.offLink} to="/login">{t("aiTeacher.off.signInButton", "Sign in")}</Link>
                : <Link className={styles.offLink} to="/games">{t("aiTeacher.off.gamesButton", "Play a game instead")}</Link>}
            </div>
            <ul>{meta.points?.map((line) => <li key={line}>{line}</li>)}</ul>
            <h2>{about.howTitle}</h2>
            <ul>{about.how?.map((line) => <li key={line}>{line}</li>)}</ul>
            <h2>{about.safetyTitle}</h2>
            <ul>{about.safety?.map((line) => <li key={line}>{line}</li>)}</ul>
            <h2>{about.switchTitle}</h2>
            {about.switch?.map((line) => <p key={line}>{line}</p>)}
          </section>
          <div className={styles.explore}><ExploreLinks path="/ai-teacher" /></div>
        </>
      )}
    </FramerMotion.motion.div>
  );
};

export default AITeacher;
