import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { journeyFetch } from "../journey/journeyApi";
import { AVATARS, avatarHue, words } from "../../pages/together/words";
import { sfx } from "../../utils/sounds";
import { INBOX_EVENT, SEEN_EVENT, markTogetherSeen, readSeen, tellInbox } from "./seen";
import s from "./togetherToast.module.css";

const POLL_MS = 30000;
const SHOW_MS = 20000;

/**
 * A teacher's message, a friend request, or a round a friend picked, as a small toast on any learner
 * page, so nobody has to open Together to find out. Each one shows once (remembered on this
 * device for each learner); on Together itself the page shows them instead. Asks
 * /api/social/inbox every half minute while the page is visible, and again on every new page.
 * What is still waiting stays as a number on the top bar's links (seen.js INBOX_EVENT).
 *   <TogetherToast hold={anotherNoteIsShowing} pathname={pathname} />
 */
export default function TogetherToast({ hold = false, pathname = "" }) {
  const { t } = useTranslation();
  const w = useMemo(() => words(t), [t]);
  const navigate = useNavigate();
  const [inbox, setInbox] = useState({ requests: [], rounds: [], teacher: [] });
  const [hidden, setHidden] = useState(readSeen);
  const hide = (keys) => setHidden((prev) => new Set([...prev, ...keys]));

  useEffect(() => {
    let live = true;
    const load = async () => {
      if (document.hidden) return;
      const r = await journeyFetch("/social/inbox");
      if (!live || !r.ok) return;
      setInbox({ requests: r.requests || [], rounds: r.rounds || [], teacher: r.teacher || [] });
      tellInbox({ together: (r.requests || []).length + (r.rounds || []).length, teacher: (r.teacher || []).length });
    };
    load();
    const iv = setInterval(load, POLL_MS);
    const onVis = () => { if (!document.hidden) load(); };
    const onSeen = (e) => hide(e.detail || []);
    const onInbox = (e) => { if (e.detail?.refresh) load(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener(SEEN_EVENT, onSeen);
    window.addEventListener(INBOX_EVENT, onInbox);
    return () => { live = false; clearInterval(iv); document.removeEventListener("visibilitychange", onVis); window.removeEventListener(SEEN_EVENT, onSeen); window.removeEventListener(INBOX_EVENT, onInbox); };
  }, [pathname]);

  // A teacher first; then friend requests (they wait for an answer), then rounds; several of a kind in one note.
  const requests = inbox.requests.filter((r) => !hidden.has(`r:${r.id}`));
  const rounds = inbox.rounds.filter((m) => !hidden.has(`m:${m.id}`));
  const onTogether = /^\/together(\/|$)/.test(pathname);
  const teacher = inbox.teacher.filter((n) => !hidden.has(`t:${n.id}`));
  const toast = hold ? null
    : teacher.length && pathname !== "/dashboard" ? { kind: "teacher", items: teacher, keys: teacher.map((n) => `t:${n.id}`) }
    : onTogether ? null
    : requests.length ? { kind: "request", items: requests, keys: requests.map((r) => `r:${r.id}`) }
      : rounds.length ? { kind: "round", items: rounds, keys: rounds.map((m) => `m:${m.id}`) } : null;
  const showing = toast?.keys.join(",") || "";

  // Shown means seen: remembered at once, with one gentle sound, and away after a while.
  useEffect(() => {
    if (!showing) return undefined;
    const keys = showing.split(",");
    markTogetherSeen(keys, { announce: false });
    sfx.notify();
    const id = setTimeout(() => hide(keys), SHOW_MS);
    return () => clearTimeout(id);
  }, [showing]);

  if (!toast) return null;
  const first = toast.items[0];
  const who = toast.kind === "round" ? first.with : first;
  const go = () => { hide(toast.keys); sfx.forward(); navigate(toast.kind === "teacher" ? "/dashboard?tab=people" : toast.kind === "request" ? "/together?tab=friends" : `/together/round/${first.id}`); };
  return (
    <div className={s.toast} role="status" aria-live="polite">
      <span className={s.avatar} style={{ "--hue": avatarHue(who?.avatar || "star") }} aria-hidden="true">{toast.kind === "teacher" ? "📬" : AVATARS[who?.avatar] || "⭐"}</span>
      <span className={s.text}>
        {toast.kind === "teacher" ? (
          <>
            <strong>{t("notes.toast", { defaultValue: "{{name}} wrote to you!", name: first.from || t("notes.teacher", { defaultValue: "Your teacher" }) })}</strong>
            <span className={s.clip}>{first.body}</span>
          </>
        ) : toast.kind === "request" ? (
          <>
            <strong>{toast.items.length === 1 ? t("together.toast.request", { defaultValue: "{{name}} wants to be your friend!", name: w.who(first) }) : t("together.toast.requests", { defaultValue: "You have {{count}} new friend requests!", count: toast.items.length })}</strong>
            <span>{t("together.toast.requestHelp", "Tap See it to say yes or not now.")}</span>
          </>
        ) : (
          <>
            <strong>{t("together.toast.round", { defaultValue: "{{name}} picked a round for you!", name: w.who(first.with) })}</strong>
            <span>{t("together.toast.roundHelp", { defaultValue: "{{subject}} · {{module}}. Play it when you are ready.", subject: w.subject(first.subject), module: w.module(first.module) })}</span>
          </>
        )}
      </span>
      <button type="button" className={s.go} onClick={go} data-sound="none">{toast.kind !== "round" ? t("together.toast.see", "See it") : t("together.toast.play", "Play")}</button>
      <button type="button" className={s.close} onClick={() => hide(toast.keys)} aria-label={t("together.toast.hide", "Hide")} data-sound="close">✕</button>
    </div>
  );
}
