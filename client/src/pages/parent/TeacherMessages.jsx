import { useTranslation } from "react-i18next";
import { ChartCard, EmptyState } from "../../components/dashboard";
import { useLoad } from "./parentApi";
import s from "./parent.module.css";

// What teachers wrote to this child, and the child's ready-made reply. Parents only read it:
// to write to a teacher they have Messages.
export default function TeacherMessages({ api, child }) {
  const { t, i18n } = useTranslation();
  const q = useLoad(api.get, `/children/${child._id}/teacher-notes`);
  const notes = q.data?.notes || [];
  const reply = {
    thanks: `💛 ${t("notes.reply.thanks", { defaultValue: "Thank you!" })}`, ok: `👍 ${t("notes.reply.ok", { defaultValue: "OK!" })}`,
    done: `✅ ${t("notes.reply.done", { defaultValue: "I did it!" })}`, help: `🙋 ${t("notes.reply.help", { defaultValue: "I need help" })}`,
  };
  const when = (d) => new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "short" }).format(new Date(d));
  return (
    <ChartCard title={t("parent.school.notesTitle", { defaultValue: "What teachers wrote to {{name}}", name: child.name })} loading={q.loading && !q.data}
      error={q.error ? t("parent.school.error", { defaultValue: "We couldn't load school work." }) : undefined} onRetry={q.reload}>
      {!notes.length ? (
        <EmptyState compact title={t("parent.school.notesNone", { defaultValue: "No messages yet" })} text={t("parent.school.notesNoneText", { defaultValue: "When a teacher writes to {{name}}, you can read it here too.", name: child.name })} />
      ) : (
        <ul className={s.schoolList}>
          {notes.map((n) => (
            <li key={n.id} className={s.schoolItem}>
              <strong style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{n.body}</strong>
              <span className={s.schoolMeta}>{[n.from, n.group, when(n.at)].filter(Boolean).join(" · ")}</span>
              {n.reply && <span className={s.schoolStatus}>{child.name}: {reply[n.reply]}</span>}
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}
