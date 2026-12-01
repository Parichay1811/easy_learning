import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { journeyFetch } from "../journey/journeyApi";
import { AVATARS, avatarHue, words } from "../../pages/together/words";
import { sfx } from "../../utils/sounds";
import { SEEN_EVENT, markTogetherSeen, readSeen } from "./seen";
import s from "./togetherToast.module.css";

const POLL_MS = 45000;
const SHOW_MS = 12000;

/**
 * A friend request, or a round a friend picked for you, as a small toast on any learner
 * page, so nobody has to open Together to find out. Each one shows once (remembered on this
 * device for each learner); on Together itself the page shows them instead. Asks
 * /api/social/inbox about once a minute while the page is visible.
 *   <TogetherToast hold={anotherNoteIsShowing} pathname={pathname} />
 */
export default function TogetherToast({ hold = false, pathname = "" }) {
  const { t } = useTranslation();
  const w = useMemo(() => words(t), [t]);
  const navigate = useNavigate();
  const [inbox, setInbox] = useState({ requests: [], rounds: [] });
  const [hidden, setHidden] = useState(readSeen);
  const hide = (keys) => setHidden((prev) => new Set([...prev, ...keys]));

  useEffect(() => {
    let live = true;
    const load = async () => {
      if (document.hidden) return;
      const r = await journeyFetch("/social/inbox");
      if (live && r.ok) setInbox({ requests: r.requests || [], rounds: r.rounds || [] });
    };
    load();
    const iv = setInterval(load, POLL_MS);
    const onVis = () => { if (!document.hidden) load(); };
    const onSeen = (e) => hide(e.detail || []);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener(SEEN_EVENT, onSeen);
    return () => { live = false; clearInterval(iv); document.removeEventListener("visibilitychange", onVis); window.removeEventListener(SEEN_EVENT, onSeen); };
  }, []);

  // Friend requests first (they wait for an answer), then rounds; several of a kind in one note.
  const requests = inbox.requests.filter((r) => !hidden.has(`r:${r.id}`));
  const rounds = inbox.rounds.filter((m) => !hidden.has(`m:${m.id}`));
  const onTogether = /^\/together(\/|$)/.test(pathname);
  const toast = hold || onTogether ? null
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
  const who = toast.kind === "request" ? first : first.with;
  const go = () => { hide(toast.keys); sfx.forward(); navigate(toast.kind === "request" ? "/together?tab=friends" : `/together/round/${first.id}`); };
  return (
    <div className={s.toast} role="status" aria-live="polite">
      <span className={s.avatar} style={{ "--hue": avatarHue(who?.avatar || "star") }} aria-hidden="true">{AVATARS[who?.avatar] || "⭐"}</span>
      <span className={s.text}>
        {toast.kind === "request" ? (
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
      <button type="button" className={s.go} onClick={go} data-sound="none">{toast.kind === "request" ? t("together.toast.see", "See it") : t("together.toast.play", "Play")}</button>
      <button type="button" className={s.close} onClick={() => hide(toast.keys)} aria-label={t("together.toast.hide", "Hide")} data-sound="close">✕</button>
    </div>
  );
}
