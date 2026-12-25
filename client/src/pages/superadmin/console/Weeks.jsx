// Return and learning by week (OPS-008): do learners come back, and do they learn? The
// daily `platform.weeks` job works the figures out from Learnigo's own records and stores
// one row per week; this page only reads them. Every percentage has its counts beside it
// (small numbers mislead), and each card's (i) gives the exact definition, which comes
// from the server (utils/metrics.js) so the words and the code never drift apart.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, ChartCard, DataTable, InfoTip, TrendLine, fmtNumber, fmtPercent } from "../../../components/dashboard";
import { dateTime, useConsoleApi, useLoad } from "./api";
import { Loadable, Notice, Panel, Segmented } from "./ui";
import s from "./console.module.css";

const BANDS = [["all", "All"], ["child", "Child"], ["teen", "Teen"], ["adult", "Adult"], ["unknown", "Not given"]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default function Weeks({ role }) {
  const { t, i18n } = useTranslation();
  const api = useConsoleApi();
  const [n, setN] = useState(13);
  const w = useLoad(`/platform/weeks?weeks=${n}`);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const W = w.data;
  const rows = W?.weeks || []; // newest first
  const defs = W?.definitions || {};
  const help = (...keys) => keys.map((k) => defs[k]?.help).filter(Boolean).join(" ");
  const canRun = role === "owner" || role === "engineer";

  // "5 of 12 · 42 %": a share is never shown without the counts it comes from.
  const share = (num, den) => (den ? `${t("sa.wk.of", "{{n}} of {{d}}", { n: fmtNumber(num), d: fmtNumber(den) })} · ${fmtPercent(num / den)}` : "—");
  const weekLabel = (r) => {
    // The full year: "Nov 30, 26" read like a day number.
    const d = new Date(`${r.week}T12:00:00Z`).toLocaleDateString(i18n.language || undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    return r.partial ? t("sa.wk.soFar", "{{date}} (so far)", { date: d }) : d;
  };
  const weekCol = { key: "week", label: t("sa.wk.week", "Week"), render: weekLabel };
  const table = (caption, columns) => <DataTable caption={caption} rows={rows} getRowKey={(r) => r.week} columns={[weekCol, ...columns]} />;

  const recompute = async () => {
    setBusy(true); setMsg("");
    try {
      const { runId } = await api.post("/ops/jobs/platform.weeks/run");
      for (let i = 0; i < 120; i++) {
        await sleep(1000);
        const { run } = await api.get(`/ops/jobs/runs/${runId}`);
        if (run.status === "failed") throw new Error(run.error || t("sa.wk.failed", "failed"));
        if (run.status === "done") break;
      }
      await w.reload({ quiet: true });
    } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  };

  const full = rows.find((r) => !r.partial);
  const trend = [...rows].reverse().map((r) => ({ x: r.week, value: r.learningWeeks?.both ?? 0 }));

  return (
    <div className={s.stack}>
      <Panel
        title={t("sa.wk.title", "Return and learning, by week")}
        sub={<>
          {W?.computedAt ? t("sa.wk.sub", "Worked out every day from Learnigo's own records, with no outside tool. Demo, test and staff accounts are left out. Last worked out: {{when}}.", { when: dateTime(W.computedAt) }) : t("sa.wk.never", "Not worked out yet: it runs once a day.")}
          {" "}<InfoTip label={t("sa.wk.defs", "Definitions")}>{help("week", "learningDay")}</InfoTip>
        </>}
        actions={<>
          <Segmented label={t("sa.wk.range", "Weeks shown")} value={n} onChange={setN} options={[8, 13, 26, 52].map((k) => ({ key: k, label: t("sa.wk.nWeeks", "{{n}} weeks", { n: k }) }))} />
          {canRun && <Button size="sm" variant="soft" disabled={busy} onClick={recompute}>{busy ? t("sa.jobs.running", "Running…") : t("sa.jobs.run", "Run now")}</Button>}
        </>}
      >
        <Notice tone="alert" onClose={() => setMsg("")}>{msg}</Notice>
      </Panel>
      <Loadable state={w} empty={W && !rows.length && { title: t("sa.wk.none", "No weeks stored yet."), text: canRun ? t("sa.wk.noneRun", "Press \"Run now\" to work them out.") : undefined }}>
        <ChartCard
          title={t("sa.wk.northQ", "How many learners had a learning week?")}
          answer={full ? t("sa.wk.northA", "Last full week: {{n}} of {{d}} active learners ({{p}}).", { n: fmtNumber(full.learningWeeks.both), d: fmtNumber(full.active), p: full.active ? fmtPercent(full.learningWeeks.both / full.active) : "—" }) : ""}
          info={help("learningWeeks")}
          table={{ caption: t("sa.wk.northQ", "How many learners had a learning week?"), rows, getRowKey: (r) => r.week, columns: [
            weekCol,
            { key: "lw", label: t("sa.wk.col.learningWeeks", "Learning weeks"), align: "end", render: (r) => share(r.learningWeeks.both, r.active) },
            { key: "tp", label: t("sa.wk.col.threePlus", "3+ learning days"), align: "end", render: (r) => share(r.learningWeeks.threePlus, r.active) },
            { key: "mv", label: t("sa.wk.col.moved", "Moved a skill forward"), align: "end", render: (r) => share(r.learningWeeks.movedForward, r.active) },
            { key: "left", label: t("sa.wk.col.left", "Left out: demo, staff"), align: "end", render: (r) => `${r.excluded?.demo ?? 0}, ${r.excluded?.staff ?? 0}` },
          ] }}
        >
          <TrendLine data={trend} unit={t("sa.unit.learners", "learners")} />
        </ChartCard>
        <div className={s.gridAuto}>
          <ChartCard title={t("sa.wk.newQ", "Do new learners come back?")} info={help("newLearners", "returned")}>
            {table(t("sa.wk.newQ", "Do new learners come back?"), [
              { key: "new", label: t("sa.wk.col.new", "New learners"), align: "end", render: (r) => fmtNumber(r.newLearners) },
              ...[0, 1, 2].map((i) => ({
                key: `d${i}`, label: t("sa.wk.col.day", "Back on day {{n}}", { n: rows[0]?.returned?.[i]?.day ?? [1, 7, 30][i] }), align: "end",
                render: (r) => { const x = r.returned?.[i]; if (!x) return "—"; return x.pending && !x.eligible ? t("sa.wk.toCome", "{{n}} to come", { n: x.pending }) : `${share(x.back, x.eligible)}${x.pending ? ` (${t("sa.wk.toCome", "{{n}} to come", { n: x.pending })})` : ""}`; },
              })),
            ])}
          </ChartCard>
          <ChartCard title={t("sa.wk.daysQ", "How many days a week do learners learn?")} info={help("learningDay", "learningDays")}>
            {table(t("sa.wk.daysQ", "How many days a week do learners learn?"), [
              { key: "learners", label: t("sa.learners", "Learners"), align: "end", render: (r) => fmtNumber(r.learningDays.learners) },
              { key: "days", label: t("sa.wk.col.days", "Learning days"), align: "end", render: (r) => fmtNumber(r.learningDays.days) },
              { key: "per", label: t("sa.wk.col.perLearner", "Per learner"), align: "end", render: (r) => (r.learningDays.learners ? fmtNumber(r.learningDays.days / r.learningDays.learners, { digits: 1 }) : "—") },
            ])}
          </ChartCard>
          <ChartCard title={t("sa.wk.roundsQ", "Are rounds finished?")} info={help("rounds")}>
            {table(t("sa.wk.roundsQ", "Are rounds finished?"), [
              { key: "started", label: t("sa.wk.col.started", "Started"), align: "end", render: (r) => fmtNumber(r.rounds.started) },
              { key: "finished", label: t("sa.wk.col.finished", "Finished"), align: "end", render: (r) => share(r.rounds.finished, r.rounds.started) },
              { key: "all", label: t("sa.wk.col.allGames", "Finished, all games"), align: "end", render: (r) => fmtNumber(r.rounds.completed) },
            ])}
          </ChartCard>
          <ChartCard title={t("sa.wk.reviewsQ", "Are reviews right first time?")} info={help("reviews")}>
            {table(t("sa.wk.reviewsQ", "Are reviews right first time?"), [
              { key: "due", label: t("sa.wk.col.reviews", "Reviews due"), align: "end", render: (r) => fmtNumber(r.reviews.due) },
              { key: "first", label: t("sa.wk.col.firstTry", "Right first time"), align: "end", render: (r) => share(r.reviews.firstTry, r.reviews.due) },
            ])}
          </ChartCard>
          <ChartCard title={t("sa.wk.minutesQ", "How long is a visit?")} info={help("minutesPerVisit")}>
            {table(t("sa.wk.minutesQ", "How long is a visit?"), BANDS.map(([band, label]) => ({
              key: band, label: t(`sa.wk.band.${band}`, label), align: "end",
              render: (r) => { const x = (r.minutesPerVisit || []).find((m) => m.band === band); return x?.visits ? t("sa.wk.median", "{{m}} min · {{n}} visits", { m: fmtNumber(x.median, { digits: 1 }), n: fmtNumber(x.visits) }) : "—"; },
            })))}
          </ChartCard>
          <ChartCard title={t("sa.wk.quietQ", "Do learners learn in quiet hours?")} info={help("quietHours")}>
            {table(t("sa.wk.quietQ", "Do learners learn in quiet hours?"), [
              { key: "visits", label: t("sa.wk.col.visits", "Visits"), align: "end", render: (r) => fmtNumber(r.quietHours.visits) },
              { key: "in", label: t("sa.wk.col.inQuiet", "In quiet hours"), align: "end", render: (r) => share(r.quietHours.inQuiet, r.quietHours.visits) },
              { key: "fam", label: t("sa.wk.col.family", "By the family's own hours"), align: "end", render: (r) => share(r.quietHours.familyInQuiet, r.quietHours.familyVisits) },
            ])}
          </ChartCard>
        </div>
      </Loadable>
    </div>
  );
}
