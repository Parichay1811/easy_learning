import { useTranslation } from "react-i18next";
import { FaSchool } from "react-icons/fa";
import { Button, ChartCard, fmtDate, EmptyState, Skeleton, SubTabs, SubPanel, usePane } from "../../components/dashboard";
import { AnnouncementsPanel } from "../../components/comms";
import { useLoad } from "./parentApi";
import { CardTitle } from "./parentBits";
import TeacherMessages from "./TeacherMessages";
import s from "./parent.module.css";

// PAR-050..053: tests and practice from the child's teachers, released results with the
// teacher's comments, and school notices. Only for a verified link (the server checks).
const fmtWhen = (d, lang) => (d ? new Intl.DateTimeFormat(lang, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d)) : null);

export default function ParentSchool({ api, child }) {
  const { t, i18n } = useTranslation();
  const T = (k, d, o) => t(`parent.school.${k}`, { defaultValue: d, ...o });
  const tests = useLoad(api.get, `/children/${child._id}/tests`);
  const school = useLoad(api.get, `/children/${child._id}/school`);
  const d = tests.data;
  const [pane, setPane] = usePane(["work", "teachers", "notices"]);
  const todo = d ? d.assigned.length + d.upcoming.length : 0;
  const status = (r) => ({
    not_started: T("notStarted", "Not started yet"), in_progress: T("inProgress", "Started"), waiting_for_result: T("waiting", "Handed in, waiting for the result"),
  }[r.status] || "");

  return (
    <>
      <SchoolCard schools={school.data?.schools} child={child} T={T} />
      <SubTabs label={T("tabs", "School")} value={pane} onChange={setPane}
        tabs={[
          { id: "work", label: T("tab.work", "Tests and results"), short: T("tab.workShort", "Tests"), badge: todo || undefined },
          { id: "teachers", label: T("tab.teachers", "From teachers") },
          { id: "notices", label: T("tab.notices", "Notices") },
        ]} />
      <SubPanel id="work" value={pane}>
        <ChartCard
          title={T("title", "What is {{name}} working on at school?", { name: child.name })}
          answer={d ? T("answer", "{{open}} to do, {{soon}} coming up, {{done}} results.", { open: d.assigned.length, soon: d.upcoming.length, done: d.results.length }) : undefined}
          loading={tests.loading}
          error={tests.error ? T("error", "We couldn't load school work.") : undefined}
          onRetry={tests.reload}
        >
          {!d ? <Skeleton variant="rect" height={120} /> : (!d.assigned.length && !d.upcoming.length && !d.results.length) ? (
            <EmptyState compact title={T("empty", "Nothing from teachers yet")} text={T("emptyText", "When a teacher sets a test or practice for {{name}}, it shows up here with the dates and, later, the result.", { name: child.name })} />
          ) : (
            <div className={s.schoolLists}>
              {[...d.assigned, ...d.upcoming].length > 0 && (
                <section>
                  <h3 className={s.schoolHeading}>{T("todo", "To do and coming up")}</h3>
                  <ul className={s.schoolList}>
                    {[...d.assigned, ...d.upcoming].map((r) => (
                      <li key={r.testId} className={s.schoolItem}>
                        <strong>{r.title || T("untitled", "Untitled test")}</strong>
                        <span className={s.schoolMeta}>
                          {r.teacher && `${r.teacher} · `}
                          {r.phase === "upcoming" && r.opensAt ? T("opens", "Opens {{when}}", { when: fmtWhen(r.opensAt, i18n.language) })
                            : r.closesAt ? T("closes", "Due {{when}}", { when: fmtWhen(r.closesAt, i18n.language) }) : T("noDeadline", "No deadline")}
                        </span>
                        {status(r) && <span className={s.schoolStatus}>{status(r)}</span>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {d.results.length > 0 && (
                <section>
                  <h3 className={s.schoolHeading}>{T("results", "Results")}</h3>
                  <ul className={s.schoolList}>
                    {d.results.map((r) => (
                      <li key={r.testId} className={s.schoolItem}>
                        <strong>{r.title || T("untitled", "Untitled test")}</strong>
                        <span className={s.schoolMeta}>{r.teacher && `${r.teacher} · `}{fmtWhen(r.submittedAt, i18n.language)}</span>
                        <span className={s.schoolScore}>
                          {r.needsMarking ? T("marking", "Being marked") : r.percent != null ? `${Math.round(r.percent)} %` : "—"}
                          {r.passed === true && ` · ${T("passed", "passed")}`}
                          {r.late && ` · ${T("late", "handed in late")}`}
                        </span>
                        {r.comments?.length > 0 && <p className={s.schoolComment}>“{r.comments.join(" ")}”</p>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </ChartCard>
      </SubPanel>
      <SubPanel id="teachers" value={pane}><TeacherMessages key={child._id} api={api} child={child} /></SubPanel>
      <SubPanel id="notices" value={pane}>
        <AnnouncementsPanel role="parent" compact title={T("notices", "Notices from school")} />
      </SubPanel>
    </>
  );
}

// Which school has the child on its list, their class, groups and teachers (PAR-050), and the
// way to reach them. Nothing yet: a line on how the school connects.
function SchoolCard({ schools, child, T }) {
  if (!schools) return null;
  const first = child.name.split(" ")[0];
  if (!schools.length) {
    return (
      <div className={s.muted}>
        <CardTitle as="p" info={T("noSchool", "{{name}} is not on a school's list on Learnigo yet. When the school adds you as their parent, the school and its notices show up here.", { name: first })}>{T("noSchoolShort", "No school has added {{name}} yet.", { name: first })}</CardTitle>
      </div>
    );
  }
  return (
    <section className={`${s.card} ${s.schoolCard}`} aria-label={T("cardLabel", "{{name}}'s school", { name: first })}>
      {schools.map((sc) => {
        const teachers = [...new Set(sc.groups.flatMap((g) => g.teachers.map((x) => (x.subject ? `${x.name} (${x.subject})` : x.name))))];
        return (
          <div key={sc.name} className={s.schoolHead}>
            {sc.logoUrl ? <img src={sc.logoUrl} alt="" width="48" height="48" className={s.schoolLogo} /> : <span className={s.schoolLogo} aria-hidden="true"><FaSchool /></span>}
            <span className={s.schoolWho}>
              <strong>{sc.name}</strong>
              {(sc.grade || sc.groups.length > 0) && <span className={s.schoolMeta}>{[sc.grade, ...sc.groups.map((g) => g.name)].filter(Boolean).join(" · ")}</span>}
              {sc.addedYou && <span className={s.schoolMeta}>{T("addedYou", "Added you on {{date}}", { date: fmtDate(String(sc.addedYou).slice(0, 10), { style: "short" }) })}</span>}
              {teachers.length > 0 && <span className={s.schoolMeta}>{T("teachers", "Teachers: {{names}}", { names: teachers.join(", ") })}</span>}
            </span>
          </div>
        );
      })}
      <Button variant="soft" size="sm" to={`/parent-dashboard?tab=messages&child=${child._id}`}>{T("message", "Message the school")}</Button>
    </section>
  );
}
