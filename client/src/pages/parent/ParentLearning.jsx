import { lazy, Suspense, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  TimeRangeBar, useTimeRange, ChartCard, SubjectModuleMatrix, SkillMap, TrendLine, Button, toTable,
  fmtDuration, fmtPercent, fmtDate, subjectLabel, moduleLabel, SubTabs, SubPanel, usePane, EmptyState, Skeleton,
} from "../../components/dashboard";
import { EvidencePanel } from "../../components/learning/evidence";
import { useLoad, rangeQuery, matrixCells, masteryKey, frac } from "./parentApi";
import QuestionReview from "./QuestionReview";
import { FaMapSigns, FaChartLine, FaRobot, FaListAlt, FaFileAlt } from "react-icons/fa";
import { BackLink, CardTitle, MoreList } from "./parentBits";
import AdultFindings from "../../ar/insights/AdultFindings";
import { useFindings } from "../../ar/insights/useFindings";
import { periodLine } from "../../ar/insights/format.js";
import ParentPlan from "./ParentPlan";
import s from "./parent.module.css";

// The engine's skill map (mastered / review due / practising / worth more practice): its own chunk.
const SkillMapPanel = lazy(() => import("../../insights-dash/SkillMapPanel"));

const LEVEL = { notStarted: 0, learning: 1, practising: 2, mastered: 3 };
// Trend values are whole percentages (0-100), as the server sends them.
const pctFmt = (v) => (v == null ? "—" : `${Math.round(v)} %`);
const cap = (x) => (x ? x.charAt(0).toUpperCase() + x.slice(1) : "");

// Learning in depth (PAR-030..036), one sub-tab each so every view fits a screen: subjects, the exact
// questions, growth (GET /children/:id/learning → evidence), and under "More" the skills, trends, AI
// Teacher and games, the plan and the reports. A tile opens "Questions" filtered to that area.
const PANES = ["subjects", "questions", "growth", "more", "skills", "progress", "extras", "plan"];
const IN_MORE = ["skills", "progress", "extras", "plan"];
const NO_RANGE = ["growth", "plan", "more"];
export default function ParentLearning({ api, child, go }) {
  const { t, i18n } = useTranslation();
  const T = (k, d, o) => t(`parent.learn.${k}`, { defaultValue: d, ...o });
  const tr = useTimeRange({ defaultRange: "month", defaultCmp: "prev" });
  const [pane, setPane] = usePane(PANES);
  const [params] = useSearchParams();
  const subject = params.get("subject");
  const module = params.get("module");
  const base = `/children/${child._id}`;
  const q = rangeQuery(tr);
  const mx = useLoad(api.get, `${base}/analytics/matrix?${q}`);
  const sk = useLoad(api.get, `${base}/analytics/skills?${q}`);
  const trn = useLoad(api.get, `${base}/analytics/trends?${q}`);
  const src = useLoad(api.get, `${base}/analytics/sources?${q}`);
  const ai = useLoad(api.get, `${base}/analytics/ai-teacher?${q}`);
  const ar = useLoad(api.get, `${base}/analytics/ar?${q}`);
  // Evidence is the learner's whole history (baseline vs now), not the picked period.
  const lrn = useLoad(api.get, pane === "growth" ? `${base}/learning` : null);
  // Skills: the learner's current state, whatever the period (…/insights carries the skill map).
  const ins = useLoad(api.get, pane === "skills" ? `${base}/insights?days=28` : null);
  const first = child.name.split(" ")[0];
  // Camera-game findings for the picked period vs the one before it (ar/insights/findings.js):
  // the server sends this child's rounds of both periods with GET …/analytics/ar.
  const cam = useFindings(ar.data?.findings);
  const camPlayed = (cam.result?.totals.current.played || 0) + (cam.result?.totals.previous.played || 0);

  const cells = useMemo(() => matrixCells(mx.data?.matrix), [mx.data]);
  const skills = useMemo(() => (sk.data?.groups || []).flatMap((g) => g.skills.map((x) => ({
    id: x.key,
    topic: subjectLabel(t, g.subject),
    label: sk.data.level === "topic" ? x.label : moduleLabel(t, x.module),
    level: LEVEL[masteryKey(x.mastery)],
    prevLevel: LEVEL[masteryKey(x.then?.mastery)],
    subject: g.subject, module: x.module,
  }))), [sk.data, t]);

  const trendPts = (trn.data?.points || []).map((p) => ({ x: p.key, value: p.firstTryAccuracy }));
  const speedPts = (trn.data?.points || []).map((p) => ({ x: p.key, value: p.avgTimeSec }));
  const indepPts = (trn.data?.points || []).map((p) => ({ x: p.key, value: p.independence }));
  const cur = trn.data?.current;

  const srcRows = src.data ? [
    { key: "practice", icon: "🌿", label: T("src.practice", "Relaxed practice"), ...src.data.sources.practice },
    { key: "warrior", icon: "⏱️", label: T("src.warrior", "Warrior (timed)"), ...src.data.sources.warrior },
    { key: "test", icon: "📝", label: T("src.test", "Teacher tests"), ...src.data.sources.test },
  ] : [];

  return (
    <>
      <div className={s.pageHead}>
        <div>
          <h1>{T("title", "{{name}}'s learning", { name: first })}</h1>
        </div>
      </div>
      <SubTabs label={T("tabs", "Learning in depth")} value={IN_MORE.includes(pane) ? "more" : pane} onChange={setPane}
        tabs={[
          { id: "subjects", label: T("tab.subjects", "Subjects") },
          { id: "questions", label: T("tab.questions", "Questions") },
          { id: "growth", label: t("evidence.tab", "Growth") },
          { id: "more", label: t("parent.more.tab", { defaultValue: "More" }) },
        ]}
        actions={NO_RANGE.includes(pane) ? null : <TimeRangeBar value={tr} ranges={["week", "month", "year", "custom"]} showCompare compact />} />

      {IN_MORE.includes(pane) && <BackLink onClick={() => setPane("more")}>{t("parent.more.tab", { defaultValue: "More" })}</BackLink>}
      <SubPanel id="more" value={pane}>
        <MoreList items={[
          { key: "reports", icon: FaFileAlt, title: t("parent.nav.reports", { defaultValue: "Reports" }), text: t("parent.more.reports", { defaultValue: "To keep, print or share" }), onClick: () => go("reports") },
          { key: "skills", icon: FaMapSigns, title: T("tab.skills", "Skills"), text: t("parent.more.skills", { defaultValue: "What {{name}} knows and what comes next", name: first }), onClick: () => setPane("skills") },
          { key: "progress", icon: FaChartLine, title: T("tab.progress", "Progress"), text: t("parent.more.progress", { defaultValue: "How it changes over time" }), onClick: () => setPane("progress") },
          { key: "extras", icon: FaRobot, title: T("tab.extras", "AI Teacher and games"), text: t("parent.more.extras", { defaultValue: "Lessons and camera games" }), onClick: () => setPane("extras") },
          { key: "plan", icon: FaListAlt, title: T("tab.plan", "Learning plan"), text: t("parent.more.plan", { defaultValue: "Level, pace and goals" }), onClick: () => setPane("plan") },
        ]} />
      </SubPanel>

      <SubPanel id="growth" value={pane}>
        {lrn.code === "LINK_NOT_VERIFIED" && !lrn.data ? (
          <div className={s.card}>
            <EmptyState icon="🔗" title={t("evidence.unverifiedTitle", "Confirm the link first")}
              text={t("evidence.unverifiedText", { defaultValue: "Once the link to {{name}} is confirmed with a code or by the school, you can see how they are growing here.", name: first })} />
          </div>
        ) : (
          <EvidencePanel key={child._id} evidence={lrn.data?.evidence} name={first} loading={lrn.loading} error={lrn.error} onRetry={lrn.reload} />
        )}
      </SubPanel>

      <SubPanel id="subjects" value={pane}>
        <ChartCard title={T("matrix", "Which areas are strong, and which need practice?")}
          answer={cells.some((c) => c.answered) ? T("matrixAnswer", "Tap a tile to see the questions from that area.") : undefined}
          info={T("matrixInfo", "Colour: mastery level. Number: share of right answers. Mastered = 80 % or more over at least 5 answers.")}
          loading={mx.loading} error={mx.error} onRetry={mx.reload} table={toTable.matrix(cells, t)}
          empty={mx.data && !cells.some((c) => c.answered) && { title: T("matrixEmpty", "No answers in this period") }}>
          <SubjectModuleMatrix cells={cells} onSelect={(sub, mod) => go("learning", { subject: sub, module: mod, pane: "questions", show: null })} />
        </ChartCard>
      </SubPanel>

      <SubPanel id="skills" value={pane}>
        <Suspense fallback={<Skeleton variant="chart" />}>
          <SkillMapPanel data={ins.data?.insights} loading={ins.loading} error={ins.error} name={first} audience="parent" />
        </Suspense>
        {/* The older view by area uses a simpler rule (80 % over 5 answers), so it stays folded away under the skill map. */}
        <details className={s.card}>
          <summary style={{ minHeight: 44, display: "flex", alignItems: "center", fontWeight: 700, cursor: "pointer" }}>{T("skillsAreasOpen", "By area (Listen, Read, Write, Speak): then and now")}</summary>
        <ChartCard title={T("skillsAreas", "By area: then and now")}
          info={<>{sk.data?.level === "topic"
            ? T("skillsTopic", "Grouped by topic. Switch on “then vs now” to compare with the start of the period.")
            : T("skillsAreas2", "Share of right answers in each area, with a simpler rule than the skill map above: mastered here means 80 % or more right over at least 5 answers. Switch on “then vs now” to compare with the start of the period.")}{" "}{T("skillsInfo", "Now: the last 30 days. Then: the 30 days before the period started.")}</>}
          loading={sk.loading} error={sk.error} onRetry={sk.reload} table={toTable.skills(skills, t)}>
          <SkillMap skills={skills} onSelect={(x) => go("learning", { subject: x.subject, module: x.module, pane: "questions", show: null })} />
        </ChartCard>
        </details>
      </SubPanel>

      <SubPanel id="progress" value={pane}>
        <div className={s.grid3}>
          <ChartCard title={T("firstTry", "Right on the first try?")} answer={cur?.firstTryAccuracy != null ? fmtPercent(cur.firstTryAccuracy / 100) : undefined}
            info={T("firstTryInfo", "Answers right on the first attempt, divided by all answers.")} loading={trn.loading} table={toTable.trend(trendPts, t, { unit: "pts" })}
            empty={trn.data && !trendPts.length && true}>
            <TrendLine data={trendPts} unit="%" yFormat={pctFmt} height={180} />
          </ChartCard>
          <ChartCard title={T("speed", "How long per question?")} answer={cur?.avgTimeSec != null ? T("secs", "{{n}} seconds on average", { n: cur.avgTimeSec }) : undefined}
            info={T("speedInfo", "Average time from seeing a question to answering it. Faster is not always better: careful is good too.")} loading={trn.loading} table={toTable.trend(speedPts, t, { unit: "s" })}
            empty={trn.data && !speedPts.length && true}>
            <TrendLine data={speedPts} unit="s" height={180} />
          </ChartCard>
          <ChartCard title={T("indep", "Working without hints?")} answer={cur?.independence != null ? fmtPercent(cur.independence / 100) : undefined}
            info={T("indepInfo", "Answers given without asking for a hint.")} loading={trn.loading} table={toTable.trend(indepPts, t, { unit: "pts" })}
            empty={trn.data && !indepPts.length && true}>
            <TrendLine data={indepPts} unit="%" yFormat={pctFmt} height={180} />
          </ChartCard>
        </div>
        {trn.data?.summary && <p className={s.notice}><strong>{first}</strong> {trn.data.summary.charAt(0).toLowerCase() + trn.data.summary.slice(1)}</p>}

        <section className={s.card} aria-labelledby="p-src-h">
          <div className={s.cardHead}><CardTitle id="p-src-h" info={T("srcWhy", "Kept apart so a timed score never looks like a drop in ability.")}>{T("srcTitle", "Practice, Warrior rounds and tests")}</CardTitle></div>
          <div className={s.grid3}>
            {srcRows.map((r) => (
              <div key={r.key} className={s.src}>
                <span aria-hidden="true" style={{ fontSize: "1.4rem" }}>{r.icon}</span>
                <strong>{r.label}</strong>
                <span className={s.srcBig}>{r.accuracy != null ? fmtPercent(frac(r.accuracy)) : "—"}</span>
                <span className={s.muted}>{r.answered ? T("srcN", "{{n}} answers · {{s}} s each", { n: r.answered, s: r.avgTimeSec ?? "—" }) : r.key === "test" ? T("srcTestNone", "No teacher tests yet") : T("srcNone", "None in this period")}</span>
              </div>
            ))}
          </div>
          {src.data?.note && <p className={s.notice} style={{ marginBottom: 0 }}>{T("srcNote", src.data.note)}</p>}
        </section>
      </SubPanel>

      <SubPanel id="questions" value={pane}>
        <QuestionReview api={api} child={child} subject={subject} module={module} show={params.get("show")} onClear={() => go("learning", { subject: null, module: null, show: null })} />
      </SubPanel>

      <SubPanel id="extras" value={pane}>
        {cam.result && camPlayed > 0 && (
          <section className={s.card} aria-labelledby="p-arf-h" style={{ marginBottom: 14 }}>
            <div className={s.cardHead}>
              <CardTitle id="p-arf-h" info={T("arFindings.how", "Understanding and movement are always shown separately. A change only counts when it is bigger than the normal ups and downs of play, and nothing is said about a skill before {{name}} has played it a few times. These describe play, not a diagnosis.", { name: first })}>{T("arFindings.title", "Camera games: what we noticed")}</CardTitle>
              <span className={s.pill}>{T("arFindings.vs", "This period vs the one before")}</span>
            </div>
            <p className={`${s.muted} ${s.small}`} style={{ marginTop: 0 }}>{periodLine(cam.result, t, i18n.language)}</p>
            <AdultFindings result={cam.result} names={cam.names} where="home" />
          </section>
        )}
        <div className={s.grid2}>
          <section className={s.card} aria-labelledby="p-ai-h">
            <div className={s.cardHead}>
              <CardTitle id="p-ai-h" info={T("aiWhy", "Topics explored. We keep the topic only, never what your child typed or said.")}>{T("ai", "AI Teacher")}</CardTitle>
              {ai.data?.minutes > 0 && <span className={s.pill}>{fmtDuration(ai.data.minutes)}</span>}
            </div>
            {ai.data?.topics?.length ? (
              <>
                <ul className={s.list}>
                  {ai.data.topics.slice(0, 8).map((x) => (
                    <li key={x.topic}><span>{x.title}<br /><span className={`${s.muted} ${s.small}`}>{x.subject} · {fmtDate(String(x.lastAt).slice(0, 10), { style: "short" })}</span></span><strong>{fmtDuration(x.minutes)}</strong></li>
                  ))}
                </ul>
              </>
            ) : (
              <p className={s.muted}>{T("aiNone", "No AI Teacher lessons in this period. Try asking it a question together!")}</p>
            )}
          </section>

          <section className={s.card} aria-labelledby="p-ar-h">
            <div className={s.cardHead}>
              <CardTitle id="p-ar-h" info={ar.data?.sessions ? T("arDisclaimer", ar.data.disclaimer) : null}>{T("ar", "Movement and focus games")}</CardTitle>
              {ar.data?.sessions > 0 && <span className={s.pill}>{T("arN", "{{n}} games", { n: ar.data.sessions })}</span>}
            </div>
            {ar.data?.sessions ? (
              <>
                <ul className={s.list}>
                  {ar.data.notes.map((n) => <li key={n.key}><span>✨ {t(`parent.ar.${n.key}`, { defaultValue: n.text })}</span></li>)}
                  {(() => { const w = ar.data.weeks[ar.data.weeks.length - 1]; return w ? (
                    <>
                      <li><span>{T("arAcc", "Hit the right target")}</span><strong>{w.accuracy != null ? `${Math.round(w.accuracy)} %` : "—"}</strong></li>
                      <li><span>{T("arReact", "Typical reaction time")}</span><strong>{w.reactionMs != null ? T("arSec", "{{n}} s", { n: (w.reactionMs / 1000).toFixed(1) }) : "—"}</strong></li>
                      <li><span>{T("arSteady", "Steady, direct movements")}</span><strong>{w.steadiness != null ? `${w.steadiness} %` : "—"}</strong></li>
                    </>) : null; })()}
                  {ar.data.games.slice(0, 3).map((g) => <li key={g.gameId}><span>🎮 {g.title}</span><span className={s.muted}>{g.sessions === 1 ? T("arOnce", "once") : T("arPlays", "{{n}} times", { n: g.sessions })}</span></li>)}
                </ul>
              </>
            ) : (
              <p className={s.muted}>{T("arNone", "No camera games in this period.")}</p>
            )}
            <Button variant="ghost" size="sm" to="/games/ar">{T("arOpen", "Open the games")}</Button>
          </section>
        </div>
      </SubPanel>
      <SubPanel id="plan" value={pane}>
        <ParentPlan api={api} child={child} />
      </SubPanel>
      {!NO_RANGE.includes(pane) && <p className={`${s.muted} ${s.small}`}>{cap(T("periodNote", "showing {{from}} to {{to}}", { from: fmtDate(tr.from, { style: "short" }), to: fmtDate(tr.to, { style: "short" }) }))}</p>}
    </>
  );
}
