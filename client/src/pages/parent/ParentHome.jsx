import { lazy, Suspense, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { FaStar, FaHandsHelping, FaChevronDown } from "react-icons/fa";
import { Button, EmptyState, Skeleton, fmtDuration, fmtDate, subjectLabel } from "../../components/dashboard";
import { useLoad } from "./parentApi";
import { MOOD, bestAt, needsHelp, nextStep } from "./homeSummary";
import { CardTitle, SchoolLines, WaitingSchools } from "./parentBits";
import s from "./parent.module.css";

// Everything detailed (charts, sub-tabs) is its own chunk, loaded when the parent asks for it.
const ParentHomeDetails = lazy(() => import("./ParentHomeDetails"));

const DETAILS_KEY = "parent_home_details";
const DEEP = ["glance", "range", "from", "to", "cmp"]; // links into the details keep working
const DETAIL_PANES = ["time", "subjects", "habits"];
const DAY_LETTERS = (lang) => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(lang, { weekday: "narrow" }).format(new Date(2026, 0, 5 + i)));
const isoDay = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

// Home for an ordinary parent: one sentence about the week, three numbers, one thing the child is
// best at, one that is hard, and ONE thing to do next. The rest is behind "See more details"
// (closed at first, remembered on this device).
export default function ParentHome({ api, child, schools, waiting, setupDue, onSetup, onSkipSetup, go }) {
  const { t, i18n } = useTranslation();
  const T = (k, d, o) => t(`parent.start.${k}`, { defaultValue: d, ...o });
  const N = (k, one, many, o) => t(`parent.start.${k}`, { defaultValue_one: one, defaultValue_other: many, ...o });
  const H = (k, d, o) => t(`parent.home.${k}`, { defaultValue: d, ...o });
  const [params, setParams] = useSearchParams();
  const [week] = useState(() => ({ from: isoDay(6), to: isoDay(0) }));
  const base = `/children/${child._id}`;
  const ov = useLoad(api.get, `${base}/analytics/overview?from=${week.from}&to=${week.to}&cmp=none`);
  const ins = useLoad(api.get, `${base}/insights?days=7`);
  const goal = useLoad(api.get, `${base}/goal`);
  const ms = useLoad(api.get, `${base}/analytics/milestones`);
  const [celebrated, setCelebrated] = useState(false);
  const [now] = useState(() => Date.now());

  const [saved, setSaved] = useState(() => { try { return localStorage.getItem(DETAILS_KEY) === "1"; } catch { return false; } });
  const linked = DETAIL_PANES.includes(params.get("pane")) || DEEP.some((k) => params.has(k));
  const open = saved || linked;
  const toggle = () => {
    try { localStorage.setItem(DETAILS_KEY, open ? "0" : "1"); } catch { /* private mode */ }
    setSaved(!open);
    if (open && linked) setParams((p) => { const n = new URLSearchParams(p); ["pane", ...DEEP].forEach((k) => n.delete(k)); return n; }, { replace: true });
  };

  const first = child.name.split(" ")[0];
  const totals = ov.data?.totals;
  const days = totals?.activeDays || 0;
  const best = useMemo(() => bestAt(ins.data?.insights, ov.data?.matrix), [ins.data, ov.data]);
  const help = useMemo(() => needsHelp(ins.data?.insights, ov.data?.matrix, best), [ins.data, ov.data, best]);
  const label = (x) => (x.type === "subject" ? subjectLabel(t, x.subject) : x.name);
  const ready = ov.data && !ins.loading;
  const g = goal.data?.goal ? goal.data.progress : null;
  const letters = DAY_LETTERS(i18n.language);

  const sentence = totals && {
    great: () => N("great", "{{name}} had a great week and learned on {{count}} day.", "{{name}} had a great week and learned on {{count}} days.", { name: first, count: days }),
    good: () => N("good", "{{name}} had a good week and learned on {{count}} day.", "{{name}} had a good week and learned on {{count}} days.", { name: first, count: days }),
    some: () => N("some", "{{name}} learned on {{count}} day this week. A good start.", "{{name}} learned on {{count}} days this week. A good start.", { name: first, count: days }),
    quiet: () => T("quiet", "{{name}} has not learned in the last 7 days.", { name: first }),
  }[MOOD(days)]();

  const step = ready && goal.data ? nextStep({ waiting, setupDue, help, days, hasGoal: Boolean(g) }) : null;
  const STEPS = {
    requests: () => ({ icon: "💌", title: T("n.requests", "Someone sent you a request"), text: T("n.requestsD", "Have a look and accept it if you know them."), btn: T("n.requestsB", "See requests"), on: () => go("family", { pane: "requests" }) }),
    setup: () => ({ icon: "👋", title: T("n.setup", "Set things up for {{name}}", { name: first }), text: T("n.setupD", "Age, a small weekly goal and your news. It takes a minute."), btn: T("n.setupB", "Start"), on: onSetup, skip: onSkipSetup }),
    help: () => ({ icon: "🏠", title: T("n.help", "Practise “{{what}}” together for 10 minutes", { what: label(help) }), text: T("n.helpD", "Look at the questions that were hard, then try one together."), btn: T("n.helpB", "See the questions"), on: () => go("learning", { pane: "questions", subject: help.subject || null, module: null, show: "wrong" }) }),
    quiet: () => ({ icon: "💛", title: T("n.quiet", "Send {{name}} a kind word", { name: first }), text: T("n.quietD", "Five minutes today is enough to start again."), btn: T("n.cheerB", "Send a cheer"), on: () => go("family", { pane: "cheers" }) }),
    goal: () => ({ icon: "🎯", title: T("n.goal", "Pick a small weekly goal"), text: T("n.goalD", "For example 20 minutes on 5 days. {{name}} sees it too.", { name: first }), btn: H("goal.set", "Set a goal"), on: () => go("family", { edit: "goal" }) }),
    praise: () => ({ icon: "🎉", title: T("n.praise", "Tell {{name}} “well done”", { name: first }), text: T("n.praiseD", "A sticker and a kind word go a long way."), btn: T("n.cheerB", "Send a cheer"), on: () => go("family", { pane: "cheers" }) }),
  };
  const next = step && STEPS[step]();

  // One soft celebration per visit for a milestone in the last 7 days (DSN-022).
  const recent = (ms.data?.milestones || []).filter((m) => (now - new Date(`${m.date}T12:00:00`)) / 86400000 <= 7).pop();

  return (
    <>
      <section className={`${s.card} ${s.start}`} aria-labelledby="p-start-h">
        <div>
          <h1 id="p-start-h">{T("title", "{{name}}'s week", { name: first })}</h1>
          <SchoolLines schools={schools} childId={child._id} />
        </div>
        {ov.error ? (
          <EmptyState compact tone="error" title={T("error", "We couldn't load this week")} text={ov.error} actionLabel={T("retry", "Try again")} onAction={() => { ov.reload(); ins.reload(); }} />
        ) : !ready ? <Skeleton variant="rect" height={190} /> : (
          <>
            <p className={s.startSay}>{sentence}</p>
            <dl className={s.startNums}>
              <div><dt>{T("time", "Learning time")}</dt><dd>{fmtDuration(totals.minutes)}</dd></div>
              <div><dt>{T("right", "Questions right")}</dt><dd>{totals.answered ? <>{totals.correct} <small>{T("of", "of {{n}}", { n: totals.answered })}</small></> : "0"}</dd></div>
              <div><dt>{T("days", "Days learned")}</dt><dd>{days} <small>{T("of", "of {{n}}", { n: 7 })}</small></dd></div>
            </dl>
            <ul className={s.startTwo}>
              <li className={s.startGood}><FaStar aria-hidden="true" /><span><small>{T("best", "Best at")}</small><strong>{best ? label(best) : T("bestNone", "We'll see after a few more rounds")}</strong></span></li>
              <li className={s.startHelp}><FaHandsHelping aria-hidden="true" /><span><small>{T("help", "Needs help with")}</small><strong>{help ? label(help) : T("helpNone", "Nothing right now")}</strong></span></li>
            </ul>
          </>
        )}
      </section>

      {next && (
        <section className={`${s.card} ${s.startNext}`} aria-labelledby="p-do-h">
          <span className={s.nextIcon} aria-hidden="true">{next.icon}</span>
          <div className={s.nextBody}>
            <small>{T("next", "What to do next")}</small>
            <h2 id="p-do-h">{next.title}</h2>
            <p>{next.text}</p>
          </div>
          <span className={s.row}>
            <Button onClick={next.on}>{next.btn}</Button>
            {next.skip && <Button variant="ghost" onClick={next.skip}>{T("notNow", "Not now")}</Button>}
          </span>
        </section>
      )}

      {goal.data && (g || (step && !["goal", "setup"].includes(step))) && (
        <section className={`${s.card} ${s.startGoal}`} aria-labelledby="p-goal-h">
          <div className={s.startGoalHead}>
            <CardTitle id="p-goal-h" info={g ? H("goal.rule", "A goal day is {{min}} minutes or more.", { min: g.minutesPerDay }) : null}>{H("goal.title", "This week's goal")}</CardTitle>
            <span className={s.startGoalNow}>{!g ? T("noGoal", "No goal yet") : g.reached ? H("goal.reached", "Goal reached. Wonderful!") : H("goal.progress", "{{met}} of {{n}} days done", { met: g.daysMet, n: g.daysPerWeek })}</span>
          </div>
          {g && (
            <ol className={s.startDots} aria-label={H("goal.days", "Days this week")}>
              {g.days.map((x, i) => (
                <li key={x.date} className={s.tick}>
                  <span className={`${s.tickDot} ${x.met ? s.tickMet : ""} ${x.today ? s.tickToday : ""}`} aria-hidden="true">{x.met ? "✓" : letters[i]}</span>
                  <span className={s.srOnly}>{fmtDate(x.date, { style: "weekday" })}: {x.met ? H("goal.met", "goal met") : x.future ? H("goal.future", "still to come") : H("goal.notMet", "{{m}} minutes", { m: Math.round(x.minutes) })}</span>
                </li>
              ))}
            </ol>
          )}
          <Button variant="ghost" size="sm" onClick={() => go("family", { edit: "goal" })}>{g ? H("goal.edit", "Change") : H("goal.set", "Set a goal")}</Button>
          {g && goal.data.goal?.reward && (
            <p className={`${s.reward} ${s.startReward}`}>{goal.data.goal.rewardEmoji || "🎁"} {g.reached ? H("goal.rewardWon", "Reward earned: {{r}}", { r: goal.data.goal.reward }) : H("goal.reward", "When the goal is reached: {{r}}", { r: goal.data.goal.reward })}</p>
          )}
        </section>
      )}

      {recent && !celebrated && (
        <div className={s.card} role="status" style={{ background: "var(--d-good-soft)" }}>
          <div className={s.spread}>
            <span style={{ fontSize: "1.1rem" }}><span aria-hidden="true" style={{ fontSize: "1.6rem", marginRight: 8 }}>{recent.icon}</span>
              {H("celebrate", "{{name}} reached a milestone: {{what}}!", { name: first, what: t(`parent.milestone.${recent.key}`, { defaultValue: recent.text }) })}</span>
            <Button variant="ghost" size="sm" onClick={() => setCelebrated(true)}>{H("nice", "Lovely!")}</Button>
          </div>
        </div>
      )}

      <WaitingSchools schools={schools} />

      <button type="button" className={s.detailsBtn} aria-expanded={open} aria-controls="p-details" data-sound="toggle" onClick={toggle}>
        {open ? T("less", "Hide the details") : T("more", "See more details")} <FaChevronDown aria-hidden="true" className={open ? s.detailsOpen : undefined} />
      </button>
      <div id="p-details" className={s.details} hidden={!open}>
        {open && (
          <Suspense fallback={<Skeleton variant="chart" />}>
            <ParentHomeDetails api={api} child={child} go={go} />
          </Suspense>
        )}
      </div>
    </>
  );
}
