import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  TimeRangeBar, useTimeRange, KpiTile, ChartCard, StackedBars, Timeline, Button, toTable, fmtDuration,
  SubTabs, SubPanel, usePane,
} from "../../components/dashboard";
import { useLoad } from "./parentApi";
import { eventsToTimeline } from "./timelineMap";
import s from "./parent.module.css";

const DEVICE_LABEL = { phone: "Phone", tablet: "Tablet", desktop: "Computer", unknown: "Other" };

// Usage (PAR-040..042) in three sub-tabs: screen time, the activity log, and gentle healthy-use settings.
const PANES = ["time", "log", "limits"];
export default function ParentActivity({ api, child, onChanged }) {
  const { t } = useTranslation();
  const T = (k, d, o) => t(`parent.act.${k}`, { defaultValue: d, ...o });
  const tr = useTimeRange({ defaultRange: "week", defaultCmp: "none" });
  const [pane, setPane] = usePane(PANES);
  const base = `/children/${child._id}`;
  const q = `from=${tr.from}&to=${tr.to}`;
  const st = useLoad(api.get, `${base}/analytics/screen-time?${q}`);
  const tl = useLoad(api.get, `${base}/analytics/timeline?${q}&limit=500`);
  const [subject, setSubject] = useState("all");
  const [device, setDevice] = useState("all");
  const [exporting, setExporting] = useState(false);
  const first = child.name.split(" ")[0];

  const rows = useMemo(() => (tl.data?.events || []).filter((e) => (subject === "all" || e.subject === subject) && (device === "all" || e.device === device)), [tl.data, subject, device]);
  const events = useMemo(() => eventsToTimeline(rows, t), [rows, t]);
  const d = st.data;
  const bars = (d?.series?.points || []).map((p) => ({ x: p.key, english: p.bySubject?.english || 0, maths: p.bySubject?.maths || 0, science: p.bySubject?.science || 0 }));
  const devices = Object.entries(d?.devices || {}).sort((a, b) => b[1] - a[1]);
  const deviceTotal = devices.reduce((a, [, n]) => a + n, 0);

  const exportCsv = async () => {
    setExporting(true);
    await api.download(`${base}/activity.csv?${q}`, "learnigo-activity.csv");
    setExporting(false);
  };

  return (
    <>
      <div className={s.pageHead}>
        <div>
          <h1>{T("title", "When and how {{name}} uses Learnigo", { name: first })}</h1>
          <p>{T("sub", "Screen time, every session, and gentle limits if you want them.")}</p>
        </div>
      </div>
      <SubTabs label={T("tabs", "Activity")} value={pane} onChange={setPane}
        tabs={[
          { id: "time", label: T("tab.time", "Screen time"), short: T("tab.timeShort", "Time") },
          { id: "log", label: T("tab.log", "Activity log"), short: T("tab.logShort", "Log") },
          { id: "limits", label: T("tab.limits", "Healthy use"), short: T("tab.limitsShort", "Limits") },
        ]}
        actions={pane !== "limits" && <TimeRangeBar value={tr} ranges={["day", "week", "month", "custom"]} showCompare={false} compact />} />

      <SubPanel id="time" value={pane}>
        <ScreenLimit key={`${child._id}-${child.healthyUse?.dailyLimitMin || 0}`} api={api} child={child} onChanged={onChanged} />
        <div className={s.kpis}>
          <KpiTile loading={st.loading && !d} label={T("total", "Total time")} value={d ? fmtDuration(d.minutes) : null} />
          <KpiTile loading={st.loading && !d} label={T("perDay", "Per learning day")} value={d?.avgPerActiveDay != null ? fmtDuration(d.avgPerActiveDay) : null} helpText={T("perDayHelp", "Average on the days with learning.")} />
          <KpiTile loading={st.loading && !d} label={T("longestDay", "Longest day")} value={d?.longestDay != null ? fmtDuration(d.longestDay) : null} />
          <KpiTile loading={st.loading && !d} label={T("longestSession", "Longest session")} value={d?.longestSession ? fmtDuration(d.longestSession.minutes) : null} helpText={d?.longestSession?.what} />
          <KpiTile loading={st.loading && !d} label={T("late", "Late-evening days")} value={d ? d.lateEveningDays : null}
            tone={d?.lateEveningDays > 2 ? "attention" : "neutral"} helpText={T("lateHelp", "Days with learning after 9 pm or before 6 am.")} />
          <KpiTile loading={st.loading && !d} label={T("devices", "Devices")} value={devices.length ? devices.map(([k]) => T(`dev.${k}`, DEVICE_LABEL[k] || k)).join(", ") : null} />
        </div>

        <div className={devices.length ? s.split : undefined}>
          <ChartCard title={T("dailyTitle", "How much time each day?")} answer={d ? T("dailyAnswer", "{{t}} over {{n}} learning days", { t: fmtDuration(d.minutes), n: d.activeDays }) : undefined}
            loading={st.loading} error={st.error} onRetry={st.reload} table={toTable.stacked(bars, t)}
            empty={d && !d.minutes && { title: T("none", "No learning in this period") }}>
            <StackedBars data={bars} unit="min" goal={child.healthyUse?.dailyLimitMin || undefined} />
          </ChartCard>

          {devices.length > 0 && (
            <section className={`${s.card} ${s.devices}`} aria-labelledby="p-dev-h">
              <div className={s.cardHead}><h2 id="p-dev-h">{T("devTitle", "Which devices?")}</h2></div>
              <ul className={s.list}>
                {devices.map(([k, n]) => <li key={k}><span>{T(`dev.${k}`, DEVICE_LABEL[k] || k)}</span><strong>{Math.round((n / deviceTotal) * 100)} %</strong></li>)}
              </ul>
            </section>
          )}
        </div>
      </SubPanel>

      <SubPanel id="log" value={pane}>
        <ChartCard title={T("logTitle", "Activity log")} answer={tl.data ? T("logAnswer", "{{n}} activities, newest first", { n: events.length }) : undefined}
          loading={tl.loading} error={tl.error} onRetry={tl.reload}
          actions={<Button variant="ghost" size="sm" onClick={exportCsv} disabled={exporting}>{exporting ? T("exporting", "Preparing…") : T("csv", "Download CSV")}</Button>}
          empty={tl.data && !events.length && { title: T("logEmpty", "Nothing to show"), text: subject !== "all" || device !== "all" ? T("logEmptyFilter", "Try another filter.") : T("logEmptyText", "Sessions appear here as {{name}} learns.", { name: first }) }}>
          <div className={s.row} style={{ marginBottom: 12 }}>
            <label className={s.field} style={{ flex: "1 1 160px" }}>{T("fSubject", "Subject")}
              <select className={s.select} value={subject} onChange={(e) => setSubject(e.target.value)}>
                <option value="all">{T("all", "All")}</option>
                <option value="english">English</option><option value="maths">Maths</option><option value="science">Science</option>
              </select>
            </label>
            <label className={s.field} style={{ flex: "1 1 160px" }}>{T("fDevice", "Device")}
              <select className={s.select} value={device} onChange={(e) => setDevice(e.target.value)}>
                <option value="all">{T("all", "All")}</option>
                {["phone", "tablet", "desktop"].map((k) => <option key={k} value={k}>{T(`dev.${k}`, DEVICE_LABEL[k])}</option>)}
              </select>
            </label>
          </div>
          <div className={s.logScroll}><Timeline events={events} /></div>
        </ChartCard>
      </SubPanel>

      <SubPanel id="limits" value={pane}>
        <ScreenLimit key={`${child._id}-${child.healthyUse?.dailyLimitMin || 0}`} api={api} child={child} onChanged={onChanged} />
        <HealthyUse api={api} child={child} onChanged={onChanged} />
      </SubPanel>
    </>
  );
}

// The daily screen-time limit (PAR-042), the first thing on the Activity tab: pick a limit,
// see today's minutes against it, and give "15 more minutes today". When the time is up the
// child sees a friendly "see you tomorrow" screen on lessons, games, the AI Teacher, Shorts
// and Together (components/family/FamilyLayer.jsx). Saved on the server for every guardian.
const LIMITS = [0, 15, 30, 45, 60, 90, 120];
function ScreenLimit({ api, child, onChanged }) {
  const { t } = useTranslation();
  const T = (k, d, o) => t(`parent.limit.${k}`, { defaultValue: d, ...o });
  const today = useLoad(api.get, `/children/${child._id}/screen-time/today`);
  const saved = child.healthyUse?.dailyLimitMin || 0;
  const [limit, setLimit] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const first = child.name.split(" ")[0];
  const h = today.data?.healthy;
  const options = LIMITS.includes(saved) ? LIMITS : [...LIMITS, saved].sort((a, b) => a - b);

  const save = async (value) => {
    const v = Number(value) || 0;
    const cur = child.healthyUse || {};
    setLimit(v); setBusy(true); setMsg(null);
    const r = await api.patch(`/children/${child._id}/settings`, { healthyUse: { dailyLimitMin: v, breakEveryMin: cur.breakEveryMin || 0, quietStart: cur.quietStart || "", quietEnd: cur.quietEnd || "" } });
    setBusy(false);
    if (!r.success) { setLimit(saved); setMsg({ ok: false, text: r.message }); return; }
    setMsg({ ok: true, text: v ? T("savedOn", "Saved. {{name}} can learn for {{t}} a day.", { name: first, t: fmtDuration(v) }) : T("savedOff", "Saved. There is no daily limit now.") });
    today.reload();
    onChanged?.();
  };
  const giveMore = async () => {
    setBusy(true); setMsg(null);
    const r = await api.post(`/children/${child._id}/screen-time/extra`, { minutes: 15 });
    setBusy(false);
    setMsg(r.success ? { ok: true, text: T("moreDone", "{{name}} has 15 more minutes today.", { name: first }) } : { ok: false, text: r.message });
    if (r.success) today.reload();
  };

  const used = h?.todayMinutes ?? null;
  const allowed = limit ? (h?.dailyLimitMin === limit ? h.allowedMin : limit) : 0;
  const share = allowed && used != null ? Math.min(1, used / allowed) : 0;
  return (
    <section className={`${s.card} ${s.limitCard}`} aria-labelledby="p-limit-h">
      <div className={s.cardHead}><h2 id="p-limit-h">{T("title", "Daily screen time")}</h2></div>
      <p className={`${s.muted} ${s.small}`} style={{ marginTop: 0 }}>
        {T("why", "Pick how long {{name}} can learn each day. When the time is up, {{name}} sees a friendly “see you tomorrow” screen on lessons, games, the AI Teacher, Shorts and Together.", { name: first })}
      </p>
      <div className={s.limitRow}>
        <label className={s.field}>{T("limit", "Daily limit")}
          <select className={s.select} value={limit} onChange={(e) => save(e.target.value)} disabled={busy}>
            {options.map((m) => <option key={m} value={m}>{m ? fmtDuration(m) : T("off", "Off")}</option>)}
          </select>
        </label>
        <div className={s.limitToday} role="status" aria-live="polite">
          <span className={s.limitLabel}>{T("today", "Today")}</span>
          <strong>
            {used == null ? "…" : allowed ? T("usedOf", "{{used}} of {{allowed}}", { used: fmtDuration(used), allowed: fmtDuration(allowed) }) : fmtDuration(used)}
          </strong>
          {allowed > 0 && <span className={s.limitBar} aria-hidden="true"><span style={{ transform: `scaleX(${share})` }} className={share >= 1 ? s.limitFull : undefined} /></span>}
          {h?.extraMin > 0 && limit > 0 && <span className={`${s.muted} ${s.small}`}>{T("extra", "Includes {{t}} extra today", { t: fmtDuration(h.extraMin) })}</span>}
        </div>
      </div>
      {limit > 0 && (
        <div className={s.row} style={{ marginTop: 12 }}>
          {h?.limitReached && <span className={s.limitUp}>{T("up", "Time is up for today.")}</span>}
          <Button variant={h?.limitReached ? "primary" : "soft"} size="sm" onClick={giveMore} disabled={busy}>{T("more", "15 more minutes today")}</Button>
        </div>
      )}
      {msg && <p className={msg.ok ? s.ok : s.error} role="status" style={{ marginTop: 8 }}>{msg.text}</p>}
    </section>
  );
}

// PAR-042: optional, gentle. Applied on the child's devices when they are signed in.
// (The daily limit itself is set in the "Daily screen time" card above.)
function HealthyUse({ api, child, onChanged }) {
  const { t } = useTranslation();
  const T = (k, d, o) => t(`parent.healthy.${k}`, { defaultValue: d, ...o });
  const h = child.healthyUse || {};
  const [form, setForm] = useState({ quietStart: h.quietStart || "", quietEnd: h.quietEnd || "", breakEveryMin: h.breakEveryMin || 0 });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const quietOn = Boolean(form.quietStart || form.quietEnd);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const r = await api.patch(`/children/${child._id}/settings`, { healthyUse: { ...form, dailyLimitMin: child.healthyUse?.dailyLimitMin || 0, breakEveryMin: Number(form.breakEveryMin) || 0 } });
    setBusy(false);
    setMsg(r.success ? { ok: true, text: T("saved", "Saved. {{name}} will see it next time they open Learnigo.", { name: child.name.split(" ")[0] }) } : { ok: false, text: r.message });
    if (r.success) onChanged?.();
  };

  return (
    <form className={s.card} onSubmit={save} aria-labelledby="p-healthy-h">
      <div className={s.cardHead}><h2 id="p-healthy-h">{T("title", "Healthy use")}</h2></div>
      <p className={`${s.muted} ${s.small}`} style={{ marginTop: 0 }}>{T("why", "All optional. When a limit is reached your child sees a friendly “time for a break” screen, never a punishment.")}</p>
      <div className={s.formGrid}>
        <label className={s.field}>{T("break", "Break reminder")}
          <select className={s.select} value={form.breakEveryMin} onChange={set("breakEveryMin")}>
            <option value={0}>{T("off", "Off")}</option>
            {[10, 15, 20, 30, 45].map((m) => <option key={m} value={m}>{T("every", "Every {{t}}", { t: fmtDuration(m) })}</option>)}
          </select>
        </label>
        <label className={s.check} style={{ gridColumn: "1 / -1" }}>
          <input type="checkbox" checked={quietOn} onChange={(e) => setForm((f) => ({ ...f, quietStart: e.target.checked ? "20:00" : "", quietEnd: e.target.checked ? "07:00" : "" }))} />
          {T("quiet", "Quiet hours (no learning at night)")}
        </label>
        {quietOn && (
          <>
            <label className={s.field}>{T("from", "From")}<input className={s.input} type="time" value={form.quietStart} onChange={set("quietStart")} required /></label>
            <label className={s.field}>{T("to", "Until")}<input className={s.input} type="time" value={form.quietEnd} onChange={set("quietEnd")} required /></label>
          </>
        )}
      </div>
      <div className={s.row} style={{ marginTop: 14 }}>
        <Button type="submit" disabled={busy}>{busy ? T("saving", "Saving…") : T("save", "Save")}</Button>
        {msg && <p className={msg.ok ? s.ok : s.error} role="status">{msg.text}</p>}
      </div>
    </form>
  );
}
