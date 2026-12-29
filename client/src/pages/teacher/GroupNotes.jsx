// Write to the students of a group (controllers/classNotesController.js): the whole group or
// the ones picked. They see it on any page and answer with a ready-made reply; their linked
// grown-ups see it too. Also the "Students" part of Messages, with a group picker.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FaPaperPlane, FaTrash } from "react-icons/fa";
import { Button, EmptyState, Skeleton, fmtDate } from "../../components/dashboard";
import { useLoad, useTeacherApi } from "./teacherApi";
import s from "./teacher.module.css";
import n from "./groupNotes.module.css";

const MAX = 500;
const REPLY_ICON = { thanks: "💛", ok: "👍", done: "✅", help: "🙋" };

export default function GroupNotes({ groupId, to = "" }) {
  const { t } = useTranslation();
  const { get, send } = useTeacherApi();
  const q = useLoad(() => get(`/groups/${groupId}/notes`), [groupId]);
  const [body, setBody] = useState("");
  const [picked, setPicked] = useState(() => (to ? [to] : []));
  const [everyone, setEveryone] = useState(!to);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const d = q.data;

  if (q.loading && !d) return <Skeleton variant="rect" height={220} />;
  if (q.error) return <EmptyState tone="error" title={t("teacher.loadError", { defaultValue: "We couldn't load this page" })} text={q.error} actionLabel={t("teacher.retry", { defaultValue: "Try again" })} onAction={q.reload} />;
  if (!d.enabled) return <EmptyState title={t("teacher.write.off", { defaultValue: "Messages to students are off" })} text={t("teacher.write.offText", { defaultValue: "Your school has turned them off. Ask your school admin." })} />;
  if (!d.students.length) return <EmptyState title={t("teacher.group.noStudents", { defaultValue: "No students yet" })} text={t("teacher.write.noStudents", { defaultValue: "Once students are in this group, you can write to them here." })} />;

  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const replyLabel = {
    thanks: t("notes.reply.thanks", { defaultValue: "Thank you!" }), ok: t("notes.reply.ok", { defaultValue: "OK!" }),
    done: t("notes.reply.done", { defaultValue: "I did it!" }), help: t("notes.reply.help", { defaultValue: "I need help" }),
  };
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = await send("POST", `/groups/${groupId}/notes`, { body, ...(everyone ? {} : { studentIds: picked }) });
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: r.message });
    setBody("");
    setMsg({ ok: true, text: [
      t("teacher.write.sent", { defaultValue_one: "Sent to {{count}} student.", defaultValue_other: "Sent to {{count}} students.", count: r.sent }),
      r.skipped?.length ? t("teacher.write.skipped", { defaultValue: "Not sent to {{names}}: no sign-in yet.", names: r.skipped.join(", ") }) : "",
    ].filter(Boolean).join(" ") });
    q.reload();
  };
  const takeBack = async (note) => {
    if (!window.confirm(t("teacher.write.removeConfirm", { defaultValue: "Take this message back? It disappears for everyone." }))) return;
    const r = await send("DELETE", `/notes/${note.id}`);
    setMsg(r.ok ? { ok: true, text: t("teacher.write.removed", { defaultValue: "Message taken back." }) } : { ok: false, text: r.message });
    q.reload();
  };

  return (
    <div className={n.wrap}>
      <form className={`${s.card} ${s.form}`} onSubmit={submit}>
        <h2 className={s.h2} style={{ margin: 0 }}>{t("teacher.write.title", { defaultValue: "Write to your students" })}</h2>
        <div className={s.chips} role="group" aria-label={t("teacher.write.to", { defaultValue: "Who to write to" })}>
          <button type="button" aria-pressed={everyone} className={`${s.chipToggle} ${everyone ? s.chipToggleOn : ""}`} onClick={() => setEveryone(true)}>{t("teacher.write.everyone", { defaultValue: "Everyone" })}</button>
          {d.students.map((st) => {
            const on = !everyone && picked.includes(st.id);
            return (
              <button key={st.id} type="button" aria-pressed={on} disabled={!st.reachable} title={st.reachable ? undefined : t("teacher.write.noSignIn", { defaultValue: "No sign-in yet" })}
                className={`${s.chipToggle} ${on ? s.chipToggleOn : ""}`} onClick={() => { if (everyone) { setEveryone(false); setPicked([st.id]); } else toggle(st.id); }}>{st.name}</button>
            );
          })}
        </div>
        <label className={s.field}>
          <span>{t("teacher.write.message", { defaultValue: "Message" })}</span>
          <textarea className={`${s.input} ${n.text}`} value={body} maxLength={MAX} rows={3} required onChange={(e) => setBody(e.target.value)}
            placeholder={t("teacher.write.ph", { defaultValue: "Well done today! Please play one Maths round before Friday." })} />
          <small>{t("teacher.write.hint", { defaultValue: "Students answer with a ready-made reply. Their linked grown-ups can see the message too." })}</small>
        </label>
        {msg && <p className={msg.ok ? s.success : s.error} role="status">{msg.text}</p>}
        <div><Button type="submit" icon={FaPaperPlane} disabled={busy || !body.trim() || (!everyone && !picked.length)}>{busy ? t("teacher.write.sending", { defaultValue: "Sending…" }) : t("teacher.write.send", { defaultValue: "Send" })}</Button></div>
      </form>

      <section className={s.card} aria-labelledby="notes-sent">
        <h2 id="notes-sent" className={s.h2}>{t("teacher.write.sentTitle", { defaultValue: "Sent" })}</h2>
        {!d.notes.length ? <p className={s.muted}>{t("teacher.write.none", { defaultValue: "Nothing sent yet." })}</p> : (
          <ul className={n.list}>
            {d.notes.map((note) => {
              const read = note.to.filter((x) => x.read).length;
              return (
                <li key={note.id} className={n.note}>
                  <div className={n.head}>
                    <span className={s.muted}>{fmtDate(note.at, { style: "short" })} · {note.whole ? t("teacher.write.everyone", { defaultValue: "Everyone" }) : note.to.map((x) => x.name).join(", ")} · {t("teacher.write.read", { defaultValue: "{{read}} of {{total}} read it", read, total: note.to.length })}</span>
                    <Button size="sm" variant="ghost" icon={FaTrash} onClick={() => takeBack(note)}>{t("teacher.write.remove", { defaultValue: "Take back" })}</Button>
                  </div>
                  <p className={n.body}>{note.body}</p>
                  {note.to.some((x) => x.reply) && (
                    <ul className={n.replies}>
                      {note.to.filter((x) => x.reply).map((x) => <li key={x.id} data-help={x.reply === "help" || undefined}><span aria-hidden="true">{REPLY_ICON[x.reply]}</span> <strong>{x.name}</strong>: {replyLabel[x.reply]}</li>)}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Messages > Students: pick one of my groups, then write. */
export function StudentMessages() {
  const { t } = useTranslation();
  const { get } = useTeacherApi();
  const q = useLoad(() => get("/groups"), []);
  const [id, setId] = useState("");
  const groups = q.data?.groups || [];
  const current = id || groups[0]?._id;
  if (q.loading && !q.data) return <Skeleton variant="rect" height={220} />;
  if (!groups.length) return <EmptyState title={t("teacher.groups.noneAssigned", { defaultValue: "No groups yet" })} text={t("teacher.write.noStudents", { defaultValue: "Once students are in this group, you can write to them here." })} />;
  return (
    <>
      {groups.length > 1 && (
        <label className={s.field} style={{ maxWidth: 360 }}>
          <span>{t("teacher.group.group", { defaultValue: "Group" })}</span>
          <select className={s.select} value={current} onChange={(e) => setId(e.target.value)}>
            {groups.map((g) => <option key={g._id} value={g._id}>{g.emoji} {g.name}</option>)}
          </select>
        </label>
      )}
      <GroupNotes key={current} groupId={current} />
    </>
  );
}
