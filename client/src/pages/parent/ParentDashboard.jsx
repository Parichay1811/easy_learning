import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { FaHome, FaChartLine, FaUsers, FaSchool, FaComments, FaSignOutAlt, FaExchangeAlt } from "react-icons/fa";
import { useAdminAuth } from "../../context/AdminAuthContext";
import { DashboardShell, Button, EmptyState, Skeleton, SubTabs, SubPanel, usePane, WelcomeToast } from "../../components/dashboard";
import { useLinks } from "../../components/links";
import { useParentApi } from "./parentApi";
import ChildSwitcher from "./ChildSwitcher";
import ParentHome from "./ParentHome";
import ParentLearning from "./ParentLearning";
import ParentActivity from "./ParentActivity";
import ParentFamily from "./ParentFamily";
import ParentReports from "./ParentReports";
import ParentPrivacy from "./ParentPrivacy";
import ParentChat from "./ParentChat";
import ParentTogether from "./ParentTogether";
import ParentSchool from "./ParentSchool";
import { NotificationBell, MessageCenter, NotificationPrefs } from "../../components/comms";
import SetupWizard from "./SetupWizard";
import { BackLink, WaitingSchools } from "./parentBits";
import s from "./parent.module.css";

// The menu has five entries. The other pages live inside them (the "More" tab of Learning and
// Family, the help tab of Messages) and keep their own addresses, so old links still work.
const TABS = ["home", "learning", "school", "messages", "family", "activity", "together", "reports", "privacy", "support"];
const INSIDE = { reports: "learning", activity: "family", together: "family", privacy: "family", support: "messages" };
const setupKey = (id) => `parent_setup_skip_${id}`;
const skippedSetup = (id) => { try { return localStorage.getItem(setupKey(id)) === "1"; } catch { return false; } };
const INVITE_KEY = "parent_invite";

// The parent's dashboard (PAR-*): one shell, a child switcher, and a page per tab.
// State lives in the URL (?tab=&pane=&child=&range=…) so a link opens the same view:
// `tab` is the page (INSIDE: which menu entry holds it), `pane` the sub-tab inside it.
const ParentDashboard = () => {
  const { t } = useTranslation();
  const T = (k, d, o) => t(`parent.${k}`, { defaultValue: d, ...o });
  const { parentUser, parentLogout, getParentToken } = useAdminAuth();
  const navigate = useNavigate();
  const token = getParentToken();
  const api = useParentApi(token);
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "home";

  const [children, setChildren] = useState(null);
  const [schools, setSchools] = useState([]); // which school added this parent, for which child
  const known = useRef(null); // the children already followed, to say it when one is added
  const [invites, setInvites] = useState([]);
  const [chatUnread, setChatUnread] = useState(0);
  const [setupFor, setSetupFor] = useState(null);
  const [notice, setNotice] = useState("");
  // "Connect by email" requests waiting for this parent: counted on the Family entry.
  const links = useLinks("parent", { poll: 60000, enabled: Boolean(token) });
  const linkRequests = links.data?.incoming?.length || 0;

  useEffect(() => {
    if (!parentUser && parentUser !== undefined) navigate("/parent-login", { replace: true });
  }, [parentUser, navigate]);

  // `quiet`: the reload every minute. Nothing changes on screen unless something is new, a
  // failed one is ignored, and a child the school connected meanwhile is announced.
  const loadChildren = useCallback(async ({ quiet = false } = {}) => {
    const d = await api.get("/children");
    if (!d.success) { if (!quiet) setChildren((prev) => prev || []); return; }
    const same = (next) => (prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next);
    setChildren(same(d.children));
    setSchools(same(d.schools || []));
    const now = d.children.filter((c) => c.linkStatus === "verified");
    const added = quiet && known.current ? now.find((c) => !known.current.has(c._id)) : null;
    known.current = new Set(now.map((c) => c._id));
    if (added) setNotice(t("parent.bySchool.newChild", { defaultValue: "{{name}} is connected. You can see their learning now.", name: added.name.split(" ")[0] }));
  }, [api, t]);

  const loadInvites = useCallback(async () => {
    const d = await api.get("/guardian-invites");
    if (d.success) setInvites(d.invites);
  }, [api]);

  // An invite link (…/parent-login?invite=…) is kept until the parent is signed in, then accepted here.
  useEffect(() => {
    if (!token) return;
    (async () => {
      let pending = null;
      try { pending = sessionStorage.getItem(INVITE_KEY); } catch { /* private mode */ }
      if (pending) {
        try { sessionStorage.removeItem(INVITE_KEY); } catch { /* ignore */ }
        const r = await api.post("/guardian-invites/accept", { token: pending });
        setNotice(r.success ? T("invite.accepted", "You can now follow {{name}}'s learning.", { name: r.child?.name }) : r.message);
      }
      await Promise.all([loadChildren(), loadInvites()]);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Stay up to date while the page is open: about once a minute, and when the parent comes back to it.
  const reloadRef = useRef(loadChildren);
  useEffect(() => { reloadRef.current = loadChildren; }, [loadChildren]);
  useEffect(() => {
    if (!token) return undefined;
    let last = Date.now();
    const check = (gap) => { if (document.visibilityState === "hidden" || Date.now() - last < gap) return; last = Date.now(); reloadRef.current({ quiet: true }); };
    const back = () => check(5000);
    const iv = setInterval(() => check(50000), 60000);
    window.addEventListener("focus", back);
    document.addEventListener("visibilitychange", back);
    return () => { clearInterval(iv); window.removeEventListener("focus", back); document.removeEventListener("visibilitychange", back); };
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;
    const poll = async () => { const d = await api.get("/chat/unread-count"); if (d.success) setChatUnread(d.count); };
    poll();
    const iv = setInterval(poll, 25000);
    return () => clearInterval(iv);
  }, [api, token]);

  const verified = useMemo(() => (children || []).filter((c) => c.linkStatus === "verified"), [children]);
  const childId = params.get("child");
  // Without ?child= it is the first one, and stays that one when a school connects another meanwhile.
  const [firstId, setFirstId] = useState(null);
  if (!firstId && verified.length) setFirstId(verified[0]._id);
  const child = verified.find((c) => c._id === childId) || verified.find((c) => c._id === firstId) || verified[0] || null;

  // First-run setup for a newly linked child (PAR-004): Home's "next step" until done or skipped.
  const [dismissed, setDismissed] = useState(() => new Set());
  const setupDue = Boolean(child && !child.onboardedAt && !dismissed.has(child._id) && !skippedSetup(child._id));
  const skipSetup = (id) => {
    try { localStorage.setItem(setupKey(id), "1"); } catch { /* private mode */ }
    setDismissed((d) => new Set(d).add(id));
  };

  const go = useCallback((nextTab, extra = {}) => {
    setParams((prev) => {
      const n = new URLSearchParams(prev);
      n.set("tab", nextTab);
      if (nextTab !== prev.get("tab")) n.delete("pane");
      for (const [k, v] of Object.entries(extra)) { if (v == null) n.delete(k); else n.set(k, v); }
      return n;
    });
    window.scrollTo?.({ top: 0 });
  }, [setParams]);

  const selectChild = (id) => setParams((prev) => { const n = new URLSearchParams(prev); n.set("child", id); return n; });

  const waiting = invites.length + linkRequests;
  const nav = [
    { key: "home", label: T("nav.home", "Home"), icon: FaHome, onClick: () => go("home") },
    { key: "learning", label: T("nav.learning", "Learning"), icon: FaChartLine, onClick: () => go("learning") },
    { key: "school", label: T("nav.school", "School"), icon: FaSchool, onClick: () => go("school") },
    { key: "messages", label: T("nav.messages", "Messages"), icon: FaComments, onClick: () => go("messages"), badge: chatUnread || undefined },
    { key: "family", label: T("nav.family", "Family"), icon: FaUsers, onClick: () => go("family"), badge: waiting || undefined },
  ];

  const signOut = () => { parentLogout(); navigate("/"); };
  // Another grown-up on this device, or a second Google account: sign out, then the
  // parent sign-in page asks which account to use.
  const switchAccount = () => { parentLogout(); navigate("/parent-login", { replace: true }); };
  const needsChild = ["home", "learning", "activity", "together", "school", "reports", "privacy"].includes(tab);

  let page;
  if (children === null) {
    page = <><Skeleton variant="rect" height={140} /><Skeleton variant="chart" /></>;
  } else if (tab === "family") {
    page = <ParentFamily api={api} kids={children} child={child} schools={schools} invites={invites} parent={parentUser}
      onChanged={async () => { await Promise.all([loadChildren(), loadInvites()]); }} onSelect={selectChild} onSetup={setSetupFor} go={go} />;
  } else if (tab === "messages" || tab === "support") {
    page = <ParentMessages api={api} help={tab === "support"} go={go} unread={chatUnread} onRead={() => setChatUnread(0)} thread={params.get("thread") || undefined} />;
  } else if (needsChild && !child && schools.some((x) => x.state !== "linked")) {
    page = (
      <section className={`${s.card} ${s.stack}`} aria-labelledby="p-wait-h">
        <h1 id="p-wait-h" className={s.h2}>{T("bySchool.title", "Your child's school has added you")}</h1>
        <WaitingSchools schools={schools} />
        {!schools.some((x) => x.state === "ended") && <p className={s.muted} style={{ margin: 0 }}>{T("bySchool.wait", "Their learning shows up here by itself. You don't need to do anything.")}</p>}
        <div><Button variant="soft" onClick={() => go("family", { add: "1" })}>{T("empty.action", "Add or link a child")}</Button></div>
      </section>
    );
  } else if (needsChild && !child) {
    page = (
      <div className={s.card}>
        <EmptyState
          icon="👋"
          title={children.length ? T("empty.notLinked", "Your child's link isn't confirmed yet") : T("empty.title", "Add your child to see their learning")}
          text={children.length
            ? T("empty.notLinkedText", "Once the link is confirmed with a code or by the school, their learning shows up here.")
            : T("empty.text", "Create an account for a young child, or link a child who already uses Learnigo.")}
          actionLabel={T("empty.action", "Add or link a child")}
          onAction={() => go("family", { add: "1" })}
        />
      </div>
    );
  } else if (tab === "home") {
    page = <ParentHome key={child._id} api={api} child={child} schools={schools} waiting={waiting} setupDue={setupDue}
      onSetup={() => setSetupFor(child)} onSkipSetup={() => skipSetup(child._id)} go={go} />;
  }
  else if (tab === "learning") page = <ParentLearning api={api} child={child} go={go} />;
  else if (tab === "activity") page = <ParentActivity api={api} child={child} onChanged={loadChildren} />;
  else if (tab === "together") page = <ParentTogether api={api} child={child} onChanged={loadChildren} />;
  else if (tab === "school") page = <ParentSchool api={api} child={child} />;
  else if (tab === "reports") page = <ParentReports api={api} child={child} go={go} />;
  else if (tab === "privacy") page = <ParentPrivacy api={api} child={child} onChanged={loadChildren} />;

  return (
    <DashboardShell
      brand={{ label: "LEARNIGO", role: T("brandRole", "Parent"), to: "/" }}
      nav={nav}
      active={INSIDE[tab] || tab}
      bell={<NotificationBell role="parent" />}
      contextSwitcher={verified.length ? <ChildSwitcher kids={verified} selected={child?._id} onSelect={selectChild} /> : null}
      user={(
        <span className={s.topUser}>
          <span className={s.topEmail} title={parentUser?.email}>{T("account.signedInAs", "Signed in as {{email}}", { email: parentUser?.email || "" })}</span>
          <button type="button" className={s.signOut} onClick={switchAccount} title={`${T("account.signedInAs", "Signed in as {{email}}", { email: parentUser?.email || "" })}. ${T("account.switchHint", "Sign out and sign in with another account")}`}><FaExchangeAlt aria-hidden="true" /><span className={s.signOutText}>{T("account.switch", "Switch account")}</span></button>
          <button type="button" className={s.signOut} onClick={signOut}><FaSignOutAlt aria-hidden="true" /><span className={s.signOutText}>{T("signOut", "Sign out")}</span></button>
          {/* Here, not in the page, so moving between tabs doesn't cut the hello short. */}
          <WelcomeToast name={parentUser?.name} place="parent" ready={parentUser !== undefined} />
        </span>
      )}
    >
      {notice && <p className={s.notice} role="status">{notice}</p>}
      {["activity", "together", "privacy"].includes(tab) && <BackLink onClick={() => go("family", { pane: "more" })}>{T("nav.family", "Family")}</BackLink>}
      {tab === "reports" && <BackLink onClick={() => go("learning", { pane: "more" })}>{T("nav.learning", "Learning")}</BackLink>}
      {page}
      {setupFor && (
        <SetupWizard key={setupFor._id} api={api} child={setupFor}
          onClose={async (done) => {
            if (done) setDismissed((d) => new Set(d).add(setupFor._id)); else skipSetup(setupFor._id);
            setSetupFor(null);
            await loadChildren();
          }} />
      )}
    </DashboardShell>
  );
};

// Messages: the conversations, help from Learnigo (its own address: ?tab=support), and how the
// parent wants to hear about new ones.
function ParentMessages({ api, thread, help, unread, onRead, go }) {
  const { t } = useTranslation();
  const [open] = usePane(["inbox", "settings"]);
  const pane = help ? "help" : open;
  const setPane = (id) => (id === "help" ? go("support") : go("messages", { pane: id === "inbox" ? null : id }));
  return (
    <>
      <SubTabs label={t("parent.msg.tabs", { defaultValue: "Messages" })} value={pane} onChange={setPane}
        tabs={[
          { id: "inbox", label: t("parent.msg.inbox", { defaultValue: "Conversations" }) },
          { id: "help", label: t("parent.msg.help", { defaultValue: "Help from Learnigo" }), short: t("parent.msg.helpShort", { defaultValue: "Help" }), badge: unread || undefined },
          { id: "settings", label: t("parent.msg.settings", { defaultValue: "How I get notified" }), short: t("parent.msg.settingsShort", { defaultValue: "Settings" }) },
        ]} />
      <SubPanel id="inbox" value={pane}><MessageCenter role="parent" initialThreadId={thread} /></SubPanel>
      <SubPanel id="help" value={pane}><ParentChat api={api} onRead={onRead} /></SubPanel>
      <SubPanel id="settings" value={pane}><NotificationPrefs role="parent" /></SubPanel>
    </>
  );
}

export default ParentDashboard;
