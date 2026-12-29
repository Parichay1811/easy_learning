import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaVolumeUp } from "react-icons/fa";
import { journeyFetch, signedIn } from "../journey/journeyApi";
import { narrate } from "../../utils/narrator";
import { getSpeechLang } from "../../utils/speechLang";
import { sfx } from "../../utils/sounds";
import { tellInbox } from "./seen";
import s from "./teacherNotes.module.css";

const ICON = { thanks: "💛", ok: "👍", done: "✅", help: "🙋" };

/**
 * Messages from my teachers (Dashboard > My people): each can be heard, and answered with a
 * ready-made reply. Nothing shows when no teacher has written. Opening them marks them read.
 */
export default function TeacherNotes() {
  const { t, i18n } = useTranslation();
  const [notes, setNotes] = useState([]);
  const load = useCallback(async () => {
    const r = await journeyFetch("/student/teacher-notes");
    if (!r.ok) return;
    setNotes(r.notes || []);
    const unread = (r.notes || []).filter((n) => !n.read);
    await Promise.all(unread.map((n) => journeyFetch(`/student/teacher-notes/${n.id}/read`, { method: "POST" })));
    if (unread.length) tellInbox({ refresh: true });
  }, []);
  // Loaded once the page is up (the state is set after the answer arrives).
  useEffect(() => { if (signedIn()) load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect
  if (!notes.length) return null;
  const label = {
    thanks: t("notes.reply.thanks", { defaultValue: "Thank you!" }), ok: t("notes.reply.ok", { defaultValue: "OK!" }),
    done: t("notes.reply.done", { defaultValue: "I did it!" }), help: t("notes.reply.help", { defaultValue: "I need help" }),
  };
  const answer = async (n, reply) => {
    sfx.select();
    const r = await journeyFetch(`/student/teacher-notes/${n.id}/reply`, { method: "POST", body: { reply } });
    if (r.ok) setNotes((list) => list.map((x) => (x.id === n.id ? r.note : x)));
  };
  return (
    <section className={s.card} aria-labelledby="teacher-notes-h">
      <h2 id="teacher-notes-h" className={s.title}><span aria-hidden="true">📬</span> {t("notes.title", { defaultValue: "From my teacher" })}</h2>
      <ul className={s.list}>
        {notes.map((n) => (
          <li key={n.id} className={s.note} data-new={!n.read || undefined}>
            <div className={s.head}>
              <strong>{n.from || t("notes.teacher", { defaultValue: "Your teacher" })}</strong>
              <span>{[n.group, new Date(n.at).toLocaleDateString(i18n.language, { day: "numeric", month: "short" })].filter(Boolean).join(" · ")}</span>
              <button type="button" className={s.listen} data-sound="none" aria-label={t("notes.listen", { defaultValue: "Listen" })}
                onClick={() => { sfx.tap(); narrate(n.body, { user: true, lang: getSpeechLang(i18n.language) }); }}><FaVolumeUp aria-hidden="true" /></button>
            </div>
            <p className={s.body}>{n.body}</p>
            <div className={s.replies} role="group" aria-label={t("notes.answer", { defaultValue: "Answer" })}>
              {Object.keys(ICON).map((k) => (
                <button key={k} type="button" className={s.reply} aria-pressed={n.reply === k} onClick={() => answer(n, k)} data-sound="none">
                  <span aria-hidden="true">{ICON[k]}</span> {label[k]}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
